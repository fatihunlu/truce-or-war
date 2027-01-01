import { describe, expect, it } from 'vitest';
import { AGES, BUILDING_KINDS, CITY_WORKS, COMBAT, ECONOMY, HERO, HERO_KIND, NATIONS, RESOURCES, STABILITY, TECHS, UNIT_KINDS, heroAuraMilli, nationPower, resourceIndex, unitForm, unitKindIndex } from '@truce-or-war/content';
import { ENT_EXTRA, ENT_STRIDE, TICK_RATE, extraSpecial } from '@truce-or-war/protocol';
import { C_CAPITAL } from '../ecs/columns.js';
import { handleOf, isAlive, slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { step, stepN } from '../step.js';
import { buildingKindIndex, maxHp, spawnBuilding } from '../buildings/buildings.js';
import { buildDigest } from '../digest.js';
import { createMatch } from '../replay.js';
import { NATIONS_TURN_SECONDS } from '../scenario.js';
import { MILLI } from '../sides.js';
import { PLAIN_NATION } from '../testing.js';
import { unitArmor, unitAttack, unitMaxHp, unitRange, unitSpeed } from '../units/stats.js';
import { writeRenderSnapshot } from '../view.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { captureCity } from './capture.js';
import { workAge, workAgeFor, workPrice, workPriceFor } from './city-works.js';
import { commerceLimit, rawRates } from './economy.js';
import { inHeroAura } from './hero.js';
import { popCap, unitPrice } from './production.js';
import { applyEffects, techPrice, techPriceFor } from './research.js';
import { stabilityParts } from './stability.js';
import { trainTicksAt } from './siege.js';
import { recomputeTerritory, territoryCounts } from './territory.js';

const nation = (id: string): number => NATIONS.findIndex((n) => n.id === id);
const ageIndex = (id: string): number => AGES.findIndex((a) => a.id === id);
const CITY = buildingKindIndex('city_center');
const FARM = buildingKindIndex('farm');
const CITIZEN = unitKindIndex('citizen');
const WEALTH = resourceIndex('wealth');
const POWER = (id: string, kind: Parameters<typeof nationPower>[1]): number => nationPower(nation(id), kind);

/** Two sides far apart; side 0 is of `id` (a plain side without one), side 1 plain. */
function world(id?: string, age = 0): World {
  const w = createWorld({ seed: 4, map: { width: 96, height: 96 }, playerCount: 2 });
  w.sides.nation.fill(PLAIN_NATION);
  if (id) w.sides.nation[0] = nation(id);
  w.sides.age[0] = age;
  w.sides.smartCitizens.fill(0);
  return w;
}

function unit(w: World, kind: number, owner: number, x: number, y: number): number {
  return spawnUnit(w, { kind, owner, x: fxFromInt(x) + FX_ONE / 2, y: fxFromInt(y) + FX_ONE / 2, speed: unitSpeed(w, owner, kind) });
}

function capital(w: World, owner: number, x: number, y: number): number {
  const city = spawnBuilding(w, owner, CITY, x, y, { complete: true });
  w.cols.mask[slotOf(city)] = w.cols.mask[slotOf(city)]! | C_CAPITAL;
  w.cols.stability[slotOf(city)] = 100;
  return city;
}

function war(w: World): void {
  submitCommand(w, 0, { kind: 'declareWar', units: [], target: 1 });
  stepN(w, 3);
}

function enterAge(w: World, age: number): void {
  applyEffects(w, 0, AGES[age]!.effects, () => (w.sides.age[0] = age));
}

describe('special units (decision 0083)', () => {
  const specials = NATIONS.flatMap((n, i) => (n.special ? [{ i, sp: n.special }] : []));

  it('stand in for a common kind from their own age on, at the same price and training', () => {
    expect(specials.length).toBeGreaterThanOrEqual(3);
    for (const { i, sp } of specials) {
      const kind = unitKindIndex(sp.replaces);
      const at = ageIndex(sp.age);
      expect(at).toBeGreaterThanOrEqual(ageIndex(UNIT_KINDS[kind]!.age));
      for (let age = 0; age < AGES.length; age++) {
        const form = unitForm(i, age, kind)!;
        expect(form.id).toBe(age >= at ? sp.id : sp.replaces);
        expect([form.cost, form.pop, form.trainTicks]).toEqual([UNIT_KINDS[kind]!.cost, UNIT_KINDS[kind]!.pop, UNIT_KINDS[kind]!.trainTicks]);
      }
    }
  });

  it('take over soldiers already in the field when the age comes, with their levels and their wounds', () => {
    for (const { i, sp } of specials) {
      const kind = unitKindIndex(sp.replaces);
      const at = ageIndex(sp.age);
      const w = world(NATIONS[i]!.id, at - 1);
      w.sides.unitLevel[kind] = 1;
      const fresh = slotOf(unit(w, kind, 0, 20, 20));
      const hurt = slotOf(unit(w, kind, 0, 24, 20));
      const before = { hp: unitMaxHp(w, 0, kind), armor: unitArmor(w, 0, kind) };
      const plain = world(undefined, at);
      plain.sides.unitLevel[kind] = 1;
      w.cols.hp[hurt] = 30;
      enterAge(w, at);
      const full = unitMaxHp(w, 0, kind);
      expect(full - unitMaxHp(plain, 0, kind)).toBe((sp.stats.hp ?? UNIT_KINDS[kind]!.hp) - UNIT_KINDS[kind]!.hp);
      expect(unitAttack(w, 0, kind) - unitAttack(plain, 0, kind)).toBe((sp.stats.attack ?? UNIT_KINDS[kind]!.attack) - UNIT_KINDS[kind]!.attack);
      expect(unitArmor(w, 0, kind)).toBeGreaterThanOrEqual(before.armor);
      expect(unitRange(w, 0, kind)).toBeGreaterThanOrEqual(unitRange(plain, 0, kind));
      expect(w.cols.hp[fresh]).toBe(full);
      expect(w.cols.hp[hurt]).toBe(Math.min(full, Math.max(1, 30 + full - before.hp)));
      // On screen it is the special unit, for everyone who sees it.
      const out = new Int32Array(w.entities.highWater * ENT_STRIDE);
      writeRenderSnapshot(w, -1, out);
      expect(extraSpecial(out[fresh * ENT_STRIDE + ENT_EXTRA]!)).toBe(true);
    }
  });

  it('a common soldier takes the form of each age free, in the field too, and keeps its level and its wounds (decision 0086)', () => {
    const w = world('england', 0);
    const kind = unitKindIndex('spearman');
    w.sides.unitLevel[kind] = 1;
    const fresh = slotOf(unit(w, kind, 0, 20, 20));
    const hurt = slotOf(unit(w, kind, 0, 24, 20));
    w.cols.hp[hurt] = 50;
    const stock = [...w.sides.stock];
    for (let age = 1; age < AGES.length; age++) {
      const before = { hp: unitMaxHp(w, 0, kind), attack: unitAttack(w, 0, kind), armor: unitArmor(w, 0, kind), hurt: w.cols.hp[hurt]! };
      const f = unitForm(w.sides.nation[0]!, age, kind)!;
      const last = unitForm(w.sides.nation[0]!, age - 1, kind)!;
      enterAge(w, age);
      const full = unitMaxHp(w, 0, kind);
      expect(full - before.hp).toBe(f.hp - last.hp);
      expect(unitAttack(w, 0, kind) - before.attack).toBe(f.attack - last.attack);
      expect(unitArmor(w, 0, kind)).toBe(before.armor);
      expect(w.cols.hp[fresh]).toBe(full);
      expect(w.cols.hp[hurt]).toBe(before.hurt + full - before.hp);
    }
    expect([...w.sides.stock]).toEqual(stock);
  });

  it('a soldier of another nation stays the common kind', () => {
    const w = world('england', 3);
    const s = slotOf(unit(w, unitKindIndex('musketeer'), 0, 20, 20));
    const out = new Int32Array(w.entities.highWater * ENT_STRIDE);
    writeRenderSnapshot(w, -1, out);
    expect(extraSpecial(out[s * ENT_STRIDE + ENT_EXTRA]!)).toBe(false);
  });

  it('are never weaker than the common unit: a company of them beats as many of the kind they replace', () => {
    for (const { i, sp } of specials) {
      const kind = unitKindIndex(sp.replaces);
      const w = world(NATIONS[i]!.id, ageIndex(sp.age));
      w.sides.age[1] = w.sides.age[0]!;
      const company = (owner: number, x: number): number[] => Array.from({ length: 10 }, (_, n) => unit(w, kind, owner, x + (owner === 0 ? -1 : 1) * Math.floor(n / 5), 40 + (n % 5) * 2));
      const own = company(0, 30);
      const foe = company(1, 44);
      war(w);
      submitCommand(w, 0, { kind: 'attackMove', units: own, x: fxFromInt(44), y: fxFromInt(44) });
      submitCommand(w, 1, { kind: 'attackMove', units: foe, x: fxFromInt(30), y: fxFromInt(44) });
      const left = (units: number[]): number => units.filter((h) => isAlive(w.entities, h)).length;
      for (let n = 0; n < TICK_RATE * 120 && left(own) > 0 && left(foe) > 0; n++) step(w);
      expect(left(foe), sp.id).toBe(0);
      expect(left(own), sp.id).toBeGreaterThan(0);
    }
  });

  it('the Janissary hits harder up close, with its blade', () => {
    const JANISSARY = unitKindIndex('musketeer');
    const strike = (id: string | undefined, tiles: number): number => {
      const w = world(id, 3);
      const foe = slotOf(unit(w, unitKindIndex('heavy_cavalry'), 1, 30 + tiles, 30));
      unit(w, JANISSARY, 0, 30, 30);
      w.cols.speed[foe] = 0;
      war(w);
      const full = w.cols.hp[foe]!;
      for (let i = 0; i < 200 && w.cols.hp[foe] === full; i++) step(w);
      return full - w.cols.hp[foe]!;
    };
    expect(strike('turkiye', 1)).toBeGreaterThan(Math.floor(strike('turkiye', 5) * 1.4));
    expect(strike(undefined, 1)).toBe(strike(undefined, 5));
  });
});

describe('nation powers (decision 0083)', () => {
  it('trade: Markets earn more, and the limit on Wealth rises by as much', () => {
    const earn = (id?: string): { rate: number; limit: number } => {
      const w = world(id);
      const city = capital(w, 0, 19, 19);
      spawnBuilding(w, 0, buildingKindIndex('market'), 25, 19, { complete: true, city });
      const rate = rawRates(w)[WEALTH]!;
      return { rate, limit: commerceLimit(w, 0, WEALTH) };
    };
    const plain = earn();
    const more = Math.floor((plain.rate * POWER('england', 'trade')) / 1000);
    expect(plain.limit).toBe(ECONOMY.commerceLimitPerMin.wealth);
    expect(more).toBeGreaterThan(0);
    expect(earn('england')).toEqual({ rate: plain.rate + more, limit: plain.limit + more });
  });

  it('shipCost: ships are cheaper, soldiers are not', () => {
    const price = (id: string | undefined, kind: string): number[] => [...unitPrice(world(id, 3), 0, unitKindIndex(kind))];
    const off = 1000 - POWER('england', 'shipCost');
    expect(price('england', 'archer_ship')).toEqual(price(undefined, 'archer_ship').map((v) => Math.floor((v * off) / 1000)));
    expect(price('england', 'spearman')[0]).toBe(price('mongolia', 'spearman')[0]);
  });

  it('assimilation: a taken city settles sooner and is restless for less long', () => {
    const take = (id?: string): { assimilate: number; conquest: number } => {
      const w = world(id);
      capital(w, 0, 19, 19);
      capital(w, 1, 60, 60);
      const s = slotOf(spawnBuilding(w, 1, CITY, 40, 60, { complete: true }));
      recomputeTerritory(w);
      captureCity(w, s, 0);
      return { assimilate: w.cols.assimilate[s]!, conquest: w.cols.conquest[s]! };
    };
    const left = 1000 - POWER('turkiye', 'assimilation');
    expect(take()).toEqual({ assimilate: COMBAT.assimilateTicks, conquest: STABILITY.conquestTicks });
    expect(take('turkiye')).toEqual({ assimilate: (COMBAT.assimilateTicks * left) / 1000, conquest: (STABILITY.conquestTicks * left) / 1000 });
  });

  it('cavalryTime: riders train faster, foot soldiers as ever', () => {
    const ticks = (id: string | undefined, building: string, kind: string): number => {
      const w = world(id, 1);
      const city = capital(w, 0, 19, 19);
      const b = slotOf(spawnBuilding(w, 0, buildingKindIndex(building), 25, 19, { complete: true, city }));
      return trainTicksAt(w, b, unitKindIndex(kind), 1);
    };
    const left = 1000 - POWER('turkiye', 'cavalryTime');
    expect(ticks('turkiye', 'stable', 'light_cavalry')).toBe(Math.floor((ticks(undefined, 'stable', 'light_cavalry') * left) / 1000));
    expect(ticks('turkiye', 'barracks', 'spearman')).toBe(ticks(undefined, 'barracks', 'spearman'));
  });

  it('loot: razing a finished enemy building pays a share of its price, and the total is shown', () => {
    const raze = (id: string | undefined, complete: boolean): { got: number[]; loot: number } => {
      const w = world(id);
      capital(w, 0, 19, 19);
      const city = capital(w, 1, 70, 70);
      const farm = spawnBuilding(w, 1, FARM, 40, 40, { complete, city });
      w.cols.hp[slotOf(farm)] = 1;
      const u = unit(w, unitKindIndex('spearman'), 0, 43, 41);
      war(w);
      w.sides.stock.fill(0);
      w.sides.incomeMilli.fill(0);
      submitCommand(w, 0, { kind: 'attack', units: [u], target: farm });
      for (let i = 0; i < 400 && isAlive(w.entities, farm); i++) step(w);
      expect(isAlive(w.entities, farm)).toBe(false);
      return { got: RESOURCES.map((_, r) => w.sides.stock[r]! / MILLI), loot: buildDigest(w, 0, 0).loot };
    };
    const cost = BUILDING_KINDS[FARM]!.cost as Record<string, number>;
    const share = RESOURCES.map((id) => Math.floor(((cost[id] ?? 0) * POWER('mongolia', 'loot')) / 1000));
    expect(share.some((v) => v > 0)).toBe(true);
    expect(raze('mongolia', true)).toEqual({ got: share, loot: share.reduce((a, b) => a + b, 0) });
    expect(raze(undefined, true).loot).toBe(0);
    // A foundation is nothing to carry off.
    expect(raze('mongolia', false).loot).toBe(0);
  });

  it('attrition: units lose less on foreign land', () => {
    const left = (id?: string): number => {
      const w = world(id);
      capital(w, 1, 59, 59);
      recomputeTerritory(w);
      const u = unit(w, unitKindIndex('spearman'), 0, 55, 60);
      stepN(w, TICK_RATE * 20);
      return unitMaxHp(w, 0, unitKindIndex('spearman')) - w.cols.hp[slotOf(u)]!;
    };
    expect(left('mongolia')).toBe(Math.floor((left() * (1000 - POWER('mongolia', 'attrition'))) / 1000));
  });

  it('culture: artists make more Culture, other workers as ever', () => {
    const culture = resourceIndex('culture');
    const rate = (id?: string): number => {
      const w = world(id);
      const city = capital(w, 0, 19, 19);
      const centre = spawnBuilding(w, 0, buildingKindIndex('culture_center'), 26, 19, { complete: true, city });
      submitCommand(w, 0, { kind: 'work', units: [unit(w, CITIZEN, 0, 25, 18), unit(w, CITIZEN, 0, 25, 22)], target: centre });
      stepN(w, 200);
      return rawRates(w)[culture]!;
    };
    const plain = rate();
    expect(plain).toBeGreaterThan(0);
    // Floored per artist, so within a point or two of the exact share.
    expect(Math.abs(rate('france') - Math.floor((plain * (1000 + POWER('france', 'culture'))) / 1000))).toBeLessThanOrEqual(2);
  });

  it('heroAura: the hero steadies soldiers further away', () => {
    const reach = (id: string | undefined, tiles: number): boolean => {
      const w = world(id, 2);
      unit(w, HERO_KIND, 0, 20, 30);
      return inHeroAura(w, slotOf(unit(w, unitKindIndex('spearman'), 0, 20 + tiles, 30)));
    };
    const far = Math.floor((HERO.auraTiles * (1000 + POWER('france', 'heroAura'))) / 1000);
    expect(far).toBeGreaterThan(HERO.auraTiles);
    expect(heroAuraMilli(nation('france'))).toBe(HERO.auraTiles * (1000 + POWER('france', 'heroAura')));
    expect([reach(undefined, HERO.auraTiles), reach(undefined, far)]).toEqual([true, false]);
    expect([reach('france', far), reach('france', far + 1)]).toEqual([true, false]);
  });

  it('works: city works cost less and open an age earlier', () => {
    const w = world('germany');
    const plain = world();
    const off = 1000 - POWER('germany', 'works');
    for (let work = 0; work < CITY_WORKS.length; work++) {
      for (let level = 1; level <= 3; level++) {
        const price = workPrice(work, level);
        if (!price) continue;
        expect(workPriceFor(w, 0, work, level)).toEqual(price.map((v) => Math.floor((v * off) / 1000)));
        expect(workPriceFor(plain, 0, work, level)).toEqual(price);
        expect(workAgeFor(w, 0, level)).toBe(Math.max(0, workAge(level) - 1));
        expect(workAgeFor(plain, 0, level)).toBe(workAge(level));
      }
    }
  });

  it('buildingHp: buildings stand longer, built or building', () => {
    const hp = (id?: string): number => {
      const w = world(id);
      const city = capital(w, 0, 19, 19);
      return maxHp(w, slotOf(spawnBuilding(w, 0, FARM, 25, 19, { complete: true, city })));
    };
    const base = BUILDING_KINDS[FARM]!.hp;
    expect(hp()).toBe(base);
    expect(hp('germany')).toBe(base + Math.floor((base * POWER('germany', 'buildingHp')) / 1000));
  });

  it('population: the limit is higher, and so is its highest', () => {
    const cap = (id: string | undefined, at: number): number => {
      const w = world(id);
      w.sides.popCap[0] = at;
      return popCap(w, 0);
    };
    const more = 1000 + POWER('china', 'population');
    expect(cap(undefined, 60)).toBe(60);
    expect(cap('china', 60)).toBe(Math.floor((60 * more) / 1000));
    expect(cap('china', ECONOMY.maxPopCap + 50)).toBe(Math.floor((ECONOMY.maxPopCap * more) / 1000));
  });

  it('research: technologies cost less, and a cancel gives back what was paid', () => {
    const off = 1000 - POWER('china', 'research');
    const w = world('china', 1);
    const city = capital(w, 0, 19, 19);
    const library = spawnBuilding(w, 0, buildingKindIndex('library'), 25, 19, { complete: true, city });
    const tech = TECHS.findIndex((t) => t.id === 'drill');
    expect(tech).toBeGreaterThanOrEqual(0);
    expect(techPriceFor(world(), 0, tech)).toEqual(techPrice(tech));
    const price = techPriceFor(w, 0, tech);
    expect(price).toEqual(techPrice(tech).map((v) => Math.floor((v * off) / 1000)));
    w.sides.stock.fill(5000 * MILLI);
    const before = [...w.sides.stock];
    submitCommand(w, 0, { kind: 'research', units: [], building: library, tech });
    stepN(w, 3);
    expect(RESOURCES.map((_, r) => (before[r]! - w.sides.stock[r]!) / MILLI)).toEqual([...price]);
    submitCommand(w, 0, { kind: 'cancelResearch', units: [], building: library });
    stepN(w, 3);
    expect([...w.sides.stock].slice(0, RESOURCES.length)).toEqual(before.slice(0, RESOURCES.length));
  });

  it('warCalm: enemies near a city and war nearby unsettle it less', () => {
    const parts = (id?: string): { enemies: number; war: number } => {
      const w = world(id);
      const city = capital(w, 0, 30, 30);
      capital(w, 1, 80, 80);
      for (let i = 0; i < 6; i++) unit(w, unitKindIndex('spearman'), 1, 33 + i, 33);
      war(w);
      const p = stabilityParts(w, slotOf(city));
      return { enemies: p.enemies, war: p.war };
    };
    const plain = parts();
    const keep = 1000 - POWER('japan', 'warCalm');
    expect(plain.enemies).toBeGreaterThan(0);
    expect(plain.war).toBeGreaterThan(0);
    expect(parts('japan')).toEqual({ enemies: Math.floor((plain.enemies * keep) / 1000), war: Math.floor((plain.war * keep) / 1000) });
  });

  it('borders: a city claims land further out', () => {
    const land = (id?: string): number => {
      const w = world(id);
      capital(w, 0, 48, 48);
      recomputeTerritory(w);
      return territoryCounts(w)[0]!;
    };
    const r = BUILDING_KINDS[CITY]!.territoryRadius!;
    const wide = r + Math.floor((r * POWER('russia', 'borders')) / 1000);
    expect(wide).toBeGreaterThan(r);
    // About the square of the radius, give or take the edge.
    expect(land('russia')).toBeGreaterThan(Math.floor((land() * wide * wide) / (r * r)) - 4 * wide);
  });

  it('winter: enemies on the land lose more, its own units nothing', () => {
    const loss = (id?: string): { foe: number; own: number } => {
      const w = world(id);
      capital(w, 0, 40, 40);
      recomputeTerritory(w);
      const foe = unit(w, unitKindIndex('spearman'), 1, 44, 40);
      const own = unit(w, unitKindIndex('spearman'), 0, 36, 40);
      stepN(w, TICK_RATE * 20);
      const full = (p: number): number => unitMaxHp(w, p, unitKindIndex('spearman'));
      return { foe: full(1) - w.cols.hp[slotOf(foe)]!, own: full(0) - w.cols.hp[slotOf(own)]! };
    };
    const plain = loss();
    expect(plain.foe).toBeGreaterThan(0);
    expect(loss('russia')).toEqual({ foe: Math.floor((plain.foe * (1000 + POWER('russia', 'winter'))) / 1000), own: 0 });
  });
});

describe('the nations showcase', () => {
  it('turns the player\'s soldiers into the special unit a few seconds in', () => {
    for (const id of ['england', 'turkiye', 'mongolia']) {
      const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0, scenario: 'nations', playerNation: nation(id) });
      const sp = NATIONS[nation(id)]!.special!;
      const own = (): number[] => Array.from({ length: w.entities.highWater }, (_, s) => s).filter((s) => w.entities.alive[s] === 1 && w.cols.owner[s] === 0 && w.cols.kind[s] === unitKindIndex(sp.replaces) && w.cols.hp[s]! > 0);
      expect(w.sides.age[0]).toBe(ageIndex(sp.age) - 1);
      const before = own().map((s) => handleOf(w.entities, s));
      expect(before.length).toBeGreaterThanOrEqual(8);
      stepN(w, (NATIONS_TURN_SECONDS + 1) * TICK_RATE);
      expect(w.sides.age[0]).toBe(ageIndex(sp.age));
      expect(own().map((s) => handleOf(w.entities, s))).toEqual(before);
    }
  });
});
