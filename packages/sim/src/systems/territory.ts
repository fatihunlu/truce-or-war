/**
 * Territory: a per-tile owner grid claimed by finished buildings with a
 * territory radius (city centres and forts), plus each side's border bonus.
 *
 * Stage 1 rule: a contested tile keeps its current owner as long as that
 * owner still covers it. Otherwise it goes to the nearest covering source
 * (ties to the lower slot), or becomes unowned.
 */
import { BUILDING_KINDS, nationPower } from '@truce-or-war/content';
import { C_BUILDING, C_COMPLETE } from '../ecs/columns.js';
import { FX_HALF, FX_ONE, FX_SHIFT } from '../math/fixed.js';
import { NO_OWNER, type World } from '../world.js';

interface Scratch {
  covered: Uint16Array;
  bestOwner: Uint8Array;
  bestDist: Float64Array;
}
const scratch = new WeakMap<World, Scratch>();

export function recomputeTerritory(w: World): void {
  const { width, height } = w.map;
  const n = width * height;
  let sc = scratch.get(w);
  if (!sc) {
    sc = { covered: new Uint16Array(n), bestOwner: new Uint8Array(n), bestDist: new Float64Array(n) };
    scratch.set(w, sc);
  }
  sc.covered.fill(0);
  sc.bestDist.fill(Number.MAX_SAFE_INTEGER);
  const c = w.cols;
  const need = C_BUILDING | C_COMPLETE;

  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & need) !== need) continue;
    const base = BUILDING_KINDS[c.kind[s]!]?.territoryRadius;
    if (!base) continue;
    const owner = c.owner[s]!;
    // A vast nation's borders reach further (decision 0083).
    const wide = owner < w.playerCount ? nationPower(w.sides.nation[owner]!, 'borders') : 0;
    const r = base + Math.floor((base * wide) / 1000) + w.sides.borderBonus[owner]!;
    const rFx = r * FX_ONE;
    const r2 = rFx * rFx;
    const px = c.posX[s]!;
    const py = c.posY[s]!;
    const cx = px >> FX_SHIFT;
    const cy = py >> FX_SHIFT;
    for (let y = Math.max(0, cy - r - 1); y <= Math.min(height - 1, cy + r + 1); y++) {
      const dy = y * FX_ONE + FX_HALF - py;
      for (let x = Math.max(0, cx - r - 1); x <= Math.min(width - 1, cx + r + 1); x++) {
        const dx = x * FX_ONE + FX_HALF - px;
        const d = dx * dx + dy * dy;
        if (d > r2) continue;
        const i = y * width + x;
        sc.covered[i] = sc.covered[i]! | (1 << owner);
        if (d < sc.bestDist[i]!) {
          sc.bestDist[i] = d;
          sc.bestOwner[i] = owner;
        }
      }
    }
  }

  const t = w.territory;
  for (let i = 0; i < n; i++) {
    const cov = sc.covered[i]!;
    const cur = t[i]!;
    if (cov === 0) t[i] = NO_OWNER;
    else if (cur !== NO_OWNER && (cov & (1 << cur)) !== 0) continue;
    else t[i] = sc.bestOwner[i]!;
  }
}

/** Hook run when construction finishes. */
export function onBuildingComplete(w: World, slot: number): void {
  if (BUILDING_KINDS[w.cols.kind[slot]!]?.territoryRadius) recomputeTerritory(w);
}

/** Tiles owned per side. */
export function territoryCounts(w: World): number[] {
  const counts = new Array<number>(w.playerCount).fill(0);
  for (const o of w.territory) if (o !== NO_OWNER && o < w.playerCount) counts[o]!++;
  return counts;
}
