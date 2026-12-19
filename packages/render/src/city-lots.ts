/**
 * Where a city's works stand on its 5-tile footprint (decision 0073). Work
 * `k` (content CITY_WORKS index) always takes lot `k`, so a city keeps its
 * plan as it grows; lots without a work hold a garden or a yard. The models
 * are in tools/src/city-recipes.ts. Pure, for tests.
 *
 * Four lots face the camera before the town and six flank it. They keep
 * inside the ring of the watch defences and off the flag's corner. Works
 * beyond the lots (there are none yet) count but are not drawn.
 */

/** Lot centres, relative to the city's centre, in tiles: (x, z), +z toward the camera. */
export const CITY_LOTS: readonly (readonly [number, number])[] = [
  [-1.66, 1.62], // bakery
  [-1.72, 0.3], // sawmill
  [1.72, 0.3], // foundry
  [0.36, 1.62], // printing house
  [-0.65, 1.62], // mint
  [1.32, 1.62], // playhouse
  [-1.72, -0.66], [1.72, -0.66], [-1.72, -1.62], [1.72, -1.62],
];

/** Edge of a lot's ground (LOT in tools/src/city-recipes.ts). */
export const LOT_SIZE = 0.86;

/** The model on an empty lot: a kitchen garden (0), a green with a tree (1) or a yard with barrels (2). */
export const YARDS: readonly number[] = [1, 2, 0, 1, 0, 0, 0, 2, 1, 1];
