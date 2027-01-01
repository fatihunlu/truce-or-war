import { describe, expect, it } from 'vitest';
import { BoxGeometry, Color, MeshBasicMaterial } from 'three/webgpu';
import { copiesOf, showCopies } from './copies.js';

describe('copies of a shape', () => {
  it('uploads only the copies drawn, and nothing when there are none', () => {
    const mesh = copiesOf(new BoxGeometry(), new MeshBasicMaterial(), 4);
    mesh.setColorAt(0, new Color(1, 0, 0));
    showCopies(mesh, 0);
    expect(mesh.instanceMatrix.version).toBe(0);
    showCopies(mesh, 5);
    showCopies(mesh, 3);
    expect(mesh.count).toBe(3);
    expect(mesh.instanceMatrix.updateRanges).toEqual([{ start: 0, count: 48 }]);
    expect(mesh.instanceColor!.updateRanges).toEqual([{ start: 0, count: 9 }]);
  });

  it('hides a mesh without copies, so the renderer does not go through it, but not before its first frame', () => {
    const mesh = copiesOf(new BoxGeometry(), new MeshBasicMaterial(), 4);
    showCopies(mesh, 0);
    expect(mesh.visible).toBe(true);
    showCopies(mesh, 0);
    expect(mesh.visible).toBe(false);
    showCopies(mesh, 2);
    expect(mesh.visible).toBe(true);
    showCopies(mesh, 0);
    expect(mesh.visible).toBe(false);
  });

  it('has more room than Three.js would put in a uniform buffer, which is written every frame', () => {
    expect(copiesOf(new BoxGeometry(), new MeshBasicMaterial(), 4).instanceMatrix.count * 64).toBeGreaterThan(65536);
  });
});
