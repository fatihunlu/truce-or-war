import { describe, expect, it } from 'vitest';
import { UNIT_KINDS } from '@truce-or-war/content';
import { CREW, RAM_CONTACT_S, RELEASE_S, crewPose, enginePose, type EngineKind, type EngineMoment } from './engine-motion.js';
import { newRigPose } from './rig-pose.js';
import { newSoldierPose } from './soldier-motion.js';

const KINDS = Object.keys(CREW) as EngineKind[];
const intervalOf = (kind: EngineKind): number => UNIT_KINDS.find((k) => k.id === kind)!.attackTicks / 20;
const at = (kind: EngineKind, since: number, more: Partial<EngineMoment> = {}): EngineMoment => ({ since, interval: intervalOf(kind), blows: 1, road: 0, fight: 1, setUp: 1, time: since, seed: 0.3, ...more });
const pose = (kind: EngineKind, since: number, more: Partial<EngineMoment> = {}) => enginePose(kind, at(kind, since, more), newRigPose());

describe('siege engines at work (decision 0085)', () => {
  it('throws with the arm at the top of its swing, and the stone gone from then until the next is loaded', () => {
    for (const kind of ['catapult', 'trebuchet'] as const) {
      const release = RELEASE_S[kind];
      expect(pose(kind, 0).arm).toBeLessThan(-1.2);
      expect(Math.abs(pose(kind, release).arm)).toBeLessThan(0.2);
      expect(pose(kind, release * 0.9).stone).toBe(1);
      expect(pose(kind, release).stone).toBe(0);
      const loaded = pose(kind, intervalOf(kind));
      expect(loaded.stone).toBe(1);
      expect(loaded.arm).toBeCloseTo(pose(kind, 0).arm, 1);
      // The simulation's stone is in the air for longer than the swing.
      expect(release).toBeLessThan((UNIT_KINDS.find((k) => k.id === kind)!.flightTicks ?? 0) / 20);
    }
  });

  it('moves without a jump from one shot to the next', () => {
    for (const kind of KINDS) {
      let last = pose(kind, 0);
      for (let s = 0.005; s <= intervalOf(kind); s += 0.005) {
        const next = pose(kind, s);
        for (const key of ['arm', 'slide', 'pitch', 'lunge'] as const) expect(Math.abs(next[key] - last[key]), `${kind} ${key} at ${s}`).toBeLessThan(0.14);
        // A sling may be named a whole turn apart.
        const turned = Math.abs(next.sling - last.sling) % (Math.PI * 2);
        expect(Math.min(turned, Math.PI * 2 - turned), `${kind} sling at ${s}`).toBeLessThan(0.2);
        last = next;
      }
    }
  });

  it('strikes the wall with the ram out, and draws it back before', () => {
    expect(pose('ram', 0).slide).toBeLessThan(-0.2);
    expect(pose('ram', RAM_CONTACT_S).slide).toBeGreaterThan(0.2);
    expect(pose('ram', 0, { fight: 0 }).slide).toBeCloseTo(0);
  });

  it('recoils when a gun fires, a light one less, and is run up again before the next shot', () => {
    for (const kind of ['siege_cannon', 'field_gun'] as const) {
      expect(pose(kind, 0.12).lunge).toBeLessThan(-0.2);
      expect(pose(kind, intervalOf(kind)).lunge).toBeCloseTo(0);
    }
    expect(pose('field_gun', 0.12).lunge).toBeGreaterThan(pose('siege_cannon', 0.12).lunge);
  });

  it('keeps the counterweight hanging down, and packs a trebuchet for the road', () => {
    const cocked = pose('trebuchet', 99, { blows: 0 });
    expect(cocked.arm + cocked.weight).toBeCloseTo(0);
    const packed = pose('trebuchet', 99, { blows: 0, setUp: 0, road: 1 });
    expect(packed.stone).toBe(0);
    expect(packed.arm).toBeGreaterThan(cocked.arm);
  });

  it('has men behind it on the road and about it at work, clear of the muzzle when it fires', () => {
    const spot = { x: 0, z: 0, yaw: 0 };
    const stand = (kind: EngineKind, i: number, since: number, road: number) => {
      const m = at(kind, since, { road });
      crewPose(kind, i, m, enginePose(kind, m, newRigPose()), 0, spot, newSoldierPose());
      return { ...spot };
    };
    for (const kind of KINDS) {
      expect(CREW[kind].length).toBeGreaterThan(1);
      expect(stand(kind, 0, 99, 1).z).toBeLessThan(-0.9);
    }
    for (const gun of ['siege_cannon', 'field_gun'] as const) {
      expect(Math.abs(stand(gun, 0, 0, 0).x), gun).toBeGreaterThan(0.6);
      expect(Math.abs(stand(gun, 0, intervalOf(gun) * 0.33, 0).x), gun).toBeLessThan(0.4);
    }
  });
});
