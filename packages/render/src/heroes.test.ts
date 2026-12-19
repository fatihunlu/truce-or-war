import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, InstancedMesh, Mesh } from 'three/webgpu';
import { HERO, HERO_HALL_KIND, HERO_KIND, TILE, UNIT_KINDS } from '@truce-or-war/content';
import { ENT_STRIDE, FX_ONE, META_FLAG_BUILDING, packExtra, packMeta } from '@truce-or-war/protocol';
import { createBuildings } from './buildings.js';
import { createCombatFx } from './combat.js';
import { createHeroes } from './heroes.js';
import type { Model, Models } from './models.js';
import { Heightfield } from './terrain.js';
import { createUnits } from './units.js';

const W = 48;
const hf = new Heightfield(W, W, new Uint8Array(W * W).fill(TILE.open), 1);
const SPEARMAN = UNIT_KINDS.findIndex((k) => k.id === 'spearman');
const CITIZEN = UNIT_KINDS.findIndex((k) => k.id === 'citizen');

const model = (tag: string, team = false): Model => {
  const body = new BoxGeometry(1, 1, 1);
  body.name = tag;
  return { height: 1, body, team: team ? new BoxGeometry(1, 1, 1) : null, pivot: [0, 0.2, 0], smoke: [], mount: null };
};
/** A tiny model set: rigs for two nations in two ages, and their Halls. */
const models: Models = new Map([
  ...['england@0', 'turkiye@1'].flatMap((look) => ['torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'].map((p) => [`hero:${look}:${p}`, model(`${look}:${p}`)] as const)),
  ['hero:turkiye@1:torso+', model('turkiye@1:torso+', true)],
  ['building:hero_hall', model('plain-hall')], ['hero_hall:turkiye@1', model('turkish-hall', true)],
]);

type Ent = readonly [handle: number, owner: number, kind: number, x: number, z: number, age: number, flags?: number];
const snapshot = (ents: readonly Ent[]): Int32Array => {
  const out = new Int32Array(ents.length * ENT_STRIDE);
  ents.forEach(([h, owner, kind, x, z, age, flags], i) => out.set([h, x * FX_ONE, z * FX_ONE, packMeta(owner, kind, flags ?? 0), packExtra(1000, age, false), 0], i * ENT_STRIDE));
  return out;
};
/** Shown meshes by their geometry's name, with how many of each. */
const shown = (parent: Group): Map<string, number> => {
  const out = new Map<string, number>();
  for (const m of parent.children) if (m instanceof InstancedMesh && m.visible && m.count > 0) out.set(m.geometry.name || m.name, m.count);
  return out;
};

function draw(ents: readonly Ent[], nations: readonly number[]): Group {
  const parent = new Group();
  const heroes = createHeroes(parent, hf, models, 64)!;
  heroes.setNations(nations);
  const units = createUnits(parent, 64, hf, models, createCombatFx(parent, hf), null, heroes);
  const cur = snapshot(ents);
  expect(units.update(cur, ents.length, cur, ents.length, 1, new Set(), 1)).toBe(ents.length);
  return parent;
}

describe('heroes on screen (decision 0076)', () => {
  it("wears the look of its side's nation and age, and draws no plain shape besides", () => {
    const seen = shown(draw([[1, 0, HERO_KIND, 10, 10, 0], [2, 1, HERO_KIND, 30, 30, 1]], [0, 1]));
    expect(seen.get('england@0:torso')).toBe(1);
    expect(seen.get('turkiye@1:torso')).toBe(1);
    expect(seen.get('turkiye@1:torso+')).toBe(1);
    expect(seen.get('turkiye@1:leg-right')).toBe(1);
  });

  it('marks the own soldiers it helps: near it, not citizens, and not the other side', () => {
    const near = 10 + HERO.auraTiles - 1;
    const seen = shown(draw([
      [1, 0, HERO_KIND, 10, 10, 0], [2, 0, SPEARMAN, near, 10, 0], [3, 0, SPEARMAN, near + 2, 10, 0], [4, 0, CITIZEN, 11, 10, 0], [5, 1, SPEARMAN, 11, 11, 0],
    ], [0, 1]));
    expect(seen.get('hero-marks')).toBe(1);
  });

  it('lays a ring of the aura around every hero, and none without one', () => {
    const rings = (g: Group): number => g.children.filter((m) => m instanceof Mesh && !(m instanceof InstancedMesh) && m.visible && m.geometry.index !== null && m.geometry.getAttribute('position').count > 100).length;
    expect(rings(draw([[1, 0, HERO_KIND, 10, 10, 0], [2, 1, HERO_KIND, 30, 30, 1]], [0, 1]))).toBe(2);
    expect(rings(draw([[1, 0, SPEARMAN, 10, 10, 0]], [0, 1]))).toBe(0);
  });

  it('is left to the plain shapes when the model set has no heroes', () => {
    expect(createHeroes(new Group(), hf, null, 8)).toBeNull();
    expect(createHeroes(new Group(), hf, new Map(), 8)).toBeNull();
  });
});

describe('the Hall of Heroes on screen', () => {
  it("is built in its owner's manner, and plain where that look is missing", () => {
    const parent = new Group();
    const b = createBuildings(parent, hf, models);
    b.setNations([0, 1]);
    const ents = [[1, 1, HERO_HALL_KIND, 10, 10, 1, META_FLAG_BUILDING], [2, 0, HERO_HALL_KIND, 30, 30, 0, META_FLAG_BUILDING]] as const;
    expect(b.update(snapshot(ents), ents.length, 0, 0)).toBe(2);
    const seen = shown(parent);
    expect(seen.get('turkish-hall')).toBe(1);
    expect(seen.get('plain-hall')).toBe(1);
  });
});
