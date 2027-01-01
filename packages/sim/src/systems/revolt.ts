/**
 * Revolt. A city below the revolt threshold is in Revolt: rebels appear in
 * waves and march on the city centre. They belong to the rebel side, which
 * is hostile to everyone and has no diplomacy. A revolt ends when stability
 * recovers; left unresolved for long enough, the city becomes independent
 * (owned by the rebel side) and can be retaken like any enemy city. A taken
 * city-state is its own master again instead (decision 0093).
 * Runs once per second, after stability.
 */
import { REVOLT, STABILITY, UNIT_KINDS, unitKindIndex } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { C_COMPLETE, C_UNIT } from '../ecs/columns.js';
import { rngRange } from '../math/rng.js';
import { FX_SHIFT } from '../math/fixed.js';
import { spiralPassable, tileCenter } from '../nav/grid.js';
import { isCityCentre } from '../buildings/cities.js';
import { unitSpeed } from '../units/stats.js';
import { isStateSide, rebelSide, spawnUnit, type World } from '../world.js';
import { slotOf } from '../ecs/entities.js';
import { captureCity } from './capture.js';
import { commandMove } from './combat.js';

const REBEL = unitKindIndex('rebel');
if (REBEL < 0 || UNIT_KINDS[REBEL]!.role !== 'military') throw new Error('content: the rebel unit must exist and be military');

/** Rebels from this city still alive. */
export function rebelsOf(w: World, cityHandle: number): number {
  const c = w.cols;
  const rebels = rebelSide(w);
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (c.mask[s]! & C_UNIT) !== 0 && c.owner[s] === rebels && c.city[s] === cityHandle) n++;
  }
  return n;
}

/** Spawns one wave around the city, up to the per-city cap, marching on the city centre. */
function spawnWave(w: World, city: number): void {
  const c = w.cols;
  const handle = c.city[city]!;
  const rebels = rebelSide(w);
  const room = REVOLT.maxRebelsPerCity - rebelsOf(w, handle);
  const count = Math.min(room, REVOLT.rebelsPerWave + w.sides.age[c.owner[city]!]! * REVOLT.rebelsPerAge);
  const cx = c.posX[city]! >> FX_SHIFT;
  const cy = c.posY[city]! >> FX_SHIFT;
  const spawned: number[] = [];
  for (let i = 0; i < count; i++) {
    const r = REVOLT.spawnRadiusTiles;
    const spot = spiralPassable(w.nav.grid, cx + rngRange(w.rng, 'stability', -r, r), cy + rngRange(w.rng, 'stability', -r, r), 1, 8)[0];
    if (spot === undefined) continue;
    const x = spot % w.map.width;
    const h = spawnUnit(w, { kind: REBEL, owner: rebels, x: tileCenter(x), y: tileCenter((spot - x) / w.map.width), speed: unitSpeed(w, rebels, REBEL) });
    if (h === 0) continue;
    c.city[slotOf(h)] = handle;
    spawned.push(slotOf(h));
  }
  if (spawned.length > 0) commandMove(w, spawned, c.posX[city]!, c.posY[city]!, true, false);
}

export function revoltSystem(w: World): void {
  if (w.tick % TICK_RATE !== 0) return;
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isCityCentre(w, s) || (c.mask[s]! & C_COMPLETE) === 0 || c.owner[s]! >= w.playerCount) continue;
    if (c.stability[s]! >= STABILITY.revoltBelow) {
      c.revolt[s] = 0;
      continue;
    }
    if (c.revolt[s]! % REVOLT.waveTicks === 0) spawnWave(w, s);
    c.revolt[s] = Math.min(0xffff, c.revolt[s]! + TICK_RATE);
    if (c.revolt[s]! >= REVOLT.loseAfterTicks) {
      c.revolt[s] = 0;
      const founder = c.origOwner[s]!;
      captureCity(w, s, isStateSide(w, founder) ? founder : rebelSide(w));
    }
  }
}
