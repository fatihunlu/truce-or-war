import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AGES, BUILDING_KINDS, BUILDING_UPGRADES, CITY_WORKS, NATIONS } from '@truce-or-war/content';
import { BOMBARD_FLOOR, WORKER_TOOLS } from './asset-recipes.js';
import { HERO_PARTS } from './hero-recipes.js';

/** How far inside a footprint the watch defences stand (packages/render/src/buildings.ts DEFENCE_INSET). */
const DEFENCE_INSET = 0.2;

/** The built model set (tools/src/build-assets.ts), read as the game reads it. */
interface Entry { height: number; body: [number, number]; team: [number, number]; pivot?: number[]; smoke?: number[][]; mount?: number[] }
const root = new URL('../../assets/game/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('models.json', root), 'utf8')) as Record<string, Entry>;
const bin = readFileSync(new URL('models.bin', root));
const data = new Float32Array(bin.buffer, bin.byteOffset, bin.byteLength / 4);

/** Every vertex (x, y, z) of a model, body and team parts. */
function vertices(id: string): [number, number, number][] {
  const e = manifest[id]!;
  const out: [number, number, number][] = [];
  for (const [start, count] of [e.body, e.team]) for (let v = 0; v < count; v++) out.push([data[start + v * 6]!, data[start + v * 6 + 1]!, data[start + v * 6 + 2]!]);
  return out;
}

const CITY_LOOKS = ['building:city_center', 'building:city_center@1', 'building:city_center@2', 'building:city_center@3'];
const sizeOf = (id: string): number => BUILDING_KINDS.find((k) => k.id === id)!.size;
const CITY_HALF = sizeOf('city_center') / 2;
/** The nation's flag pole (packages/render/src/flags.ts): this far in from the south-east corner of a city centre. */
const FLAG = CITY_HALF - 0.42;
/** Where the works stand, and the edge of a lot (packages/render/src/city-lots.ts CITY_LOTS, LOT_SIZE). */
const CITY_LOTS = [[-1.66, 1.62], [-1.72, 0.3], [1.72, 0.3], [0.36, 1.62], [-0.65, 1.62], [1.32, 1.62], [-1.72, -0.66], [1.72, -0.66], [-1.72, -1.62], [1.72, -1.62]] as const;
const LOT_SIZE = 0.86;

describe('the built models', () => {
  it('give the city centre a look per age that leaves room for the watch defences and the flag', () => {
    const rim = CITY_HALF - DEFENCE_INSET - 0.11;
    for (const id of CITY_LOOKS) {
      expect(manifest[id], id).toBeDefined();
      expect(manifest[id]!.smoke?.length, `${id} has a hearth`).toBeGreaterThan(0);
      for (const [x, y, z] of vertices(id)) {
        // The paving may run under the defences; what stands on it keeps inside them, and clear of the flag pole.
        if (y <= 0.1) continue;
        expect(Math.abs(x), id).toBeLessThanOrEqual(rim);
        expect(Math.abs(z), id).toBeLessThanOrEqual(rim);
        expect(Math.hypot(x - FLAG, z - FLAG), id).toBeGreaterThan(0.2);
      }
    }
    // Each age a little grander than the last.
    const heights = CITY_LOOKS.map((id) => manifest[id]!.height);
    for (let i = 1; i < heights.length; i++) expect(heights[i]!).toBeGreaterThan(heights[i - 1]!);
  });

  it('give every city work, yard and building site a model that keeps to its lot, clear of the town', () => {
    const models = [...CITY_WORKS.map((k) => `work:${k.id}`), 'lot:0', 'lot:1', 'lot:2', 'lot:site'];
    for (const id of models) {
      expect(manifest[id], id).toBeDefined();
      for (const [x, , z] of vertices(id)) {
        expect(Math.abs(x), id).toBeLessThanOrEqual(LOT_SIZE / 2 + 0.06);
        expect(Math.abs(z), id).toBeLessThanOrEqual(LOT_SIZE / 2 + 0.06);
      }
    }
    for (const id of CITY_LOOKS) {
      for (const [x, y, z] of vertices(id)) {
        if (y <= 0.1) continue;
        for (const [lx, lz] of CITY_LOTS) expect(Math.abs(x - lx) < LOT_SIZE / 2 - 0.06 && Math.abs(z - lz) < LOT_SIZE / 2 - 0.06, `${id} on the lot at ${lx}, ${lz}`).toBe(false);
      }
    }
  });

  it('give the Academy, the Library and the Culture Center a look per age inside their footprint, each with a place for smoke', () => {
    for (const building of ['university', 'library', 'culture_center'] as const) {
      const half = sizeOf(building) / 2;
      for (const id of ['', '@1', '@2', '@3'].map((look) => `building:${building}${look}`)) {
        expect(manifest[id], id).toBeDefined();
        // Smoke is what shows that somebody is inside.
        expect(manifest[id]!.smoke, id).toBeDefined();
        for (const [x, , z] of vertices(id)) {
          expect(Math.abs(x), id).toBeLessThanOrEqual(half);
          expect(Math.abs(z), id).toBeLessThanOrEqual(half);
        }
      }
    }
  });

  it('give a tower a look for every level of each path, inside its footprint, and a bombard a gun mount', () => {
    for (const path of BUILDING_UPGRADES.tower!) {
      path.levels.forEach((_, i) => {
        const id = `building:tower:${path.id}@${i + 1}`;
        expect(manifest[id], id).toBeDefined();
        for (const [x, , z] of vertices(id)) {
          expect(Math.abs(x), id).toBeLessThanOrEqual(1);
          expect(Math.abs(z), id).toBeLessThanOrEqual(1);
        }
        if (path.id === 'bombard') expect(manifest[id]!.mount?.[1], id).toBeCloseTo(BOMBARD_FLOOR + 0.02, 2);
      });
    }
  });

  it('give every nation a hero of its own in every age, dressed and in its side\'s colour (decision 0076)', () => {
    const dress = new Set<string>();
    for (const nation of NATIONS) {
      for (let age = 0; age < AGES.length; age++) {
        const id = `hero:${nation.id}@${age}`;
        for (const part of HERO_PARTS) expect(manifest[`${id}:${part}`], `${id}:${part}`).toBeDefined();
        for (const part of ['torso+', 'head+', 'arm-right+']) {
          expect(manifest[`${id}:${part}`], `${id}:${part}`).toBeDefined();
          // The dress hangs on the joint of the limb under it.
          expect(manifest[`${id}:${part}`]!.pivot).toEqual(manifest[`${id}:${part.slice(0, -1)}`]!.pivot);
        }
        expect(manifest[`${id}:torso+`]!.team[1], `${id} wears the side's colour`).toBeGreaterThan(0);
        dress.add(JSON.stringify(manifest[`${id}:head+`]!.body));
      }
    }
    expect(dress.size).toBe(NATIONS.length * AGES.length);
  });

  it('give every nation a Hall of Heroes in every age, inside its footprint, in its side\'s colour', () => {
    const half = sizeOf('hero_hall') / 2;
    const looks = NATIONS.flatMap((n) => AGES.map((_, age) => `hero_hall:${n.id}@${age}`));
    for (const id of ['building:hero_hall', ...looks]) {
      expect(manifest[id], id).toBeDefined();
      expect(manifest[id]!.team[1], id).toBeGreaterThan(0);
      for (const [x, , z] of vertices(id)) {
        expect(Math.abs(x), id).toBeLessThanOrEqual(half);
        expect(Math.abs(z), id).toBeLessThanOrEqual(half);
      }
    }
    expect(new Set(looks.map((id) => JSON.stringify(manifest[id]!.body))).size).toBe(looks.length);
  });

  it('build the citizen as a rig with a tool for each kind of work, all on the right arm', () => {
    for (const part of ['base', 'torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right']) expect(manifest[`worker:${part}`], part).toBeDefined();
    for (const tool of WORKER_TOOLS) {
      const e = manifest[`worker:tool-${tool}`];
      expect(e, tool).toBeDefined();
      expect(e!.pivot).toEqual(manifest['worker:arm-right']!.pivot);
    }
  });
});
