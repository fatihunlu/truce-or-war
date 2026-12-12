/**
 * Homecoming (decision 0071): soldiers and warships left on the land of a side
 * this one is no longer at war with go home. On the same land they march home
 * in column, so a crowd files through gaps instead of jamming them; across the
 * sea the transports ferry them back. Standing on another side's land wears
 * units down (attrition), so nobody is left waiting there.
 */
import { FORMATIONS, UNIT_KINDS } from '@truce-or-war/content';
import { C_MOVING, C_UNIT, NO_OWNER, ORDER_ATTACK_MOVE, ORDER_IDLE, atWar, cargoPop, handleOf, holdOf, isShip, type World } from '@truce-or-war/sim';
import { tile, type Ctx } from './context.js';
import { harbors, ferry, landRegionNear, unitRegion } from './naval.js';

const COLUMN = FORMATIONS.findIndex((f) => f.id === 'column');

/** True when the tile is another side's land and this side is not at war with it. */
function peaceLand(w: World, p: number, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= w.map.width || y >= w.map.height) return false;
  const owner = w.territory[y * w.map.width + x]!;
  return owner !== p && owner !== NO_OWNER && !atWar(w.sides, p, owner);
}

/**
 * Own soldiers and warships to bring home: idle on a peaceful side's land, or
 * still marching (attack-move) on a place that now lies on such land. Slots, ascending.
 */
export function strays(c: Ctx): number[] {
  const { w, p } = c;
  const cols = w.cols;
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & C_UNIT) === 0 || cols.owner[s] !== p) continue;
    if (UNIT_KINDS[cols.kind[s]!]?.role !== 'military') continue;
    const order = cols.order[s]!;
    if (order === ORDER_IDLE && cols.target[s] === 0 && peaceLand(w, p, tile(cols.posX[s]!), tile(cols.posY[s]!))) out.push(s);
    else if (order === ORDER_ATTACK_MOVE && peaceLand(w, p, tile(cols.destX[s]!), tile(cols.destY[s]!))) out.push(s);
  }
  return out;
}

/**
 * Sends strays home. Returns the handles given orders, and whether transports
 * were used (the wave then waits, so the ships are not given two jobs).
 */
export function homecoming(c: Ctx): { sent: Set<number>; ferried: boolean } {
  const { w, p, out, home } = c;
  const sent = new Set<number>();
  if (home < 0) return { sent, ferried: false };
  const hx = w.cols.posX[home]!;
  const hy = w.cols.posY[home]!;
  // Loaded transports waiting off a peaceful side's shore sail home and put their soldiers ashore.
  const cols = w.cols;
  const loaded: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & C_UNIT) === 0 || cols.owner[s] !== p || holdOf(w, s) === 0) continue;
    if (cols.order[s] !== ORDER_IDLE || (cols.mask[s]! & C_MOVING) !== 0) continue;
    const h = handleOf(w.entities, s);
    if (cargoPop(w, h) > 0 && peaceLand(w, p, tile(cols.posX[s]!), tile(cols.posY[s]!))) loaded.push(h);
  }
  if (loaded.length > 0) out.push({ kind: 'unload', units: loaded, x: hx, y: hy });
  const all = strays(c);
  if (all.length === 0) return { sent, ferried: loaded.length > 0 };
  const homeRegion = landRegionNear(w, tile(hx), tile(hy));
  const ships = all.filter((s) => isShip(w, s));
  const land = all.filter((s) => !isShip(w, s));
  const walk = land.filter((s) => unitRegion(w, s) === homeRegion);
  const sail = land.filter((s) => unitRegion(w, s) !== homeRegion);
  if (walk.length > 0) {
    const units = walk.map((s) => handleOf(w.entities, s));
    out.push({ kind: 'move', units, x: hx, y: hy, ...(COLUMN > 0 ? { formation: COLUMN } : {}) });
    for (const h of units) sent.add(h);
  }
  if (ships.length > 0) {
    // Warships wait off the home Harbor (or the capital's shore).
    const port = harbors(c)[0];
    const units = ships.map((s) => handleOf(w.entities, s));
    out.push({ kind: 'move', units, x: port === undefined ? hx : w.cols.posX[port]!, y: port === undefined ? hy : w.cols.posY[port]! });
    for (const h of units) sent.add(h);
  }
  let ferried = loaded.length > 0;
  if (sail.length > 0) {
    ferry(c, sail, hx, hy, true);
    ferried = true;
    for (const s of sail) sent.add(handleOf(w.entities, s));
  }
  return { sent, ferried };
}
