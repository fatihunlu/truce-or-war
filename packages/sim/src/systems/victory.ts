/**
 * Victory: capital, territory and score (all on by default). Checked once
 * per second; the first condition met ends the match. When a match has
 * ended, step() stops running systems and commands.
 *
 * - Capital: hold a capital founded by another side for capitalHoldTicks.
 * - Territory: own at least territoryShareMilli of the land tiles (lakes
 *   excluded) for territoryHoldTicks without a break.
 * - Score: when the time limit is reached, the highest score wins (ties go
 *   to the lower side index).
 *
 * Order within one check: capitals by slot, then territory by side, then
 * the time limit, so simultaneous wins resolve deterministically.
 */
import { AGES, RESOURCES, RESOURCE_COUNT, TILE, VICTORY, VICTORY_REASONS, type VictoryReason } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { C_CAPITAL, C_COMPLETE } from '../ecs/columns.js';
import { isCityCentre } from '../buildings/cities.js';
import { MILLI } from '../sides.js';
import type { World } from '../world.js';
import { territoryCounts } from './territory.js';

const CULTURE = RESOURCES.indexOf('culture');
const landTiles = new WeakMap<World, number>();

/** Tiles that count for territory victory: everything but lakes. */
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

/** The winning side, or -1 while the match goes on. */
export function matchWinner(w: World): number {
  for (let p = 0; p < w.playerCount; p++) if (w.sides.victory[p] !== 0) return p;
  return -1;
}

export function victoryReason(w: World, player: number): VictoryReason {
  return VICTORY_REASONS[w.sides.victory[player]!] ?? 'none';
}

function win(w: World, player: number, reason: VictoryReason): void {
  w.sides.victory[player] = VICTORY_REASONS.indexOf(reason);
}

export function victorySystem(w: World): void {
  if (w.tick % TICK_RATE !== 0 || matchWinner(w) >= 0) return;
  const c = w.cols;

  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isCityCentre(w, s) || (c.mask[s]! & (C_CAPITAL | C_COMPLETE)) !== (C_CAPITAL | C_COMPLETE)) continue;
    // An independent city is no one's conquest: only a side can hold a capital.
    if (c.owner[s] === c.origOwner[s] || c.owner[s]! >= w.playerCount) {
      c.holdTicks[s] = 0;
      continue;
    }
    c.holdTicks[s] = Math.min(0xffff, c.holdTicks[s]! + TICK_RATE);
    if (c.holdTicks[s]! >= VICTORY.capitalHoldTicks) {
      win(w, c.owner[s]!, 'capital');
      return;
    }
  }

  const counts = territoryCounts(w);
  const land = landTileCount(w);
  for (let p = 0; p < w.playerCount; p++) {
    if (counts[p]! * 1000 >= VICTORY.territoryShareMilli * land) {
      w.sides.territoryHold[p] = Math.min(0xffff, w.sides.territoryHold[p]! + TICK_RATE);
      if (w.sides.territoryHold[p]! >= VICTORY.territoryHoldTicks) {
        win(w, p, 'territory');
        return;
      }
    } else w.sides.territoryHold[p] = 0;
  }

  if (w.tick >= VICTORY.timeLimitTicks) {
    let best = 0;
    let bestScore = -1;
    for (let p = 0; p < w.playerCount; p++) {
      const total = scoreOf(w, p, counts[p]).total;
      if (total > bestScore) {
        best = p;
        bestScore = total;
      }
    }
    win(w, best, 'score');
  }
}
