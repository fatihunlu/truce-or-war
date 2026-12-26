import { describe, expect, it } from 'vitest';
import { packModels, unpackModels } from './model-file.js';

const triangle = (x: number, r: number): number[] => [0, 1, 2].flatMap((v) => [x + v, 0.27, -1.5, r, 0.123456789, 1]);

describe('the model file', () => {
  it('gives back what was put in: places to a five-thousandth of a tile, colours exactly', () => {
    const vertices = [...triangle(0.12345, 0.1), ...triangle(3, 0.7), ...triangle(-4, 0.1)];
    const file = packModels(vertices);
    // Two colours, three triangles.
    expect(file.byteLength).toBe(8 + 2 * 12 + 3 * 20);
    const { positions, colors } = unpackModels(file.buffer as ArrayBuffer);
    for (let v = 0; v < 9; v++) {
      for (let c = 0; c < 3; c++) {
        expect(Math.abs(positions[v * 3 + c]! - vertices[v * 6 + c]!)).toBeLessThan(0.00011);
        expect(colors[v * 3 + c]).toBe(Math.fround(vertices[v * 6 + 3 + c]!));
      }
    }
  });

  it('refuses a model too large for it', () => {
    expect(() => packModels(triangle(7, 0))).toThrow(/too far/);
  });
});
