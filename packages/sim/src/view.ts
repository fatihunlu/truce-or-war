/**
 * Builds the render snapshot for one viewing side. Other sides' units are
 * included only on tiles the viewer can see right now, so the main thread
 * never receives information the player should not have.
 */
import {
  ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, ENT_Y, META_FLAG_BUILDING, META_FLAG_CAPITAL, META_FLAG_CONSTRUCTING, META_FLAG_MOVING, packMeta,
} from '@truce-or-war/protocol';
import { C_BUILDING, C_CAPITAL, C_COMPLETE, C_MOVING, C_POSITION } from './ecs/columns.js';
import { handleOf } from './ecs/entities.js';
import { FX_SHIFT } from './math/fixed.js';
import { isVisible } from './systems/fog.js';
import type { World } from './world.js';

/** Fills `out` (capacity * ENT_STRIDE ints) and returns the slot count written. Viewer -1 sees everything. */
export function writeRenderSnapshot(w: World, viewer: number, out: Int32Array): number {
  const c = w.cols;
  const { alive, highWater } = w.entities;
  for (let s = 0; s < highWater; s++) {
    const o = s * ENT_STRIDE;
    const mask = c.mask[s]!;
    const owner = c.owner[s]!;
    const show =
      alive[s] === 1 &&
      (mask & C_POSITION) !== 0 &&
      (viewer < 0 || owner === viewer || isVisible(w, viewer, c.posX[s]! >> FX_SHIFT, c.posY[s]! >> FX_SHIFT));
    if (!show) {
      out[o + ENT_HANDLE] = 0;
      continue;
    }
    out[o + ENT_HANDLE] = handleOf(w.entities, s);
    out[o + ENT_X] = c.posX[s]!;
    out[o + ENT_Y] = c.posY[s]!;
    let flags = (mask & C_MOVING) !== 0 ? META_FLAG_MOVING : 0;
    if ((mask & C_BUILDING) !== 0) {
      flags |= META_FLAG_BUILDING;
      if ((mask & C_COMPLETE) === 0) flags |= META_FLAG_CONSTRUCTING;
      if ((mask & C_CAPITAL) !== 0) flags |= META_FLAG_CAPITAL;
    }
    out[o + ENT_META] = packMeta(owner, c.kind[s]!, flags);
  }
  return highWater;
}
