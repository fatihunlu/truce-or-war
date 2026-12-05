import { describe, expect, it } from 'vitest';
import { TILE } from '@truce-or-war/content';
import { type BufferGeometry, type InstancedMesh, Matrix4, Vector3 } from 'three/webgpu';
import { float } from 'three/tsl';
import { COVER_MAX_HEIGHT, COVER_RADIUS, FLOWER_KINDS, createGroundCover, flowerGeometry, tileCover, tuftGeometry } from './groundcover.js';
import { QUALITY } from './quality.js';
import { boulderGeometry } from './rocks.js';
import { createTerrain } from './terrain.js';
import { PATH_REACH, createTrodden } from './trodden.js';

const W = 64;

describe('trodden earth and paths', () => {
  const open = (): boolean => false;

  it('stamps soft earth around a building, fading out just beyond its footprint', () => {
    const t = createTrodden(W, W, open, 1);
    t.tread(20, 20, 1);
    expect(t.at(20, 20)).toBeGreaterThan(0.6);
    expect(t.at(21, 20)).toBeGreaterThan(0.2);
    expect(t.at(22, 20)).toBe(0);
  });

  it('joins a new building to the nearest earlier one with a path', () => {
    const t = createTrodden(W, W, open, 1);
    t.tread(20, 20, 1);
    t.tread(30, 20, 1);
    // Somewhere across the line between them (the path bends a little), the ground is trodden.
    for (const x of [24, 25, 26]) {
      let most = 0;
      for (let z = 17; z <= 23; z += 0.25) most = Math.max(most, t.at(x, z));
      expect(most).toBeGreaterThan(0.4);
    }
    // Far from both, nothing.
    expect(t.at(25, 30)).toBe(0);
  });

  it('leaves out a path that would cross water or rock, and one to a building too far away', () => {
    const water = (x: number): boolean => x >= 24 && x < 26;
    const t = createTrodden(W, W, (x) => water(x), 1);
    t.tread(20, 20, 1);
    t.tread(30, 20, 1);
    for (let z = 15; z <= 25; z += 0.25) expect(t.at(25, z)).toBe(0);
    const far = createTrodden(W, W, open, 1);
    far.tread(10, 10, 1);
    far.tread(10 + PATH_REACH + 2, 10, 1);
    expect(far.at(10 + (PATH_REACH + 2) / 2, 10)).toBe(0);
  });

  it('follows buildings as the terrain levels ground for them', () => {
    const tiles = new Uint8Array(W * W).fill(TILE.open);
    const terrain = createTerrain(W, W, tiles, 1, null);
    expect(() => {
      terrain.flatten(20, 20, 1);
      terrain.flatten(26, 22, 1);
    }).not.toThrow();
  });
});

describe('ground cover', () => {
  const lush = { density: 1, dry: 0.1 };
  const yes = (): boolean => true;

  it('gives each tile a fixed set: now and then a small clump of tufts, a few flowers of one colour or a pebble', () => {
    const a = tileCover(5, 7, 1, lush, yes, 4);
    expect(tileCover(5, 7, 1, lush, yes, 4)).toEqual(a);
    let tufts = 0;
    let flowers = 0;
    let pebbles = 0;
    for (let z = 0; z < 40; z++) {
      for (let x = 0; x < 40; x++) {
        const items = tileCover(x, z, 1, lush, yes, 4);
        const colours = new Set(items.filter((i) => i.kind === 'flower').map((i) => i.variant));
        expect(colours.size).toBeLessThanOrEqual(1);
        for (const it of items) {
          expect(it.x).toBeGreaterThanOrEqual(x - 0.25);
          expect(it.x).toBeLessThan(x + 1.25);
          if (it.kind === 'tuft') tufts++;
          else if (it.kind === 'flower') flowers++;
          else pebbles++;
        }
      }
    }
    // Sparse: open grass between clumps, not a tuft on every tile.
    expect(tufts).toBeGreaterThan(1600 * 0.15);
    expect(tufts).toBeLessThan(1600 * 0.5);
    expect(flowers).toBeGreaterThan(10);
    expect(pebbles).toBeGreaterThan(10);
  });

  it('puts nothing on bare tiles, and no single item where it is not allowed', () => {
    expect(tileCover(3, 3, 1, { density: 0, dry: 0 }, yes, 4)).toEqual([]);
    for (let z = 0; z < 20; z++) for (let x = 0; x < 20; x++) for (const it of tileCover(x, z, 1, lush, (px) => px < x + 0.5, 4)) expect(it.x).toBeLessThan(x + 0.5);
  });

  it('builds small upright plants', () => {
    for (const g of [tuftGeometry(), ...Array.from({ length: FLOWER_KINDS }, (_, v) => flowerGeometry(v))]) {
      g.computeBoundingBox();
      expect(g.boundingBox!.min.y).toBeGreaterThanOrEqual(0);
      expect(g.boundingBox!.max.y).toBeGreaterThan(0.1);
      expect(g.boundingBox!.max.y).toBeLessThan(0.3);
    }
  });

  const cover = () => createGroundCover({
    width: W, height: W, seed: 1, fogFactor: float(1), pebbles: [0, 1].map((v) => boulderGeometry(v, 1)) as BufferGeometry[],
    ground: () => 0, tile: () => lush, ok: yes,
  });
  const tufts = (c: ReturnType<typeof cover>): InstancedMesh => c.meshes[0]!;

  it('shows cover only close to the camera, around the point it looks at, shrinking toward the edge', () => {
    const c = cover();
    c.update(32, 32, COVER_MAX_HEIGHT + 5);
    expect(c.meshes.every((m) => !m.visible)).toBe(true);
    c.update(32, 32, 30);
    const t = tufts(c);
    expect(t.visible).toBe(true);
    expect(t.count).toBeGreaterThan(100);
    const m = new Matrix4();
    const p = new Vector3();
    const s = new Vector3();
    let nearSize = 0;
    let edgeSize = Infinity;
    for (let i = 0; i < t.count; i++) {
      t.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      s.setFromMatrixScale(m);
      const d = Math.hypot(p.x - 32, p.z - 32);
      expect(d).toBeLessThan(COVER_RADIUS + 1.5);
      if (d < 5) nearSize = Math.max(nearSize, s.x);
      if (d > COVER_RADIUS - 2) edgeSize = Math.min(edgeSize, s.x);
    }
    expect(edgeSize).toBeLessThan(nearSize * 0.5);
  });

  it('turns off on Low', () => {
    expect(QUALITY.low.groundDetail).toBe(false);
    expect(QUALITY.medium.groundDetail && QUALITY.high.groundDetail).toBe(true);
    const c = cover();
    c.setEnabled(false);
    c.update(32, 32, 30);
    expect(c.meshes.every((m) => !m.visible)).toBe(true);
  });
});
