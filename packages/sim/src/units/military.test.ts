import { describe, expect, it } from 'vitest';
import { AGES, BATCH, NATIONS, RESOURCE_COUNT, UNIT_FORMS, UNIT_KINDS, nationIndex, techIndex, unitKindIndex } from '@truce-or-war/content';
import { C_CAPITAL, C_UNIT } from '../ecs/columns.js';
import { slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { fxFromInt } from '../math/fixed.js';
import { MILLI, stockOf } from '../sides.js';
import { stepN } from '../step.js';
import { buildingKindIndex, spawnBuilding } from '../buildings/buildings.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { matchNations } from '../replay.js';
import { checkTrain, popUsed, queueBatches, unitPrice } from '../systems/production.js';
import { applyEffects } from '../systems/research.js';
import { recomputeTerritory } from '../systems/territory.js';
import { unitLevelData } from '../systems/upgrades.js';
import { batchSize, batchTicks, unitAttack, unitMaxHp, unitSpeed } from './stats.js';

const CITY = buildingKindIndex('city_center');
const BARRACKS = buildingKindIndex('barracks');
const STABLE = buildingKindIndex('stable');
const SPEAR = unitKindIndex('spearman');
const ARCHER = unitKindIndex('archer');
const LIGHT = unitKindIndex('light_cavalry');
const MUSKET = unitKindIndex('musketeer');
const TURKIYE = nationIndex('turkiye');
const ENGLAND = nationIndex('england');

function base(nation = TURKIYE): { w: World; barracks: number; stable: number } {
  const w = createWorld({ seed: 1, map: { width: 64, height: 64 }, playerCount: 2 });
  const capital = spawnBuilding(w, 0, CITY, 19, 19, { complete: true });
  w.cols.mask[slotOf(capital)] = w.cols.mask[slotOf(capital)]! | C_CAPITAL;
  const barracks = spawnBuilding(w, 0, BARRACKS, 24, 19, { complete: true, city: capital });
  const stable = spawnBuilding(w, 0, STABLE, 14, 19, { complete: true, city: capital });
  recomputeTerritory(w);
  for (let r = 0; r < RESOURCE_COUNT; r++) w.sides.stock[r] = 100000 * MILLI;
  w.sides.popCap[0] = 125;
  w.sides.nation[0] = nation;
  return { w, barracks, stable };
}

function ownUnits(w: World, kind: number): number[] {
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === 0 && w.cols.kind[s] === kind) out.push(s);
  }
  return out;
}

describe('military roster', () => {
  it('has 6-8 military roles on land from the first four ages, each with a class', () => {
    // Siege engines (decision 0072) are counted apart, like ships.
    const military = UNIT_KINDS.filter((k) => k.role === 'military' && !k.naval && k.unitClass !== 'siege');
    expect(military.length).toBeGreaterThanOrEqual(6);
    expect(military.length).toBeLessThanOrEqual(8);
    // The Age of Discovery gives these kinds new forms instead of new kinds (decision 0086).
    expect(new Set(military.map((k) => k.age))).toEqual(new Set(AGES.slice(0, 4).map((a) => a.id)));
  });

  it('forms a counter cycle: spears beat cavalry, cavalry beats ranged, ranged beats infantry', () => {
    const bonus = (unit: string, target: string): number => (UNIT_KINDS[unitKindIndex(unit)]!.bonus as Record<string, number>)[target] ?? 1000;
    expect(bonus('spearman', 'cavalry')).toBeGreaterThan(1000);
    expect(bonus('light_cavalry', 'ranged')).toBeGreaterThan(1000);
    expect(bonus('archer', 'infantry')).toBeGreaterThan(1000);
    expect(bonus('archer', 'cavalry')).toBe(1000);
    expect(bonus('light_cavalry', 'infantry')).toBe(1000);
  });
});

describe('military production', () => {
  it('gates units by age', () => {
    const { w, barracks, stable } = base();
    expect(checkTrain(w, 0, barracks, SPEAR)).toBe('ok');
    expect(checkTrain(w, 0, stable, LIGHT)).toBe('train.age');
    expect(checkTrain(w, 0, barracks, MUSKET)).toBe('train.age');
    w.sides.age[0] = 3;
    expect(checkTrain(w, 0, stable, LIGHT)).toBe('ok');
    expect(checkTrain(w, 0, barracks, MUSKET)).toBe('ok');
    expect(checkTrain(w, 0, barracks, LIGHT)).toBe('train.notTrainable'); // cavalry come from the stable
  });

  it('the Fort trains every soldier of the Barracks and the Stable, by the same age rules', () => {
    const { w } = base();
    const fort = spawnBuilding(w, 0, buildingKindIndex('fort'), 30, 30, { complete: true });
    expect(checkTrain(w, 0, fort, SPEAR)).toBe('ok');
    expect(checkTrain(w, 0, fort, ARCHER)).toBe('ok');
    expect(checkTrain(w, 0, fort, LIGHT)).toBe('train.age');
    w.sides.age[0] = AGES.length - 1;
    for (const unit of [SPEAR, ARCHER, LIGHT, MUSKET, unitKindIndex('swordsman'), unitKindIndex('heavy_cavalry')]) expect(checkTrain(w, 0, fort, unit)).toBe('ok');
    expect(checkTrain(w, 0, fort, unitKindIndex('citizen'))).toBe('train.notTrainable');
    submitCommand(w, 0, { kind: 'train', units: [], building: fort, unit: SPEAR, count: 1 });
    stepN(w, 3);
    expect(queueBatches(w, slotOf(fort))).toHaveLength(1);
  });

  it('yields soldiers per production by nation and age, as separate entities', () => {
    const { w, stable } = base(TURKIYE);
    w.sides.age[0] = 1;
    const batch = NATIONS[TURKIYE]!.batch.light_cavalry![1]!;
    expect(batch).toBe(2);
    expect(batchSize(w, 0, LIGHT)).toBe(batch);
    submitCommand(w, 0, { kind: 'train', units: [], building: stable, unit: LIGHT, count: 1 });
    stepN(w, 3);
    expect(popUsed(w, 0)).toBe(batch);
    expect(queueBatches(w, slotOf(stable))).toEqual([batch]);
    stepN(w, batchTicks(LIGHT, batch));
    expect(ownUnits(w, LIGHT)).toHaveLength(batch);
  });

  it('differs between nations', () => {
    const t = base(TURKIYE).w;
    const e = base(ENGLAND).w;
    t.sides.age[0] = 1;
    e.sides.age[0] = 1;
    expect(batchSize(t, 0, LIGHT)).toBeGreaterThan(batchSize(e, 0, LIGHT));
    expect(batchSize(e, 0, SPEAR)).toBeGreaterThan(batchSize(t, 0, SPEAR));
  });

  it('trades cost and time: a batch is cheaper and faster per soldier, dearer up front', () => {
    const { w } = base(ENGLAND);
    const single = unitPrice(w, 0, SPEAR);
    w.sides.age[0] = 1; // England spearmen come in pairs from the Classical age
    const pair = unitPrice(w, 0, SPEAR);
    const food = 0;
    expect(pair[food]).toBe(Math.floor((single[food]! * BATCH.costMilli[1]) / 1000));
    expect(pair[food]!).toBeGreaterThan(single[food]!);
    expect(pair[food]!).toBeLessThan(2 * single[food]!);
    expect(batchTicks(SPEAR, 2)).toBeGreaterThan(batchTicks(SPEAR, 1));
    expect(batchTicks(SPEAR, 2)).toBeLessThan(2 * batchTicks(SPEAR, 1));
  });

  it('refunds the base batch price on cancel', () => {
    const { w, stable } = base(TURKIYE);
    w.sides.age[0] = 1;
    const before = stockOf(w.sides, 0, 0);
    submitCommand(w, 0, { kind: 'train', units: [], building: stable, unit: LIGHT, count: 1 });
    stepN(w, 3);
    submitCommand(w, 0, { kind: 'cancelTrain', units: [], building: stable, index: 0 });
    stepN(w, 3);
    expect(stockOf(w.sides, 0, 0)).toBe(before);
    expect(popUsed(w, 0)).toBe(0);
  });

  it('counts the whole batch against the population cap', () => {
    const { w, stable } = base(TURKIYE);
    w.sides.age[0] = 1;
    w.sides.popCap[0] = 1;
    expect(checkTrain(w, 0, stable, LIGHT)).toBe('train.popCap');
  });

  it('assigns nations: the chosen one for side 0 and seed-derived ones for the rest', () => {
    const a = matchNations({ seed: 5, playerCount: 4, unitsPerSide: 0, playerNation: ENGLAND });
    expect(a[0]).toBe(ENGLAND);
    expect(matchNations({ seed: 5, playerCount: 4, unitsPerSide: 0, playerNation: ENGLAND })).toEqual(a);
    const seen = new Set<number>();
    for (let seed = 1; seed < 40; seed++) for (const n of matchNations({ seed, playerCount: 4, unitsPerSide: 0 }).slice(1)) seen.add(n);
    expect(seen.size).toBe(NATIONS.length);
  });

  it('uses the nations chosen on the menu, leaving the rest to the seed', () => {
    const bySeed = matchNations({ seed: 5, playerCount: 4, unitsPerSide: 0, playerNation: ENGLAND });
    const other = (bySeed[2]! + 1) % NATIONS.length;
    const chosen = matchNations({ seed: 5, playerCount: 4, unitsPerSide: 0, playerNation: ENGLAND, nations: [-1, -1, other, 99] });
    expect(chosen).toEqual([ENGLAND, bySeed[1], other, bySeed[3]]);
    expect(matchNations({ seed: 5, playerCount: 2, unitsPerSide: 0, playerNation: ENGLAND, nations: [TURKIYE] })[0]).toBe(TURKIYE);
  });
});

describe('unit upgrades', () => {
  it('entering an age raises soldiers only by the small gain of their new form (decision 0086): levels are bought (decision 0050)', () => {
    const { w } = base();
    spawnUnit(w, { kind: SPEAR, owner: 0, x: fxFromInt(30), y: fxFromInt(30), speed: unitSpeed(w, 0, SPEAR) });
    const hp0 = unitMaxHp(w, 0, SPEAR);
    const atk0 = unitAttack(w, 0, SPEAR);
    applyEffects(w, 0, [], () => (w.sides.age[0] = 1)); // as entering an age does
    const form = UNIT_FORMS['spearman']![0]!;
    expect(unitMaxHp(w, 0, SPEAR)).toBe(hp0 + form.hp);
    expect(unitAttack(w, 0, SPEAR)).toBe(atk0 + form.attack);
    expect(form.hp).toBeLessThan(unitLevelData(SPEAR, 1)!.hp);
  });

  it('applies research stat modifiers to existing units when the tech completes', () => {
    const { w } = base();
    const library = spawnBuilding(w, 0, buildingKindIndex('library'), 30, 19, { complete: true, city: 0 });
    w.sides.age[0] = 1;
    const h = spawnUnit(w, { kind: LIGHT, owner: 0, x: fxFromInt(30), y: fxFromInt(30), speed: unitSpeed(w, 0, LIGHT) });
    const s = slotOf(h);
    const speed = w.cols.speed[s]!;
    const hp = w.cols.hp[s]!;
    const tech = techIndex('horse_breeding');
    submitCommand(w, 0, { kind: 'research', units: [], building: library, tech });
    stepN(w, 700);
    expect(w.sides.techs[tech]).toBe(1);
    expect(w.cols.hp[s]).toBe(unitMaxHp(w, 0, LIGHT));
    expect(w.cols.hp[s]!).toBeGreaterThan(hp);
    expect(w.cols.speed[s]!).toBeGreaterThan(speed);
    expect(unitSpeed(w, 0, ARCHER)).toBe(unitSpeed(w, 1, ARCHER)); // other classes unchanged
  });
});
