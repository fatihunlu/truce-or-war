import { describe, expect, it } from 'vitest';
import { BufferAttribute, BufferGeometry, Color, Group, type Mesh, type InstancedBufferGeometry } from 'three/webgpu';
import type { Model } from './models.js';
import { FRONT_L, KNEE_HR, newSoldierPose } from './soldier-motion.js';
import { createSoldiers } from './soldiers.js';

const triangle = (): BufferGeometry => {
  const g = new BufferGeometry();
  for (const name of ['position', 'color']) g.setAttribute(name, new BufferAttribute(new Float32Array(9), 3));
  return g;
};
const model = (height: number, team = false): Model => ({ height, body: triangle(), team: team ? triangle() : null, pivot: null, smoke: [], mount: null });
const models = new Map<string, Model>([
  ...['torso', 'head', 'arm-left'].map((p): [string, Model] => [`unit:rebel:${p}`, model(0.9, p === 'torso')]),
  // A dress over the head: taller than the limb under it.
  ['unit:rebel:head+', model(1.1)],
  ...['torso', 'head', 'mount'].map((p): [string, Model] => [`unit:light_cavalry:${p}`, model(0.9)]),
]);
const mesh = (g: Group, look: string): Mesh<InstancedBufferGeometry> => g.children.find((c) => c.name === `soldiers:${look}`) as Mesh<InstancedBufferGeometry>;

describe('soldiers as one mesh per look (decision 0085)', () => {
  it('joins the parts, and knows each vertex\'s joint and whether it takes the side\'s colour', () => {
    const g = new Group();
    const s = createSoldiers(g, models)!;
    expect(s.height('light_cavalry')).toBeGreaterThan(s.height('rebel'));
    expect(s.height('rebel')).toBe(1.1);
    const rig = mesh(g, 'rebel').geometry.getAttribute('rig');
    expect(Array.from({ length: rig.count / 3 }, (_, t) => [rig.getX(t * 3), rig.getY(t * 3), rig.getZ(t * 3)])).toEqual([[1, 0, 0], [1, 1, 0], [2, 0, 0], [2, 0, 0], [3, 0, 0]]);
    expect(mesh(g, 'light_cavalry').geometry.getAttribute('rig').getZ(0)).toBe(1);
    expect(s.has('ram')).toBe(false);
  });

  it('makes room for a crowd and keeps everyone in it', () => {
    const g = new Group();
    const s = createSoldiers(g, models)!;
    const pose = newSoldierPose();
    pose[FRONT_L] = 0.5;
    pose[KNEE_HR] = 0.25;
    for (let frame = 0; frame < 2; frame++) {
      s.begin();
      for (let i = 0; i < 150; i++) s.draw('rebel', i, 2, 3, 0, 1, 0, new Color(1, 0, 0), pose);
      s.commit();
    }
    const geo = mesh(g, 'rebel').geometry;
    expect(geo.instanceCount).toBe(150);
    // The horse's legs follow the figure's side in its row.
    expect(geo.getAttribute('hooves').getX(149)).toBeCloseTo(0.5);
    expect(geo.getAttribute('knees').getW(149)).toBeCloseTo(0.25);
    for (const i of [0, 31, 32, 149]) expect(geo.getAttribute('rowX').getW(i)).toBe(i);
    s.begin();
    s.commit();
    expect(mesh(g, 'rebel').visible).toBe(false);
  });

  it('has nothing to draw without models', () => {
    expect(createSoldiers(new Group(), null)).toBeNull();
  });
});
