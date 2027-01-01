/**
 * Victory (decisions 0088, 0092). Checked once per second; the first
 * condition met ends the match. When a match has ended, step() stops running
 * systems and commands.
 *
 * - Conquest: hold a capital founded by another side for capitalHoldTicks. A
 *   teammate's capital, freed from the enemy, does not count.
 * - Culture: keep a finished Great Work standing for greatWorkHoldTicks.
 * - Score: when the time limit is reached, the highest score wins (ties go
 *   to the lower side index). A team's scores are added up.
 *
 * Conquest and Culture count only where the match plays with them. A side's
 * victory is its whole team's.
 *
 * Order within one check: capitals by slot, Great Works by slot, then the time limit, so
 * simultaneous wins resolve deterministically.
 */
import { AGES, RESOURCES, RESOURCE_COUNT, TILE, VICTORY, VICTORY_REASONS, type VictoryReason } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { C_CAPITAL, C_COMPLETE } from '../ecs/columns.js';
import { isCityCentre } from '../buildings/cities.js';
import { MILLI } from '../sides.js';
import type { World } from '../world.js';
import { sameTeam } from './diplomacy.js';
import { territoryCounts } from './territory.js';

const CULTURE = RESOURCES.indexOf('culture');
const landTiles = new WeakMap<World, number>();

/** Tiles a side's share of the land is counted against: everything but lakes. */
export function landTileCount(w: World): number {
  let n = landTiles.get(w);
  if (n === undefined) {
    n = 0;
    for (const t of w.terrain.tiles) if (t !== TILE.lake) n++;
    landTiles.set(w, n);
  }
  return n;
}

export interface Score {
  readonly economy: number;
  readonly culture: number;
  readonly territory: number;
  readonly military: number;
  readonly age: number;
  readonly total: number;
}

export function scoreOf(w: World, player: number, tiles = territoryCounts(w)[player] ?? 0): Score {
  const s = VICTORY.score;
  const sides = w.sides;
  let gathered = 0;
  for (let r = 0; r < RESOURCE_COUNT; r++) if (r !== CULTURE) gathered += Math.floor(sides.earned[player * RESOURCE_COUNT + r]! / MILLI);
  const economy = Math.floor(gathered / s.gatheredPerPoint);
  const culture = Math.floor(Math.floor(sides.earned[player * RESOURCE_COUNT + CULTURE]! / MILLI) / s.culturePerPoint);
  const territory = Math.floor(tiles / s.tilesPerPoint);
  const military = Math.floor(sides.killValue[player]! / s.killValuePerPoint);
  const age = Math.min(sides.age[player]!, AGES.length - 1) * s.agePoints;
  return { economy, culture, territory, military, age, total: economy + culture + territory + military + age };
}

const BY_TEAMMATE = VICTORY_REASONS.indexOf('team');

/** The side that won, or -1 while the match goes on. Its teammates win with it (`hasWon`). */
export function matchWinner(w: World): number {
  for (let p = 0; p < w.playerCount; p++) if (w.sides.victory[p] !== 0 && w.sides.victory[p] !== BY_TEAMMATE) return p;
  return -1;
}

/** Whether a side is among the winners: by its own doing or a teammate's. */
export function hasWon(w: World, player: number): boolean {
  return w.sides.victory[player] !== 0;
}

/** The capital at `slot` is in the hands of a side it counts as a conquest for: not its founder, nor the founder's teammate. */
export function isConquest(w: World, slot: number): boolean {
  const { owner, origOwner } = w.cols;
  // An independent city is no one's conquest: only a side can hold a capital.
  return owner[slot] !== origOwner[slot] && owner[slot]! < w.playerCount && !sameTeam(w, owner[slot]!, origOwner[slot]!);
}

export function victoryReason(w: World, player: number): VictoryReason {
  return VICTORY_REASONS[w.sides.victory[player]!] ?? 'none';
}

function win(w: World, player: number, reason: VictoryReason): void {
  for (let p = 0; p < w.playerCount; p++) if (sameTeam(w, p, player)) w.sides.victory[p] = BY_TEAMMATE;
  w.sides.victory[player] = VICTORY_REASONS.indexOf(reason);
}

/** Time is up: the best score wins, a team's scores added up. The match is won by the best side of that team. */
function byScore(w: World): number {
  const counts = territoryCounts(w);
  const own = Array.from({ length: w.playerCount }, (_, p) => scoreOf(w, p, counts[p]).total);
  const together = own.map((score, p) => own.reduce((sum, other, q) => (sameTeam(w, p, q) ? sum + other : sum), score));
  let best = 0;
  for (let p = 1; p < w.playerCount; p++) {
    if (together[p]! > together[best]! || (sameTeam(w, p, best) && own[p]! > own[best]!)) best = p;
  }
  return best;
}

export function victorySystem(w: World): void {
  if (w.tick % TICK_RATE !== 0 || matchWinner(w) >= 0) return;
  const c = w.cols;
  const conquest = w.victories.includes('conquest');

  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isCityCentre(w, s) || (c.mask[s]! & (C_CAPITAL | C_COMPLETE)) !== (C_CAPITAL | C_COMPLETE)) continue;
    if (!conquest || !isConquest(w, s)) {
      c.holdTicks[s] = 0;
      continue;
    }
    c.holdTicks[s] = Math.min(0xffff, c.holdTicks[s]! + TICK_RATE);
    if (c.holdTicks[s]! >= VICTORY.capitalHoldTicks) {
      win(w, c.owner[s]!, 'capital');
      return;
    }
  }

  if (w.victories.includes('culture')) {
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] !== 1 || c.greatWork[s] === 0 || (c.mask[s]! & C_COMPLETE) === 0) continue;
      c.holdTicks[s] = Math.min(0xffff, c.holdTicks[s]! + TICK_RATE);
      if (c.holdTicks[s]! >= VICTORY.greatWorkHoldTicks) {
        win(w, c.owner[s]!, 'culture');
        return;
      }
    }
  }

  if (w.tick >= VICTORY.timeLimitTicks) win(w, byScore(w), 'score');
}
