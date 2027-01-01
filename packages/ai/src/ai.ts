/**
 * The AI player: one code path, built from managers (economy, building and
 * expansion, research, military, stability and police, diplomacy).
 *
 * It plays only through the same commands as a human and reads only what its
 * side may know. Its small memory is not simulation state (replays do not run
 * the AI), so `saveMemory` and `loadMemory` carry it through a saved game.
 */
import { DIFFICULTIES, GREAT_WORK_KIND, STABILITY, type DifficultyId } from '@truce-or-war/content';
import type { Command } from '@truce-or-war/protocol';
import { C_COMPLETE, agePrice, atWar, buildingPrice, canAfford, capitalSlot, cappedRate, checkAdvance, checkPoliceUpgrade, citySlots, handleOf, rawRates, stationOf, stockOf, type World } from '@truce-or-war/sim';
import { buildManager } from './build.js';
import { diplomacyManager } from './diplomacy.js';
import type { AiOptions, Ctx, Memory } from './context.js';
import { giftManager, preparesStorm } from './city-states.js';
import { citizensManager, laborManager, scoutManager } from './economy.js';
import { countdowns, greatWorkReserve, readyForGreatWork, rivalWorkUnderWay } from './great-work.js';
import { guildManager } from './guild.js';
import { armyManager, intruder, trainManager } from './military.js';
import { clergyManager, trainClergy } from './clergy.js';
import { researchManager } from './research.js';
import { navalManager } from './naval.js';
import { upgradeManager } from './upgrades.js';

/** True when the side has, or is earning, everything its next age costs. */
function agePriceComesIn(w: World, p: number): boolean {
  const raw = rawRates(w);
  return agePrice(w.sides.age[p]! + 1).every((price, r) => stockOf(w.sides, p, r) >= price || cappedRate(w, raw, p, r) > 0);
}

export const DEFAULT_AI: AiOptions = {
  enemies: [0],
  warAtTick: 20 * 60 * 10,
  waveEveryTicks: 20 * 60 * 3,
  waveMin: 10,
  thinkEveryTicks: 20,
  scouts: 1,
  armyPeaceMilli: 200,
  armyWarMilli: 450,
  siegeFromAge: 1,
  siegeWorkshops: 1,
  siegeShareMilli: 160,
  tradeFromTicks: 4200,
  tradeGapTicks: 2400,
  stateFromTicks: 15600,
  stateFriends: 1,
};

/** Delay between one opponent's war declaration and the next one's. */
export const WAR_STAGGER_TICKS = 20 * 60 * 4;
/** The side prepares for war this long before its war time. */
const WAR_NOTICE_TICKS = 20 * 60 * 3;

/** Stability and police manager: a tier up for a city that is not Calm. */
function policeManager(c: Ctx): void {
  const { w, p, out } = c;
  for (const city of c.unsettled) {
    const station = stationOf(w, w.cols.city[city]!);
    if (station < 0) continue;
    const handle = handleOf(w.entities, station);
    if (checkPoliceUpgrade(w, p, handle) === 'ok') {
      out.push({ kind: 'upgradePolice', units: [], building: handle });
      return;
    }
  }
}

export class AiPlayer {
  private readonly memory: Memory = { lastWave: -1, siteSeen: new Map(), answerSeen: new Map(), offerRefusals: new Map(), offerHold: new Map(), rivalSites: new Map(), storms: new Map() };

  constructor(
    readonly player: number,
    readonly options: AiOptions = DEFAULT_AI,
  ) {}

  /** Commands for this tick (empty on most ticks). The caller submits them. */
  think(w: World): Command[] {
    const p = this.player;
    const { options, memory } = this;
    if ((w.tick + p * 5) % options.thinkEveryTicks !== 0) return [];
    const out: Command[] = [];
    // The AI assigns its own citizens.
    if (w.sides.smartCitizens[p] === 1) out.push({ kind: 'setSmartCitizens', units: [], enabled: false });
    const cities = citySlots(w, p);
    let warNow = false;
    for (let e = 0; e < w.playerCount; e++) warNow ||= atWar(w.sides, p, e);
    const base = { w, p, options, memory, out, used: new Set<number>() };
    if (cities.length === 0) {
      const lost: Ctx = { ...base, home: -1, cities, unsettled: [], warFooting: true, saving: false, reserve: null, rivalWork: false };
      diplomacyManager(lost);
      armyManager(lost);
      return out;
    }
    const capital = capitalSlot(w, p);
    const finished = cities.filter((s) => (w.cols.mask[s]! & C_COMPLETE) !== 0);
    const unsettled = finished.filter((s) => w.cols.stability[s]! < STABILITY.calmAt);
    // Someone counting down to victory, this side too, means a fight is coming (decision 0092).
    const home = capital >= 0 ? capital : cities[0]!;
    const warFooting = warNow || w.tick >= options.warAtTick - WAR_NOTICE_TICKS || countdowns(w).length > 0 || preparesStorm({ ...base, home });
    // Entering the next age comes first; a city in trouble or an invasion outranks saving for it.
    const rivalWork = rivalWorkUnderWay(w, p, memory);
    const ctxBase = { ...base, home, cities: finished, unsettled, warFooting, reserve: null, rivalWork };
    const advance = checkAdvance(w, p);
    if (advance === 'ok') out.push({ kind: 'advanceAge', units: [] });
    // Waiting for something that does not come in would be waiting for ever: the side builds on instead, a University first.
    // A city just taken is uneasy for some minutes whatever is done: that is no trouble, unless it revolts.
    const settling = (s: number): boolean => w.cols.conquest[s]! > 0 && w.cols.stability[s]! >= STABILITY.revoltBelow;
    const quiet = unsettled.every(settling) && intruder({ ...ctxBase, saving: false }) === null;
    const forAge = advance === 'age.cannotAfford' && agePriceComesIn(w, p) && quiet;
    // With the Culture and Faith gathered, the materials for a Great Work come before other plans (decision 0092).
    const forWork = quiet && !rivalWork && readyForGreatWork(w, p) && !canAfford(w.sides, p, buildingPrice(w, p, GREAT_WORK_KIND));
    const c: Ctx = { ...ctxBase, saving: forAge || forWork, reserve: forAge ? agePrice(w.sides.age[p]! + 1) : greatWorkReserve(w, p, rivalWork) };
    citizensManager(c);
    scoutManager(c);
    buildManager(c);
    laborManager(c);
    navalManager(c);
    guildManager(c);
    policeManager(c);
    researchManager(c);
    upgradeManager(c);
    trainManager(c, c.reserve);
    trainClergy(c, c.reserve);
    diplomacyManager(c);
    giftManager(c);
    armyManager(c);
    clergyManager(c);
    return out;
  }

  /** The AI's memory as integers, for a saved game. */
  saveMemory(): number[] {
    const { memory } = this;
    const maps = [memory.siteSeen, memory.answerSeen, memory.offerRefusals, memory.offerHold, memory.rivalSites, memory.storms];
    return [memory.lastWave, ...maps.flatMap((m) => [m.size, ...[...m].sort((a, b) => a[0] - b[0]).flat()])];
  }

  loadMemory(data: readonly number[]): void {
    const { memory } = this;
    memory.lastWave = data[0] ?? -1;
    let at = 1;
    for (const m of [memory.siteSeen, memory.answerSeen, memory.offerRefusals, memory.offerHold, memory.rivalSites, memory.storms]) {
      m.clear();
      const n = data[at++] ?? 0;
      for (let i = 0; i < n; i++, at += 2) m.set(data[at]!, data[at + 1]!);
    }
  }
}

/** The same AI at a difficulty: decision frequency, scouting, army size and trade offers change here (income is set in the match setup). */
export function withDifficulty(options: AiOptions, difficulty: DifficultyId): AiOptions {
  const d = DIFFICULTIES[difficulty];
  return {
    ...options, thinkEveryTicks: d.thinkEveryTicks, scouts: d.scouts, armyPeaceMilli: d.armyPeaceMilli, armyWarMilli: d.armyWarMilli,
    siegeFromAge: d.siegeFromAge, siegeWorkshops: d.siegeWorkshops, siegeShareMilli: d.siegeShareMilli,
    tradeFromTicks: d.tradeFromTicks, tradeGapTicks: d.tradeGapTicks,
    stateFromTicks: d.stateFromTicks, stateFriends: d.stateFriends,
  };
}

/**
 * The match's opponents: each one is at odds with every other side (not
 * three against the player), and they go to war one after another, in the
 * given order, `WAR_STAGGER_TICKS` apart from `options.warAtTick`.
 */
export function createOpponents(sides: readonly number[], playerCount: number, options: AiOptions = DEFAULT_AI, difficulty: DifficultyId = 'normal', teams?: readonly number[]): AiPlayer[] {
  const teammates = (p: number, q: number): boolean => teams !== undefined && teams[p] !== undefined && teams[p] === teams[q];
  return sides.map(
    (p, k) =>
      new AiPlayer(p, {
        ...withDifficulty(options, difficulty),
        warAtTick: options.warAtTick + k * WAR_STAGGER_TICKS,
        enemies: Array.from({ length: playerCount }, (_, q) => q).filter((q) => q !== p && !teammates(p, q)),
      }),
  );
}
