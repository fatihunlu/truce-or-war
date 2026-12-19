import { describe, expect, it } from 'vitest';
import { Group, InstancedMesh, RingGeometry, Vector3, Matrix4 } from 'three/webgpu';
import { TILE, UNIT_KINDS } from '@truce-or-war/content';
import { ENT_STRIDE, FX_ONE, packExtra, packMeta } from '@truce-or-war/protocol';
import { createCombatFx } from './combat.js';
import { LEVEL, followSlope, footing, newFooting } from './footing.js';
import { Heightfield } from './terrain.js';
import { createUnits } from './units.js';

const W = 48;
/** Open ground with a patch of hills, so the land rises and falls round it. */
const tiles = new Uint8Array(W * W).fill(TILE.open);
for (let z = 18; z < 30; z++) for (let x = 18; x < 30; x++) tiles[z * W + x] = TILE.hills;
const hf = new Heightfield(W, W, tiles, 7);

/** Spots all over the hills and their feet. */
const spots: { x: number; z: number }[] = [];
for (let z = 14; z < 34; z += 0.7) for (let x = 14; x < 34; x += 0.7) spots.push({ x, z });
/** How far the rim of a level or sloped disc of radius r goes under the ground, at worst. */
const buried = (at: { x: number; z: number }, r: number, y: number, gx: number, gz: number): number => {
  let worst = 0;
  for (let a = 0; a < Math.PI * 2; a += 0.2) {
    const dx = Math.cos(a) * r;
    const dz = Math.sin(a) * r;
    worst = Math.max(worst, hf.sample(at.x + dx, at.z + dz) - (y + gx * dx + gz * dz));
  }
  return worst;
};

describe('standing on sloping ground', () => {
  it('a base follows the slope where a level one sinks into it', () => {
    const f = newFooting();
    const r = 0.75;
    let level = 0;
    let sloped = 0;
    for (const s of spots) {
      level = Math.max(level, buried(s, r, hf.sample(s.x, s.z), 0, 0));
      footing(hf, s.x, s.z, r, f);
      sloped = Math.max(sloped, buried(s, r, f.y, f.gx, f.gz));
      // It never floats far off either.
      expect(f.y - hf.sample(s.x, s.z)).toBeLessThanOrEqual(0.2);
    }
    expect(level).toBeGreaterThan(0.2);
    expect(sloped).toBeLessThan(0.03); // less than a base's thickness
  });

  it('level ground changes nothing', () => {
    const flat = { sample: () => 1.5 };
    const f = footing(flat, 3, 4, 0.5, newFooting());
    expect(f.y).toBe(1.5);
    expect(f.gx).toBeCloseTo(0);
    expect(f.gz).toBeCloseTo(0);
    const m = new Matrix4().makeRotationY(0.7);
    const before = [...m.elements];
    followSlope(m.elements, 0, LEVEL);
    expect(m.elements).toEqual(before);
  });

  it('the figure stays upright: only what reaches sideways rises or falls', () => {
    const m = new Matrix4().makeRotationY(0.7).setPosition(5, 2, 6);
    followSlope(m.elements, 0, { y: 2, gx: 0.5, gz: -0.25 });
    const head = new Vector3(0, 1, 0).applyMatrix4(m);
    expect([head.x, head.y, head.z].map((v) => Number(v.toFixed(6)))).toEqual([5, 3, 6]);
    const side = new Vector3(0.5, 0, 0).applyMatrix4(m);
    expect(side.y).toBeCloseTo(2 + 0.5 * (side.x - 5) - 0.25 * (side.z - 6));
  });

  it('the selection ring of a unit on a hillside lies on the ground all round', () => {
    const parent = new Group();
    const units = createUnits(parent, 4, hf, null, createCombatFx(parent, hf), null, null);
    const rings = parent.children.find((c): c is InstancedMesh => c instanceof InstancedMesh && c.geometry instanceof RingGeometry)!;
    const kind = UNIT_KINDS.findIndex((k) => k.id === 'spearman');
    const m = new Matrix4();
    const p = new Vector3();
    for (const s of spots) {
      const cur = new Int32Array(ENT_STRIDE);
      cur.set([1, Math.round(s.x * FX_ONE), Math.round(s.z * FX_ONE), packMeta(0, kind, 0), packExtra(1000, 0, false), 0]);
      units.update(cur, 1, cur, 1, 1, new Set([1]), 1);
      expect(rings.count).toBe(1);
      rings.getMatrixAt(0, m);
      const pos = rings.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(m);
        expect(p.y).toBeGreaterThan(hf.sample(p.x, p.z));
      }
    }
  });
});
