import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUILDING_UPGRADES } from '@truce-or-war/content';
import { BOMBARD_FLOOR, WORKER_TOOLS } from './asset-recipes.js';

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
/** The nation's flag pole (packages/render/src/flags.ts): this far in from the south-east corner of a 3-tile city centre. */
const FLAG = 1.5 - 0.42;

describe('the built models', () => {
  it('give the city centre a look per age that leaves room for the watch defences and the flag', () => {
    const rim = 1.5 - DEFENCE_INSET - 0.11;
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

  it('build the citizen as a rig with a tool for each kind of work, all on the right arm', () => {
    for (const part of ['base', 'torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right']) expect(manifest[`worker:${part}`], part).toBeDefined();
    for (const tool of WORKER_TOOLS) {
      const e = manifest[`worker:tool-${tool}`];
      expect(e, tool).toBeDefined();
      expect(e!.pivot).toEqual(manifest['worker:arm-right']!.pivot);
    }
  });
});
