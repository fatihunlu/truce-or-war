import { describe, expect, it } from 'vitest';
import { TILE } from '@truce-or-war/content';
import { type BufferAttribute, type Mesh } from 'three/webgpu';
import { QUALITY } from './quality.js';
import { Heightfield, createTerrain } from './terrain.js';
import { RING_CELL, RING_REACH, SHORE, WATER_LEVEL, lakeCover, shoreAt, shoreField, waterGeometry, waveSlopes } from './water.js';

const W = 64;

/** Open ground with a large lake and a small pond across the 32-tile chunk edge. */
function tiles(): Uint8Array {
  const t = new Uint8Array(W * W).fill(TILE.open);
  for (let z = 10; z < 30; z++) for (let x = 8; x < 30; x++) t[z * W + x] = TILE.lake;
  for (let z = 44; z < 50; z++) for (let x = 29; x < 36; x++) t[z * W + x] = TILE.lake;
  return t;
}

const lakeFlags = (t: Uint8Array): Uint8Array => t.map((b) => (b === TILE.lake ? 1 : 0));
const isLake = (t: Uint8Array, x: number, z: number): boolean => x >= 0 && z >= 0 && x < W && z < W && t[z * W + x] === TILE.lake;

describe('water', () => {
  it('keeps each fish ring inside its own cell (the shader looks at one cell per pixel)', () => {
    // The ring's centre is at least RING_REACH from the cell's sides and it grows to at most RING_REACH.
    expect(RING_REACH * 2).toBeLessThan(RING_CELL);
  });

  it('keeps the water line between lake and land: wet at lake tile centres, dry at land tile centres', () => {
    const t = tiles();
    const field = shoreField(lakeFlags(t), W, W);
    for (let z = 0; z < W; z++) {
      for (let x = 0; x < W; x++) {
        const v = shoreAt(field, W, x + 0.5, z + 0.5);
        if (isLake(t, x, z)) expect(v).toBeGreaterThan(SHORE);
        else expect(v).toBeLessThan(SHORE);
      }
    }
  });

  it('rounds a stepped shore into a slanted line instead of following the tile grid', () => {
    // A lake below the diagonal x + z < 40: its edge is a staircase of whole tiles.
    const w = 48;
    const lake = new Uint8Array(w * w);
    for (let z = 0; z < w; z++) for (let x = 0; x < w; x++) lake[z * w + x] = x + z < 40 ? 1 : 0;
    const field = shoreField(lake, w, w);
    const crossing = (z: number): number => {
      let x = 10;
      while (shoreAt(field, w, x, z) > SHORE) x += 0.01;
      return x;
    };
    // Within one tile row, the water line keeps moving: about a quarter tile per quarter tile, not a step.
    const xs = [20.125, 20.375, 20.625, 20.875].map(crossing);
    for (let i = 1; i < xs.length; i++) {
      const step = xs[i - 1]! - xs[i]!;
      expect(step).toBeGreaterThan(0.08);
      expect(step).toBeLessThan(0.45);
    }
  });

  it('keeps the ground under the water wherever the water shows, and deepens the bed smoothly from the shore', () => {
    const t = tiles();
    const hf = new Heightfield(W, W, t, 1);
    const depth = (x: number, z: number): number => WATER_LEVEL - hf.sample(x, z);
    // Wherever the water shows (the shore field inside the line), the ground is under it.
    const field = shoreField(lakeFlags(t), W, W);
    let wet = 0;
    for (let z = 8; z <= 32; z += 0.25) {
      for (let x = 6; x <= 32; x += 0.25) {
        if (shoreAt(field, W, x, z) <= SHORE) continue;
        expect(depth(x, z)).toBeGreaterThan(0);
        wet++;
      }
    }
    expect(wet).toBeGreaterThan(5000);
    // The first bed corners in from the shore are shallow, the next deeper, the middle deep.
    for (let x = 12; x < 26; x++) {
      expect(depth(x, 11)).toBeLessThan(0.6);
      expect(depth(x, 12)).toBeGreaterThan(depth(x, 11));
    }
    expect(depth(19, 20)).toBeGreaterThan(1.2);
  });

  it('covers each lake tile and its shore ring with water exactly once, even across chunk edges (regression: darker strips)', () => {
    const w = 70;
    const lake = new Float32Array(w * 4);
    // A lake running across the 32-tile chunk edge.
    for (let x = 28; x < 37; x++) lake[1 * w + x] = 1;
    const cover = lakeCover(lake, w, 4);
    for (let z = 0; z < 4; z++) {
      for (let x = 0; x < w; x++) {
        const near = z <= 2 && x >= 27 && x <= 37;
        expect(cover[z * w + x]).toBe(near ? 1 : 0);
      }
    }
  });

  it('draws one quad per ground cell of each covered tile, split like the ground, with the exact depth of the ground under it', () => {
    const t = tiles();
    const hf = new Heightfield(W, W, t, 1);
    const built = waterGeometry(hf, lakeFlags(t))!;
    const pos = built.geometry.getAttribute('position') as BufferAttribute;
    const depth = built.geometry.getAttribute('depth') as BufferAttribute;
    const quads = new Map<string, number>();
    for (let v = 0; v < pos.count; v += 6) {
      const key = `${Math.min(pos.getX(v), pos.getX(v + 1), pos.getX(v + 2))},${Math.min(pos.getZ(v), pos.getZ(v + 1), pos.getZ(v + 2))}`;
      quads.set(key, (quads.get(key) ?? 0) + 1);
    }
    expect([...quads.values()].every((n) => n === 1)).toBe(true);
    expect(quads.size).toBe((24 * 22 + 9 * 8) * hf.res * hf.res);
    // The pond across the chunk edge is covered on both sides.
    expect(quads.has('31,46') && quads.has('32,46')).toBe(true);
    for (let v = 0; v < pos.count; v++) {
      expect(pos.getY(v)).toBeCloseTo(WATER_LEVEL, 6);
      expect(depth.getX(v)).toBeCloseTo(WATER_LEVEL - hf.sample(Math.min(pos.getX(v), W - 1e-4), Math.min(pos.getZ(v), W - 1e-4)), 3);
    }
    // Inside a triangle the interpolated depth matches the ground's own triangle (same diagonal).
    for (const v of [0, 3]) {
      const cx = (pos.getX(v) + pos.getX(v + 1) + pos.getX(v + 2)) / 3;
      const cz = (pos.getZ(v) + pos.getZ(v + 1) + pos.getZ(v + 2)) / 3;
      const mean = (depth.getX(v) + depth.getX(v + 1) + depth.getX(v + 2)) / 3;
      expect(mean).toBeCloseTo(WATER_LEVEL - hf.sample(cx, cz), 5);
    }
  });

  it('builds no water on a map without lakes', () => {
    const open = new Uint8Array(W * W).fill(TILE.open);
    expect(waterGeometry(new Heightfield(W, W, open, 1), lakeFlags(open))).toBeNull();
    const terrain = createTerrain(W, W, open, 1, null);
    expect(() => terrain.setWaterDetail(true)).not.toThrow();
  });

  it('keeps depths in step with levelling near the shore', () => {
    const terrain = createTerrain(W, W, tiles(), 1, null);
    const mesh = terrain.group.children.find((c) => (c as Mesh).geometry?.getAttribute('depth')) as Mesh;
    const depth = mesh.geometry.getAttribute('depth') as BufferAttribute;
    const pos = mesh.geometry.getAttribute('position') as BufferAttribute;
    const before = Float32Array.from(depth.array as Float32Array);
    terrain.flatten(18, 32, 1);
    expect((depth.array as Float32Array).some((d, i) => Math.abs(d - before[i]!) > 1e-4)).toBe(true);
    for (let v = 0; v < pos.count; v++) {
      const x = Math.min(pos.getX(v), W - 1e-4);
      const z = Math.min(pos.getZ(v), W - 1e-4);
      expect(depth.getX(v)).toBeCloseTo(WATER_LEVEL - terrain.heightfield.sample(x, z), 3);
    }
  });

  it('switches between simple water on low and full water above it', () => {
    expect(QUALITY.low.fullWater).toBe(false);
    expect(QUALITY.medium.fullWater && QUALITY.high.fullWater).toBe(true);
    const terrain = createTerrain(W, W, tiles(), 1, null);
    const mesh = terrain.group.children.find((c) => (c as Mesh).geometry?.getAttribute('depth')) as Mesh;
    terrain.setWaterDetail(false);
    const simple = mesh.material;
    terrain.setWaterDetail(true);
    expect(mesh.material).not.toBe(simple);
    expect(mesh.castShadow).toBe(false);
  });

  it('makes a seamless, balanced wave slope map', () => {
    const n = 64;
    const map = waveSlopes(n, 7);
    const ch = (x: number, z: number, c: number): number => map[(((z + n) % n) * n + ((x + n) % n)) * 4 + c]!;
    let sx = 0;
    let sz = 0;
    let lo = 255;
    let hi = 0;
    for (let z = 0; z < n; z++) {
      for (let x = 0; x < n; x++) {
        sx += ch(x, z, 0) - 127.5;
        sz += ch(x, z, 1) - 127.5;
        lo = Math.min(lo, ch(x, z, 0), ch(x, z, 1));
        hi = Math.max(hi, ch(x, z, 0), ch(x, z, 1));
      }
    }
    // No overall tilt, and the full range is used.
    expect(Math.abs(sx / (n * n))).toBeLessThan(2);
    expect(Math.abs(sz / (n * n))).toBeLessThan(2);
    expect(Math.min(lo, 255 - hi)).toBeLessThan(8);
    // Seamless: the wrap seam is no rougher than the rest of the map.
    let seam = 0;
    let inner = 0;
    for (let z = 0; z < n; z++) {
      seam = Math.max(seam, Math.abs(ch(0, z, 3) - ch(n - 1, z, 3)));
      inner = Math.max(inner, Math.abs(ch(n / 2, z, 3) - ch(n / 2 - 1, z, 3)));
    }
    expect(seam).toBeLessThanOrEqual(inner + 8);
  });
});
