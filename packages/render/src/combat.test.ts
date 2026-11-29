import { describe, expect, it } from 'vitest';
import { Group } from 'three/webgpu';
import { BUILDING_KINDS, BUILDING_UPGRADES, TILE, UNIT_KINDS } from '@truce-or-war/content';
import { ENT_STRIDE, FX_ONE, META_FLAG_BUILDING, packExtra, packMeta, withCombat, withUpgrade } from '@truce-or-war/protocol';
import { createCombatFx, type Motion } from './combat.js';
import { Heightfield } from './terrain.js';

const W = 32;
const hf = new Heightfield(W, W, new Uint8Array(W * W).fill(TILE.open), 1);
const SWORD = UNIT_KINDS.findIndex((k) => k.id === 'swordsman');
const ARCHER = UNIT_KINDS.findIndex((k) => k.id === 'archer');
/** Facing +x (0 turns) in the snapshot's 1/256-turn units. */
const FACING_SHIFT = 8;

/** A one-unit snapshot: handle 5 at (10, 10), striking or not, at `hp` per mille. */
function snap(kind: number, attacking: boolean, hp = 1000, distQuarters = 3): Int32Array {
  const ents = new Int32Array(4 * ENT_STRIDE);
  const extra = withCombat(packExtra(hp, 0, attacking), true, distQuarters);
  ents.set([5, 10 * FX_ONE, 10 * FX_ONE, packMeta(0, kind, 0 << FACING_SHIFT), extra], 0);
  return ents;
}

const sounds = (fx: ReturnType<typeof createCombatFx>): string[] => fx.takeEvents().map((e) => e.sound);

describe('combat on screen', () => {
  it('a melee strike swings, then meets the target with sparks and a clash, and the pose follows it', () => {
    const fx = createCombatFx(new Group(), hf);
    fx.observe(snap(SWORD, false), 1, 0);
    fx.observe(snap(SWORD, true), 1, 1);
    expect(sounds(fx)).toEqual(['swing']);
    const m: Motion = { tilt: 0, bob: 0, turn: 0, lunge: 0 };
    expect(fx.motion(5, SWORD, snap(SWORD, true)[4]!, 1.08, m)).toBe(true);
    expect(m.lunge).toBeGreaterThan(0.1);
    fx.update(1.05);
    expect(sounds(fx)).toEqual([]);
    fx.update(1.12);
    expect(sounds(fx)).toEqual(['clash']);
    // Long after the blow, while still engaged: on guard, not swinging.
    expect(fx.motion(5, SWORD, snap(SWORD, false)[4]!, 1.6, m)).toBe(true);
    expect(m.lunge).toBe(0);
  });

  it('an archer looses an arrow that lands at the target distance', () => {
    const fx = createCombatFx(new Group(), hf);
    fx.observe(snap(ARCHER, false, 1000, 20), 1, 0);
    fx.observe(snap(ARCHER, true, 1000, 20), 1, 1);
    expect(sounds(fx)).toEqual(['bow']);
    fx.update(1.1);
    expect(sounds(fx)).toEqual([]);
    fx.update(1.6);
    expect(sounds(fx)).toEqual(['arrowHit']);
  });

  it('a unit gone right after a hit falls; one that walks out of sight unharmed does not', () => {
    const fx = createCombatFx(new Group(), hf);
    fx.observe(snap(SWORD, false, 1000), 1, 0);
    fx.observe(snap(SWORD, false, 600), 1, 1);
    fx.observe(new Int32Array(4 * ENT_STRIDE), 1, 1.2);
    expect(sounds(fx)).toEqual(['fall']);
    expect(fx.corpses).toHaveLength(1);
    expect(fx.corpses[0]!.x).toBe(10);

    const calm = createCombatFx(new Group(), hf);
    calm.observe(snap(SWORD, false, 1000), 1, 0);
    calm.observe(new Int32Array(4 * ENT_STRIDE), 1, 5);
    expect(calm.corpses).toHaveLength(0);
  });

  it('a bombard tower fires a shell that bursts where it lands; an archer tower looses arrows', () => {
    const TOWER = BUILDING_KINDS.findIndex((k) => k.id === 'tower');
    const tower = (path: string, attacking: boolean): Int32Array => {
      const ents = new Int32Array(4 * ENT_STRIDE);
      const p = BUILDING_UPGRADES['tower']!.findIndex((x) => x.id === path);
      const extra = withUpgrade(withCombat(packExtra(1000, 0, attacking), true, 20), p, 2);
      ents.set([9, 10 * FX_ONE, 10 * FX_ONE, packMeta(0, TOWER, META_FLAG_BUILDING), extra], 0);
      return ents;
    };
    const fx = createCombatFx(new Group(), hf);
    fx.observe(tower('bombard', false), 1, 0);
    fx.observe(tower('bombard', true), 1, 1);
    expect(sounds(fx)).toEqual(['cannon']);
    fx.update(1.2);
    fx.update(3);
    expect(sounds(fx)).toEqual(['blast']);
    const archers = createCombatFx(new Group(), hf);
    archers.observe(tower('archery', false), 1, 0);
    archers.observe(tower('archery', true), 1, 1);
    expect(sounds(archers)).toEqual(['bow']);
    archers.update(3);
    // A volley of two from the second level on.
    expect(sounds(archers)).toEqual(['arrowHit', 'arrowHit']);
  });
});
