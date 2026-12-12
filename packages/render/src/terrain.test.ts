import { describe, expect, it } from 'vitest';
import { TILE, TILE_MINE_SITE } from '@truce-or-war/content';
import { InstancedMesh, Matrix4, type Mesh, PerspectiveCamera, Vector3 } from 'three/webgpu';
import { Heightfield, bakeAmbient, createTerrain, mineCrags } from './terrain.js';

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
  it('sinks the lake bed, keeps the shore just under the water and dry land above it, with mountains highest', () => {
    const hf = new Heightfield(W, W, tiles(), 1);
    expect(hf.sample(51, 10)).toBeLessThan(-0.6);
    // The shore corner sits just under the water, so the whole lake tile is wet; the shaders draw the water line.
    expect(hf.sample(45, 10)).toBeLessThan(-0.35);
    expect(hf.sample(45, 10)).toBeGreaterThan(-0.45);
    expect(hf.sample(43, 10)).toBeGreaterThan(-0.35);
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

  it('samples the same triangles the mesh draws, on a grid finer than the tiles', () => {
    const hf = new Heightfield(W, W, tiles(), 1);
    expect(hf.res).toBeGreaterThan(1);
    const at = (i: number, j: number): number => hf.data[j * hf.nx + i]!;
    const r = hf.res;
    expect(hf.sample(22, 31)).toBeCloseTo(at(22 * r, 31 * r));
    // On a cell's diagonal, the height is the mean of its two ends.
    const h = 0.5 / r;
    expect(hf.sample(22 + h, 31 + h)).toBeCloseTo((at(22 * r + 1, 31 * r) + at(22 * r, 31 * r + 1)) / 2);
  });

  it('smooths slopes between tile corners instead of folding them along the tile grid', () => {
    const hf = new Heightfield(W, W, tiles(), 1);
    // Across the hills' rise, the slope changes gently from one half tile to the next.
    const step = (x: number): number => hf.sample(x + 0.5, 32.25) - hf.sample(x, 32.25);
    let worst = 0;
    for (let x = 14; x < 24; x += 0.5) worst = Math.max(worst, Math.abs(step(x + 0.5) - step(x)));
    expect(worst).toBeLessThan(0.15);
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

  it('draws detailed scenery near the camera, and falls back to the far canopy when frames stay slow', () => {
    const forest = new Uint8Array(W * W).fill(TILE.forest);
    const t = createTerrain(W, W, forest, 1, null);
    const camera = new PerspectiveCamera();
    camera.position.set(32, 60, 60);
    // Scenery only: the ground cover near the camera has its own rules.
    const meshes = t.group.children.filter((c): c is InstancedMesh => c instanceof InstancedMesh && c.userData.receiveOnly !== true);
    // Detailed scenery uses the model colours; the far trees do not.
    const near = () => meshes.filter((m) => m.visible && (m.material as { vertexColors?: boolean }).vertexColors === true).length;
    t.update(camera, 1 / 60, 0);
    expect(near()).toBeGreaterThan(0);
    for (let i = 0; i < 60; i++) t.update(camera, 1 / 60, 0);
    expect(near()).toBeGreaterThan(0);
    // An all-forest map has no rock masses: the only plain coloured meshes are the canopies.
    const canopies = () => t.group.children.filter((c) => !(c instanceof InstancedMesh) && (c as Mesh).geometry?.getAttribute('color') && c.visible).length;
    expect(canopies()).toBe(0);
    for (let i = 0; i < 400; i++) t.update(camera, 0.1, 0);
    expect(near()).toBe(0);
    expect(canopies()).toBeGreaterThan(0);
  });

  it("fells the trees and bushes on a city's cleared tiles and keeps them felled when the ground is re-read (decision 0070)", () => {
    const forest = new Uint8Array(W * W).fill(TILE.forest);
    const t = createTerrain(W, W, forest, 1, null);
    const meshes = t.group.children.filter((c): c is InstancedMesh => c instanceof InstancedMesh && c.userData.receiveOnly !== true);
    // Without models the trees are cones; trees and bushes share their material.
    const treeMat = meshes.find((m) => m.geometry.type === 'ConeGeometry')!.material;
    const m4 = new Matrix4();
    const pos = new Vector3();
    const cleared = (x: number, z: number): boolean => (x - 32) ** 2 + (z - 32) ** 2 <= 16;
    /** Standing instances of the given material, inside and outside the cleared disc. */
    const standing = (wood: boolean): { inside: number; outside: number } => {
      const out = { inside: 0, outside: 0 };
      for (const m of meshes) {
        if ((m.material === treeMat) !== wood) continue;
        for (let i = 0; i < m.count; i++) {
          m.getMatrixAt(i, m4);
          // A hidden instance has a zero scale (decompose reports 1 for it, so read the column).
          if (pos.setFromMatrixColumn(m4, 0).length() === 0) continue;
          pos.setFromMatrixPosition(m4);
          if (cleared(Math.floor(pos.x) + 0.5, Math.floor(pos.z) + 0.5)) out.inside++;
          else out.outside++;
        }
      }
      return out;
    };
    const woodBefore = standing(true);
    const floorBefore = standing(false);
    expect(woodBefore.inside).toBeGreaterThan(0);
    const next = forest.slice();
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) if (cleared(x + 0.5, z + 0.5)) next[z * W + x] = TILE.open;
    t.setTiles(next);
    // The view's own tile array follows (input and the minimap read it).
    expect(forest[32 * W + 32]).toBe(TILE.open);
    expect(standing(true)).toEqual({ inside: 0, outside: woodBefore.outside });
    // Stumps and fallen logs stay, as in a fresh clearing.
    expect(standing(false)).toEqual(floorBefore);
    // Felled leafy trees drop no more leaves.
    expect(t.leafyTrees.filter((lt) => cleared(Math.floor(lt.x) + 0.5, Math.floor(lt.z) + 0.5)).every((lt) => lt.felled === true)).toBe(true);
    expect(t.leafyTrees.some((lt) => !lt.felled)).toBe(true);
    // Levelling a building in the clearing re-reads the ground there; the felled trees stay down.
    t.flatten(31.5, 31.5, 1.5);
    expect(standing(true).inside).toBe(0);
  });

  it('does not let a later neighbour tilt an earlier levelled footprint', () => {
    const t = createTerrain(W, W, tiles(), 1, null);
    const hf = t.heightfield;
    t.flatten(20, 31, 1);
    const pad = hf.sample(20, 31);
    t.flatten(23, 31, 1);
    for (const [x, z] of [[19, 30], [21, 30], [19, 32], [21, 32], [20.5, 31.5]] as const) expect(hf.sample(x, z)).toBeCloseTo(pad, 5);
  });

  it('bakes full ambient light on open flat ground, and less in a valley and under forest', () => {
    const n = (W + 1) * (W + 1);
    const flatHeights = new Float32Array(n);
    // A trench: a corner with walls on both sides.
    const trenchHeights = new Float32Array(n);
    for (let z = 0; z <= W; z++) for (let x = 0; x <= W; x++) trenchHeights[z * (W + 1) + x] = Math.abs(x - 32) <= 1 ? 0 : 3;
    const none = new Float32Array(n);
    expect(bakeAmbient(flatHeights, W, W, none)[10 * (W + 1) + 10]).toBeCloseTo(1);
    expect(bakeAmbient(trenchHeights, W, W, none)[10 * (W + 1) + 32]).toBeLessThan(0.75);
    expect(bakeAmbient(flatHeights, W, W, new Float32Array(n).fill(1))[10 * (W + 1) + 10]).toBeLessThan(0.9);
    const real = bakeAmbient(new Heightfield(W, W, tiles(), 1).corners, W, W, none);
    expect(real.every((v) => v >= 0.45 && v <= 1)).toBe(true);
  });
});
