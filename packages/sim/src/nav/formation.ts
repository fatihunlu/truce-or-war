/**
 * Formations (decision 0063): where each unit of a group stands at the end of
 * a move, and which unit takes which spot.
 *
 * A formation is centred on the target and faces the way the group marches,
 * from its centroid to the target (a group re-forming where it stands keeps
 * its facing). Ranks fill front to back by unit class (FORMATION_CLASS_ORDER),
 * then by how far forward each unit already is; within a rank the units keep
 * their left-to-right order, so their paths do not cross. A spot on a blocked
 * tile, or one cut off from the target, moves to the nearest open tile that
 * is reachable and not yet taken.
 */
import { FORMATION_CLASS_ORDER, UNIT_KINDS, type FormationKind } from '@truce-or-war/content';
import { FX_ONE, floorDiv, fxMul, type Fx } from '../math/fixed.js';
import { isqrt } from '../math/isqrt.js';
import { ANGLE_QUARTER, fxAtan2, fxDirection, type Angle } from '../math/trig.js';
import type { World } from '../world.js';
import { passable, regionAt, tileCenter, tileOfFx } from './grid.js';

/** Facing used when a standing group with no facing yet re-forms: +y. */
export const DEFAULT_FACING: Angle = ANGLE_QUARTER;
/** How far (tiles) a blocked spot looks for an open tile before falling back to the target. */
const SPOT_SEARCH_RADIUS = 6;

export interface FormationPlan {
  /** Destination per input slot, same order, Q16.16 tiles. */
  readonly x: Fx[];
  readonly y: Fx[];
  /** The way the formation faces. */
  readonly facing: Angle;
}

/** Units per full rank and the number of ranks for `n` units (n >= 1). */
export function formationSize(f: FormationKind, n: number): { width: number; ranks: number } {
  let want: number;
  if (f.shape === 'line') want = f.maxWidth;
  else if (f.shape === 'column') want = floorDiv(n + 5, 6);
  else {
    // About twice as wide as deep: ceil(sqrt(2n)).
    const r = isqrt(2 * n);
    want = r * r < 2 * n ? r + 1 : r;
  }
  want = Math.max(1, Math.min(want, n, f.maxWidth));
  // Even out the ranks: the fewest ranks that fit, then the narrowest width for them.
  const ranks = floorDiv(n + want - 1, want);
  return { width: floorDiv(n + ranks - 1, ranks), ranks };
}

/** Front-to-back class order of a unit kind. */
function classRank(kind: number): number {
  const cls = UNIT_KINDS[kind]?.unitClass;
  // Ships and siege engines (decision 0072) have no rank of their own: engines come last, behind the troops.
  const i = cls && cls !== 'naval' && cls !== 'siege' ? FORMATION_CLASS_ORDER.indexOf(cls) : -1;
  return i < 0 ? FORMATION_CLASS_ORDER.length : i;
}

/**
 * Plans a formation for `slots` around the target (tx, ty), whose tile
 * (goalX, goalY) is open. Each unit sets off from (fromX, fromY): where it
 * stands, or where its queued orders end. `fallbackFacing` is used when the
 * group already stands on the target (re-forming in place).
 */
export function planFormation(
  w: World,
  slots: readonly number[],
  fromX: readonly Fx[],
  fromY: readonly Fx[],
  f: FormationKind,
  tx: Fx,
  ty: Fx,
  goalX: number,
  goalY: number,
  fallbackFacing: Angle,
): FormationPlan {
  const c = w.cols;
  const n = slots.length;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += fromX[i]!;
    sumY += fromY[i]!;
  }
  const cx = floorDiv(sumX, n);
  const cy = floorDiv(sumY, n);
  const dx = tx - cx;
  const dy = ty - cy;
  // |dx|, |dy| < 2^24 on maps up to 256 tiles, so the squares stay exact.
  const facing = dx * dx + dy * dy >= FX_ONE * FX_ONE ? fxAtan2(dy, dx) : fallbackFacing;
  const [fx, fy] = fxDirection(facing);
  const rx = -fy;
  const ry = fx;

  // Order: class, then the most forward first, then slot.
  const depth = slots.map((_, i) => (fromX[i]! - cx) * fx + (fromY[i]! - cy) * fy);
  const across = slots.map((_, i) => (fromX[i]! - cx) * rx + (fromY[i]! - cy) * ry);
  const cls = slots.map((s) => classRank(c.kind[s]!));
  const order = slots.map((_, i) => i);
  order.sort((a, b) => cls[a]! - cls[b]! || depth[b]! - depth[a]! || slots[a]! - slots[b]!);

  const { width, ranks } = formationSize(f, n);
  const outX = new Array<Fx>(n).fill(0);
  const outY = new Array<Fx>(n).fill(0);
  const maxX = w.map.width * FX_ONE - 1;
  const maxY = w.map.height * FX_ONE - 1;
  const g = w.nav.grid;
  const region = regionAt(g, goalX, goalY);
  const taken = new Map<number, number>();
  const blocked: number[] = [];

  for (let k = 0, at = 0; k < ranks; k++) {
    const m = Math.min(width, n - at);
    const rank = order.slice(at, at + m);
    at += m;
    rank.sort((a, b) => across[a]! - across[b]! || slots[a]! - slots[b]!);
    const along = floorDiv((ranks - 1 - 2 * k) * f.rankMilli * FX_ONE, 2000);
    rank.forEach((i, j) => {
      const side = floorDiv((2 * j - (m - 1)) * f.spacingMilli * FX_ONE, 2000);
      const x = Math.min(maxX, Math.max(0, tx + fxMul(along, fx) + fxMul(side, rx)));
      const y = Math.min(maxY, Math.max(0, ty + fxMul(along, fy) + fxMul(side, ry)));
      outX[i] = x;
      outY[i] = y;
      const sx = tileOfFx(x);
      const sy = tileOfFx(y);
      if (passable(g, sx, sy) && regionAt(g, sx, sy) === region) {
        const t = sy * w.map.width + sx;
        taken.set(t, (taken.get(t) ?? 0) + 1);
      } else {
        blocked.push(i);
      }
    });
  }

  // Blocked spots, in planning order: the nearest open, reachable, untaken tile.
  for (const i of blocked) {
    const t = nearestFree(w, tileOfFx(outX[i]!), tileOfFx(outY[i]!), region, taken);
    if (t < 0) {
      outX[i] = tileCenter(goalX);
      outY[i] = tileCenter(goalY);
      continue;
    }
    taken.set(t, 1);
    const sx = t % w.map.width;
    outX[i] = tileCenter(sx);
    outY[i] = tileCenter((t - sx) / w.map.width);
  }
  return { x: outX, y: outY, facing };
}

/** Nearest open tile in `region` that no spot uses yet, in square rings, row-major within a ring; -1 if none. */
function nearestFree(w: World, cx: number, cy: number, region: number, taken: ReadonlyMap<number, number>): number {
  const g = w.nav.grid;
  for (let r = 1; r <= SPOT_SEARCH_RADIUS; r++) {
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
        if (!passable(g, x, y) || regionAt(g, x, y) !== region) continue;
        const t = y * w.map.width + x;
        if (!taken.has(t)) return t;
      }
    }
  }
  return -1;
}
