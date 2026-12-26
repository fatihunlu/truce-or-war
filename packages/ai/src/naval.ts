/**
 * Naval manager (decision 0069): fishing boats for every Harbor, transports
 * when the enemy lies over the sea, and the ferry that carries the army
 * across. Warships are trained by the military manager's roster and sail
 * with the waves.
 */
import { HARBOR, UNIT_KINDS } from '@truce-or-war/content';
import {
  C_BUILDING, C_COMPLETE, C_MOVING, C_UNIT, HARBOR_KIND, ORDER_BOARD, ORDER_IDLE, TASK_NONE, canAfford, cargoPop, checkTrain, fishersAt, harborBoats, handleOf, holdOf, isFisher, queueKinds,
  regionAt, regionSize, spiralPassable, unitPrice, type World,
} from '@truce-or-war/sim';
import { U, tile, type Ctx } from './context.js';

const FISHING_BOAT = U('fishing_boat');
const TRANSPORT_SHIP = U('transport_ship');
/** Transports the side keeps when its enemies are over the sea. */
const TRANSPORTS = 2;

/** The land region (see regionAt) at or next to a tile, or -1. */
export function landRegionNear(w: World, x: number, y: number): number {
  const r = regionAt(w.nav.grid, x, y);
  if (r >= 0) return r;
  const near = spiralPassable(w.nav.grid, x, y, 1, 6)[0];
  return near === undefined ? -1 : regionAt(w.nav.grid, near % w.map.width, Math.floor(near / w.map.width));
}

/** The land region a unit stands in. */
export function unitRegion(w: World, slot: number): number {
  return landRegionNear(w, tile(w.cols.posX[slot]!), tile(w.cols.posY[slot]!));
}

/** Fewer tiles than this are a pocket between buildings, not a land. */
const LAND_TILES = 200;

/** The land a city centre at (x, y) stands on: the nearest walkable region around it that is no mere pocket between buildings, or -1. */
export function landAround(w: World, x: number, y: number): number {
  for (let r = 1; r <= 24; r++) {
    for (let ty = y - r; ty <= y + r; ty++) {
      // Only the edge of the square: the inside was looked at before.
      for (let tx = x - r; tx <= x + r; tx += ty === y - r || ty === y + r ? 1 : 2 * r) {
        const region = regionAt(w.nav.grid, tx, ty);
        if (region >= 0 && regionSize(w.nav.grid, region) >= LAND_TILES) return region;
      }
    }
  }
  return -1;
}

/** True when some enemy's start cannot be reached on foot from home: armies must cross by sea. */
export function overseas(c: Ctx): boolean {
  const { w, home, options } = c;
  if (home < 0) return false;
  const own = landAround(w, tile(w.cols.posX[home]!), tile(w.cols.posY[home]!));
  return options.enemies.some((e) => {
    const s = w.terrain.starts[e];
    return s !== undefined && e < w.playerCount && landAround(w, s.x, s.y) !== own;
  });
}

/** True when a large enough sea lies within reach of a city, so a Harbor could stand there. */
export function nearSea(c: Ctx, city: number): boolean {
  const { w } = c;
  const cx = tile(w.cols.posX[city]!);
  const cy = tile(w.cols.posY[city]!);
  const r = 20;
  for (let y = cy - r; y <= cy + r; y += 2) {
    for (let x = cx - r; x <= cx + r; x += 2) {
      const region = regionAt(w.nav.sea, x, y);
      if (region >= 0 && regionSize(w.nav.sea, region) >= HARBOR.minSeaTiles) return true;
    }
  }
  return false;
}

/** Own finished Harbors, as slots. */
export function harbors(c: Ctx): number[] {
  const { w, p } = c;
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & (C_BUILDING | C_COMPLETE)) === (C_BUILDING | C_COMPLETE) && w.cols.owner[s] === p && w.cols.kind[s] === HARBOR_KIND) out.push(s);
  }
  return out;
}

function ownUnits(c: Ctx, kind: number): number[] {
  const { w, p } = c;
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === p && w.cols.kind[s] === kind) out.push(s);
  return out;
}

/** Fishing boats at every Harbor, idle boats back to work, and transports when the war is over the sea. */
export function navalManager(c: Ctx): void {
  const { w, p, out } = c;
  const ports = harbors(c);
  if (ports.length === 0) return;
  // Idle boats fish for the first Harbor with room.
  const idle = ownUnits(c, FISHING_BOAT).filter((s) => isFisher(w, s) && w.cols.task[s] === TASK_NONE && (w.cols.mask[s]! & C_MOVING) === 0);
  for (const b of ports) {
    const h = handleOf(w.entities, b);
    const room = harborBoats(w, b) - fishersAt(w, h);
    if (room > 0 && idle.length > 0) {
      out.push({ kind: 'work', units: idle.splice(0, room).map((s) => handleOf(w.entities, s)), target: h });
    }
  }
  if (c.saving) return;
  let transports = ownUnits(c, TRANSPORT_SHIP).length;
  for (const b of ports) {
    const h = handleOf(w.entities, b);
    const queue = queueKinds(w, b);
    if (queue.length >= 2) continue;
    if (checkTrain(w, p, h, FISHING_BOAT) === 'ok' && canAfford(w.sides, p, unitPrice(w, p, FISHING_BOAT))) {
      out.push({ kind: 'train', units: [], building: h, unit: FISHING_BOAT, count: 1 });
      continue;
    }
    transports += queue.filter((k) => k === TRANSPORT_SHIP).length;
    if (transports < TRANSPORTS && c.warFooting && overseas(c) && checkTrain(w, p, h, TRANSPORT_SHIP) === 'ok') {
      out.push({ kind: 'train', units: [], building: h, unit: TRANSPORT_SHIP, count: 1 });
      transports++;
    }
  }
}

/**
 * The ferry, for a wave over the sea: idle transports with an army aboard
 * sail for the goal and put it ashore; an empty idle transport takes on idle
 * soldiers at home. Returns true when it started a landing.
 */
export function ferry(c: Ctx, home: readonly number[], goalX: number, goalY: number, launch: boolean): boolean {
  const { w, out } = c;
  const cols = w.cols;
  let landed = false;
  const waiting = new Set<number>();
  for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && cols.order[s] === ORDER_BOARD) waiting.add(cols.target[s]!);
  const queue = [...home];
  for (const t of ownUnits(c, TRANSPORT_SHIP)) {
    if (cols.order[t] !== ORDER_IDLE || (cols.mask[t]! & C_MOVING) !== 0) continue;
    const h = handleOf(w.entities, t);
    if (waiting.has(h)) continue;
    const aboard = cargoPop(w, h);
    if (aboard > 0 && (launch || aboard >= holdOf(w, t))) {
      out.push({ kind: 'unload', units: [h], x: goalX, y: goalY });
      landed = true;
      continue;
    }
    if (aboard === 0 && queue.length > 0) {
      let room = holdOf(w, t);
      const crew: number[] = [];
      while (queue.length > 0 && room > 0) {
        const s = queue.shift()!;
        room -= UNIT_KINDS[cols.kind[s]!]?.pop ?? 1;
        crew.push(handleOf(w.entities, s));
      }
      out.push({ kind: 'board', units: crew, target: h });
    }
  }
  return landed;
}
