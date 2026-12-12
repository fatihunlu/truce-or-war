/**
 * Simple separation: units closer than the separation distance push each
 * other apart. Pairs are found through per-tile buckets; all pushes are
 * computed first and applied afterwards, so the result does not depend on
 * processing order.
 */
import { MOVEMENT } from '@truce-or-war/content';
import { C_MOVER, C_MOVING, type Columns } from '../ecs/columns.js';
import { FX_ONE, FX_SHIFT, floorDiv } from '../math/fixed.js';
import { fxLength } from '../math/isqrt.js';
import type { World } from '../world.js';
import { moveTo } from './movement.js';
import { isShip } from '../nav/orders.js';

const SEP = Math.floor((MOVEMENT.separationMilli * FX_ONE) / 1000);
const STRENGTH = MOVEMENT.separationStrengthMilli;

interface Buffers {
  head: Int32Array;
  next: Int32Array;
  pushX: Int32Array;
  pushY: Int32Array;
}

/** Scratch buffers per world; contents never survive a tick. */
const scratch = new WeakMap<World, Buffers>();

function buffers(w: World): Buffers {
  let b = scratch.get(w);
  if (!b) {
    const cap = w.entities.capacity;
    b = { head: new Int32Array(w.map.width * w.map.height), next: new Int32Array(cap), pushX: new Int32Array(cap), pushY: new Int32Array(cap) };
    scratch.set(w, b);
  }
  return b;
}

/** A citizen with a task that has stopped moving is at work and holds its spot. */
function isPinned(c: Columns, s: number): boolean {
  // A siege engine that is set up, or setting up or packing, stands fast too (decision 0072).
  return (c.task[s] !== 0 && (c.mask[s]! & C_MOVING) === 0) || c.deploy[s] !== 0;
}

export function separationSystem(w: World): void {
  const c = w.cols;
  const { alive, highWater } = w.entities;
  const width = w.map.width;
  const height = w.map.height;
  const b = buffers(w);
  b.head.fill(-1);

  for (let s = 0; s < highWater; s++) {
    b.pushX[s] = 0;
    b.pushY[s] = 0;
    if (alive[s] !== 1 || (c.mask[s]! & C_MOVER) === 0) continue;
    const t = (c.posY[s]! >> FX_SHIFT) * width + (c.posX[s]! >> FX_SHIFT);
    b.next[s] = b.head[t]!;
    b.head[t] = s;
  }

  for (let s = 0; s < highWater; s++) {
    if (alive[s] !== 1 || (c.mask[s]! & C_MOVER) === 0) continue;
    const sx = c.posX[s]!;
    const sy = c.posY[s]!;
    const tx = sx >> FX_SHIFT;
    const ty = sy >> FX_SHIFT;
    for (let y = Math.max(0, ty - 1); y <= Math.min(height - 1, ty + 1); y++) {
      for (let x = Math.max(0, tx - 1); x <= Math.min(width - 1, tx + 1); x++) {
        for (let o = b.head[y * width + x]!; o !== -1; o = b.next[o]!) {
          if (o <= s) continue; // each pair once
          // A ship by the shore and a soldier on the beach do not push each other.
          if (isShip(w, s) !== isShip(w, o)) continue;
          let dx = c.posX[o]! - sx;
          let dy = c.posY[o]! - sy;
          if (Math.abs(dx) >= SEP || Math.abs(dy) >= SEP) continue;
          let dist = fxLength(dx, dy);
          if (dist >= SEP) continue;
          if (dist === 0) {
            // Exactly stacked: split along a direction derived from the pair.
            dx = (s + o) & 1 ? FX_ONE : 0;
            dy = (s + o) & 1 ? 0 : FX_ONE;
            dist = FX_ONE;
          }
          // Working citizens hold their spot: they are never pushed, and the
          // other unit takes the whole push. Otherwise each moves half.
          const pinS = isPinned(c, s);
          const pinO = isPinned(c, o);
          if (pinS && pinO) continue;
          // A unit on its way passes through its own side's units that stand
          // still, so an order never shoves bystanders aside (owner's report,
          // 2026-11-28). Enemies still push each other, so lines hold.
          if (((c.mask[s]! ^ c.mask[o]!) & C_MOVING) !== 0 && c.owner[s] === c.owner[o]) continue;
          const share = pinS || pinO ? 1000 : 2000;
          const push = floorDiv((SEP - dist) * STRENGTH, share);
          const px = floorDiv(dx * push, dist);
          const py = floorDiv(dy * push, dist);
          if (!pinS) {
            b.pushX[s] = b.pushX[s]! - px;
            b.pushY[s] = b.pushY[s]! - py;
          }
          if (!pinO) {
            b.pushX[o] = b.pushX[o]! + px;
            b.pushY[o] = b.pushY[o]! + py;
          }
        }
      }
    }
  }

  const maxX = width * FX_ONE - 1;
  const maxY = height * FX_ONE - 1;
  for (let s = 0; s < highWater; s++) {
    if (b.pushX[s] === 0 && b.pushY[s] === 0) continue;
    const nx = Math.min(maxX, Math.max(0, c.posX[s]! + b.pushX[s]!));
    const ny = Math.min(maxY, Math.max(0, c.posY[s]! + b.pushY[s]!));
    moveTo(w, s, nx, ny);
  }
}
