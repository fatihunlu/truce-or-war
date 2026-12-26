/** Helpers for tests only. */
import type { World } from './world.js';

/** A nation index with no nation behind it: no powers, no special unit, so a test sees the common rules alone. */
export const PLAIN_NATION = 255;

export function plainNations(w: World): World {
  w.sides.nation.fill(PLAIN_NATION);
  return w;
}
