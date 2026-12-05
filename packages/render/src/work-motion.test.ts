import { describe, expect, it } from 'vitest';
import { WORK_BUILD, WORK_CHOP, WORK_FARM, WORK_INSIDE, WORK_MINE, WORK_STUDY } from '@truce-or-war/protocol';
import { newPose, type GuardPose } from './watch-beat.js';
import { NO_TOOL, TOOLS, blendPose, furrowHeading, idlePose, keyed, toolFor, workPose } from './work-motion.js';
import { turnToward } from './units.js';

const ANGLES = ['lean', 'roll', 'headYaw', 'armL', 'armR', 'legL', 'legR'] as const;
const WORKS = [WORK_BUILD, WORK_CHOP, WORK_MINE, WORK_FARM, WORK_STUDY];

describe('citizens at work', () => {
  it('hold the tool their work needs', () => {
    expect(TOOLS[toolFor(WORK_BUILD)]).toBe('hammer');
    expect(TOOLS[toolFor(WORK_CHOP)]).toBe('axe');
    expect(TOOLS[toolFor(WORK_MINE)]).toBe('pickaxe');
    expect(TOOLS[toolFor(WORK_FARM)]).toBe('hoe');
    expect(TOOLS[toolFor(WORK_STUDY)]).toBe('book');
    expect(toolFor(WORK_INSIDE)).toBe(NO_TOOL);
    expect(toolFor(0)).toBe(NO_TOOL);
  });

  it('move smoothly: no joint jumps between frames at 60 frames a second, across whole strokes', () => {
    const a = newPose();
    const b = newPose();
    for (const work of WORKS) {
      for (const stepping of [0, 0.55]) {
        workPose(work, 0, 0.3, stepping, a);
        for (let f = 1; f <= 60 * 8; f++) {
          workPose(work, f / 60, 0.3, stepping, b);
          for (const k of ANGLES) expect(Math.abs(b[k] - a[k]), `${work} ${k} at frame ${f}`).toBeLessThan(0.5);
          expect(Math.abs(b.bob - a.bob)).toBeLessThan(0.02);
          Object.assign(a, b);
        }
      }
    }
  });

  it('swing the tool through a real stroke: up high, then down', () => {
    for (const work of [WORK_BUILD, WORK_CHOP, WORK_MINE]) {
      let high = 0;
      let low = -Infinity;
      const p = newPose();
      for (let f = 0; f < 240; f++) {
        workPose(work, f / 60, 0, 0, p);
        high = Math.min(high, p.armR);
        low = Math.max(low, p.armR);
      }
      expect(high).toBeLessThan(-1.9);
      expect(low - high).toBeGreaterThan(1.1);
    }
  });

  it('join each stroke end to end, and ease between keys', () => {
    const keys = [[0, 1], [0.5, 3], [1, 1]] as const;
    expect(keyed(0, keys)).toBe(1);
    expect(keyed(0.999999, keys)).toBeCloseTo(1, 4);
    expect(keyed(0.25, keys)).toBeCloseTo(2, 6);
    expect(keyed(1.25, keys)).toBeCloseTo(keyed(0.25, keys), 9);
  });

  it('blend from standing into work without a jump', () => {
    const idle = idlePose(2, 0.1, newPose());
    const work = workPose(WORK_CHOP, 2, 0.1, 0, newPose());
    const out: GuardPose = newPose();
    expect(blendPose(idle, work, 0, out).armR).toBeCloseTo(idle.armR, 9);
    expect(blendPose(idle, work, 1, out).armR).toBeCloseTo(work.armR, 9);
    expect(blendPose(idle, work, 0.5, out).armR).toBeCloseTo((idle.armR + work.armR) / 2, 9);
  });

  it('turn a farmer round smoothly at the ends of its furrow', () => {
    expect(furrowHeading(0)).toBe(0);
    expect(furrowHeading(Math.PI)).toBeCloseTo(Math.PI, 9);
    let last = furrowHeading(0);
    for (let s = 0; s <= Math.PI; s += 0.01) {
      const h = furrowHeading(s);
      expect(Math.abs(h - last)).toBeLessThan(0.1);
      last = h;
    }
  });

  it('turn toward a new heading the short way, a step at a time', () => {
    expect(turnToward(0, 1, 0.2)).toBeCloseTo(0.2, 9);
    expect(turnToward(0, 0.1, 0.2)).toBe(0.1);
    // Short way round: from just below a full turn to just above zero.
    expect(turnToward(6.2, 0.1, 0.05)).toBeCloseTo(6.25, 9);
  });
});
