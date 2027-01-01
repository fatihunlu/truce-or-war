import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, InstancedBufferGeometry, InstancedMesh, Mesh } from 'three/webgpu';
import { HERO, HERO_HALL_KIND, HERO_KIND, NATIONS, TILE, UNIT_KINDS } from '@truce-or-war/content';
import { ENT_STRIDE, FX_ONE, META_FLAG_BUILDING, packExtra, packMeta, withDress } from '@truce-or-war/protocol';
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
  body.setAttribute('color', body.getAttribute('position'));
  return { height: 1, body, team: team ? body : null, pivot: [0, 0.2, 0], smoke: [], mount: null };
};
/** A tiny model set: figures for three nations' heroes, one of them mounted, and their Halls. */
const models: Models = new Map([
  ...['rebel', 'hero_england@0', 'hero_turkiye@1', 'hero_mongolia@2'].flatMap((look) => ['torso', 'head', 'arm-left', 'arm-right'].map((p) => [`unit:${look}:${p}`, model(`${look}:${p}`)] as const)),
  ['unit:hero_mongolia@2:mount', model('horse')],
  ['building:hero_hall', model('plain-hall')], ['hero_hall:turkiye@1', model('turkish-hall', true)],
]);

type Ent = readonly [handle: number, owner: number, kind: number, x: number, z: number, age: number, flags?: number];
const snapshot = (ents: readonly Ent[]): Int32Array => {
  const out = new Int32Array(ents.length * ENT_STRIDE);
  ents.forEach(([h, owner, kind, x, z, age, flags], i) => out.set([h, x * FX_ONE, z * FX_ONE, packMeta(owner, kind, flags ?? 0), withDress(packExtra(1000, age, false), (flags ?? 0) & META_FLAG_BUILDING ? 0 : age), 0], i * ENT_STRIDE));
  return out;
};
/** Shown meshes by their own or their geometry's name, with how many of each. */
const shown = (parent: Group): Map<string, number> => {
  const out = new Map<string, number>();
  for (const m of parent.children) {
    if (m instanceof InstancedMesh && m.visible && m.count > 0) out.set(m.geometry.name || m.name, m.count);
    else if (m instanceof Mesh && m.visible && m.geometry instanceof InstancedBufferGeometry) out.set(m.name, m.geometry.instanceCount);
  }
  return out;
};

function draw(ents: readonly Ent[], nations: readonly number[]): Group {
  const parent = new Group();
  const heroes = createHeroes(parent, hf, 64);
  heroes.setNations(nations);
  const units = createUnits(parent, 64, hf, models, createCombatFx(parent, hf), null, heroes);
  units.setNations(nations);
  const cur = snapshot(ents);
  expect(units.update(cur, ents.length, cur, ents.length, 1, new Set(), 1)).toBe(ents.length);
  return parent;
}

describe('heroes on screen (decision 0076)', () => {
  it("wears the look of its side's nation and age, as one figure, and rides where its nation does", () => {
    const seen = shown(draw([[1, 0, HERO_KIND, 10, 10, 0], [2, 1, HERO_KIND, 30, 30, 1], [3, 2, HERO_KIND, 20, 30, 2]], [0, 1, NATIONS.findIndex((n) => n.id === 'mongolia')]));
    expect([...seen.keys()].filter((k) => k.startsWith('soldiers:')).sort()).toEqual(['soldiers:hero_england@0', 'soldiers:hero_mongolia@2', 'soldiers:hero_turkiye@1']);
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
