/**
 * Clergy and missionaries (decision 0084): the AI trains clergy at its temples
 * once it has an army to look after, and keeps each one a little behind the
 * thickest knot of its soldiers, on the side of home, out of the front line.
 * Missionaries go out for news of a side at war with it when the last report
 * is old (never to a side at peace: one caught sours the relation, and the AI
 * would talk itself into wars), win over enemy soldiers close by, and
 * otherwise walk with the clergy.
 */
import { CLERGY_KIND, MISSIONARY, MISSIONARY_KIND, UNIT_KINDS, canBeWonOver, takesCare } from '@truce-or-war/content';
import {
  C_BUILDING, C_COMPLETE, C_UNIT, FX_ONE, MISSION_SLOTS, RELATION_WIDTH, TASK_WIN_OVER, TEMPLE_KIND, atWar, bestTempleLevel, canAfford, checkTrain, handleOf, intelCode, isVisible, unitPrice,
} from '@truce-or-war/sim';
import { ownSoldiers } from './military.js';
import { tile, type Ctx } from './context.js';

/** Clergy wait for an army of at least this many soldiers. */
const MIN_ARMY = 6;
/** Soldiers this close (tiles) to one another count as one knot. */
const KNOT_TILES = 6;
/** Clergy stand this far (tiles) behind the knot, toward home... */
const BEHIND_TILES = 2;
/** ... and are sent there only when they have strayed this far from it. */
const STRAY_TILES = 4;
/** Clergy are placed this often, to spare the work. */
const PLACE_EVERY_TICKS = 60;
/** A report older than this (ticks) is worth a new mission. */
const INTEL_STALE_TICKS = 3600;
/** Missionaries set out to win over enemy soldiers this close (tiles). */
const WIN_OVER_TILES = 10;

/** Trains one unit of `kind` at a temple when the side may have more and can pay beyond its reserve. */
function trainAtTemple(c: Ctx, kind: number, reserve: readonly number[] | null): void {
  const { w, p, out } = c;
  const cols = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE) || cols.owner[s] !== p || cols.kind[s] !== TEMPLE_KIND) continue;
    const h = handleOf(w.entities, s);
    if (checkTrain(w, p, h, kind) !== 'ok') continue;
    if (reserve && !canAfford(w.sides, p, unitPrice(w, p, kind).map((v, i) => v + reserve[i]!))) return;
    out.push({ kind: 'train', units: [], building: h, unit: kind, count: 1 });
    return;
  }
}

/** Trains clergy once there is an army, and missionaries once a temple can send them. */
export function trainClergy(c: Ctx, reserve: readonly number[] | null): void {
  if (ownSoldiers(c) < MIN_ARMY) return;
  trainAtTemple(c, CLERGY_KIND, reserve);
  trainAtTemple(c, MISSIONARY_KIND, reserve);
}

/** The side at war most worth news: the one with no report or the oldest; -1 when none is due. */
function intelTarget(c: Ctx): number {
  const { w, p } = c;
  const s = w.sides;
  let best = -1;
  let bestKey = -1;
  for (let q = 0; q < w.playerCount; q++) {
    if (q === p || !atWar(s, p, q) || intelCode(w, p, q) !== 'ok') continue;
    let away = false;
    for (let i = 0; i < MISSION_SLOTS; i++) if (s.mission[p * MISSION_SLOTS + i] === q + 1) away = true;
    if (away) continue;
    const at = s.intelAt[p * RELATION_WIDTH + q]!;
    const age = at === 0 ? INTEL_STALE_TICKS * 10 : w.tick - (at - 1);
    if (age < INTEL_STALE_TICKS) continue;
    if (age > bestKey) {
      bestKey = age;
      best = q;
    }
  }
  return best;
}

/** The nearest visible enemy soldier at war that `m` can win over, within reach, or -1. */
function winOverTarget(c: Ctx, m: number): number {
  const { w, p } = c;
  const cols = w.cols;
  const r = WIN_OVER_TILES * FX_ONE;
  let best = -1;
  let bestD = r * r;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & C_UNIT) === 0 || !atWar(w.sides, p, cols.owner[s]!) || !canBeWonOver(cols.kind[s]!)) continue;
    const dx = cols.posX[s]! - cols.posX[m]!;
    const dy = cols.posY[s]! - cols.posY[m]!;
    const d = dx * dx + dy * dy;
    if (d > bestD || !isVisible(w, p, tile(cols.posX[s]!), tile(cols.posY[s]!))) continue;
    bestD = d;
    best = s;
  }
  return best;
}

/** Orders for the side's free missionaries; returns those given one, which then do not follow the army. */
function missionaryOrders(c: Ctx, missionaries: readonly number[]): Set<number> {
  const { w, p, out } = c;
  const busy = new Set<number>();
  const level = bestTempleLevel(w, p);
  if (level >= MISSIONARY.winOverLevel) {
    for (const m of missionaries) {
      if (w.cols.cooldown[m]! > 0) continue;
      const t = winOverTarget(c, m);
      if (t < 0) continue;
      out.push({ kind: 'winOver', units: [handleOf(w.entities, m)], target: handleOf(w.entities, t) });
      busy.add(m);
    }
  }
  const free = missionaries.find((m) => !busy.has(m));
  const target = free === undefined ? -1 : intelTarget(c);
  if (free !== undefined && target >= 0) {
    out.push({ kind: 'gatherIntel', units: [handleOf(w.entities, free)], target });
    busy.add(free);
  }
  return busy;
}

const sign = (v: number): number => (v > 0 ? 1 : v < 0 ? -1 : 0);

/** Gives missionaries their orders, then sends each clergy (and free missionary) that has strayed to just behind the largest knot of own soldiers. */
export function clergyManager(c: Ctx): void {
  const { w, p, out, home } = c;
  if (w.tick % PLACE_EVERY_TICKS >= c.options.thinkEveryTicks) return;
  const cols = w.cols;
  const soldiers: number[] = [];
  const clergy: number[] = [];
  const missionaries: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & C_UNIT) === 0 || cols.owner[s] !== p) continue;
    if (cols.kind[s] === CLERGY_KIND) clergy.push(s);
    else if (cols.kind[s] === MISSIONARY_KIND) {
      if (cols.task[s] !== TASK_WIN_OVER) missionaries.push(s);
    } else if (takesCare(cols.kind[s]!) && UNIT_KINDS[cols.kind[s]!]?.hero !== true) soldiers.push(s);
  }
  const busy = missionaries.length > 0 ? missionaryOrders(c, missionaries) : new Set<number>();
  for (const m of missionaries) if (!busy.has(m)) clergy.push(m);
  if (clergy.length === 0 || soldiers.length === 0) return;
  const r = KNOT_TILES * FX_ONE;
  let best = -1;
  let most = 0;
  for (const a of soldiers) {
    let n = 0;
    for (const b of soldiers) {
      const dx = cols.posX[a]! - cols.posX[b]!;
      const dy = cols.posY[a]! - cols.posY[b]!;
      if (dx * dx + dy * dy <= r * r) n++;
    }
    if (n > most) {
      most = n;
      best = a;
    }
  }
  const x = cols.posX[best]! + sign(cols.posX[home]! - cols.posX[best]!) * BEHIND_TILES * FX_ONE;
  const y = cols.posY[best]! + sign(cols.posY[home]! - cols.posY[best]!) * BEHIND_TILES * FX_ONE;
  const stray = STRAY_TILES * FX_ONE;
  const go = clergy.filter((s) => {
    const dx = cols.posX[s]! - x;
    const dy = cols.posY[s]! - y;
    return dx * dx + dy * dy > stray * stray;
  });
  if (go.length > 0) out.push({ kind: 'move', units: go.map((s) => handleOf(w.entities, s)), x, y });
}
