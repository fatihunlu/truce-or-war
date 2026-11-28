import { describe, expect, it } from 'vitest';
import { TILE, TILE_MINE_SITE } from '@truce-or-war/content';
import { InstancedMesh, PerspectiveCamera } from 'three/webgpu';
import { Heightfield, createTerrain, mineCrags } from './terrain.js';

const W = 64;

/** Open ground with a band of hills, a mountain block and a lake. */
function tiles(): Uint8Array {
  const t = new Uint8Array(W * W).fill(TILE.open);
  for (let z = 0; z < W; z++) for (let x = 20; x < 30; x++) t[z * W + x] = TILE.hills;
  for (let z = 40; z < 50; z++) for (let x = 40; x < 50; x++) t[z * W + x] = TILE.mountain;
  for (let z = 5; z < 15; z++) for (let x = 45; x < 58; x++) t[z * W + x] = TILE.lake;
  t[30 * W + 24] = TILE.hills | TILE_MINE_SITE;
  return t;
}

describe('terrain', () => {
  it('keeps lake shores above the water and the bed below it, with mountains highest', () => {
    const hf = new Heightfield(W, W, tiles(), 1);
    expect(hf.sample(51, 10)).toBeLessThan(-0.6);
    expect(hf.sample(45, 10)).toBeGreaterThan(-0.35);
    expect(hf.sample(45, 45)).toBeGreaterThan(hf.sample(25, 30));
    expect(hf.sample(25, 30)).toBeGreaterThan(hf.sample(5, 30));
  });

  it('raises a rock face behind each mine site, away from the nearest start, and keeps the site at its foot', () => {
    const t = tiles();
    const crags = mineCrags(t, W, W, [{ x: 24, y: 10 }], 1);
    expect(crags).toHaveLength(1);
    // The site is at (24, 30) and the start above it, so the face rises on the far side (+z).
    expect(crags[0]!.az).toBeCloseTo(1);
    const flat = new Heightfield(W, W, t, 1);
    const hf = new Heightfield(W, W, t, 1, crags);
    expect(hf.sample(24.5, 34) - flat.sample(24.5, 34)).toBeGreaterThan(2);
    expect(Math.abs(hf.sample(24.5, 30.5) - flat.sample(24.5, 30.5))).toBeLessThan(0.05);
    expect(Math.abs(hf.sample(24.5, 26) - flat.sample(24.5, 26))).toBeLessThan(1e-6);
  });

  it('samples the same triangles the mesh draws', () => {
    const hf = new Heightfield(W, W, tiles(), 1);
    const at = (x: number, z: number): number => hf.data[z * (W + 1) + x]!;
    expect(hf.sample(22, 31)).toBeCloseTo(at(22, 31));
    // On the quad's diagonal, the height is the mean of its two ends.
    expect(hf.sample(22.5, 31.5)).toBeCloseTo((at(23, 31) + at(22, 32)) / 2);
  });

  it('levels a sloping footprint so a farm on a hillside lies flat (regression)', () => {
    const t = createTerrain(W, W, tiles(), 1, null);
    const hf = t.heightfield;
    // A 2x2 footprint on the hills' edge, where the ground slopes.
    const x = 20;
    const z = 31;
    const corners = () => [hf.sample(x - 1, z - 1), hf.sample(x + 0.999, z - 1), hf.sample(x - 1, z + 0.999), hf.sample(x + 0.999, z + 0.999), hf.sample(x, z)];
    const before = corners();
    expect(Math.max(...before) - Math.min(...before)).toBeGreaterThan(0.15);
    t.flatten(x, z, 1);
    const after = corners();
    expect(Math.max(...after) - Math.min(...after)).toBeLessThan(1e-3);
    // Levelling blends back into the land instead of leaving a step.
    expect(Math.abs(hf.sample(x + 2.5, z) - hf.sample(x + 1, z))).toBeLessThan(Math.abs(before[1]! - before[0]!) + 0.6);
  });

  it('draws detailed scenery near the camera, and falls back to simple trees when frames stay slow', () => {
    const forest = new Uint8Array(W * W).fill(TILE.forest);
    const t = createTerrain(W, W, forest, 1, null);
    const camera = new PerspectiveCamera();
    camera.position.set(32, 60, 60);
    const meshes = t.group.children.filter((c): c is InstancedMesh => c instanceof InstancedMesh);
    // Detailed scenery uses the model colours; the far trees do not.
    const near = () => meshes.filter((m) => m.visible && (m.material as { vertexColors?: boolean }).vertexColors === true).length;
    t.update(camera, 1 / 60, 0);
    expect(near()).toBeGreaterThan(0);
    for (let i = 0; i < 60; i++) t.update(camera, 1 / 60, 0);
    expect(near()).toBeGreaterThan(0);
    for (let i = 0; i < 400; i++) t.update(camera, 0.1, 0);
    expect(near()).toBe(0);
    expect(meshes.some((m) => m.visible)).toBe(true);
  });

  it('does not let a later neighbour tilt an earlier levelled footprint', () => {
    const t = createTerrain(W, W, tiles(), 1, null);
    const hf = t.heightfield;
    t.flatten(20, 31, 1);
    const pad = hf.sample(20, 31);
    t.flatten(23, 31, 1);
    for (const [x, z] of [[19, 30], [21, 30], [19, 32], [21, 32]] as const) expect(hf.data[z * (W + 1) + x]).toBeCloseTo(pad, 5);
  });
});
