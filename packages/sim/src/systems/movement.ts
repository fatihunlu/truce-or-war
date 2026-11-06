/**
 * Straight-line movement toward the target. The pathfinding step replaces
 * the target with path waypoints; this system stays the integrator.
 */
import { C_MOVER, C_MOVING } from '../ecs/columns.js';
import { floorDiv } from '../math/fixed.js';
import { fxLength } from '../math/isqrt.js';
import type { World } from '../world.js';

const REQUIRED = C_MOVER | C_MOVING;

export function movementSystem(w: World): void {
  const c = w.cols;
  const { alive, highWater } = w.entities;
  for (let slot = 0; slot < highWater; slot++) {
    if (alive[slot] !== 1 || (c.mask[slot]! & REQUIRED) !== REQUIRED) continue;
    const dx = c.moveX[slot]! - c.posX[slot]!;
    const dy = c.moveY[slot]! - c.posY[slot]!;
    const dist = fxLength(dx, dy);
    const speed = c.speed[slot]!;
    if (dist <= speed) {
      c.posX[slot] = c.moveX[slot]!;
      c.posY[slot] = c.moveY[slot]!;
      c.mask[slot] = c.mask[slot]! & ~C_MOVING;
      c.moveX[slot] = 0;
      c.moveY[slot] = 0;
      continue;
    }
    // |dx| < 2^24 and speed < 2^20 on a 256-tile map, so the products stay exact.
    c.posX[slot] = c.posX[slot]! + floorDiv(dx * speed, dist);
    c.posY[slot] = c.posY[slot]! + floorDiv(dy * speed, dist);
  }
}
