import { describe, expect, it } from 'vitest';
import { Group, type InstancedBufferAttribute } from 'three/webgpu';
import { LEAF_RADIUS, LEAF_SHARE, type LeafyTree, MAX_LEAVES, createLeaves, leafTrees } from './leaves.js';

/** A wood of leafy trees, one every 1.5 tiles over 120 x 120 tiles. */
const trees: LeafyTree[] = [];
for (let z = 0; z < 120; z += 1.5) for (let x = 0; x < 120; x += 1.5) trees.push({ x, z, crown: 1.2 });
const cells = new Map<number, number[]>();
trees.forEach((t, i) => {
  const key = Math.floor(t.z / 8) * 4096 + Math.floor(t.x / 8);
  if (!cells.has(key)) cells.set(key, []);
  cells.get(key)!.push(i);
});

describe('falling leaves', () => {
  it('drops leaves from a fixed share of the trees near the view, the same ones each time', () => {
    const picked = leafTrees(trees, cells, 60, 60, 1);
    const near = trees.filter((t) => Math.hypot(t.x - 60, t.z - 60) <= LEAF_RADIUS).length;
    for (const i of picked) expect(Math.hypot(trees[i]!.x - 60, trees[i]!.z - 60)).toBeLessThanOrEqual(LEAF_RADIUS);
    expect(picked.length / near).toBeGreaterThan(LEAF_SHARE * 0.7);
    expect(picked.length / near).toBeLessThan(LEAF_SHARE * 1.3);
    expect(leafTrees(trees, cells, 60, 60, 1)).toEqual(picked);
    expect(leafTrees(trees, cells, 60, 60, 2)).not.toEqual(picked);
    expect(picked.length).toBeLessThanOrEqual(MAX_LEAVES);
  });

  it('drops no leaves from a felled tree (decision 0070)', () => {
    const picked = leafTrees(trees, cells, 60, 60, 1);
    const own = trees.map((t) => ({ ...t }));
    own[picked[0]!]!.felled = true;
    const after = leafTrees(own, cells, 60, 60, 1);
    expect(after).not.toContain(picked[0]);
    expect(after).toEqual(picked.slice(1));
  });

  it('falls from the crown to the ground, only at close zoom and when enabled', () => {
    const parent = new Group();
    const leaves = createLeaves(parent, trees, () => 0.5, 1);
    const mesh = leaves.mesh!;
    leaves.update(1, 60, 60, 20);
    expect(mesh.visible).toBe(false);
    leaves.setEnabled(true);
    leaves.update(1, 60, 60, 20);
    expect(mesh.visible).toBe(true);
    expect(mesh.count).toBe(leafTrees(trees, cells, 60, 60, 1).length);
    // Each leaf starts at its tree's crown and ends on the ground under it.
    const fall = (mesh.userData.fall as InstancedBufferAttribute).array as Float32Array;
    const first = trees[leafTrees(trees, cells, 60, 60, 1)[0]!]!;
    expect([...fall.subarray(0, 4)]).toEqual([first.x, first.z, 1.7, 0.5].map((v) => Math.fround(v)));
    leaves.update(1, 60, 60, 60);
    expect(mesh.visible).toBe(false);
  });

  it('has nothing to draw without leafy trees', () => {
    expect(createLeaves(new Group(), [], () => 0, 1).mesh).toBeNull();
  });
});
