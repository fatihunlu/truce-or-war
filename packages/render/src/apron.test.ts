import { describe, expect, it } from 'vitest';
import type { BufferAttribute } from 'three/webgpu';
import { APRON_RINGS, CONTINUE_REACH, TUCK, TUCK_DEPTH, apronHeight, createApron, outsideDistance } from './apron.js';
import { apronWaterGeometry } from './water.js';

const W = 64;
const WATER = -0.35;
const flat = (): number => 0.3;

describe('land past the map edge', () => {
  it('measures the distance outside the map, 0 on it', () => {
    expect(outsideDistance(10, 10, W, W)).toBe(0);
    expect(outsideDistance(0, 30, W, W)).toBe(0);
    expect(outsideDistance(-3, 30, W, W)).toBe(3);
    expect(outsideDistance(30, W + 2, W, W)).toBe(2);
    expect(outsideDistance(-3, -4, W, W)).toBe(5);
  });

  it('starts at the map height on the edge and carries it on smoothly', () => {
    const edge = (x: number, z: number): number => 0.5 + 0.01 * x + 0.02 * z;
    const at = apronHeight(edge, W, W, 1, WATER);
    expect(at(10, 20)).toBe(edge(10, 20));
    expect(at(0, 20)).toBe(edge(0, 20));
    expect(Math.abs(at(-0.05, 20) - edge(0, 20))).toBeLessThan(0.01);
    expect(Math.abs(at(30, W + 0.05) - edge(30, W))).toBeLessThan(0.01);
  });

  it('keeps generated land above the water, with ranges rising far out', () => {
    const at = apronHeight(flat, W, W, 1, WATER);
    let low = Infinity;
    let high = -Infinity;
    for (let k = 0; k < 4000; k++) {
      const a = (k * 2.399963) % (Math.PI * 2);
      const r = CONTINUE_REACH + 2 + (k % 200) * 1.2;
      const x = W / 2 + Math.cos(a) * (W / 2 + r);
      const z = W / 2 + Math.sin(a) * (W / 2 + r);
      if (outsideDistance(x, z, W, W) < CONTINUE_REACH + 2) continue;
      const h = at(x, z);
      low = Math.min(low, h);
      if (outsideDistance(x, z, W, W) > 60) high = Math.max(high, h);
    }
    expect(low).toBeGreaterThan(WATER + 0.05);
    expect(high).toBeGreaterThan(10);
  });

  it('runs a lake on the edge on past it until the land rises out of it', () => {
    const lake = (): number => -1.5;
    const at = apronHeight(lake, W, W, 1, WATER);
    let under = 0;
    for (let z = 4; z < W - 4; z++) if (at(-2, z) < WATER) under++;
    expect(under).toBe(W - 8);
    for (let z = 4; z < W - 4; z++) expect(at(-CONTINUE_REACH - 6, z)).toBeGreaterThan(WATER);
    // The water past the edge covers where the land dips under it, and nothing on dry land.
    const water = apronWaterGeometry(W, W, at, 16)!;
    expect(water).not.toBeNull();
    const pos = water.getAttribute('position') as BufferAttribute;
    for (let v = 0; v < pos.count; v++) expect(outsideDistance(pos.getX(v), pos.getZ(v), W, W)).toBeLessThanOrEqual(17);
    expect(apronWaterGeometry(W, W, apronHeight(flat, W, W, 1, WATER), 16)).toBeNull();
  });

  it('lets a mountain on the edge run on as a ridge that ends within the continuing band', () => {
    const at = apronHeight(() => 5, W, W, 3, WATER);
    const plain = apronHeight(() => 0.3, W, W, 3, WATER);
    let lifted = 0;
    for (let z = 8; z < W - 8; z += 2) if (at(-6, z) > plain(-6, z) + 1) lifted++;
    expect(lifted).toBeGreaterThan(20);
    for (let z = 8; z < W - 8; z += 2) expect(Math.abs(at(-CONTINUE_REACH - 1, z) - plain(-CONTINUE_REACH - 1, z))).toBeLessThan(1e-9);
  });
});

describe('the apron mesh', () => {
  const at = apronHeight(flat, W, W, 1, WATER);
  const apron = createApron(W, W, at, 1);
  const g = apron.geometry;
  const pos = g.getAttribute('position') as BufferAttribute;
  const index = g.getIndex()!;

  it('has no cracks: every inner edge is shared by two faces, open only at the tuck and the rim', () => {
    const uses = new Map<string, number>();
    for (let t = 0; t < index.count; t += 3) {
      const tri = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
      for (let e = 0; e < 3; e++) {
        const a = tri[e]!;
        const b = tri[(e + 1) % 3]!;
        const key = a < b ? `${a},${b}` : `${b},${a}`;
        uses.set(key, (uses.get(key) ?? 0) + 1);
      }
    }
    // Distance past the map along the nearer axis: the rings are squares.
    const out = (x: number, z: number): number => Math.max(-x, x - W, -z, z - W, 0);
    let reach = 0;
    for (let v = 0; v < pos.count; v++) reach = Math.max(reach, out(pos.getX(v), pos.getZ(v)));
    for (const [key, n] of uses) {
      expect(n).toBeLessThanOrEqual(2);
      if (n === 2) continue;
      for (const v of key.split(',').map(Number)) {
        const x = pos.getX(v);
        const z = pos.getZ(v);
        const tuck = x >= TUCK - 1e-6 && x <= W - TUCK + 1e-6 && z >= TUCK - 1e-6 && z <= W - TUCK + 1e-6;
        const rim = out(x, z) > reach - 30;
        expect(tuck || rim).toBe(true);
      }
    }
  });

  it('faces up, matches the map height on the edge and tucks under it inside', () => {
    for (let t = 0; t < index.count; t += 3) {
      const [a, b, c] = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
      const ux = pos.getX(b) - pos.getX(a);
      const uz = pos.getZ(b) - pos.getZ(a);
      const vx = pos.getX(c) - pos.getX(a);
      const vz = pos.getZ(c) - pos.getZ(a);
      // y of the cross product (b - a) x (c - a), with the heights left out: the triangle's winding seen from above.
      expect(uz * vx - ux * vz).toBeGreaterThan(0);
    }
    let edge = 0;
    let tucked = 0;
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v);
      const z = pos.getZ(v);
      if (x > 0 && z > 0 && x < W && z < W) {
        expect(pos.getY(v)).toBeCloseTo(0.3 - TUCK_DEPTH, 5);
        tucked++;
      } else if (outsideDistance(x, z, W, W) === 0) {
        expect(pos.getY(v)).toBeCloseTo(0.3, 5);
        edge++;
      }
    }
    // Half a tile apart all round the edge, and on the tuck's ring.
    expect(edge).toBe(W * 4 * 2);
    expect(tucked).toBe((W - 1) * 4 * 2);
  });

  it('reaches far enough on every side that the camera never sees past it (full-size map)', () => {
    const size = 256;
    const big = createApron(size, size, apronHeight(flat, size, size, 1, WATER), 1).geometry.getAttribute('position') as BufferAttribute;
    let [west, east, north, south] = [0, 0, 0, 0];
    for (let v = 0; v < big.count; v++) {
      west = Math.max(west, -big.getX(v));
      east = Math.max(east, big.getX(v) - size);
      north = Math.max(north, -big.getZ(v));
      south = Math.max(south, big.getZ(v) - size);
    }
    const reach = APRON_RINGS.reduce((s, r) => s + r.size * r.count, 0);
    expect(reach).toBe(512);
    for (const side of [west, east, north, south]) expect(side).toBeGreaterThan(reach - 10);
  });

  it('re-reads heights near the edge after levelling there, and nothing else', () => {
    let lift = 0;
    const live = (x: number, z: number): number => at(x, z) + (x < 8 && z > 20 && z < 30 ? lift : 0);
    const mesh = createApron(W, W, live, 1);
    const p = mesh.geometry.getAttribute('position') as BufferAttribute;
    const before = Float32Array.from(p.array as Float32Array);
    lift = 0.5;
    mesh.refresh(0, 22, 3, 28);
    let moved = 0;
    for (let v = 0; v < p.count; v++) {
      if (p.getY(v) === before[v * 3 + 1]) continue;
      moved++;
      expect(p.getZ(v)).toBeGreaterThan(20);
      expect(p.getZ(v)).toBeLessThan(30);
    }
    expect(moved).toBeGreaterThan(10);
  });
});
