import { describe, expect, it } from 'vitest';
import { BufferAttribute, BufferGeometry, Color, Group, type InstancedBufferGeometry, type Mesh } from 'three/webgpu';
import { createMachines } from './machines.js';
import type { Model } from './models.js';
import { newRigPose } from './rig-pose.js';

const triangle = (): BufferGeometry => {
  const g = new BufferGeometry();
  for (const name of ['position', 'color']) g.setAttribute(name, new BufferAttribute(new Float32Array(9), 3));
  return g;
};
const model = (pivot: [number, number, number] | null = null, team = false): Model => ({ height: 1.3, body: triangle(), team: team ? triangle() : null, pivot, smoke: [], mount: null });
const models = new Map<string, Model>([
  ['unit:ram@0:body', model()],
  ['unit:trebuchet@0:body', model(null, true)], ['unit:trebuchet@0:arm', model([0, 1.2, 0])], ['unit:trebuchet@0:sling', model([0, 2.3, 0])], ['unit:trebuchet@0:stone', model([0, 2.3, 0])], ['unit:trebuchet@0:wheel-front', model([0, 0.2, 0.5])],
]);
const geometry = (g: Group, look: string): InstancedBufferGeometry => (g.children.find((c) => c.name === `machines:${look}`) as Mesh<InstancedBufferGeometry>).geometry;

describe('siege engines and ships as one mesh per look (decision 0085)', () => {
  it('hangs the sling and its stone on the arm, each about its own joint', () => {
    const g = new Group();
    const e = createMachines(g, models)!;
    expect(e.height('trebuchet@0')).toBe(1.3);
    const geo = geometry(g, 'trebuchet@0');
    const [turns, hangs, pins, needs] = ['turns', 'hangs', 'pins', 'needs'].map((n) => geo.getAttribute(n));
    // Body, its coloured part, front wheel, arm, sling, stone: three vertices each.
    expect(geo.getAttribute('position').count).toBe(18);
    expect(turns!.getX(6)).toBe(1);
    expect(turns!.getY(9)).toBe(1);
    for (const v of [12, 15]) {
      expect(turns!.getW(v)).toBe(1);
      expect(hangs!.getY(v)).toBe(1);
      expect(pins!.getX(v)).toBeCloseTo(2.3);
      expect(pins!.getZ(v)).toBeCloseTo(1.2);
    }
    expect(needs!.getY(15)).toBe(1);
    // A graphics card may read only eight buffers: the rig is in one, and so are the copies' rows.
    expect(new Set(Object.values(geo.attributes).map((a) => ('data' in a ? a.data : a))).size).toBeLessThanOrEqual(8);
  });

  it('rolls its wheels as far as it has gone, whatever its size', () => {
    const g = new Group();
    const e = createMachines(g, models)!;
    e.begin();
    e.draw('trebuchet@0', 3, 0, 4, 0, 0.5, 2, newRigPose(), new Color(1, 0, 0));
    e.commit();
    expect(geometry(g, 'trebuchet@0').getAttribute('angles').getX(0)).toBeCloseTo(2 / (0.2 * 0.5));
    expect(geometry(g, 'trebuchet@0').getAttribute('rowX').getW(0)).toBe(3);
  });

  it('has nothing to draw without models', () => {
    expect(createMachines(new Group(), new Map())).toBeNull();
  });
});
