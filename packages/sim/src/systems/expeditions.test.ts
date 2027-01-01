import { describe, expect, it } from 'vitest';
import { AGES, EXPEDITIONS, EXPEDITION_GOALS, EXPEDITION_SOLDIER, GUILD_KIND, RESOURCES, RESOURCE_COUNT, expeditionHaul } from '@truce-or-war/content';
import { buildingKindIndex, removeBuilding, spawnBuilding } from '../buildings/buildings.js';
import { checkPlacement } from '../buildings/placement.js';
import { submitCommand } from '../commands.js';
import { buildDigest } from '../digest.js';
import { C_CAPITAL, C_UNIT } from '../ecs/columns.js';
import { slotOf } from '../ecs/entities.js';
import { MILLI, stockOf } from '../sides.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { stepN } from '../step.js';
import { createWorld, type World } from '../world.js';
import { captureCity } from './capture.js';
import { checkExpedition, expeditionWealth, sendExpedition } from './expeditions.js';
import { popCap, popUsed } from './production.js';
import { recomputeTerritory } from './territory.js';

const CITY = buildingKindIndex('city_center');
const LAST = AGES.length - 1;
const WEALTH = RESOURCES.indexOf('wealth');
const [KNOWLEDGE, SOLDIERS, MATERIALS] = EXPEDITION_GOALS.map((_, i) => i) as [number, number, number];
const [SHORT, LONG] = [0, 1];
const trip = (i: number) => EXPEDITIONS.trips[i]!;

/** Side 0 in the last age with two cities, each with a Guild. */
function home(seed = 1): { w: World; city: number; guild: number; second: number } {
  const w = createWorld({ seed, map: { width: 96, height: 96 }, playerCount: 2 });
  const city = spawnBuilding(w, 0, CITY, 10, 10, { complete: true });
  w.cols.mask[slotOf(city)] = w.cols.mask[slotOf(city)]! | C_CAPITAL;
  const guild = spawnBuilding(w, 0, GUILD_KIND, 16, 10, { complete: true, city });
  const other = spawnBuilding(w, 0, CITY, 50, 10, { complete: true });
  const second = spawnBuilding(w, 0, GUILD_KIND, 56, 10, { complete: true, city: other });
  recomputeTerritory(w);
  w.sides.age[0] = LAST;
  w.sides.popCap[0] = 50;
  for (let r = 0; r < RESOURCE_COUNT; r++) w.sides.stock[r] = 1000 * MILLI;
  for (const h of [city, other]) w.cols.stability[slotOf(h)] = 100;
  return { w, city, guild, second };
}

const soldiers = (w: World, player = 0): number => {
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === player && w.cols.kind[s] === EXPEDITION_SOLDIER) n++;
  return n;
};
const stock = (w: World): number[] => RESOURCES.map((_, r) => stockOf(w.sides, 0, r));
const send = (w: World, building: number, goal: number, t: number): void => void submitCommand(w, 0, { kind: 'sendExpedition', units: [], building, goal, trip: t });

describe("the Explorers' Guild (decision 0086)", () => {
  it('opens in the Age of Discovery, one per city', () => {
    const { w } = home();
    w.sides.age[0] = LAST - 1;
    expect(checkPlacement(w, 0, GUILD_KIND, 10, 17).code).toBe('place.age');
    w.sides.age[0] = LAST;
    expect(checkPlacement(w, 0, GUILD_KIND, 10, 17).code).toBe('place.perCityLimit');
  });

  it('takes Wealth alone, and brings the goods home when the time is up, not before', () => {
    for (const goal of [KNOWLEDGE, MATERIALS]) {
      const { w, guild } = home();
      const before = stock(w);
      // What the side earns in the same time without the expedition.
      const plain = home().w;
      send(w, guild, goal, SHORT);
      stepN(w, 5);
      stepN(plain, 5);
      stock(w).forEach((v, r) => expect(v).toBe(stock(plain)[r]! - (r === WEALTH ? trip(SHORT).wealth : 0)));
      expect(before[WEALTH]).toBe(1000);
      const left = w.cols.partyTimer[slotOf(guild)]!;
      stepN(w, left - 1);
      stepN(plain, left - 1);
      expect(w.sides.partySeq[0]).toBe(0);
      stepN(w, 1);
      stepN(plain, 1);
      const haul = expeditionHaul(goal, SHORT);
      stock(w).forEach((v, r) => expect(v, RESOURCES[r]).toBe(stock(plain)[r]! + (haul[RESOURCES[r]!] ?? 0) - (r === WEALTH ? trip(SHORT).wealth : 0)));
      expect(w.sides.partySeq[0]).toBe(1);
      expect(checkExpedition(w, 0, guild, goal, SHORT)).toBe('ok');
    }
  });

  it('brings soldiers home on foot, their places in the population kept from the start', () => {
    const { w, guild } = home();
    const used = popUsed(w, 0);
    send(w, guild, SOLDIERS, SHORT);
    stepN(w, 5);
    expect(popUsed(w, 0)).toBe(used + trip(SHORT).soldiers);
    expect(soldiers(w)).toBe(0);
    stepN(w, trip(SHORT).ticks);
    expect(soldiers(w)).toBe(trip(SHORT).soldiers);
    expect(popUsed(w, 0)).toBe(used + trip(SHORT).soldiers);
    // No room, no soldiers; goods still go.
    w.sides.popCap[0] = popUsed(w, 0) + 1;
    expect(popCap(w, 0)).toBeLessThan(popUsed(w, 0) + trip(SHORT).soldiers);
    expect(checkExpedition(w, 0, guild, SOLDIERS, SHORT)).toBe('expedition.popCap');
    expect(checkExpedition(w, 0, guild, KNOWLEDGE, SHORT)).toBe('ok');
  });

  it('sends one party per Guild, and each one away makes the next dearer', () => {
    const { w, guild, second } = home();
    expect(expeditionWealth(w, 0, LONG)).toBe(trip(LONG).wealth);
    sendExpedition(w, 0, guild, KNOWLEDGE, LONG);
    expect(checkExpedition(w, 0, guild, KNOWLEDGE, SHORT)).toBe('expedition.away');
    expect(checkExpedition(w, 0, second, KNOWLEDGE, SHORT)).toBe('ok');
    expect(expeditionWealth(w, 0, LONG)).toBe(Math.floor((trip(LONG).wealth * (1000 + EXPEDITIONS.awayMilli)) / 1000));
  });

  it('refuses what cannot be: a stranger, another building, no Wealth, a city still settling, too early an age, nonsense', () => {
    const { w, city, guild } = home();
    expect(checkExpedition(w, 1, guild, KNOWLEDGE, SHORT)).toBe('expedition.notGuild');
    expect(checkExpedition(w, 0, city, KNOWLEDGE, SHORT)).toBe('expedition.notGuild');
    for (const [g, t] of [[9, 0], [0, 9], [-1, 0], [0, -1]] as const) expect(checkExpedition(w, 0, guild, g, t)).toBe('expedition.notGuild');
    w.sides.age[0] = LAST - 1;
    expect(checkExpedition(w, 0, guild, KNOWLEDGE, SHORT)).toBe('expedition.age');
    w.sides.age[0] = LAST;
    w.cols.assimilate[slotOf(city)] = 100;
    expect(checkExpedition(w, 0, guild, KNOWLEDGE, SHORT)).toBe('expedition.settling');
    w.cols.assimilate[slotOf(city)] = 0;
    w.sides.stock[WEALTH] = (trip(SHORT).wealth - 1) * MILLI;
    expect(checkExpedition(w, 0, guild, KNOWLEDGE, SHORT)).toBe('expedition.cannotAfford');
  });

  it('the short trip always comes home; the long one is lost about as often as it says', () => {
    const runs = 400;
    const lost = [0, 0];
    for (const t of [SHORT, LONG]) {
      const { w, guild } = home(7);
      const s = slotOf(guild);
      for (let i = 0; i < runs; i++) {
        w.sides.stock[WEALTH] = 1000 * MILLI;
        sendExpedition(w, 0, guild, KNOWLEDGE, t);
        const seq = w.sides.partySeq[0]!;
        w.cols.partyTimer[s] = 1;
        stepN(w, 1);
        expect(w.sides.partySeq[0]).toBe(seq + 1);
        lost[t]! += w.sides.partyLost[0]!;
      }
    }
    expect(lost[SHORT]).toBe(0);
    const share = (lost[LONG]! * 1000) / runs;
    expect(share).toBeGreaterThan(trip(LONG).lostMilli - 60);
    expect(share).toBeLessThan(trip(LONG).lostMilli + 60);
  });

  it('a Guild that falls or changes hands loses its party', () => {
    const a = home();
    sendExpedition(a.w, 0, a.guild, SOLDIERS, SHORT);
    captureCity(a.w, slotOf(a.city), 1);
    expect(a.w.cols.owner[slotOf(a.guild)]).toBe(1);
    stepN(a.w, trip(SHORT).ticks + 5);
    expect(soldiers(a.w, 0) + soldiers(a.w, 1)).toBe(0);
    const b = home();
    const used = popUsed(b.w, 0);
    sendExpedition(b.w, 0, b.guild, SOLDIERS, SHORT);
    removeBuilding(b.w, b.guild);
    expect(popUsed(b.w, 0)).toBe(used);
    stepN(b.w, trip(SHORT).ticks + 5);
    expect(soldiers(b.w)).toBe(0);
  });

  it('tells the player what is away, what each choice costs and how the last one ended', () => {
    const { w, guild } = home();
    sendExpedition(w, 0, guild, MATERIALS, SHORT);
    let d = buildDigest(w, 0, guild);
    expect(d.inspected!.guild).toMatchObject({ goal: MATERIALS, trip: SHORT, secondsLeft: 60, away: 0 });
    // The price it will ask once this party is home, not a dearer one for its own absence.
    expect(d.inspected!.guild!.options.map((o) => o.wealth)).toEqual(EXPEDITION_GOALS.flatMap(() => EXPEDITIONS.trips.map((x) => x.wealth)));
    expect(d.inspected!.guild!.options).toHaveLength(EXPEDITION_GOALS.length * EXPEDITIONS.trips.length);
    expect(d.expedition.seq).toBe(0);
    stepN(w, trip(SHORT).ticks);
    d = buildDigest(w, 0, guild);
    expect(d.inspected!.guild!.goal).toBe(-1);
    expect(d.expedition).toEqual({ seq: 1, goal: MATERIALS, trip: SHORT, lost: false, tileX: 17, tileY: 11 });
    // Another side learns nothing of it.
    expect(buildDigest(w, 1, guild).inspected!.guild).toBeNull();
  });

  it('is part of a saved match: a party on the road comes home after loading', () => {
    const { w, guild } = home();
    send(w, guild, KNOWLEDGE, LONG);
    stepN(w, 100);
    const copy = restoreWorld(snapshotWorld(w));
    expect(hashState(copy)).toBe(hashState(w));
    stepN(w, trip(LONG).ticks);
    stepN(copy, trip(LONG).ticks);
    expect(copy.sides.partySeq[0]).toBe(1);
    expect(hashState(copy)).toBe(hashState(w));
  });
});
