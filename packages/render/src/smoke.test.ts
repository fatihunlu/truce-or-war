import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, type InstancedBufferAttribute } from 'three/webgpu';
import { BUILDING_KINDS, CITY_WORKS, TILE, UNIT_KINDS } from '@truce-or-war/content';
import {
  ENT_STRIDE, FX_ONE, META_FLAG_BUILDING, META_FLAG_CONSTRUCTING, META_FLAG_WORKING, META_WORK_SHIFT, WORK_INSIDE, packExtra, packMeta, packWorks, rememberedExtra,
} from '@truce-or-war/protocol';
import { createBuildings } from './buildings.js';
import { CITY_LOTS } from './city-lots.js';
import type { Model, Models } from './models.js';
import { BUSY_SMOKE, HOUSE_SMOKE, PUFFS, type Smoke, chimneyBeat, createSmoke } from './smoke.js';
import { Heightfield } from './terrain.js';

const W = 48;
const hf = new Heightfield(W, W, new Uint8Array(W * W).fill(TILE.open), 1);
const kindOf = (id: string): number => BUILDING_KINDS.findIndex((k) => k.id === id);
const CITY = kindOf('city_center');
const UNIVERSITY = kindOf('university');
const FARM = kindOf('farm');
const CITIZEN = UNIT_KINDS.findIndex((k) => k.id === 'citizen');

const model = (smoke: Model['smoke']): Model => ({ height: 2, body: new BoxGeometry(1, 1, 1), team: null, pivot: null, smoke, mount: null });
const models: Models = new Map([
  ['building:city_center', model([[0.9, 2.4, -0.2]])],
  ['building:university', model([[0.4, 4.4, 0]])],
  ['building:farm', model([])],
  ['work:bakery', model([[0.1, 0.7, 0.2]])],
]);

type Ent = readonly [handle: number, x: number, z: number, meta: number, extra: number, works?: number];
const snapshot = (ents: readonly Ent[]): Int32Array => {
  const out = new Int32Array(ents.length * ENT_STRIDE);
  ents.forEach(([h, x, z, meta, extra, works], i) => out.set([h, x * FX_ONE, z * FX_ONE, meta, extra, works ?? 0], i * ENT_STRIDE));
  return out;
};
const full = packExtra(1000, 0, false);
const building = (h: number, x: number, z: number, kind: number, flags = 0, extra = full, works = 0): Ent => [h, x, z, packMeta(0, kind, META_FLAG_BUILDING | flags), extra, works];
const insideWorker = (h: number, x: number, z: number): Ent => [h, x, z, packMeta(0, CITIZEN, META_FLAG_WORKING | (WORK_INSIDE << META_WORK_SHIFT)), full];

const array = (smoke: Smoke, name: 'mouths' | 'puffs'): Float32Array => (smoke.mesh.userData[name] as InstancedBufferAttribute).array as Float32Array;

function run(ents: readonly Ent[]): { count: number; mouths: Float32Array } {
  const parent = new Group();
  const smoke = createSmoke(parent);
  createBuildings(parent, hf, models, () => {}, null, smoke).update(snapshot(ents), ents.length, 0, 0);
  return { count: smoke.mesh.count, mouths: array(smoke, 'mouths') };
}

describe('chimney smoke', () => {
  it('rises from the chimneys of finished buildings in sight, not from building sites, ruins or remembered buildings', () => {
    const { count, mouths } = run([
      building(1, 10, 10, CITY),
      building(2, 20, 10, CITY, META_FLAG_CONSTRUCTING),
      building(3, 30, 10, CITY, 0, packExtra(0, 0, false)),
      building(4, 10, 20, CITY, 0, rememberedExtra(full)),
      building(5, 20, 20, FARM),
    ]);
    expect(count).toBe(PUFFS);
    // At the chimney's mouth, on top of the building, which sits on its lowest corner.
    const ground = Math.min(hf.sample(7.5, 7.5), hf.sample(12.5, 7.5), hf.sample(7.5, 12.5), hf.sample(12.5, 12.5), hf.sample(10, 10));
    expect(mouths[0]).toBeCloseTo(10.9, 5);
    expect(mouths[1]).toBeCloseTo(ground + 2.4, 5);
    expect(mouths[2]).toBeCloseTo(9.8, 5);
  });

  it('rises from a finished city work on its lot, not from one still being built (decision 0073)', () => {
    const bakery = CITY_WORKS.findIndex((k) => k.id === 'bakery');
    const [lx, lz] = CITY_LOTS[bakery]!;
    const built = packWorks(CITY_WORKS.length, (k) => (k === bakery ? 1 : 0), -1);
    const { count, mouths } = run([building(1, 10, 10, CITY, 0, full, built)]);
    expect(count).toBe(2 * PUFFS);
    const xs = Array.from({ length: count }, (_, i) => mouths[i * 3]!);
    expect(xs.some((x) => Math.abs(x - (10 + lx + 0.1)) < 1e-4)).toBe(true);
    const zs = Array.from({ length: count }, (_, i) => mouths[i * 3 + 2]!);
    expect(zs.some((z) => Math.abs(z - (10 + lz + 0.2)) < 1e-4)).toBe(true);
    expect(run([building(1, 10, 10, CITY, 0, full, packWorks(CITY_WORKS.length, () => 0, bakery))]).count).toBe(PUFFS);
  });

  it('burns steady and thicker where someone works inside', () => {
    const parent = new Group();
    const smoke = createSmoke(parent);
    const b = createBuildings(parent, hf, models, () => {}, null, smoke);
    const puffs = (): Float32Array => array(smoke, 'puffs');
    const idle = snapshot([building(7, 20, 20, UNIVERSITY)]);
    b.update(idle, 1, 0, 0);
    expect(smoke.mesh.count).toBe(PUFFS);
    expect(puffs()[0]).toBeCloseTo(HOUSE_SMOKE, 6);
    expect(puffs()[1]).toBe(0);
    const busy = snapshot([building(7, 20, 20, UNIVERSITY), insideWorker(8, 21.6, 20)]);
    b.update(busy, 2, 0, 0);
    expect(puffs()[0]).toBeCloseTo(BUSY_SMOKE, 6);
    expect(puffs()[1]).toBe(1);
    // The puffs of one chimney are spread evenly through its train, on its own beat.
    for (let k = 0; k < PUFFS; k++) expect(array(smoke, 'mouths')[k * 4 + 3]).toBeCloseTo(chimneyBeat(7) + k / PUFFS, 6);
  });

  it('gives each chimney its own beat', () => {
    const beats = new Set<number>();
    for (let h = 1; h <= 200; h++) {
      const b = chimneyBeat(h);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThan(1);
      beats.add(Math.floor(b * 10));
    }
    expect(beats.size).toBe(10);
  });
});
