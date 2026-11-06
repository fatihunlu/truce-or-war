/**
 * Match setup helpers shared by the Worker, the headless runner and tests.
 */
import { UNIT_KINDS } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { fxFromInt, fxFromRatio, type Fx } from './math/fixed.js';
import { rngInt, rngRange } from './math/rng.js';
import { passable } from './nav/grid.js';
import { spawnUnit, type World } from './world.js';

/** Speed of a unit kind in Q16.16 tiles per tick. */
export function kindSpeed(kind: number): Fx {
  const k = UNIT_KINDS[kind];
  return k ? fxFromRatio(k.speedMilli, 1000 * TICK_RATE) : 0;
}

/**
 * Spawns `perSide` units of mixed kinds on open tiles around each side's
 * start. Uses the `spawn` stream, so it is part of the deterministic setup.
 * Returns handles per side.
 */
export function spawnStartingUnits(w: World, perSide: number, radius = 14): number[][] {
  const out: number[][] = [];
  for (let p = 0; p < w.playerCount; p++) {
    const s = w.terrain.starts[p] ?? { x: Math.trunc(w.map.width / 2), y: Math.trunc(w.map.height / 2) };
    const handles: number[] = [];
    for (let i = 0; i < perSide; i++) {
      let x = s.x;
      let y = s.y;
      for (let tries = 0; tries < 64; tries++) {
        x = s.x + rngRange(w.rng, 'spawn', -radius, radius);
        y = s.y + rngRange(w.rng, 'spawn', -radius, radius);
        if (passable(w.nav.grid, x, y)) break;
      }
      const kind = rngInt(w.rng, 'spawn', UNIT_KINDS.length);
      // Spread within the tile so units do not start stacked.
      const ox = rngInt(w.rng, 'spawn', 0x10000);
      const oy = rngInt(w.rng, 'spawn', 0x10000);
      const h = spawnUnit(w, { kind, owner: p, x: fxFromInt(x) + ox, y: fxFromInt(y) + oy, speed: kindSpeed(kind) });
      if (h !== 0) handles.push(h);
    }
    out.push(handles);
  }
  return out;
}
