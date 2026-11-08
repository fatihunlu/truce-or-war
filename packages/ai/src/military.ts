/**
 * Military manager: trains the soldier that best answers what the side has
 * seen, defends its land, and sends waves at the weakest nearby enemy city.
 */
import { BUILDING_KINDS, UNIT_KINDS, type TargetClass } from '@truce-or-war/content';
import {
  C_BUILDING, C_COMPLETE, C_UNIT, FX_ONE, ORDER_IDLE, atWar, canAfford, checkTrain, handleOf, isCityCentre, isVisible, popCap, popUsed, queueLength, unitAge, unitPrice,
} from '@truce-or-war/sim';
import { U, idleSoldiers, tile, type Ctx } from './context.js';

/** Soldiers each building can train, by id. */
const ROSTER: Readonly<Record<string, readonly string[]>> = {
  barracks: ['musketeer', 'swordsman', 'spearman', 'archer'],
  stable: ['heavy_cavalry', 'light_cavalry'],
};
/** Share of the population cap to keep as soldiers, per mille. */
const ARMY_SHARE_PEACE_MILLI = 200;
const ARMY_SHARE_WAR_MILLI = 450;
/** A wave waits until it is this much stronger than the enemies seen at its target, per mille. */
const WAVE_ADVANTAGE_MILLI = 1200;
const NEAR_TARGET_TILES = 12;

/** Visible enemy units by class, for choosing counters. */
function enemyClasses(c: Ctx): Map<TargetClass, number> {
  const { w, p } = c;
  const cols = w.cols;
  const out = new Map<TargetClass, number>();
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & C_UNIT) === 0 || !atWar(w.sides, p, cols.owner[s]!)) continue;
    if (!isVisible(w, p, tile(cols.posX[s]!), tile(cols.posY[s]!))) continue;
    const cls = UNIT_KINDS[cols.kind[s]!]?.unitClass;
    if (cls) out.set(cls, (out.get(cls) ?? 0) + 1);
  }
  return out;
}

function ownSoldiers(c: Ctx): number {
  const { w, p } = c;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === p && UNIT_KINDS[w.cols.kind[s]!]?.role === 'military') n++;
  }
  return n;
}

/** Later-age units are worth more; each enemy of a class the unit counters adds to that. */
function unitScore(unit: number, seen: Map<TargetClass, number>): number {
  const k = UNIT_KINDS[unit]!;
  let score = 100 + unitAge(unit) * 60;
  for (const [cls, n] of seen) score += Math.floor((((k.bonus[cls] ?? 1000) - 1000) * n) / 100);
  return score;
}

export function trainManager(c: Ctx, reserve: readonly number[] | null): void {
  const { w, p, out } = c;
  const cols = w.cols;
  if (popUsed(w, p) + 2 > popCap(w, p)) return;
  const share = c.warFooting ? ARMY_SHARE_WAR_MILLI : ARMY_SHARE_PEACE_MILLI;
  let room = Math.floor((popCap(w, p) * share) / 1000) - ownSoldiers(c);
  if (room <= 0) return;
  const seen = enemyClasses(c);
  for (let s = 0; s < w.entities.highWater && room > 0; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE) || cols.owner[s] !== p) continue;
    const roster = ROSTER[BUILDING_KINDS[cols.kind[s]!]!.id];
    if (!roster || queueLength(w, s) >= 2) continue;
    const h = handleOf(w.entities, s);
    const options = roster
      .map(U)
      .filter((u) => checkTrain(w, p, h, u) === 'ok' && (!reserve || canAfford(w.sides, p, unitPrice(w, p, u).map((v, i) => v + reserve[i]!))))
      .sort((a, b) => unitScore(b, seen) - unitScore(a, seen) || a - b);
    const unit = options[0];
    if (unit === undefined) continue;
    out.push({ kind: 'train', units: [], building: h, unit, count: 1 });
    room--;
  }
}

/** A visible enemy unit standing on own land, as a point, or null. */
export function intruder(c: Ctx): [number, number] | null {
  const { w, p } = c;
  const cols = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & C_UNIT) === 0 || !atWar(w.sides, p, cols.owner[s]!)) continue;
    const tx = tile(cols.posX[s]!);
    const ty = tile(cols.posY[s]!);
    if (w.territory[ty * w.map.width + tx] !== p || !isVisible(w, p, tx, ty)) continue;
    return [cols.posX[s]!, cols.posY[s]!];
  }
  return null;
}

interface Target {
  readonly x: number;
  readonly y: number;
  /** Enemy soldiers seen around it. */
  readonly guards: number;
}

function guardsNear(c: Ctx, city: number): number {
  const { w, p } = c;
  const cols = w.cols;
  const r = NEAR_TARGET_TILES;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & C_UNIT) === 0 || !atWar(w.sides, p, cols.owner[s]!) || UNIT_KINDS[cols.kind[s]!]?.role !== 'military') continue;
    const dx = tile(cols.posX[s]!) - tile(cols.posX[city]!);
    const dy = tile(cols.posY[s]!) - tile(cols.posY[city]!);
    if (dx * dx + dy * dy <= r * r && isVisible(w, p, tile(cols.posX[s]!), tile(cols.posY[s]!))) n++;
  }
  return n;
}

/** The best enemy city in sight (near and lightly held), else the nearest enemy start not already held. */
function waveTarget(c: Ctx): Target | null {
  const { w, p, home, options } = c;
  const cols = w.cols;
  const hx = tile(cols.posX[home]!);
  const hy = tile(cols.posY[home]!);
  let best: Target | null = null;
  let bestScore = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isCityCentre(w, s) || !atWar(w.sides, p, cols.owner[s]!)) continue;
    const tx = tile(cols.posX[s]!);
    const ty = tile(cols.posY[s]!);
    if (!isVisible(w, p, tx, ty)) continue;
    const guards = guardsNear(c, s);
    const score = (tx - hx) * (tx - hx) + (ty - hy) * (ty - hy) + guards * guards * 16;
    if (!best || score < bestScore) {
      best = { x: cols.posX[s]!, y: cols.posY[s]!, guards };
      bestScore = score;
    }
  }
  if (best) return best;
  const own = w.terrain.starts[p];
  let goalD = 0;
  for (const e of options.enemies) {
    const start = w.terrain.starts[e];
    if (!start || e >= w.playerCount || !atWar(w.sides, p, e) || w.territory[start.y * w.map.width + start.x] === p) continue;
    const d = own ? (start.x - own.x) * (start.x - own.x) + (start.y - own.y) * (start.y - own.y) : 0;
    if (!best || d < goalD) {
      best = { x: start.x * FX_ONE + FX_ONE / 2, y: (start.y + 2) * FX_ONE + FX_ONE / 2, guards: 0 };
      goalD = d;
    }
  }
  return best;
}

export function armyManager(c: Ctx): void {
  const { w, p, out, options, memory } = c;
  if (w.tick >= options.warAtTick && !memory.declared) {
    for (const e of options.enemies) if (e !== p && e < w.playerCount && !atWar(w.sides, p, e)) out.push({ kind: 'declareWar', units: [], target: e });
    memory.declared = true;
  }
  const idle = idleSoldiers(c, ORDER_IDLE);
  const threat = intruder(c);
  if (threat && idle.length > 0) {
    out.push({ kind: 'attackMove', units: idle, x: threat[0], y: threat[1] });
    return;
  }
  if (w.tick < options.warAtTick || idle.length < options.waveMin) return;
  if (memory.lastWave >= 0 && w.tick - memory.lastWave < options.waveEveryTicks) return;
  const goal = waveTarget(c);
  if (!goal || idle.length * 1000 < goal.guards * WAVE_ADVANTAGE_MILLI) return;
  out.push({ kind: 'attackMove', units: idle, x: goal.x, y: goal.y });
  memory.lastWave = w.tick;
}
