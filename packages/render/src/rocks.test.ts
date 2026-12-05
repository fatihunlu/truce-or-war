import { describe, expect, it } from 'vitest';
import { TILE, TILE_MINE_SITE } from '@truce-or-war/content';
import { type BufferAttribute, Color, type InstancedMesh, type Mesh } from 'three/webgpu';
import type { Models } from './models.js';
import { type MassGrid, type MassSpec, boulderGeometry, buildMass, crystalGeometry, isRim, rimDistance } from './rocks.js';
import {
  Heightfield, SNOW_LINE, SNOW_SLOPE, cragGrid, createTerrain, mineCrags, mountainColour, mountainGrid, scatterCrags, scatterRocks, withoutCragCores,
} from './terrain.js';

/** A 12 x 8 cell grid with a 6 x 4 block of mass in the middle. */
function block(): MassGrid {
  const cw = 12;
  const ch = 8;
  const inside = new Uint8Array(cw * ch);
  for (let j = 2; j < 6; j++) for (let i = 3; i < 9; i++) inside[j * cw + i] = 1;
  return { res: 2, cw, ch, inside };
}

const ground = (x: number, z: number): number => 0.1 * x - 0.05 * z;
const spec = (grid: MassGrid): MassSpec => ({
  grid, seed: 1, jitter: 0.3, sink: 0.2, ground,
  height: (x, z) => ground(x, z) + 1,
  colour: (_cx, cy, _cz, _nx, _ny, _nz, out) => out.setRGB(cy, 0, 0),
});

const W = 64;

/** A mountain range, a lone mountain tile, a lake beside the range, hills and a mine site with its crag. */
function tiles(): Uint8Array {
  const t = new Uint8Array(W * W).fill(TILE.open);
  for (let z = 10; z < 22; z++) for (let x = 10; x < 26; x++) t[z * W + x] = TILE.mountain;
  t[40 * W + 40] = TILE.mountain;
  for (let z = 10; z < 22; z++) for (let x = 26; x < 30; x++) t[z * W + x] = TILE.lake;
  for (let z = 30; z < 40; z++) for (let x = 5; x < 25; x++) t[z * W + x] = TILE.hills;
  t[50 * W + 20] = TILE.open | TILE_MINE_SITE;
  return t;
}

describe('rock masses', () => {
  it('sinks the rim under the ground and lifts the inside, with two triangles per inside cell', () => {
    const grid = block();
    const g = buildMass(spec(grid), 0, 0, grid.cw, grid.ch)!;
    const pos = g.getAttribute('position') as BufferAttribute;
    expect(pos.count).toBe(6 * 4 * 6);
    let rim = 0;
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v);
      const z = pos.getZ(v);
      const y = pos.getY(v);
      // Rim corners sit `sink` under the ground; inner corners a unit above it.
      if (Math.abs(y - (ground(x, z) - 0.2)) < 1e-5) rim++;
      else expect(y).toBeCloseTo(ground(x, z) + 1, 5);
    }
    expect(rim).toBeGreaterThan(0);
    // Every face looks up, has one flat normal and one colour.
    const nor = g.getAttribute('normal') as BufferAttribute;
    const col = g.getAttribute('color') as BufferAttribute;
    for (let v = 0; v < pos.count; v += 3) {
      expect(nor.getY(v)).toBeGreaterThan(0);
      expect(nor.getX(v + 1)).toBe(nor.getX(v));
      expect(col.getX(v + 2)).toBe(col.getX(v));
    }
  });

  it('meets itself without cracks where it is built in separate chunks', () => {
    const grid = block();
    const left = buildMass(spec(grid), 0, 0, 6, grid.ch)!;
    const right = buildMass(spec(grid), 6, 0, grid.cw, grid.ch)!;
    const onSeam = (g: typeof left): Set<string> => {
      const pos = g.getAttribute('position') as BufferAttribute;
      const out = new Set<string>();
      // Seam corners are the ones with grid index i = 6; jitter moves them, so match by height and z.
      for (let v = 0; v < pos.count; v++) if (Math.abs(pos.getX(v) - 3) < 0.25) out.add(`${pos.getX(v).toFixed(5)},${pos.getY(v).toFixed(5)},${pos.getZ(v).toFixed(5)}`);
      return out;
    };
    expect([...onSeam(left)].sort()).toEqual([...onSeam(right)].sort());
  });

  it('measures the distance in from the rim', () => {
    const grid = block();
    const d = rimDistance(grid);
    const w = grid.cw + 1;
    expect(isRim(grid, 3, 2)).toBe(true);
    expect(d[2 * w + 3]).toBe(0);
    expect(d[3 * w + 4]).toBeCloseTo(0.5);
    expect(d[4 * w + 6]).toBeCloseTo(1);
  });

  it('covers every mountain tile, even a lone one, but never a lake, and rounds off the outline', () => {
    const t = tiles();
    const grid = mountainGrid(t, W, W, 1);
    const cell = (x: number, z: number): number => grid.inside[Math.floor(z * grid.res) * grid.cw + Math.floor(x * grid.res)]!;
    expect(cell(40.5, 40.5)).toBe(1);
    for (let z = 10; z < 22; z++) for (let x = 26; x < 30; x++) expect(cell(x + 0.5, z + 0.5)).toBe(0);
    expect(cell(18, 16)).toBe(1);
    expect(cell(5, 5)).toBe(0);
    // The range's outer corner is cut off.
    expect(cell(10.25, 10.25)).toBe(0);
  });

  it('paints snow only on high, flat faces', () => {
    const paint = mountainColour(1);
    const c = new Color();
    const snowy = (cy: number, ny: number): boolean => {
      paint(10, cy, 10, 0, ny, Math.sqrt(1 - ny * ny), c);
      return c.r > 0.65 && c.b > 0.65;
    };
    expect(snowy(SNOW_LINE + 1.5, 0.9)).toBe(true);
    expect(snowy(SNOW_LINE + 1.5, SNOW_SLOPE - 0.2)).toBe(false);
    expect(snowy(SNOW_LINE - 1.5, 0.95)).toBe(false);
  });
});

describe('crags', () => {
  it('draws a crag core as rock, not as a mountain, and covers what the simulation blocks', () => {
    const t = tiles();
    const crags = mineCrags(t, W, W, [{ x: 20, y: 60 }], 1);
    expect(crags).toHaveLength(1);
    const c = crags[0]!;
    // The map makes the core mountain tiles; mark a few as the generator would.
    const core: number[] = [];
    for (let z = 0; z < W; z++) {
      for (let x = 0; x < W; x++) {
        if (Math.hypot(x + 0.5 - c.x, z + 0.5 - c.z) < 1.5) {
          t[z * W + x] = TILE.mountain;
          core.push(z * W + x);
        }
      }
    }
    const open = withoutCragCores(t, W, crags);
    for (const i of core) expect(open[i]! & 7).toBe(TILE.open);
    expect(open[40 * W + 40]).toBe(TILE.mountain);
    const grid = cragGrid(crags, t, W, W);
    for (const i of core) expect(grid.inside[(Math.floor(i / W) * grid.res + 1) * grid.cw + (i % W) * grid.res + 1]).toBe(1);
    // The crag rises well above the land, and the mountain mass leaves it alone.
    const hf = new Heightfield(W, W, t, 1, crags);
    expect(hf.liftAt(c.x, c.z)).toBeGreaterThan(1.5);
    const mGrid = mountainGrid(open, W, W, 1);
    expect(mGrid.inside[Math.floor(c.z * mGrid.res) * mGrid.cw + Math.floor(c.x * mGrid.res)]).toBe(0);
  });

  it('puts ore crystals on the crag face and on the site, and boulders along the foot', () => {
    const t = tiles();
    const crags = mineCrags(t, W, W, [{ x: 20, y: 60 }], 1);
    const seeds = scatterCrags(crags, W, W, 1, () => 7);
    const site = 50 * W + 20;
    expect(seeds.filter((s) => s.kind === 'crystal' && s.tile === site).length).toBeGreaterThanOrEqual(2);
    // Face crystals stand on the crag's surface, not on the ground.
    expect(seeds.some((s) => s.kind === 'crystal' && s.y === 7)).toBe(true);
    expect(seeds.filter((s) => s.kind === 'boulder').length).toBeGreaterThan(3);
  });
});

describe('boulders and crystals', () => {
  it('scatters boulders at the foot of mountains and on hills, never inside a range, on a lake or on a mine site', () => {
    const t = tiles();
    const seeds = scatterRocks(t, W, W, 1);
    expect(seeds.length).toBeGreaterThan(10);
    const typeAt = (x: number, z: number): number => t[Math.floor(z) * W + Math.floor(x)]! & 7;
    for (const s of seeds) {
      expect(s.kind).toBe('boulder');
      expect(typeAt(s.x, s.z)).not.toBe(TILE.lake);
      expect(t[s.tile]! & TILE_MINE_SITE).toBe(0);
      // Not deep inside the range: within a tile of open land.
      if (typeAt(s.x, s.z) === TILE.mountain) {
        const tx = Math.floor(s.x);
        const tz = Math.floor(s.z);
        const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => typeAt(tx + dx!, tz + dz!) !== TILE.mountain);
        expect(edge).toBe(true);
      }
    }
    // Scree gathers next to the range; outcrops dot the hills.
    expect(seeds.some((s) => typeAt(s.x, s.z) === TILE.open && s.scale < 0.3)).toBe(true);
    expect(seeds.some((s) => typeAt(s.x, s.z) === TILE.hills)).toBe(true);
  });

  it('makes boulder shapes that differ, sit on the ground and shade per face', () => {
    const shapes = [0, 1, 2].map((v) => boulderGeometry(v, 1));
    const first = (shapes[0]!.getAttribute('position') as BufferAttribute).array;
    expect((shapes[1]!.getAttribute('position') as BufferAttribute).array).not.toEqual(first);
    for (const g of shapes) {
      g.computeBoundingBox();
      const box = g.boundingBox!;
      expect(box.min.y).toBeGreaterThanOrEqual(-0.01);
      expect(box.min.y).toBeLessThan(0.1);
      expect(box.max.x - box.min.x).toBeGreaterThan(0.5);
      expect(box.max.x - box.min.x).toBeLessThan(1.4);
    }
  });

  it('makes golden crystal clusters about a unit tall', () => {
    const g = crystalGeometry(0, 1);
    g.computeBoundingBox();
    expect(g.boundingBox!.max.y).toBeGreaterThan(0.8);
    expect(g.boundingBox!.max.y).toBeLessThan(1.2);
    const col = g.getAttribute('color') as BufferAttribute;
    for (let v = 0; v < col.count; v += 9) expect(col.getX(v)).toBeGreaterThan(col.getZ(v) * 2);
  });
});

describe('terrain with rock', () => {
  it('no longer uses the kit rocks, and draws mountains and crags as rock meshes', () => {
    const asked: string[] = [];
    const models = { get: (id: string) => { asked.push(id); return undefined; } } as unknown as Models;
    const t = tiles();
    const terrain = createTerrain(W, W, t, 1, models, [{ x: 20, y: 60 }]);
    expect(asked.some((id) => id.includes('rock'))).toBe(false);
    const masses = terrain.group.children.filter((c) => !(c as InstancedMesh).isInstancedMesh && (c as Mesh).geometry?.getAttribute('color'));
    expect(masses.length).toBeGreaterThan(0);
  });

  it('rebuilds the rock next to a levelled building so its foot stays in the ground', () => {
    const t = tiles();
    const terrain = createTerrain(W, W, t, 1, null);
    const mass = terrain.group.children.find((c) => !(c as InstancedMesh).isInstancedMesh && (c as Mesh).geometry?.getAttribute('color')) as Mesh;
    const before = mass.geometry;
    terrain.flatten(13, 24, 1);
    expect(mass.geometry).not.toBe(before);
    // Rim corners follow the new ground.
    const pos = mass.geometry.getAttribute('position') as BufferAttribute;
    let checked = 0;
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v);
      const z = pos.getZ(v);
      if (z < 21.5 || x < 11 || x > 15) continue;
      expect(pos.getY(v)).toBeGreaterThan(terrain.heightfield.sample(x, z) - 0.21);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
});
