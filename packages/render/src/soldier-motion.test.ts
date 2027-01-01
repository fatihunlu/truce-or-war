import { describe, expect, it } from 'vitest';
import {
  ARM_R, FRONT_L, GRIP_R, KNEE_FL, KNEE_HR, LEG_L, LEG_R, LUNGE, POSE_SIZE, REAR, fallenPose, fightPose, flinch, marchPose, newSoldierPose, standPose, weaponOf, type Moment, type SoldierPose, type Weapon,
} from './soldier-motion.js';
import { AGES } from '@truce-or-war/content';
import { UNIT_LOOKS } from './unit-looks.js';

const moment = (since: number, more: Partial<Moment> = {}): Moment => ({ since, interval: 1, blows: 2, hurt: 99, close: false, ...more });
const at = (w: Weapon, m: Moment): SoldierPose => fightPose(w, m, 3, 0.2, newSoldierPose());
const gap = (a: SoldierPose, b: SoldierPose): number => Math.max(...a.map((v, i) => Math.abs(v - b[i]!)));
const ARMED: readonly Weapon[] = ['spear', 'pike', 'sword', 'greatsword', 'polearm', 'bow', 'crossbow', 'gun', 'bayonet', 'lance', 'riderSword', 'riderBow'];

describe('how soldiers move (decision 0085)', () => {
  it('gives every fighting land unit a weapon in every age, and a new one with some of its forms (decision 0086)', () => {
    for (const l of UNIT_LOOKS) if (l.role === 'military' && !l.naval && l.unitClass !== 'siege' && !l.hero) AGES.forEach((_, age) => expect(weaponOf(l.id, age), l.id).not.toBe('none'));
    expect(AGES.map((_, age) => weaponOf('spearman', age))).toEqual(['spear', 'spear', 'polearm', 'pike', 'bayonet']);
    expect(AGES.map((_, age) => weaponOf('archer', age))).toEqual(['bow', 'bow', 'crossbow', 'crossbow', 'gun']);
    expect(weaponOf('clergy_islam', 0)).toBe('none');
    expect(weaponOf('missionary_shinto', 0)).toBe('staff');
  });

  it('lands a blow when the simulation does: the weapon level and the body stepping in at contact, back on guard later', () => {
    for (const w of ['spear', 'pike', 'bayonet', 'sword', 'greatsword', 'polearm', 'lance', 'riderSword'] as const) {
      const hit = at(w, moment(0.1));
      expect(hit[LUNGE], w).toBeGreaterThan(0.15);
      expect(hit[GRIP_R], w).toBeGreaterThan(1);
      expect(at(w, moment(0.6))[LUNGE], w).toBeCloseTo(0, 3);
    }
    // Every other blow is another one.
    expect(gap(at('sword', moment(0.1, { blows: 1 })), at('sword', moment(0.1, { blows: 2 })))).toBeGreaterThan(0.3);
    // A horse rears before the charge goes home.
    expect(at('lance', moment(0.999))[REAR]).toBeLessThan(-0.25);
  });

  it('never jumps from one moment to the next, from blow to blow', () => {
    for (const w of ARMED) {
      for (const interval of [0.6, 1, 1.8]) {
        let last = at(w, moment(0, { interval }));
        for (let t = 0.005; t < interval; t += 0.005) {
          const now = at(w, moment(t, { interval }));
          expect(gap(last, now), `${w} at ${t.toFixed(3)} of ${interval}`).toBeLessThan(0.7);
          last = now;
        }
        expect(gap(last, at(w, moment(0, { interval, blows: 3 }))), `${w} into the next blow`).toBeLessThan(0.5);
      }
    }
  });

  it('a gunner with the enemy upon it thrusts instead of shooting', () => {
    expect(at('gun', moment(0.1, { close: true }))).toEqual(at('bayonet', moment(0.1)));
    expect(at('gun', moment(0.1))[LUNGE]).toBeLessThan(0);
  });

  it('marches with legs that swing against each other and come round again; a horse canters', () => {
    const a = marchPose('spear', false, 0.25, newSoldierPose());
    expect(a[LEG_L]).toBeGreaterThan(0.5);
    expect(a[LEG_R]).toBeCloseTo(-a[LEG_L]!, 5);
    // Every leg of a horse reaches forward and back, and folds on the way forward only.
    const strides = Array.from({ length: 40 }, (_, i) => marchPose('lance', true, i / 40, newSoldierPose()));
    for (let leg = FRONT_L; leg < KNEE_FL; leg++) {
      const swing = strides.map((p) => p[leg]!);
      expect(Math.min(...swing)).toBeLessThan(-0.6);
      expect(Math.max(...swing)).toBeGreaterThan(0.6);
      strides.forEach((p, i) => {
        if (p[leg + KNEE_FL - FRONT_L]! > 0.2) expect(swing[(i + 1) % 40]!).toBeLessThan(swing[i]!);
      });
    }
    expect(KNEE_HR).toBe(POSE_SIZE - 1);
    for (const mounted of [false, true]) expect(gap(marchPose('sword', mounted, 0, newSoldierPose()), marchPose('sword', mounted, 1, newSoldierPose()))).toBeLessThan(1e-5);
  });

  it('every pose is a whole set of numbers', () => {
    const poses = ARMED.flatMap((w) => [standPose(w, true, 12.3, 0.7, newSoldierPose()), marchPose(w, false, 0.4, newSoldierPose()), at(w, moment(99, { blows: 0 })), fallenPose(w, 0.5, newSoldierPose())]);
    for (const p of poses) {
      flinch(0.1, p);
      expect(p).toHaveLength(POSE_SIZE);
      expect(p.every(Number.isFinite)).toBe(true);
    }
    expect(poses[0]![ARM_R]).toBeLessThan(0);
  });
});
