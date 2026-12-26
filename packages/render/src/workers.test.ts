import { describe, expect, it } from 'vitest';
import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh } from 'three/webgpu';
import type { Model, Models } from './models.js';
import { newPose } from './watch-beat.js';
import { createCrew, secondHead } from './workers.js';
import { NO_TOOL, TOOLS } from './work-motion.js';

/** One triangle per model, its first corner's x telling which model it is. */
const tags: string[] = [];
const geo = (tag: string): BufferGeometry => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([tags.push(tag) - 1, 0, 0, 0, 1, 0, 0, 0, 1]), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(9).fill(1), 3));
  return g;
};
const model = (tag: string, team = false): Model => ({ height: 1, body: geo(tag), team: team ? geo(`${tag}/team`) : null, pivot: [0, 0.2, 0], smoke: [], mount: null });
const PARTS = ['torso', 'head', 'head2', 'arm-left', 'arm-right', 'leg-left', 'leg-right'];
const models: Models = new Map([
  ...['england@0', 'japan@0', 'japan@2'].flatMap((look) => PARTS.map((p) => [`worker:${look}:${p}`, model(`${look}:${p}`)] as const)),
  ['worker:japan@2:torso+', model('japan@2:torso+', true)],
  ['worker:base', model('base')],
  ...TOOLS.flatMap((t) => [0, 2].map((age) => [`worker:tool-${t}@${age}`, model(`${t}@${age}`)] as const)),
]);

/** What is shown: every model in a visible mesh, with how many of it. */
const shown = (parent: Group): Map<string, number> => {
  const out = new Map<string, number>();
  for (const m of parent.children) {
    if (!(m instanceof InstancedMesh) || !m.visible) continue;
    const pos = m.geometry.getAttribute('position');
    for (let v = 0; v < pos.count; v += 3) out.set(tags[pos.getX(v)]!, m.count);
  }
  return out;
};
const JAPAN = 6;
const blue = new Color(0x2f7fe8);
const man = [1, 2, 3, 4, 5, 6, 7, 8].find((h) => !secondHead(h))!;
const woman = [1, 2, 3, 4, 5, 6, 7, 8].find((h) => secondHead(h))!;

describe('citizens dressed by nation and age (decision 0078)', () => {
  it("wear their side's nation and age, and hold a tool of that age", () => {
    const parent = new Group();
    const crew = createCrew(parent, models)!;
    crew.setNations([0, JAPAN]);
    crew.begin();
    crew.draw(man, 0, 0, 5, 0, 5, 0, 1, blue, newPose(), NO_TOOL);
    crew.draw(man, 1, 2, 9, 0, 9, 0, 1, blue, newPose(), TOOLS.indexOf('axe'));
    crew.commit();
    const seen = shown(parent);
    expect(seen.get('england@0:torso')).toBe(1);
    expect(seen.get('japan@2:torso')).toBe(1);
    expect(seen.get('japan@2:torso+')).toBe(1);
    expect(seen.get('japan@2:torso+/team')).toBe(1);
    expect(seen.get('axe@2')).toBe(1);
    expect(seen.has('axe@0')).toBe(false);
    expect(seen.get('base')).toBe(2);
  });

  it('change clothes when their side reaches a new age', () => {
    const parent = new Group();
    const crew = createCrew(parent, models)!;
    crew.setNations([JAPAN]);
    for (const age of [0, 2]) {
      crew.begin();
      crew.draw(man, 0, age, 5, 0, 5, 0, 1, blue, newPose(), NO_TOOL);
      crew.commit();
    }
    expect(shown(parent).has('japan@0:torso')).toBe(false);
    expect(shown(parent).get('japan@2:torso')).toBe(1);
  });

  it('are men and women, about half and half, each keeping the same head', () => {
    const parent = new Group();
    const crew = createCrew(parent, models)!;
    crew.begin();
    for (const h of [man, woman]) crew.draw(h, 0, 0, 5, 0, 5, 0, 1, blue, newPose(), NO_TOOL);
    crew.commit();
    expect(shown(parent).get('england@0:head')).toBe(1);
    expect(shown(parent).get('england@0:head2')).toBe(1);
    const second = Array.from({ length: 1000 }, (_, i) => i + 1).filter(secondHead).length;
    expect(second).toBeGreaterThan(400);
    expect(second).toBeLessThan(600);
  });

  it('are all drawn when a crowd outgrows the first room, each where it stands', () => {
    const parent = new Group();
    const crew = createCrew(parent, models)!;
    crew.begin();
    for (let i = 0; i < 300; i++) crew.draw(i + 1, 0, 0, i, 0, 5, 0, 1, blue, newPose(), NO_TOOL);
    crew.commit();
    const seen = shown(parent);
    expect(seen.get('england@0:torso')).toBe(300);
    expect(seen.get('england@0:head')! + seen.get('england@0:head2')!).toBe(300);
    const base = parent.children.find((m): m is InstancedMesh => m instanceof InstancedMesh && m.visible && tags[m.geometry.getAttribute('position').getX(0)] === 'base')!;
    for (const i of [0, 63, 64, 299]) expect(base.instanceMatrix.array[i * 16 + 12]).toBe(i);
  });
});
