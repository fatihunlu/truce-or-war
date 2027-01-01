import { describe, expect, it } from 'vitest';
import { newRigPose } from './rig-pose.js';
import { sailorPose, shipPose, type ShipMoment } from './ship-motion.js';
import { ARM_R, newSoldierPose } from './soldier-motion.js';

const moment = (more: Partial<ShipMoment> = {}): ShipMoment => ({ sail: 1, way: 0, fishing: false, time: 2, seed: 0.4, since: 99, side: 0, ...more });
const pose = (more: Partial<ShipMoment> = {}) => shipPose(moment(more), newRigPose());

describe('ships under way (decision 0085)', () => {
  it('fills her sails and throws up white water only when she moves', () => {
    expect(pose().fill).toBeGreaterThan(0.85);
    expect(pose().yard).toBeGreaterThan(0.8);
    expect(pose({ sail: 0 }).fill).toBeLessThan(0.5);
    expect(pose({ sail: 0 }).yard).toBe(0);
  });

  it('pulls the oars through the water going back, and brings them forward in the air', () => {
    for (let way = 0; way < 1.6; way += 0.01) {
      const [a, b] = [pose({ way }), pose({ way: way + 0.001 })];
      if (b.sweep < a.sweep - 1e-5) expect(a.dip, `pulling at ${way}`).toBeLessThan(-0.155);
      else if (b.sweep > a.sweep + 1e-5) expect(a.dip, `recovering at ${way}`).toBeGreaterThan(-0.165);
    }
    expect(pose({ sail: 0, way: 0.3 }).sweep).toBeCloseTo(0);
  });

  it('heels away from her own broadside, to either side', () => {
    const still = pose().roll;
    expect(pose({ since: 0.4, side: 1 }).roll).toBeGreaterThan(still + 0.03);
    expect(pose({ since: 0.4, side: -1 }).roll).toBeLessThan(still - 0.03);
  });

  it('has her net out while she fishes', () => {
    expect(pose({ fishing: true }).stone).toBe(1);
    expect(pose().stone).toBe(0);
  });

  it('turns her archers to the target wherever the bow points', () => {
    const fight = { since: 0, interval: 1.3, blows: 1, hurt: 99, close: false };
    const out = newSoldierPose();
    expect(sailorPose('archer_ship', 1, moment(), fight, 0.7, 'bow', out)).toBe(0.7);
    expect(out[ARM_R]).toBeLessThan(-0.8);
    // The gunners of the battery that fires bend to their guns.
    expect(sailorPose('bombard_ship', 1, moment({ side: 1 }), fight, 0, 'none', out)).toBeCloseTo(Math.PI / 2);
    expect(sailorPose('bombard_ship', 2, moment({ side: 1 }), fight, 0, 'none', out)).toBeCloseTo(-Math.PI / 2);
  });
});
