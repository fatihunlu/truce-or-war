import { describe, expect, it } from 'vitest';
import { TILE } from '@truce-or-war/content';
import { pierFor } from './harbor.js';

const W = 24;
/** A Harbor of size 3 with its footprint at tiles (10..12, 10..12), centre (11.5, 11.5). */
const [CX, CZ, SIZE] = [11.5, 11.5, 3];

function lakes(cells: readonly (readonly [number, number])[]): Uint8Array {
  const tiles = new Uint8Array(W * W);
  for (const [x, z] of cells) tiles[z * W + x] = TILE.lake;
  return tiles;
}
const rect = (x0: number, z0: number, x1: number, z1: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) out.push([x, z]);
  return out;
};
/** The lantern: the last piece, at the pier's head. */
const head = (tiles: Uint8Array): [number, number, number] => {
  const p = pierFor(tiles, W, W, CX, CZ, SIZE).at(-1)!;
  return [p[0], p[1], p[2]];
};

describe('Harbor piers (decision 0069)', () => {
  it('runs out from the side where the sea touches the Harbor', () => {
    // A narrow inlet right at the north edge; a wider sea to the east, but a tile of beach before it.
    const [x, , z] = head(lakes([...rect(11, 4, 11, 9), ...rect(14, 0, 23, 23)]));
    expect(z).toBeLessThan(CZ - SIZE / 2 - 2);
    expect(Math.abs(x - CX)).toBeLessThan(1.5);
  });

  it('crosses a strip of shore and ends over the water, never over land', () => {
    // Only the south-west corner lane reaches the sea, one tile of beach out.
    const tiles = lakes(rect(0, 14, 10, 23));
    const [x, , z] = head(tiles);
    expect(tiles[Math.floor(z) * W + Math.floor(x)]).toBe(TILE.lake);
    expect(z).toBeGreaterThan(CZ + SIZE / 2 + 1);
    expect(x).toBeLessThan(11);
  });
});
