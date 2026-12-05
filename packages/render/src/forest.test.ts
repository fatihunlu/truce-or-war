import { describe, expect, it } from 'vitest';
import { TILE } from '@truce-or-war/content';
import { type BufferAttribute, type BufferGeometry, InstancedMesh, type Mesh, PerspectiveCamera, Vector3 } from 'three/webgpu';
import { PINES, bushGeometry, canopyGrid, forestDepth, isClearing, logGeometry, scatterForest, stumpGeometry } from './forest.js';
import { createTerrain } from './terrain.js';

const W = 64;

/** A big wood (with a one-tile wood and a gap of open land beside it). */
function tiles(): Uint8Array {
  const t = new Uint8Array(W * W).fill(TILE.open);
  for (let z = 8; z < 56; z++) for (let x = 8; x < 48; x++) t[z * W + x] = TILE.forest;
  t[30 * W + 58] = TILE.forest;
  return t;
}

describe('forests', () => {
  it('measures depth into the wood from its edge', () => {
    const d = forestDepth(tiles(), W, W);
    expect(d[20 * W + 8]).toBe(1);
    expect(d[20 * W + 9]).toBe(2);
    expect(d[30 * W + 28]).toBeGreaterThan(8);
    expect(d[30 * W + 58]).toBe(1);
    expect(d[5 * W + 5]).toBe(0);
  });

  it('grows thick in the middle and thin at the edge, with the odd clearing deep inside', () => {
    const t = tiles();
    const d = forestDepth(t, W, W);
    const seeds = scatterForest(t, W, W, 1);
    const trees = new Map<number, number>();
    for (const s of seeds) if (s.kind === 'tree') trees.set(s.tile, (trees.get(s.tile) ?? 0) + 1);
    const mean = (pick: (depth: number) => boolean): number => {
      let n = 0;
      let sum = 0;
      for (let i = 0; i < t.length; i++) if (d[i]! > 0 && pick(d[i]!)) { n++; sum += trees.get(i) ?? 0; }
      return sum / n;
    };
    expect(mean((x) => x === 1)).toBeLessThan(1.4);
    expect(mean((x) => x >= 3)).toBeGreaterThan(1.7);
    let clearings = 0;
    let deep = 0;
    for (let i = 0; i < t.length; i++) {
      if (d[i]! < 3) continue;
      deep++;
      if (isClearing(i % W, Math.floor(i / W), d[i]!, 1)) {
        clearings++;
        expect(trees.get(i) ?? 0).toBeLessThanOrEqual(1);
      }
    }
    expect(clearings).toBeGreaterThan(0);
    expect(clearings / deep).toBeLessThan(0.2);
  });

  it('keeps trees apart inside a tile, so no rows or lanes form', () => {
    const seeds = scatterForest(tiles(), W, W, 1).filter((s) => s.kind === 'tree');
    const byTile = new Map<number, typeof seeds>();
    for (const s of seeds) byTile.set(s.tile, [...(byTile.get(s.tile) ?? []), s]);
    let close = 0;
    let pairs = 0;
    for (const list of byTile.values()) {
      for (let a = 0; a < list.length; a++) {
        expect(Math.floor(list[a]!.x) + Math.floor(list[a]!.z) * W).toBe(list[a]!.tile);
        for (let b = a + 1; b < list.length; b++) {
          pairs++;
          if (Math.hypot(list[a]!.x - list[b]!.x, list[a]!.z - list[b]!.z) < 0.3) close++;
        }
      }
    }
    expect(close / pairs).toBeLessThan(0.05);
  });

  it('mixes species in clusters and raises crowns toward the middle', () => {
    const t = tiles();
    const d = forestDepth(t, W, W);
    const trees = scatterForest(t, W, W, 1).filter((s) => s.kind === 'tree');
    const pine = (s: (typeof trees)[number]): boolean => s.model >= PINES;
    // Neighbours agree on species far more often than chance.
    const byTile = new Map(trees.map((s) => [s.tile, pine(s)]));
    let same = 0;
    let total = 0;
    for (const [tile, p] of byTile) {
      const right = byTile.get(tile + 1);
      if (right === undefined) continue;
      total++;
      if (right === p) same++;
    }
    expect(same / total).toBeGreaterThan(0.7);
    const share = trees.filter(pine).length / trees.length;
    expect(share).toBeGreaterThan(0.15);
    expect(share).toBeLessThan(0.85);
    const meanScale = (pick: (depth: number) => boolean): number => {
      const list = trees.filter((s) => pick(d[s.tile]!) && s.scale > 0.65);
      return list.reduce((a, s) => a + s.scale, 0) / list.length;
    };
    expect(meanScale((x) => x >= 4)).toBeGreaterThan(meanScale((x) => x === 1) + 0.1);
  });

  it('puts bushes and young trees on the edge, and logs and stumps on the floor', () => {
    const t = tiles();
    const d = forestDepth(t, W, W);
    const seeds = scatterForest(t, W, W, 1);
    const bushes = seeds.filter((s) => s.kind === 'bush');
    expect(bushes.length).toBeGreaterThan(30);
    // Bushes stand at the edge of the wood or just outside it, never deep inside except in clearings.
    for (const b of bushes) {
      const depth = d[b.tile]!;
      if (depth >= 2) expect(isClearing(b.tile % W, Math.floor(b.tile / W), depth, 1)).toBe(true);
    }
    expect(bushes.some((b) => d[b.tile] === 0)).toBe(true);
    expect(seeds.some((s) => s.kind === 'tree' && d[s.tile] === 1 && s.scale < 0.62)).toBe(true);
    expect(seeds.some((s) => s.kind === 'log')).toBe(true);
    expect(seeds.some((s) => s.kind === 'stump')).toBe(true);
    for (const s of seeds) if (s.kind === 'log') expect(d[s.tile]).toBeGreaterThanOrEqual(2);
  });

  it('builds closed shapes whose faces look outward', () => {
    const outward = (g: BufferGeometry): number => {
      const pos = g.getAttribute('position') as BufferAttribute;
      const nor = g.getAttribute('normal') as BufferAttribute;
      g.computeBoundingBox();
      const c = g.boundingBox!.getCenter(new Vector3());
      let good = 0;
      let all = 0;
      for (let v = 0; v < pos.count; v += 3) {
        const m = new Vector3((pos.getX(v) + pos.getX(v + 1) + pos.getX(v + 2)) / 3, (pos.getY(v) + pos.getY(v + 1) + pos.getY(v + 2)) / 3, (pos.getZ(v) + pos.getZ(v + 1) + pos.getZ(v + 2)) / 3);
        all++;
        if (m.sub(c).dot(new Vector3(nor.getX(v), nor.getY(v), nor.getZ(v))) > 0) good++;
      }
      return good / all;
    };
    expect(outward(bushGeometry(0, 1))).toBeGreaterThan(0.9);
    expect(outward(logGeometry())).toBe(1);
    expect(outward(stumpGeometry())).toBeGreaterThan(0.95);
  });

  it('rounds the far canopy, keeps a lone wood tile, and leaves out skipped tiles', () => {
    const t = tiles();
    const g = canopyGrid(t, W, W);
    const at = (x: number, z: number): number => g.inside[Math.floor(z * g.res) * g.cw + Math.floor(x * g.res)]!;
    expect(at(28.5, 30.5)).toBe(1);
    expect(at(58.5, 30.5)).toBe(1);
    expect(at(8.1, 8.1)).toBe(0);
    expect(at(3, 3)).toBe(0);
    const skipped = canopyGrid(t, W, W, (tile) => tile === 30 * W + 28);
    expect(skipped.inside[Math.floor(30.5 * g.res) * g.cw + Math.floor(28.5 * g.res)]).toBe(0);
  });
});

describe('forests in the terrain', () => {
  const canopies = (group: { children: unknown[] }): Mesh[] =>
    group.children.filter((c): c is Mesh => !(c instanceof InstancedMesh) && !!(c as Mesh).geometry?.getAttribute('color') && (c as Mesh).visible);

  it('builds the far canopy only when a wood is first seen from afar, a chunk at a time', () => {
    const terrain = createTerrain(W, W, tiles(), 1, null);
    expect(canopies(terrain.group)).toHaveLength(0);
    const far = new PerspectiveCamera();
    far.position.set(32, 900, 32);
    far.lookAt(32, 0, 31);
    terrain.update(far, 1 / 60, 0);
    expect(canopies(terrain.group).length).toBe(1);
    for (let i = 0; i < 5; i++) terrain.update(far, 1 / 60, 0);
    expect(canopies(terrain.group).length).toBeGreaterThan(1);
  });

  it('leaves the canopy open over a building put in a wood', () => {
    const terrain = createTerrain(W, W, tiles(), 1, null);
    terrain.flatten(20, 20, 1);
    const far = new PerspectiveCamera();
    far.position.set(32, 900, 32);
    far.lookAt(32, 0, 31);
    for (let i = 0; i < 6; i++) terrain.update(far, 1 / 60, 0);
    for (const m of canopies(terrain.group)) {
      const pos = m.geometry.getAttribute('position') as BufferAttribute;
      for (let v = 0; v < pos.count; v += 3) {
        const cx = (pos.getX(v) + pos.getX(v + 1) + pos.getX(v + 2)) / 3;
        const cz = (pos.getZ(v) + pos.getZ(v + 1) + pos.getZ(v + 2)) / 3;
        expect(Math.abs(cx - 20) < 0.7 && Math.abs(cz - 20) < 0.7).toBe(false);
      }
    }
  });
});
