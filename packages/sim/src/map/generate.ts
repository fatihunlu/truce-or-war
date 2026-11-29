/**
 * Seeded land-map generation, integer math only.
 *
 * 1. Elevation and moisture from multi-octave value noise on a hash lattice.
 * 2. Tiles by threshold: lake < low elevation, hills and impassable mountains
 *    at high elevation, forest where moist; natural mine sites on hills.
 * 3. Start areas near the quadrant centres: a clearing of open ground, then
 *    forest and mine sites within the resource radius normalised to the same
 *    targets for every side, so fairness holds by construction.
 * 4. Corridors are carved if a start cannot reach the others.
 * 5. validateMap() re-checks everything; a failing attempt is regenerated
 *    from the next value of the map stream.
 */
import { CRAG, TILE, TILE_MINE_SITE, TILE_TYPE_MASK, cragDirection, inCragCore, type MapGenConfig } from '@truce-or-war/content';
import { rngRange, rngU32, type Rng } from '../math/rng.js';
import { ANGLE_FULL, fxCos, fxSin } from '../math/trig.js';
import { FX_SHIFT } from '../math/fixed.js';
import { floodPassable, forEachInRadius, inBounds, type Terrain, type TilePos } from './terrain.js';
import { validateMap, type MapReport } from './validate.js';

export interface GeneratedMap {
  readonly terrain: Terrain;
  readonly report: MapReport;
  /** 1-based attempt that produced the map. */
  readonly attempt: number;
}

/* -------------------------------- noise --------------------------------- */

function lattice(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iy, 0x165667b1) ^ seed;
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h & 0xffff;
}

const FRAC = 1024;

/** Smoothstep on [0, FRAC]. f^2 * (3 * FRAC - 2f) < 2^32, well within exact range. */
function smooth(f: number): number {
  return Math.floor((f * f * (3 * FRAC - 2 * f)) / (FRAC * FRAC));
}

function lerp(a: number, b: number, s: number): number {
  return a + Math.floor(((b - a) * s) / FRAC);
}

function valueNoise(x: number, y: number, cell: number, seed: number): number {
  const ix = Math.floor(x / cell);
  const iy = Math.floor(y / cell);
  const sx = smooth(Math.floor(((x - ix * cell) * FRAC) / cell));
  const sy = smooth(Math.floor(((y - iy * cell) * FRAC) / cell));
  const top = lerp(lattice(ix, iy, seed), lattice(ix + 1, iy, seed), sx);
  const bottom = lerp(lattice(ix, iy + 1, seed), lattice(ix + 1, iy + 1, seed), sx);
  return lerp(top, bottom, sy);
}

/** Weighted octave sum normalised to 0..65535. */
function fractal(cfg: MapGenConfig, seed: number): Uint16Array {
  const out = new Uint16Array(cfg.width * cfg.height);
  let total = 0;
  for (const w of cfg.noiseWeights) total += w;
  for (let y = 0; y < cfg.height; y++) {
    for (let x = 0; x < cfg.width; x++) {
      let sum = 0;
      cfg.noiseCells.forEach((cell, o) => {
        sum += valueNoise(x, y, cell, (seed + Math.imul(o + 1, 0x9e3779b9)) | 0) * cfg.noiseWeights[o]!;
      });
      out[y * cfg.width + x] = Math.floor(sum / total);
    }
  }
  return out;
}

/* ------------------------------ generation ------------------------------ */

function baseTiles(cfg: MapGenConfig, seed: number): Uint8Array {
  const elev = fractal(cfg, seed);
  const moist = fractal(cfg, seed ^ 0x6d6f6973);
  const tiles = new Uint8Array(cfg.width * cfg.height);
  for (let i = 0; i < tiles.length; i++) {
    const e = elev[i]!;
    if (e < cfg.lakeBelow) tiles[i] = TILE.lake;
    else if (e > cfg.mountainAbove) tiles[i] = TILE.mountain;
    else if (e > cfg.hillsAbove) tiles[i] = TILE.hills;
    else if (moist[i]! > cfg.forestMoistureAbove) tiles[i] = TILE.forest;
    else tiles[i] = TILE.open;
  }
  return tiles;
}

function hasMineWithin(t: Terrain, x: number, y: number, r: number): boolean {
  let found = false;
  forEachInRadius(t, x, y, r, (i) => {
    if ((t.tiles[i]! & TILE_MINE_SITE) !== 0) found = true;
  });
  return found;
}

function placeNaturalMines(t: Terrain, cfg: MapGenConfig, seed: number): void {
  for (let y = 0; y < t.height; y++) {
    for (let x = 0; x < t.width; x++) {
      const i = y * t.width + x;
      if ((t.tiles[i]! & TILE_TYPE_MASK) !== TILE.hills) continue;
      if (lattice(x, y, seed ^ 0x6d696e65) % cfg.naturalMineEvery !== 0) continue;
      if (!hasMineWithin(t, x, y, cfg.mineSpacing)) t.tiles[i] = t.tiles[i]! | TILE_MINE_SITE;
    }
  }
}

function pickStarts(cfg: MapGenConfig, rng: Rng): TilePos[] {
  const starts: TilePos[] = [];
  for (let i = 0; i < cfg.starts; i++) {
    const qx = i % 2 === 0 ? 1 : 3;
    const qy = i < 2 ? 1 : 3;
    starts.push({
      x: Math.trunc((cfg.width * qx) / 4) + rngRange(rng, 'map', -cfg.startJitter, cfg.startJitter),
      y: Math.trunc((cfg.height * qy) / 4) + rngRange(rng, 'map', -cfg.startJitter, cfg.startJitter),
    });
  }
  return starts;
}

/** A point at a random angle and ring distance from (cx, cy). */
function ringPoint(rng: Rng, cx: number, cy: number, rMin: number, rMax: number): TilePos {
  const a = rngRange(rng, 'map', 0, ANGLE_FULL - 1);
  const d = rngRange(rng, 'map', rMin, rMax);
  return { x: cx + ((fxCos(a) * d) >> FX_SHIFT), y: cy + ((fxSin(a) * d) >> FX_SHIFT) };
}

/**
 * Raises the rock face behind each mine site (decision 0046): its core
 * becomes mountain, which nothing crosses or builds on. Start clearings and
 * lakes stay as they are, and so do mine sites and the tiles next to them.
 */
function raiseCrags(t: Terrain, cfg: MapGenConfig, sites: readonly number[]): void {
  const clear2 = cfg.startClearRadius * cfg.startClearRadius;
  // Room for every Mine: no crag covers the tiles next to any site, its own or a neighbour's.
  const room = new Uint8Array(t.tiles.length);
  for (let i = 0; i < t.tiles.length; i++) {
    if ((t.tiles[i]! & TILE_MINE_SITE) === 0) continue;
    const sx = i % t.width;
    const sy = Math.trunc(i / t.width);
    for (let y = sy - 1; y <= sy + 1; y++) for (let x = sx - 1; x <= sx + 1; x++) if (inBounds(t, x, y)) room[y * t.width + x] = 1;
  }
  for (const site of sites) {
    const sx = site % t.width;
    const sy = Math.trunc(site / t.width);
    const [ax, ay] = cragDirection(sx, sy, site, t.starts);
    forEachInRadius(t, sx, sy, CRAG.reachTiles, (i, x, y) => {
      const b = t.tiles[i]!;
      if (room[i] === 1 || (b & TILE_TYPE_MASK) === TILE.lake || !inCragCore(x - sx, y - sy, ax, ay)) return;
      for (const s of t.starts) if ((x - s.x) * (x - s.x) + (y - s.y) * (y - s.y) <= clear2) return;
      t.tiles[i] = TILE.mountain;
    });
  }
}

function mineSites(t: Terrain): number[] {
  const out: number[] = [];
  for (let i = 0; i < t.tiles.length; i++) if ((t.tiles[i]! & TILE_MINE_SITE) !== 0) out.push(i);
  return out;
}

function normaliseStart(t: Terrain, cfg: MapGenConfig, rng: Rng, s: TilePos): void {
  // Clearing: open ground, no mine sites.
  forEachInRadius(t, s.x, s.y, cfg.startClearRadius, (i) => {
    t.tiles[i] = TILE.open;
  });
  // No obstacles inside the home area: lakes and mountains become open ground.
  forEachInRadius(t, s.x, s.y, cfg.resourceRadius, (i) => {
    const type = t.tiles[i]! & TILE_TYPE_MASK;
    if (type === TILE.lake || type === TILE.mountain) t.tiles[i] = TILE.open;
  });

  // Mine sites: exactly minesPerStart within the resource radius, all within
  // mineRingMax of the start so they lie well inside the home borders.
  const mines: number[] = [];
  const ringMax2 = cfg.mineRingMax * cfg.mineRingMax;
  forEachInRadius(t, s.x, s.y, cfg.resourceRadius, (i, _x, _y, d2) => {
    if ((t.tiles[i]! & TILE_MINE_SITE) === 0) return;
    if (d2 <= ringMax2) mines.push(i);
    else t.tiles[i] = t.tiles[i]! & ~TILE_MINE_SITE;
  });
  while (mines.length > cfg.minesPerStart) {
    const i = mines.pop()!;
    t.tiles[i] = t.tiles[i]! & ~TILE_MINE_SITE;
  }
  for (let guard = 0; mines.length < cfg.minesPerStart && guard < 64; guard++) {
    const p = ringPoint(rng, s.x, s.y, cfg.mineRingMin, cfg.mineRingMax);
    // Flooring can push a point slightly past the ring; keep it strictly inside.
    const pd2 = (p.x - s.x) * (p.x - s.x) + (p.y - s.y) * (p.y - s.y);
    if (pd2 > ringMax2 || !inBounds(t, p.x, p.y) || hasMineWithin(t, p.x, p.y, 3)) continue;
    // A small hill with the site in its centre.
    forEachInRadius(t, p.x, p.y, 2, (i) => {
      if ((t.tiles[i]! & TILE_MINE_SITE) === 0) t.tiles[i] = TILE.hills;
    });
    const c = p.y * t.width + p.x;
    t.tiles[c] = TILE.hills | TILE_MINE_SITE;
    mines.push(c);
  }
  // The crags take room in the home area, so they rise before the forest and the levelling below.
  raiseCrags(t, cfg, mines);

  // Forest: between forestMin and forestMax tiles, outside the clearing.
  const forest: [number, number][] = [];
  const collectForest = (): void => {
    forest.length = 0;
    forEachInRadius(t, s.x, s.y, cfg.resourceRadius, (i, _x, _y, d2) => {
      if ((t.tiles[i]! & TILE_TYPE_MASK) === TILE.forest) forest.push([i, d2]);
    });
  };
  collectForest();
  const clear2 = cfg.startClearRadius * cfg.startClearRadius;
  const r2 = cfg.resourceRadius * cfg.resourceRadius;
  for (let guard = 0; forest.length < cfg.forestMin && guard < 64; guard++) {
    const p = ringPoint(rng, s.x, s.y, cfg.startClearRadius + 4, cfg.resourceRadius - 3);
    forEachInRadius(t, p.x, p.y, 3, (i, x, y) => {
      const d2 = (x - s.x) * (x - s.x) + (y - s.y) * (y - s.y);
      if (d2 > clear2 && d2 <= r2 && (t.tiles[i]! & TILE_TYPE_MASK) === TILE.open) t.tiles[i] = TILE.forest;
    });
    collectForest();
  }
  if (forest.length > cfg.forestMax) {
    // Thin the forest nearest the start first, keeping the clearing roomy.
    forest.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    for (let k = 0; k < forest.length - cfg.forestMax; k++) t.tiles[forest[k]![0]] = TILE.open;
  }

  // Building room: flatten bare hills nearest the start until openMin is met.
  // Hills within 2 tiles of a mine site are kept, so every site stays on a hill.
  let open = 0;
  const hills: [number, number][] = [];
  forEachInRadius(t, s.x, s.y, cfg.resourceRadius, (i, x, y, d2) => {
    const b = t.tiles[i]!;
    if ((b & TILE_TYPE_MASK) === TILE.open) open++;
    else if ((b & TILE_TYPE_MASK) === TILE.hills && (b & TILE_MINE_SITE) === 0 && !hasMineWithin(t, x, y, 2)) hills.push([i, d2]);
  });
  hills.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (let k = 0; open < cfg.openMin && k < hills.length; k++, open++) t.tiles[hills[k]![0]] = TILE.open;
}

/** Carves a 3-wide open corridor along a straight line, keeping mine sites. */
function carve(t: Terrain, a: TilePos, b: TilePos): void {
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  for (let k = 0; k <= steps; k++) {
    const x = a.x + Math.trunc(((b.x - a.x) * k) / Math.max(1, steps));
    const y = a.y + Math.trunc(((b.y - a.y) * k) / Math.max(1, steps));
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        if (!inBounds(t, x + ox, y + oy)) continue;
        const i = (y + oy) * t.width + x + ox;
        const type = t.tiles[i]! & TILE_TYPE_MASK;
        if (type === TILE.lake || type === TILE.mountain) t.tiles[i] = TILE.open;
      }
    }
  }
}

function connectStarts(t: Terrain): void {
  const first = t.starts[0]!;
  for (let k = 1; k < t.starts.length; k++) {
    const reach = floodPassable(t, first.x, first.y);
    const s = t.starts[k]!;
    if (reach[s.y * t.width + s.x] !== 1) carve(t, first, s);
  }
}

export function generateMap(cfg: MapGenConfig, rng: Rng): GeneratedMap {
  let last: GeneratedMap | null = null;
  for (let attempt = 1; attempt <= cfg.maxAttempts; attempt++) {
    const noiseSeed = rngU32(rng, 'map') | 0;
    const terrain: Terrain = { width: cfg.width, height: cfg.height, tiles: baseTiles(cfg, noiseSeed), starts: pickStarts(cfg, rng) };
    placeNaturalMines(terrain, cfg, noiseSeed);
    for (const s of terrain.starts) normaliseStart(terrain, cfg, rng, s);
    // Every site, also those outside the home areas; a later start may have cleared part of an earlier one's crag.
    raiseCrags(terrain, cfg, mineSites(terrain));
    connectStarts(terrain);
    const report = validateMap(terrain, cfg);
    last = { terrain, report, attempt };
    if (report.issues.length === 0) return last;
  }
  throw new Error(`map generation failed after ${cfg.maxAttempts} attempts: ${JSON.stringify(last?.report.issues)}`);
}
