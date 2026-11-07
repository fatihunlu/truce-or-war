/**
 * Builds the render snapshot for one viewing side. Other sides' units are
 * included only on tiles the viewer can see right now, so the main thread
 * never receives information the player should not have.
 */
import {
  ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, ENT_Y, META_FACING_SHIFT, META_FLAG_BUILDING, META_FLAG_CAPITAL, META_FLAG_CONSTRUCTING,
  META_FLAG_MOVING, META_FLAG_WORKING, META_WORK_SHIFT, WORK_BUILD, WORK_CHOP, WORK_FARM, WORK_MINE, WORK_STUDY, packMeta,
} from '@truce-or-war/protocol';
import { buildingSlot, distanceToFootprint, isComplete, kindOf, maxHp } from './buildings/buildings.js';
import { FX_ONE } from './math/fixed.js';
import { fxAtan2 } from './math/trig.js';
import { TASK_NONE } from './systems/tasks.js';
import { C_BUILDING, C_CAPITAL, C_COMPLETE, C_MOVING, C_POSITION } from './ecs/columns.js';
import { handleOf } from './ecs/entities.js';
import { FX_SHIFT } from './math/fixed.js';
import { isVisible } from './systems/fog.js';
import type { World } from './world.js';

const WORK_BY_RESOURCE: Readonly<Record<string, number>> = { food: WORK_FARM, timber: WORK_CHOP, metal: WORK_MINE, knowledge: WORK_STUDY };

/**
 * Cosmetic work flags for a citizen standing at its task building: the work
 * type and the facing toward the building. 0 when not working.
 */
function workFlags(w: World, s: number): number {
  const c = w.cols;
  if (c.task[s] === TASK_NONE || (c.mask[s]! & C_MOVING) !== 0) return 0;
  const b = buildingSlot(w, c.taskTarget[s]!);
  if (b < 0 || distanceToFootprint(w, b, c.posX[s]!, c.posY[s]!) > FX_ONE) return 0;
  const gather = isComplete(w, b) && c.hp[b]! >= maxHp(w, b);
  const type = gather ? (WORK_BY_RESOURCE[kindOf(w, b).workers?.resource ?? ''] ?? 0) : WORK_BUILD;
  if (type === 0) return 0;
  // Angle units: 4096 per turn; 16 per facing step (256 per turn).
  const facing = fxAtan2(c.posY[b]! - c.posY[s]!, c.posX[b]! - c.posX[s]!) >> 4;
  return META_FLAG_WORKING | (type << META_WORK_SHIFT) | (facing << META_FACING_SHIFT);
}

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
    let flags = (mask & C_MOVING) !== 0 ? META_FLAG_MOVING : workFlags(w, s);
    if ((mask & C_BUILDING) !== 0) {
      flags |= META_FLAG_BUILDING;
      if ((mask & C_COMPLETE) === 0) flags |= META_FLAG_CONSTRUCTING;
      if ((mask & C_CAPITAL) !== 0) flags |= META_FLAG_CAPITAL;
    }
    out[o + ENT_META] = packMeta(owner, c.kind[s]!, flags);
  }
  return highWater;
}
