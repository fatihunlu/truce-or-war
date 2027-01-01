/**
 * Seeded land-map generation, integer math only.
 *
 * 1. Elevation and moisture from multi-octave value noise on a hash lattice;
 *    a map with a sea sinks the elevation toward its centre.
 * 2. Tiles by threshold: lake < low elevation, hills and impassable mountains
 *    at high elevation, forest where moist; natural mine sites on hills.
 * 3. Start areas at the layout points for the side count: a clearing of open ground, then
 *    forest and mine sites within the resource radius normalised to the same
 *    targets for every side, so fairness holds by construction.
 * 4. Corridors are carved if a start cannot reach the others. A naval land
 *    (decision 0069) is shaped by its sea first and never joined by land.
 * 5. Fish shoals on open water, the same number near every start where asked.
 * 6. validateMap() re-checks everything; a failing attempt is regenerated
 *    from the next value of the map stream.
 * 7. City-states, where the match has them, get places at like distances
 *    (decision 0093); a map without room for them is regenerated too. With
 *    none, a seed gives the map it always gave.
 */
import { CITY_STATE_SITES, CRAG, START_LAYOUTS, TILE, TILE_MINE_SITE, TILE_TYPE_MASK, cragDirection, inCragCore, type MapGenConfig } from '@truce-or-war/content';
import { rngRange, rngU32, type Rng } from '../math/rng.js';
import { ANGLE_FULL, fxCos, fxSin } from '../math/trig.js';
import { FX_SHIFT } from '../math/fixed.js';
import { floodPassable, forEachInRadius, inBounds, isPassableByte, type Terrain, type TilePos } from './terrain.js';
import { validateMap, type MapReport } from './validate.js';
import { placeFish, shapeNaval } from './sea.js';
import { clearCitySite, findCitySites } from './city-state-sites.js';

export interface GeneratedMap {
  readonly terrain: Terrain;
  readonly report: MapReport;
  /** 1-based attempt that produced the map. */
  readonly attempt: number;
  /** Centres of the city-states: the first of every player in player order, then the second ones. */
  readonly cityStates: readonly TilePos[];
}

/** The city-states a map is made for (decision 0093). */
export interface CityStatePlan {
  readonly perPlayer: number;
  readonly second: 'between' | 'own';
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

/**
 * Sinks the elevation into a bowl around the map centre (decision 0068):
 * `depth` at the centre, nothing from the radius outward, in a smooth curve,
 * so the noise still shapes the shore, bays and islands.
 */
function sinkSea(elev: Uint16Array, cfg: MapGenConfig): void {
  if (!cfg.sea) return;
  const r = Math.trunc((cfg.width * cfg.sea.radiusMilli) / 1000);
  const r2 = r * r;
  const cx = cfg.width >> 1;
  const cy = cfg.height >> 1;
  for (let y = Math.max(0, cy - r); y <= Math.min(cfg.height - 1, cy + r); y++) {
    for (let x = Math.max(0, cx - r); x <= Math.min(cfg.width - 1, cx + r); x++) {
      const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (d2 >= r2) continue;
      // (1 - d²/r²)², at most depth; the products stay far below 2^53, so they are exact.
      const f = Math.trunc(((r2 - d2) * 1024) / r2);
      const sink = Math.trunc((cfg.sea.depth * f * f) / (1024 * 1024));
      const i = y * cfg.width + x;
      elev[i] = Math.max(0, elev[i]! - sink);
    }
  }
}

/** Folds elevation around its middle into ridges: 65535 on the middle contour, 0 at the extremes. */
function foldRidges(elev: Uint16Array, cfg: MapGenConfig): void {
  if (!cfg.ridged) return;
  for (let i = 0; i < elev.length; i++) elev[i] = Math.max(0, 65535 - 2 * Math.abs(elev[i]! - 32768));
}

function baseTiles(cfg: MapGenConfig, seed: number): Uint8Array {
  const elev = fractal(cfg, seed);
  foldRidges(elev, cfg);
  sinkSea(elev, cfg);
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
  const layout = START_LAYOUTS[cfg.starts];
  if (!layout) throw new RangeError(`no start layout for ${cfg.starts} starts`);
  return layout.map(([px, py]) => ({
    x: Math.trunc((cfg.width * px) / 1000) + rngRange(rng, 'map', -cfg.startJitter, cfg.startJitter),
    y: Math.trunc((cfg.height * py) / 1000) + rngRange(rng, 'map', -cfg.startJitter, cfg.startJitter),
  }));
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
  // A naval home keeps its shore: only lakes within homeLandRadius fill in.
  const land2 = (cfg.homeLandRadius ?? cfg.resourceRadius) * (cfg.homeLandRadius ?? cfg.resourceRadius);
  forEachInRadius(t, s.x, s.y, cfg.resourceRadius, (i, _x, _y, d2) => {
    const type = t.tiles[i]! & TILE_TYPE_MASK;
    if ((type === TILE.lake && d2 <= land2) || type === TILE.mountain) t.tiles[i] = TILE.open;
  });

  // Mine sites: exactly minesPerStart within the resource radius, all within
  // mineRingMax of the start so they lie well inside the home borders.
  const mines: number[] = [];
  const clear2 = cfg.startClearRadius * cfg.startClearRadius;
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
    // A small hill with the site in its centre; flooring can bring the point near the clearing, which stays open.
    forEachInRadius(t, p.x, p.y, 2, (i, x, y) => {
      if ((x - s.x) * (x - s.x) + (y - s.y) * (y - s.y) <= clear2) return;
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
  const r2 = cfg.resourceRadius * cfg.resourceRadius;
  // Groves on open ground; where that is not enough (a hilly home), on bare hills too, away from the mine sites.
  const plant = (onHills: boolean): void => {
    for (let guard = 0; forest.length < cfg.forestMin && guard < 64; guard++) {
      const p = ringPoint(rng, s.x, s.y, cfg.startClearRadius + 4, cfg.resourceRadius - 3);
      forEachInRadius(t, p.x, p.y, 3, (i, x, y) => {
        const d2 = (x - s.x) * (x - s.x) + (y - s.y) * (y - s.y);
        if (d2 <= clear2 || d2 > r2) return;
        const b = t.tiles[i]!;
        const type = b & TILE_TYPE_MASK;
        if (type === TILE.open || (onHills && type === TILE.hills && (b & TILE_MINE_SITE) === 0 && !hasMineWithin(t, x, y, 2))) t.tiles[i] = TILE.forest;
      });
      collectForest();
    }
  };
  plant(false);
  if (forest.length < cfg.forestMin) plant(true);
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

/** Valleys at least this large get a pass to the rest of the land on ridged maps. */
const PASS_MIN_VALLEY = 120;

/** 1 for every tile in the rock face behind some mine site (decision 0046), which a pass must not cut. */
function cragMask(t: Terrain): Uint8Array {
  const mask = new Uint8Array(t.tiles.length);
  for (const site of mineSites(t)) {
    const sx = site % t.width;
    const sy = Math.trunc(site / t.width);
    const [ax, ay] = cragDirection(sx, sy, site, t.starts);
    forEachInRadius(t, sx, sy, CRAG.reachTiles, (i, x, y) => {
      if (inCragCore(x - sx, y - sy, ax, ay)) mask[i] = 1;
    });
  }
  return mask;
}

/**
 * Opens a pass into every walled-in valley of a ridged map (decision 0068):
 * the shortest way through the ridge from the valley to land the first start
 * reaches becomes a 3-wide strip of hills. Small pockets stay closed.
 */
function openPasses(t: Terrain): void {
  const n = t.tiles.length;
  const crag = cragMask(t);
  const queue = new Int32Array(n);
  const from = new Int32Array(n);
  const first = t.starts[0]!;
  // Valleys no pass can reach (walled in by crags): left as they are.
  const closed = new Uint8Array(n);
  for (let guard = 0; guard < 64; guard++) {
    const reach = floodPassable(t, first.x, first.y);
    // The first large valley the first start cannot reach.
    const seen = closed.slice();
    let valley: number[] | null = null;
    for (let i = 0; i < n && !valley; i++) {
      if (reach[i] === 1 || seen[i] === 1 || !isPassableByte(t.tiles[i]!)) continue;
      const region = floodRegion(t, i, reach, seen, queue);
      if (region.length >= PASS_MIN_VALLEY) valley = region;
    }
    if (!valley) return;
    // Breadth-first from the valley through rock (not crags) until reached land.
    from.fill(-1);
    let head = 0;
    let tail = 0;
    for (const i of valley) {
      from[i] = i;
      queue[tail++] = i;
    }
    let end = -1;
    while (head < tail && end < 0) {
      const i = queue[head++]!;
      const x = i % t.width;
      const y = (i - x) / t.width;
      for (const [dx, dy] of NEIGHBOURS) {
        if (!inBounds(t, x + dx, y + dy)) continue;
        const j = i + dy * t.width + dx;
        if (from[j] !== -1) continue;
        if (reach[j] === 1) {
          from[j] = i;
          end = j;
          break;
        }
        if (isPassableByte(t.tiles[j]!) || crag[j] === 1) continue;
        from[j] = i;
        queue[tail++] = j;
      }
    }
    if (end < 0) {
      for (const i of valley) closed[i] = 1;
      continue;
    }
    for (let i = from[end]!; from[i] !== i; i = from[i]!) {
      const x = i % t.width;
      const y = (i - x) / t.width;
      forEachInRadius(t, x, y, 1, (j) => {
        if (!isPassableByte(t.tiles[j]!) && crag[j] === 0) t.tiles[j] = TILE.hills;
      });
    }
  }
}

const NEIGHBOURS: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** The passable tiles 4-connected to `start` that `reach` does not hold; marks them in `seen`. */
function floodRegion(t: Terrain, start: number, reach: Uint8Array, seen: Uint8Array, queue: Int32Array): number[] {
  const out: number[] = [];
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  seen[start] = 1;
  while (head < tail) {
    const i = queue[head++]!;
    out.push(i);
    const x = i % t.width;
    const y = (i - x) / t.width;
    for (const [dx, dy] of NEIGHBOURS) {
      if (!inBounds(t, x + dx, y + dy)) continue;
      const j = i + dy * t.width + dx;
      if (seen[j] === 0 && reach[j] === 0 && isPassableByte(t.tiles[j]!)) {
        seen[j] = 1;
        queue[tail++] = j;
      }
    }
  }
  return out;
}

/** Settles for less, step by step, on a map that has no room by the rules: second places near each player, looser rules, then one city-state each. */
function sitesAtLast(t: Terrain, plan: CityStatePlan): TilePos[] {
  for (let perPlayer = plan.perPlayer; perPlayer > 0; perPlayer--) {
    for (const ease of [1, 2]) {
      const sites = findCitySites(t, perPlayer, 'own', ease);
      if (sites) return sites;
    }
  }
  return [];
}

function withCityStates(map: GeneratedMap, sites: readonly TilePos[]): GeneratedMap {
  for (const s of sites) clearCitySite(map.terrain, s);
  return { ...map, cityStates: sites };
}

export function generateMap(cfg: MapGenConfig, rng: Rng, plan: CityStatePlan = { perPlayer: 0, second: 'own' }): GeneratedMap {
  const map = generateLand(cfg, rng);
  if (plan.perPlayer <= 0) return map;
  let next = map;
  for (let k = 1; ; k++) {
    const sites = findCitySites(next.terrain, plan.perPlayer, plan.second);
    if (sites) return withCityStates({ ...next, attempt: k === 1 ? next.attempt : next.attempt + k - 1 }, sites);
    if (k >= CITY_STATE_SITES.attempts) break;
    next = generateLand(cfg, rng);
  }
  return withCityStates(next, sitesAtLast(next.terrain, plan));
}

function generateLand(cfg: MapGenConfig, rng: Rng): GeneratedMap {
  let last: GeneratedMap | null = null;
  for (let attempt = 1; attempt <= cfg.maxAttempts; attempt++) {
    const noiseSeed = rngU32(rng, 'map') | 0;
    const terrain: Terrain = { width: cfg.width, height: cfg.height, tiles: baseTiles(cfg, noiseSeed), starts: pickStarts(cfg, rng) };
    shapeNaval(terrain, cfg, valueNoise, cfg.naval?.kind === 'islands' ? fractal(cfg, noiseSeed ^ 0x69736c65) : null, noiseSeed);
    placeNaturalMines(terrain, cfg, noiseSeed);
    for (const s of terrain.starts) normaliseStart(terrain, cfg, rng, s);
    // Every site, also those outside the home areas; a later start may have cleared part of an earlier one's crag.
    raiseCrags(terrain, cfg, mineSites(terrain));
    if (!cfg.naval) connectStarts(terrain);
    if (cfg.ridged) openPasses(terrain);
    placeFish(terrain, cfg, rng, lattice, noiseSeed);
    const report = validateMap(terrain, cfg);
    last = { terrain, report, attempt, cityStates: [] };
    if (report.issues.length === 0) return last;
  }
  throw new Error(`map generation failed after ${cfg.maxAttempts} attempts: ${JSON.stringify(last?.report.issues)}`);
}
