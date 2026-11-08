/**
 * Match setup helpers shared by the Worker, the headless runner and tests.
 */
import { BUILDING_KINDS, ECONOMY, UNIT_KINDS, unitKindIndex } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { fxFromInt, fxFromRatio, type Fx } from './math/fixed.js';
import { rngInt, rngRange } from './math/rng.js';
import { passable, spiralPassable, tileCenter } from './nav/grid.js';
import { spawnBuilding } from './buildings/buildings.js';
import { C_CAPITAL } from './ecs/columns.js';
import { slotOf } from './ecs/entities.js';
import { recomputeTerritory } from './systems/territory.js';
import { spawnUnit, type World } from './world.js';
import { commandExplore } from './systems/combat.js';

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

const CITY_CENTRE = BUILDING_KINDS.findIndex((b) => b.category === 'city');

/**
 * Standard start: a finished capital centred on each side's start tile,
 * territory claimed, and the configured starting units around it.
 * Returns the starting unit handles per side.
 */
export function setupBases(w: World): number[][] {
  const size = BUILDING_KINDS[CITY_CENTRE]!.size;
  const out: number[][] = [];
  for (let p = 0; p < w.playerCount; p++) {
    const s = w.terrain.starts[p];
    if (!s) {
      out.push([]);
      continue;
    }
    const half = Math.floor(size / 2);
    const h = spawnBuilding(w, p, CITY_CENTRE, s.x - half, s.y - half, { complete: true });
    if (h !== 0) w.cols.mask[slotOf(h)] = w.cols.mask[slotOf(h)]! | C_CAPITAL;
  }
  recomputeTerritory(w);

  for (let p = 0; p < w.playerCount; p++) {
    const s = w.terrain.starts[p];
    const handles: number[] = [];
    if (s) {
      const kinds = Object.entries(ECONOMY.startingUnits).flatMap(([id, n]) => new Array<number>(n).fill(unitKindIndex(id)));
      // Open tiles nearest the capital, skipping its own footprint (blocked).
      const spots = spiralPassable(w.nav.grid, s.x, s.y + 3, kinds.length, 12);
      kinds.forEach((kind, i) => {
        const t = spots[i % Math.max(1, spots.length)];
        if (t === undefined) return;
        const x = t % w.map.width;
        const y = (t - x) / w.map.width;
        const h = spawnUnit(w, { kind, owner: p, x: tileCenter(x), y: tileCenter(y), speed: kindSpeed(kind) });
        if (h === 0) return;
        handles.push(h);
        if (UNIT_KINDS[kind]!.role === 'scout') commandExplore(w, slotOf(h));
      });
    }
    out.push(handles);
  }
  return out;
}
