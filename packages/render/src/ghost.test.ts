import { describe, expect, it } from 'vitest';
import { BUILDING_KINDS, TILE } from '@truce-or-war/content';
import { Group, type Material, Mesh } from 'three/webgpu';
import { THROUGH_OPACITY, createGhost } from './ghost.js';
import { Heightfield } from './terrain.js';

const W = 16;
const CITY = BUILDING_KINDS.findIndex((b) => b.id === 'city_center');

describe('placement ghost', () => {
  it('draws its footprint and a faint silhouette over trees in front, so its verdict reads in a forest (decision 0070)', () => {
    const parent = new Group();
    const ghost = createGhost(parent, new Heightfield(W, W, new Uint8Array(W * W).fill(TILE.forest), 1));
    ghost.set(CITY, 4, 4, true);
    const meshes: Mesh[] = [];
    parent.traverse((o) => {
      if (o instanceof Mesh && o.visible) meshes.push(o);
    });
    const over = meshes.filter((m) => (m.material as Material).depthTest === false);
    // The plate, and the silhouette of the shape.
    expect(over.length).toBe(2);
    expect(over.some((m) => (m.material as Material).opacity === THROUGH_OPACITY)).toBe(true);
    // The shape itself still sits in the scene, hidden by what stands in front of it.
    expect(meshes.some((m) => (m.material as Material).depthTest !== false)).toBe(true);
  });
});
