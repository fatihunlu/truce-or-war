/**
 * Seas for naval lands and fish shoals (decision 0069), integer math only.
 *
 * Islands: every start gets its own island, a noisy disc pushed away from the
 * map centre, with islets rising from the open sea between them. Channels:
 * the sea runs along the borders between the starts' lands (two halves for
 * two sides, a cross for four), and a bay reaches in from each home's shore so
 * every side has the sea close by. Shoals are placed on open water, the same
 * number within reach of every start.
 */
import { BUILDING_KINDS, TILE, TILE_FISH, TILE_TYPE_MASK, type MapGenConfig } from '@truce-or-war/content';
import { isqrt } from '../math/isqrt.js';
import { rngRange, type Rng } from '../math/rng.js';
import { forEachInRadius, inBounds, type Terrain, type TilePos } from './terrain.js';

/** A noise field: 0..65535 per call. */
export type Noise = (x: number, y: number, cell: number, seed: number) => number;

/** A value in -range..range from 0..65535 noise. */
function spread(v: number, range: number): number {
  return Math.trunc(((v - 32768) * range) / 32768);
}

function isLake(t: Terrain, i: number): boolean {
  return (t.tiles[i]! & TILE_TYPE_MASK) === TILE.lake;
}

/** Islands: water outside every home island and the islets (elevation above `isletAbove`, clear of the homes). */
function shapeIslands(t: Terrain, cfg: MapGenConfig, noise: Noise, isle: Uint16Array, seed: number): void {
  const n = cfg.naval;
  if (n?.kind !== 'islands') return;
  const cx = t.width >> 1;
  const cy = t.height >> 1;
  const centres = t.starts.map((s) => {
    const dx = s.x - cx;
    const dy = s.y - cy;
    const d = Math.max(1, isqrt(dx * dx + dy * dy));
    return { x: s.x + Math.trunc((dx * n.shift) / d), y: s.y + Math.trunc((dy * n.shift) / d) };
  });
  const clear = n.radius + n.wobble + 6;
  for (let y = 0; y < t.height; y++) {
    for (let x = 0; x < t.width; x++) {
      let best = Number.MAX_SAFE_INTEGER;
      for (const c of centres) best = Math.min(best, (x - c.x) * (x - c.x) + (y - c.y) * (y - c.y));
      const r = n.radius + spread(noise(x, y, 12, seed ^ 0x636f6173), n.wobble);
      const i = y * t.width + x;
      if (best <= r * r) continue;
      if (best > clear * clear && isle[i]! > n.isletAbove) continue;
      t.tiles[i] = TILE.lake;
    }
  }
}

/** Channels: water where a tile is about as near its second-nearest start as its nearest; then a bay toward each home. */
function shapeChannels(t: Terrain, cfg: MapGenConfig, noise: Noise, seed: number): void {
  const n = cfg.naval;
  if (n?.kind !== 'channels') return;
  const channel = new Uint8Array(t.tiles.length);
  for (let y = 0; y < t.height; y++) {
    for (let x = 0; x < t.width; x++) {
      let a = Number.MAX_SAFE_INTEGER;
      let b = Number.MAX_SAFE_INTEGER;
      for (const s of t.starts) {
        const d = (x - s.x) * (x - s.x) + (y - s.y) * (y - s.y);
        if (d < a) {
          b = a;
          a = d;
        } else if (d < b) b = d;
      }
      // Near the border the distances differ by about twice the distance to it.
      const half = n.halfWidth + spread(noise(x, y, 16, seed ^ 0x6368616e), n.wobble);
      if (isqrt(b) - isqrt(a) < 2 * half) channel[y * t.width + x] = 1;
    }
  }
  for (let i = 0; i < channel.length; i++) if (channel[i] === 1) t.tiles[i] = TILE.lake;
  // Bays: from bayInner tiles out from the start toward the map centre until the channel.
  const cx = t.width >> 1;
  const cy = t.height >> 1;
  for (const s of t.starts) {
    const dx = cx - s.x;
    const dy = cy - s.y;
    const len = Math.max(1, isqrt(dx * dx + dy * dy));
    for (let k = n.bayInner; k <= len; k++) {
      const px = s.x + Math.trunc((dx * k) / len);
      const py = s.y + Math.trunc((dy * k) / len);
      if (!inBounds(t, px, py)) break;
      const r = n.bayHalfWidth + (k > n.bayInner + 2 ? spread(noise(px, py, 8, seed ^ 0x62617973), 1) : 0);
      forEachInRadius(t, px, py, r, (i) => {
        t.tiles[i] = TILE.lake;
      });
      if (channel[py * t.width + px] === 1) break;
    }
    // A round basin at the bay's head: room for a Harbor's boats and shoals.
    const k = n.bayInner + n.basinRadius - 2;
    forEachInRadius(t, s.x + Math.trunc((dx * k) / len), s.y + Math.trunc((dy * k) / len), n.basinRadius, (i) => {
      t.tiles[i] = TILE.lake;
    });
  }
}

/** Shapes the sea of a naval land; other lands are left as they are. */
export function shapeNaval(t: Terrain, cfg: MapGenConfig, noise: Noise, isle: Uint16Array | null, seed: number): void {
  if (cfg.naval?.kind === 'islands' && isle) shapeIslands(t, cfg, noise, isle, seed);
  else if (cfg.naval?.kind === 'channels') shapeChannels(t, cfg, noise, seed);
}

const NEIGHBOURS: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** The largest body of water (4-connected lake tiles); 1 = part of it. All 0 without water. */
export function mainSea(t: Terrain): Uint8Array {
  const label = new Int32Array(t.tiles.length).fill(-1);
  const queue = new Int32Array(t.tiles.length);
  let best = -1;
  let bestSize = 0;
  let next = 0;
  for (let start = 0; start < t.tiles.length; start++) {
    if (label[start] !== -1 || !isLake(t, start)) continue;
    const id = next++;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    label[start] = id;
    while (head < tail) {
      const i = queue[head++]!;
      const x = i % t.width;
      const y = (i - x) / t.width;
      for (const [ox, oy] of NEIGHBOURS) {
        if (!inBounds(t, x + ox, y + oy)) continue;
        const j = i + oy * t.width + ox;
        if (label[j] === -1 && isLake(t, j)) {
          label[j] = id;
          queue[tail++] = j;
        }
      }
    }
    if (tail > bestSize) {
      bestSize = tail;
      best = id;
    }
  }
  const out = new Uint8Array(t.tiles.length);
  if (best >= 0) for (let i = 0; i < out.length; i++) if (label[i] === best) out[i] = 1;
  return out;
}

/** Water with water on all four sides: boats can work a shoal there. */
function openWater(t: Terrain, x: number, y: number): boolean {
  if (x <= 0 || y <= 0 || x >= t.width - 1 || y >= t.height - 1) return false;
  const i = y * t.width + x;
  return isLake(t, i) && isLake(t, i - 1) && isLake(t, i + 1) && isLake(t, i - t.width) && isLake(t, i + t.width);
}

function fishWithin(t: Terrain, x: number, y: number, r: number): boolean {
  let found = false;
  forEachInRadius(t, x, y, r, (i) => {
    if ((t.tiles[i]! & TILE_FISH) !== 0) found = true;
  });
  return found;
}

const HARBOR_SIZE = BUILDING_KINDS.find((k) => k.id === 'harbor')!.size;
const CITY_SIZE = BUILDING_KINDS.find((k) => k.id === 'city_center')!.size;

/**
 * Whether a Harbor fits from the first minute (decision 0069): a footprint of
 * land the start reaches on foot (`land`), clear of the city centre, its centre
 * within `radius` tiles of the start, with the main sea at its edge.
 */
export function harborFits(t: Terrain, sea: Uint8Array, land: Uint8Array, s: TilePos, radius: number): boolean {
  const n = HARBOR_SIZE;
  const keep = (CITY_SIZE >> 1) + 1;
  for (let ty = s.y - radius - n; ty <= s.y + radius; ty++) {
    for (let tx = s.x - radius - n; tx <= s.x + radius; tx++) {
      if (tx < 1 || ty < 1 || tx + n >= t.width || ty + n >= t.height) continue;
      // Centre within the radius, compared in half tiles.
      const dx = 2 * tx + n - 2 * s.x - 1;
      const dy = 2 * ty + n - 2 * s.y - 1;
      if (dx * dx + dy * dy > 4 * radius * radius) continue;
      if (tx + n > s.x - keep && tx <= s.x + keep && ty + n > s.y - keep && ty <= s.y + keep) continue;
      let fits = true;
      let shore = false;
      for (let y = ty - 1; y <= ty + n && fits; y++) {
        for (let x = tx - 1; x <= tx + n; x++) {
          const i = y * t.width + x;
          const inside = x >= tx && y >= ty && x < tx + n && y < ty + n;
          if (inside && land[i] !== 1) {
            fits = false;
            break;
          }
          if (!inside && sea[i] === 1) shore = true;
        }
      }
      if (fits && shore) return true;
    }
  }
  return false;
}

/** Shoals within `reach` of a start on the main sea, nearest first (index breaks ties). */
export function shoalsNear(t: Terrain, sea: Uint8Array, s: TilePos, reach: number): number[] {
  const found: [number, number][] = [];
  forEachInRadius(t, s.x, s.y, reach, (i, _x, _y, d2) => {
    if ((t.tiles[i]! & TILE_FISH) !== 0 && sea[i] === 1) found.push([i, d2]);
  });
  return found.sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(([i]) => i);
}

/**
 * Natural shoals on open water, one per `fishEvery` tiles by hash and
 * `fishSpacing` apart; then, with fishPerStart, exactly that many on the main
 * sea within reach of every start.
 */
export function placeFish(t: Terrain, cfg: MapGenConfig, rng: Rng, hash: (x: number, y: number, seed: number) => number, seed: number): void {
  for (let y = 0; y < t.height; y++) {
    for (let x = 0; x < t.width; x++) {
      if (!openWater(t, x, y) || hash(x, y, seed ^ 0x66697368) % cfg.fishEvery !== 0) continue;
      if (!fishWithin(t, x, y, cfg.fishSpacing)) t.tiles[y * t.width + x] = t.tiles[y * t.width + x]! | TILE_FISH;
    }
  }
  if (cfg.fishPerStart === 0) return;
  const sea = mainSea(t);
  const inner = (cfg.homeLandRadius ?? cfg.resourceRadius) + 2;
  for (const s of t.starts) {
    const near = shoalsNear(t, sea, s, cfg.fishReach);
    // Too many by nature: the farthest go.
    while (near.length > cfg.fishPerStart) {
      const i = near.pop()!;
      t.tiles[i] = t.tiles[i]! & ~TILE_FISH;
    }
    // Open water on the main sea within reach, drawn at random until the count is met.
    const spots: number[] = [];
    forEachInRadius(t, s.x, s.y, cfg.fishReach, (i, x, y, d2) => {
      if (d2 >= inner * inner && sea[i] === 1 && openWater(t, x, y)) spots.push(i);
    });
    while (near.length < cfg.fishPerStart && spots.length > 0) {
      const k = rngRange(rng, 'map', 0, spots.length - 1);
      const i = spots[k]!;
      spots[k] = spots[spots.length - 1]!;
      spots.pop();
      if (fishWithin(t, i % t.width, Math.trunc(i / t.width), cfg.fishSpacing)) continue;
      t.tiles[i] = t.tiles[i]! | TILE_FISH;
      near.push(i);
    }
  }
}
