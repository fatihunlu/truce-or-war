/**
 * Where the city-states of a match stand (decision 0093), integer math only.
 *
 * The first of each player lies near its start: about the same walk for
 * everyone, and clearly further for every other side. The second lies between
 * two neighbours, as far from the one as from the other, or on lands split by
 * mountains or the sea near its player again, further out. Ground the site
 * needs is cleared of trees and hills afterwards.
 */
import { CITY_STATE_SITES as RULES, START_NEIGHBOURS, TILE, TILE_MINE_SITE, TILE_TYPES, TILE_TYPE_MASK } from '@truce-or-war/content';
import { forEachInRadius, inBounds, isPassableByte, type Terrain, type TilePos } from './terrain.js';

/** What the walk over a tile costs, in tenths of a step on open ground; 0 = no way. */
const COST = TILE_TYPES.map((t) => (t.passable ? Math.trunc(t.moveCostMilli / 100) : 0));
const FAR = 1 << 28;

/** Walking distance from (sx, sy) to every tile, in tenths of a tile (FAR = no way there), by buckets. */
export function walkField(t: Terrain, sx: number, sy: number): Int32Array {
  const out = new Int32Array(t.width * t.height).fill(FAR);
  const buckets: number[][] = [];
  const reach = (i: number, d: number): void => {
    out[i] = d;
    (buckets[d] ??= []).push(i);
  };
  reach(sy * t.width + sx, 0);
  for (let d = 0; d < buckets.length; d++) {
    const bucket = buckets[d];
    if (!bucket) continue;
    for (const i of bucket) {
      if (out[i] !== d) continue;
      const x = i % t.width;
      const y = (i - x) / t.width;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if ((dx === 0 && dy === 0) || !inBounds(t, x + dx, y + dy)) continue;
          const j = i + dy * t.width + dx;
          const cost = COST[t.tiles[j]! & TILE_TYPE_MASK]!;
          if (cost === 0) continue;
          const slant = dx !== 0 && dy !== 0;
          // No squeezing between two blocked corners.
          if (slant && (!isPassableByte(t.tiles[i + dx]!) || !isPassableByte(t.tiles[i + dy * t.width]!))) continue;
          const next = d + (slant ? Math.trunc((cost * 1414) / 1000) : cost);
          if (next < out[j]!) reach(j, next);
        }
      }
    }
  }
  return out;
}

interface Place extends TilePos {
  /** The walk from each start, in tenths of a tile. */
  readonly walk: readonly number[];
}

function near(a: TilePos, b: TilePos, tiles: number): boolean {
  return (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) < tiles * tiles;
}

/** Whether a city fits here: firm ground in the middle, enough land and room around it, and no mine site under it. */
function hasRoom(t: Terrain, x: number, y: number): boolean {
  let land = 0;
  let open = 0;
  let all = 0;
  let bad = false;
  forEachInRadius(t, x, y, RULES.roomTiles, (i, _x, _y, d2) => {
    const b = t.tiles[i]!;
    all++;
    const firm = isPassableByte(b);
    if (firm) land++;
    if ((b & TILE_TYPE_MASK) === TILE.open) open++;
    if (!firm && d2 <= RULES.solidTiles * RULES.solidTiles) bad = true;
    if ((b & TILE_MINE_SITE) !== 0 && d2 <= RULES.mineTiles * RULES.mineTiles) bad = true;
  });
  return !bad && land * 1000 >= all * RULES.landMilli && open * 1000 >= all * RULES.openMilli;
}

function places(t: Terrain): Place[] {
  const fields = t.starts.map((s) => walkField(t, s.x, s.y));
  const out: Place[] = [];
  for (let y = RULES.edgeTiles; y < t.height - RULES.edgeTiles; y += RULES.step) {
    for (let x = RULES.edgeTiles; x < t.width - RULES.edgeTiles; x += RULES.step) {
      const p = { x, y };
      if (!isPassableByte(t.tiles[y * t.width + x]!) || t.starts.some((s) => near(s, p, RULES.startTiles)) || !hasRoom(t, x, y)) continue;
      out.push({ ...p, walk: fields.map((f) => f[y * t.width + x]!) });
    }
  }
  return out;
}

/** The best place that suits, clear of those taken: the smallest `score`, ties to the first in map order. */
function pick(all: readonly Place[], taken: readonly Place[], suits: (p: Place) => boolean, score: (p: Place) => number): Place | null {
  let best: Place | null = null;
  let bestScore = 0;
  for (const p of all) {
    if (!suits(p)) continue;
    const s = score(p);
    if (best !== null && s >= bestScore) continue;
    if (taken.some((o) => near(o, p, RULES.apartTiles))) continue;
    best = p;
    bestScore = s;
  }
  return best;
}

const within = (v: number, common: number, milli: number): boolean => Math.abs(v - common) * 1000 <= common * milli;

/** One place near each player at a walk of about `walk` tenths, in player order, or null. */
function nearPlayers(all: readonly Place[], taken: readonly Place[], players: number, walk: number, ease: number): Place[] | null {
  const got: Place[] = [];
  for (let p = 0; p < players; p++) {
    const place = pick(
      all, [...taken, ...got],
      (c) => within(c.walk[p]!, walk, RULES.ownToleranceMilli * ease) && c.walk.every((v, q) => q === p || v * 1000 * ease >= c.walk[p]! * (1000 + RULES.othersFurtherMilli)),
      (c) => Math.abs(c.walk[p]! - walk),
    );
    if (!place) return null;
    got.push(place);
  }
  return got;
}

/** One place between each pair of neighbours, all about as far as each other, or null. */
function betweenPairs(all: readonly Place[], taken: readonly Place[], players: number, from: number): Place[] | null {
  for (let walk = from; walk <= RULES.pairWalkMax * 10; walk += RULES.walkStep * 10) {
    const got: Place[] = [];
    for (const [a, b] of START_NEIGHBOURS[players] ?? []) {
      const place = pick(
        all, [...taken, ...got],
        (c) => {
          const lo = Math.min(c.walk[a]!, c.walk[b]!);
          const hi = Math.max(c.walk[a]!, c.walk[b]!);
          return within(hi, lo, RULES.betweenToleranceMilli) && within(Math.trunc((lo + hi) / 2), walk, RULES.pairToleranceMilli) && c.walk.every((v, q) => q === a || q === b || v >= lo);
        },
        (c) => Math.abs(c.walk[a]! - c.walk[b]!),
      );
      if (!place) break;
      got.push(place);
    }
    if (got.length === players) return got;
  }
  return null;
}

/**
 * `perPlayer` places for each side, the first of every player first, in player
 * order; null when this map has no room for them. `second` says where a
 * player's second stands; `ease` (1 = the rules as written) loosens them.
 */
export function findCitySites(t: Terrain, perPlayer: number, second: 'between' | 'own', ease = 1): TilePos[] | null {
  const players = t.starts.length;
  if (perPlayer <= 0 || players === 0) return [];
  const all = places(t);
  for (let walk = RULES.walkMin * 10; walk <= RULES.walkMax * 10; walk += RULES.walkStep * 10) {
    const first = nearPlayers(all, [], players, walk, ease);
    if (!first) continue;
    let out: Place[] | null = first;
    if (perPlayer > 1) {
      let more: Place[] | null = null;
      if (second === 'between') more = betweenPairs(all, first, players, walk);
      else for (let w = walk; w <= RULES.walkMax * 10 && !more; w += RULES.walkStep * 10) more = nearPlayers(all, first, players, w, ease);
      out = more && [...first, ...more];
    }
    if (out) return out.map(({ x, y }) => ({ x, y }));
  }
  return null;
}

/** Clears the trees and hills a city needs gone; mine sites near it, and the hill they stand on, stay. */
export function clearCitySite(t: Terrain, site: TilePos): void {
  forEachInRadius(t, site.x, site.y, RULES.clearTiles, (i, x, y) => {
    const type = t.tiles[i]! & TILE_TYPE_MASK;
    if (type !== TILE.forest && type !== TILE.hills) return;
    let mine = false;
    forEachInRadius(t, x, y, 2, (j) => {
      if ((t.tiles[j]! & TILE_MINE_SITE) !== 0) mine = true;
    });
    if (!mine) t.tiles[i] = TILE.open;
  });
}
