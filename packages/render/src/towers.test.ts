import { describe, expect, it } from 'vitest';
import { BoxGeometry, type BufferGeometry, Group, InstancedMesh } from 'three/webgpu';
import { BUILDING_KINDS, BUILDING_UPGRADES, TILE } from '@truce-or-war/content';
import { ENT_STRIDE, FX_ONE, META_FLAG_BUILDING, packExtra, packMeta, withUpgrade } from '@truce-or-war/protocol';
import { createBuildings } from './buildings.js';
import type { Model, Models } from './models.js';
import { Heightfield } from './terrain.js';
import { ARCHERY_FLOOR, BOMBARD_FLOOR, cannonGeometry, towerShotHeight } from './towers.js';

const W = 32;
const hf = new Heightfield(W, W, new Uint8Array(W * W).fill(TILE.open), 1);
const TOWER = BUILDING_KINDS.findIndex((k) => k.id === 'tower');
const paths = BUILDING_UPGRADES.tower!;
const ARCHERY = paths.findIndex((p) => p.id === 'archery');
const BOMBARD = paths.findIndex((p) => p.id === 'bombard');

const model = (mount: Model['mount'] = null): Model => ({ height: 3, body: new BoxGeometry(1, 1, 1), team: null, pivot: null, smoke: [], mount });
const plain = model();
const archer2 = model();
const bombard1 = model([0, 2.9, 0]);
const models: Models = new Map([
  ['building:tower', plain],
  ['building:tower:archery@2', archer2],
  ['building:tower:bombard@1', bombard1],
]);

/** How many of each look are drawn, and the cannons, after one frame with these towers. */
function frame(extras: readonly number[]): { count: (g: BufferGeometry) => number; cannons: InstancedMesh } {
  const parent = new Group();
  const b = createBuildings(parent, hf, models);
  const cur = new Int32Array(extras.length * ENT_STRIDE);
  extras.forEach((extra, i) => cur.set([i + 1, (6 + i * 5) * FX_ONE, 10 * FX_ONE, packMeta(0, TOWER, META_FLAG_BUILDING), extra], i * ENT_STRIDE));
  b.update(cur, extras.length, 0, 0);
  const meshes = parent.children.filter((c): c is InstancedMesh => c instanceof InstancedMesh);
  return {
    count: (g) => meshes.filter((m) => m.geometry === g).reduce((n, m) => n + m.count, 0),
    cannons: meshes.find((m) => m.name === 'cannons')!,
  };
}

describe('towers on a path', () => {
  it('wear the look of their path and level, the plain tower before the first level, and the level below when one is missing', () => {
    const full = packExtra(1000, 0, false);
    const f = frame([full, withUpgrade(full, ARCHERY, 0), withUpgrade(full, ARCHERY, 2), withUpgrade(full, ARCHERY, 3), withUpgrade(full, BOMBARD, 1)]);
    expect(f.count(plain.body)).toBe(2);
    // Level 3 has no look of its own here, so it keeps level 2's.
    expect(f.count(archer2.body)).toBe(2);
    expect(f.count(bombard1.body)).toBe(1);
  });

  it('mount a gun on a bombard tower\'s platform, and none on other towers', () => {
    const full = packExtra(1000, 0, false);
    const f = frame([withUpgrade(full, BOMBARD, 1), withUpgrade(full, ARCHERY, 2)]);
    expect(f.cannons.count).toBe(1);
    const e = f.cannons.instanceMatrix.array;
    const ground = Math.min(hf.sample(5, 9), hf.sample(7, 9), hf.sample(5, 11), hf.sample(7, 11), hf.sample(6, 10));
    expect(e[13]).toBeCloseTo(ground + 2.9, 5);
  });

  it('shoot from the archers on top, or from the gun\'s muzzle', () => {
    expect(towerShotHeight('archery')).toBeGreaterThan(ARCHERY_FLOOR);
    expect(towerShotHeight('archery')).toBeLessThan(ARCHERY_FLOOR + 0.8);
    expect(towerShotHeight('bombard')).toBeGreaterThan(BOMBARD_FLOOR);
    expect(towerShotHeight('bombard')).toBeLessThan(BOMBARD_FLOOR + 0.6);
  });

  it('build a gun that stands on its platform and points forward', () => {
    const g = cannonGeometry();
    g.computeBoundingBox();
    const box = g.boundingBox!;
    expect(box.min.y).toBeGreaterThanOrEqual(-0.01);
    expect(box.max.z).toBeGreaterThan(-box.min.z);
    expect(g.getAttribute('color')).toBeDefined();
  });
});
