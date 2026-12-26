import { describe, expect, it } from 'vitest';
import { AGES, BUILDING_KINDS, ECONOMY, RESOURCE_COUNT, TECHS, resourceIndex, techIndex, unitKindIndex } from '@truce-or-war/content';
import { C_CAPITAL } from '../ecs/columns.js';
import { slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { MILLI } from '../sides.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { stepN } from '../step.js';
import { buildingKindIndex, maxHp, spawnBuilding } from '../buildings/buildings.js';
import { createWorld, despawn, spawnUnit, type World } from '../world.js';
import { fxFromInt } from '../math/fixed.js';
import { rawRates } from './economy.js';
import { activeResearch, ageOf, checkAdvance, checkResearch, hasTech, idleLibrary, techPrice, techStatus } from './research.js';
import { unitStatBonus } from '../units/stats.js';
import { recomputeTerritory } from './territory.js';

const CITY = buildingKindIndex('city_center');
const LIBRARY = buildingKindIndex('library');
const FARM = buildingKindIndex('farm');
const T = (id: string): number => techIndex(id);

function base(): { w: World; capital: number; library: number } {
  const w = createWorld({ seed: 1, map: { width: 64, height: 64 }, playerCount: 2 });
  const capital = spawnBuilding(w, 0, CITY, 19, 19, { complete: true });
  w.cols.mask[slotOf(capital)] = w.cols.mask[slotOf(capital)]! | C_CAPITAL;
  const library = spawnBuilding(w, 0, LIBRARY, 24, 19, { complete: true, city: capital });
  recomputeTerritory(w);
  // Plenty of everything, so prices never get in the way unless a test wants them to.
  for (let r = 0; r < RESOURCE_COUNT; r++) w.sides.stock[r] = 100000 * MILLI;
  return { w, capital, library };
}

/** Researches a tech to completion through commands. */
function research(w: World, library: number, tech: number): void {
  submitCommand(w, 0, { kind: 'research', units: [], building: library, tech });
  stepN(w, TECHS[tech]!.ticks + 3);
}

function grant(w: World, ...ids: string[]): void {
  for (const id of ids) w.sides.techs[T(id)] = 1;
}

describe('research', () => {
  it('needs a finished own Library', () => {
    const { w, library, capital } = base();
    expect(checkResearch(w, 0, library, T('census'))).toBe('ok');
    expect(checkResearch(w, 0, capital, T('census'))).toBe('research.notLibrary');
    expect(checkResearch(w, 1, library, T('census'))).toBe('research.notLibrary');
    const unfinished = spawnBuilding(w, 0, LIBRARY, 30, 19, { complete: false, city: capital });
    expect(checkResearch(w, 0, unfinished, T('census'))).toBe('research.notLibrary');
  });

  it('enforces prerequisites and ages', () => {
    const { w, library } = base();
    expect(checkResearch(w, 0, library, T('provinces'))).toBe('research.age'); // classical
    w.sides.age[0] = 1;
    expect(checkResearch(w, 0, library, T('provinces'))).toBe('research.requires'); // needs census
    grant(w, 'census');
    expect(checkResearch(w, 0, library, T('provinces'))).toBe('ok');
    w.sides.age[0] = 2;
    grant(w, 'provinces');
    expect(checkResearch(w, 0, library, T('charters'))).toBe('research.requires'); // also needs land_survey
    grant(w, 'land_survey');
    expect(checkResearch(w, 0, library, T('charters'))).toBe('ok');
  });

  it('researches one tech at a time per Library, charges its price and completes it after its time', () => {
    const { w, library } = base();
    const food = resourceIndex('food');
    const before = w.sides.stock[food]!;
    submitCommand(w, 0, { kind: 'research', units: [], building: library, tech: T('census') });
    submitCommand(w, 0, { kind: 'research', units: [], building: library, tech: T('drill') });
    stepN(w, 3);
    expect(activeResearch(w, 0).map((r) => r.tech)).toEqual([T('census')]);
    expect(w.sides.stock[food]!).toBe(before - techPrice(T('census'))[food]! * MILLI);
    expect(checkResearch(w, 0, library, T('drill'))).toBe('research.busy');
    stepN(w, TECHS[T('census')]!.ticks - 2);
    expect(hasTech(w, 0, T('census'))).toBe(false);
    stepN(w, 1);
    expect(hasTech(w, 0, T('census'))).toBe(true);
    expect(activeResearch(w, 0)).toEqual([]);
    expect(checkResearch(w, 0, library, T('census'))).toBe('research.done');
  });

  it('researches in parallel, one tech per Library: each city adds one', () => {
    const { w, library } = base();
    const town = spawnBuilding(w, 0, CITY, 44, 44, { complete: true });
    const second = spawnBuilding(w, 0, LIBRARY, 40, 44, { complete: true, city: town });
    expect(idleLibrary(w, 0)).toBe(library);
    submitCommand(w, 0, { kind: 'research', units: [], building: library, tech: T('census') });
    stepN(w, 3);
    // The first Library is busy; the next tech goes to the second, and the same tech is not taken twice.
    expect(idleLibrary(w, 0)).toBe(second);
    expect(checkResearch(w, 0, library, T('drill'))).toBe('research.busy');
    expect(checkResearch(w, 0, second, T('census'))).toBe('research.underway');
    expect(techStatus(w, 0, T('drill'))).toBe('ok');
    submitCommand(w, 0, { kind: 'research', units: [], building: second, tech: T('drill') });
    stepN(w, 3);
    expect(activeResearch(w, 0).map((r) => [r.tech, r.library])).toEqual([[T('census'), library], [T('drill'), second]]);
    // Every Library busy: nothing else can start.
    expect(idleLibrary(w, 0)).toBe(0);
    expect(techStatus(w, 0, T('bowcraft'))).toBe('research.busy');
    expect(techStatus(w, 0, T('census'))).toBe('research.underway');
    // Cancelling at one Library leaves the other running.
    submitCommand(w, 0, { kind: 'cancelResearch', units: [], building: second });
    stepN(w, 3);
    expect(activeResearch(w, 0).map((r) => r.tech)).toEqual([T('census')]);
    stepN(w, TECHS[T('census')]!.ticks);
    expect(hasTech(w, 0, T('census'))).toBe(true);
    expect(activeResearch(w, 0)).toEqual([]);
  });

  it('a lost Library cancels and refunds only its own research', () => {
    const { w, library } = base();
    const town = spawnBuilding(w, 0, CITY, 44, 44, { complete: true });
    const second = spawnBuilding(w, 0, LIBRARY, 40, 44, { complete: true, city: town });
    w.sides.incomeMilli[0] = 0; // the second city earns by itself (decision 0081); here only prices count
    const before = Array.from(w.sides.stock.subarray(0, RESOURCE_COUNT));
    submitCommand(w, 0, { kind: 'research', units: [], building: library, tech: T('census') });
    submitCommand(w, 0, { kind: 'research', units: [], building: second, tech: T('drill') });
    stepN(w, 10);
    despawn(w, second);
    stepN(w, 1);
    expect(activeResearch(w, 0).map((r) => r.tech)).toEqual([T('census')]);
    const census = techPrice(T('census'));
    expect(Array.from(w.sides.stock.subarray(0, RESOURCE_COUNT))).toEqual(before.map((v, r) => v - census[r]! * MILLI));
    // Captured: the research stops for the old owner and is refunded.
    w.cols.owner[slotOf(library)] = 1;
    stepN(w, 1);
    expect(activeResearch(w, 0)).toEqual([]);
    expect(Array.from(w.sides.stock.subarray(0, RESOURCE_COUNT))).toEqual(before);
  });

  it('refuses research it cannot afford', () => {
    const { w, library } = base();
    w.sides.stock.fill(0);
    expect(checkResearch(w, 0, library, T('census'))).toBe('research.cannotAfford');
  });

  it('refunds a cancelled research, and when its Library is lost', () => {
    const { w, library } = base();
    const before = Array.from(w.sides.stock.subarray(0, RESOURCE_COUNT));
    submitCommand(w, 0, { kind: 'research', units: [], building: library, tech: T('census') });
    stepN(w, 50);
    submitCommand(w, 0, { kind: 'cancelResearch', units: [], building: library });
    stepN(w, 3);
    expect(activeResearch(w, 0)).toEqual([]);
    expect(Array.from(w.sides.stock.subarray(0, RESOURCE_COUNT))).toEqual(before);

    submitCommand(w, 0, { kind: 'research', units: [], building: library, tech: T('census') });
    stepN(w, 50);
    despawn(w, library);
    stepN(w, 1);
    expect(activeResearch(w, 0)).toEqual([]);
    expect(hasTech(w, 0, T('census'))).toBe(false);
    expect(Array.from(w.sides.stock.subarray(0, RESOURCE_COUNT))).toEqual(before);
  });

  it('applies limit effects: population, cities, farms and commerce', () => {
    const { w, library } = base();
    const pop = w.sides.popCap[0]!;
    research(w, library, T('census'));
    expect(w.sides.popCap[0]).toBe(pop + 10);
    const food = resourceIndex('food');
    research(w, library, T('irrigation'));
    expect(w.sides.commerce[food]).toBe(ECONOMY.commerceLimitPerMin.food + 100);
    w.sides.age[0] = 1;
    research(w, library, T('provinces'));
    expect(w.sides.cityLimit[0]).toBe(ECONOMY.startingCityLimit + 1);
  });

  it('extends borders with border-range research', () => {
    const { w, library } = base();
    const edge = 19 + 1 + 16 + 1; // one tile past the capital's border, east of its centre
    expect(w.territory[20 * 64 + edge]).not.toBe(0);
    research(w, library, T('land_survey'));
    expect(w.sides.borderBonus[0]).toBe(2);
    expect(w.territory[20 * 64 + edge]).toBe(0);
  });

  it('raises gathering rates by its bonus', () => {
    const { w, library, capital } = base();
    w.sides.smartCitizens[0] = 0;
    // Two farms, so the bonus is checked on more than one worker.
    const farms = [24, 28].map((x) => spawnBuilding(w, 0, FARM, x, 24, { complete: true, city: capital }));
    farms.forEach((farm, i) => {
      const unit = spawnUnit(w, { kind: unitKindIndex('citizen'), owner: 0, x: fxFromInt(23 + 4 * i), y: fxFromInt(27), speed: 8192 });
      submitCommand(w, 0, { kind: 'work', units: [unit], target: farm });
    });
    stepN(w, 200);
    const food = resourceIndex('food');
    const rate = 2 * BUILDING_KINDS[FARM]!.workers!.ratePerMin;
    expect(rawRates(w)[food]).toBe(rate);
    research(w, library, T('irrigation'));
    expect(rawRates(w)[food]).toBe(rate + Math.floor(rate / 10));
  });

  it('raises building hit points and keeps full buildings full', () => {
    const { w, library, capital } = base();
    w.sides.age[0] = 1;
    grant(w, 'writing');
    const cap = slotOf(capital);
    const full = maxHp(w, cap);
    w.cols.hp[slotOf(library)] = 100;
    research(w, library, T('mathematics'));
    expect(maxHp(w, cap)).toBe(full + Math.floor(full / 10));
    expect(w.cols.hp[cap]).toBe(maxHp(w, cap));
    expect(w.cols.hp[slotOf(library)]).toBe(100 + Math.floor(BUILDING_KINDS[LIBRARY]!.hp / 10));
  });

  it('sums unit stat modifiers by class, including "all"', () => {
    const { w } = base();
    grant(w, 'drill', 'tempered_steel', 'powder_drill');
    expect(unitStatBonus(w, 0, 'infantry', 'hp')).toBe(150);
    expect(unitStatBonus(w, 0, 'infantry', 'attack')).toBe(150);
    expect(unitStatBonus(w, 0, 'cavalry', 'hp')).toBe(50);
    expect(unitStatBonus(w, 1, 'infantry', 'hp')).toBe(0);
  });
});

describe('age advancement', () => {
  it('needs enough techs, across enough fields, with some from the previous age', () => {
    const { w } = base();
    expect(checkAdvance(w, 0)).toBe('age.needTechs');
    grant(w, 'drill', 'bowcraft');
    expect(checkAdvance(w, 0)).toBe('age.needFields'); // both military
    grant(w, 'census');
    expect(checkAdvance(w, 0)).toBe('ok');

    // Medieval needs 5 techs over 3 fields, one of them Classical.
    w.sides.age[0] = 1;
    grant(w, 'irrigation', 'writing');
    expect(checkAdvance(w, 0)).toBe('age.needPrevious');
    grant(w, 'provinces');
    expect(checkAdvance(w, 0)).toBe('ok');
  });

  it('charges the price, takes its time, then applies the age effects', () => {
    const { w } = base();
    grant(w, 'drill', 'census');
    const pop = w.sides.popCap[0]!;
    const commerce = w.sides.commerce[0]!;
    const food = resourceIndex('food');
    const before = w.sides.stock[food]!;
    submitCommand(w, 0, { kind: 'advanceAge', units: [] });
    stepN(w, 3);
    expect(w.sides.advancing[0]).toBe(1);
    expect(w.sides.stock[food]!).toBe(before - AGES[1]!.advance.cost.food! * MILLI);
    expect(checkAdvance(w, 0)).toBe('age.busy');
    stepN(w, AGES[1]!.advance.ticks);
    expect(ageOf(w, 0)).toBe(1);
    expect(w.sides.advancing[0]).toBe(0);
    expect(w.sides.popCap[0]).toBe(pop + 15);
    expect(w.sides.commerce[0]).toBe(commerce + 50);
  });

  it('refunds a cancelled advance', () => {
    const { w } = base();
    grant(w, 'drill', 'census');
    const before = Array.from(w.sides.stock.subarray(0, RESOURCE_COUNT));
    submitCommand(w, 0, { kind: 'advanceAge', units: [] });
    stepN(w, 20);
    submitCommand(w, 0, { kind: 'cancelAdvance', units: [] });
    stepN(w, 3);
    expect(w.sides.advancing[0]).toBe(0);
    expect(ageOf(w, 0)).toBe(0);
    expect(Array.from(w.sides.stock.subarray(0, RESOURCE_COUNT))).toEqual(before);
  });

  it('stops at the final age', () => {
    const { w } = base();
    w.sides.age[0] = AGES.length - 1;
    expect(checkAdvance(w, 0)).toBe('age.final');
  });

  it('can reach the final age through the whole tree', () => {
    const { w, library } = base();
    // Research in list order (prerequisites come first), advancing as soon as allowed.
    for (let t = 0; t < TECHS.length; t++) {
      while (checkResearch(w, 0, library, t) === 'research.age') {
        expect(checkAdvance(w, 0)).toBe('ok');
        submitCommand(w, 0, { kind: 'advanceAge', units: [] });
        stepN(w, AGES[ageOf(w, 0) + 1]!.advance.ticks + 3);
      }
      research(w, library, t);
      expect(hasTech(w, 0, t)).toBe(true);
    }
    expect(ageOf(w, 0)).toBe(AGES.length - 1);
    // Everything together gives exactly the most allowed: no research is paid for in vain (decision 0080).
    expect(w.sides.popCap[0]).toBe(ECONOMY.maxPopCap);
  });

  it('survives snapshot and restore mid-research and mid-advance', () => {
    const { w, library } = base();
    grant(w, 'drill', 'census');
    submitCommand(w, 0, { kind: 'research', units: [], building: library, tech: T('bowcraft') });
    submitCommand(w, 0, { kind: 'advanceAge', units: [] });
    stepN(w, 100);
    const copy = restoreWorld(snapshotWorld(w));
    expect(hashState(copy)).toBe(hashState(w));
    stepN(w, 700);
    stepN(copy, 700);
    expect(hashState(copy)).toBe(hashState(w));
    expect(hasTech(copy, 0, T('bowcraft'))).toBe(true);
    expect(ageOf(copy, 0)).toBe(1);
  });
});
