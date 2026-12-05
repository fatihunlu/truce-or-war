import { describe, expect, it } from 'vitest';
import { TILE } from '@truce-or-war/content';
import { FOG_EXPLORED, FOG_UNEXPLORED, FOG_VISIBLE } from '@truce-or-war/protocol';
import { type BufferAttribute, InstancedMesh, Mesh, PerspectiveCamera } from 'three/webgpu';
import { CLOUD_HEIGHT, SPILL } from './clouds.js';
import { CHUNK_TILES, createTerrain, seenChunks } from './terrain.js';

const W = 64;

/** Woods in the north-west chunk, a mountain range in the south-east chunk. */
function tiles(): Uint8Array {
  const t = new Uint8Array(W * W).fill(TILE.open);
  for (let z = 4; z < 20; z++) for (let x = 4; x < 20; x++) t[z * W + x] = TILE.forest;
  for (let z = 40; z < 56; z++) for (let x = 40; x < 56; x++) t[z * W + x] = TILE.mountain;
  return t;
}

const byName = (group: { children: unknown[] }, name: string): Mesh => group.children.find((c) => (c as Mesh).name === name) as Mesh;

describe('clouds over unexplored land', () => {
  it('float above the tallest rock on the map, over the map and past its edge, casting no shadow', () => {
    const terrain = createTerrain(W, W, tiles(), 1, null);
    let top = -Infinity;
    for (const c of terrain.group.children) {
      const m = c as Mesh;
      if (!m.isMesh || m instanceof InstancedMesh || m.name === 'apron' || m.name === 'clouds') continue;
      const pos = m.geometry.getAttribute('position') as BufferAttribute | undefined;
      if (!pos) continue;
      for (let v = 0; v < pos.count; v++) top = Math.max(top, pos.getY(v));
    }
    expect(top).toBeGreaterThan(3);
    expect(top).toBeLessThan(CLOUD_HEIGHT - 1);
    const layer = byName(terrain.group, 'clouds');
    layer.geometry.computeBoundingBox();
    const box = layer.geometry.boundingBox!;
    expect(box.min.y).toBeCloseTo(CLOUD_HEIGHT, 5);
    expect(box.max.y).toBeCloseTo(CLOUD_HEIGHT, 5);
    expect(box.min.x).toBeLessThan(-SPILL - CLOUD_HEIGHT);
    expect(box.max.z).toBeGreaterThan(W + SPILL + CLOUD_HEIGHT);
    expect(layer.userData.noShadow).toBe(true);
    expect(layer.renderOrder).toBeGreaterThan(1);
  });

  it('marks the chunks with explored land, with a margin across chunk edges', () => {
    const none = seenChunks(() => false, W, W);
    expect([...none]).toEqual([0, 0, 0, 0]);
    const one = seenChunks((i) => i === 10 * W + 10, W, W);
    expect([...one]).toEqual([1, 0, 0, 0]);
    // A tile one short of the chunk edge marks the chunk beyond it too.
    const edge = seenChunks((i) => i === 10 * W + (CHUNK_TILES - 1), W, W);
    expect([...edge]).toEqual([1, 1, 0, 0]);
  });

  it('draws no woods or rock under the clouds, and draws them once explored', () => {
    const terrain = createTerrain(W, W, tiles(), 1, null);
    const camera = new PerspectiveCamera();
    camera.position.set(32, 60, 60);
    camera.lookAt(32, 0, 32);
    const shown = (): { trees: number; rock: number } => {
      let trees = 0;
      let rock = 0;
      for (const c of terrain.group.children) {
        const m = c as Mesh;
        if (!m.visible) continue;
        if (m instanceof InstancedMesh) {
          // Ground cover (near the camera only) is not scenery.
          if (m.userData.receiveOnly !== true) trees++;
        }
        else if (m.geometry.getAttribute('color')) rock++;
      }
      return { trees, rock };
    };
    terrain.update(camera, 1 / 60, 0);
    expect(shown().trees).toBeGreaterThan(0);
    expect(shown().rock).toBeGreaterThan(0);

    const fog = new Uint8Array(W * W).fill(FOG_UNEXPLORED);
    terrain.setFog(fog);
    terrain.update(camera, 1 / 60, 0);
    expect(shown()).toEqual({ trees: 0, rock: 0 });

    // Exploring the woods' chunk brings its trees back; the range stays hidden.
    for (let z = 2; z < 10; z++) for (let x = 2; x < 10; x++) fog[z * W + x] = FOG_EXPLORED;
    fog[5 * W + 5] = FOG_VISIBLE;
    terrain.setFog(fog);
    terrain.update(camera, 1 / 60, 0);
    expect(shown().trees).toBeGreaterThan(0);
    expect(shown().rock).toBe(0);
  });

  it('builds the land past the edge into the terrain, under the map, taking shadows but casting none', () => {
    const terrain = createTerrain(W, W, tiles(), 1, null);
    const apron = byName(terrain.group, 'apron');
    expect(apron).toBeInstanceOf(Mesh);
    expect(apron.userData.receiveOnly).toBe(true);
  });
});
