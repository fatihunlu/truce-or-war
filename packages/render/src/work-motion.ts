/**
 * How a citizen moves while it works, walks or stands (terrain look plan,
 * owner's review 2026-11-30). Cosmetic only.
 *
 * Each kind of work is a short cycle of key poses with a tool: the hammer
 * rises slowly and comes down fast, the axe and the pick are lifted high with
 * both arms and swung down, the hoe chops at the soil while the farmer walks
 * the furrow, a reader holds a book and now and then turns a page. Keys are
 * joined with eased curves and every cycle ends where it starts, so nothing
 * jumps from one frame to the next. Pure, for tests.
 */
import { WORK_BUILD, WORK_CHOP, WORK_FARM, WORK_MINE, WORK_STUDY } from '@truce-or-war/protocol';
import { type GuardPose, walkPose } from './watch-beat.js';

const TAU = Math.PI * 2;

/** What the citizen holds in the right hand. */
export const TOOLS = ['hammer', 'axe', 'pickaxe', 'hoe', 'book'] as const;
export type Tool = (typeof TOOLS)[number];
export const NO_TOOL = -1;

/** The tool for a work type (protocol WORK_*), or NO_TOOL. */
export function toolFor(work: number): number {
  switch (work) {
    case WORK_BUILD: return TOOLS.indexOf('hammer');
    case WORK_CHOP: return TOOLS.indexOf('axe');
    case WORK_MINE: return TOOLS.indexOf('pickaxe');
    case WORK_FARM: return TOOLS.indexOf('hoe');
    case WORK_STUDY: return TOOLS.indexOf('book');
    default: return NO_TOOL;
  }
}

const ease = (t: number): number => t * t * (3 - 2 * t);

/** A value from [time in cycle 0..1, value] keys, eased between them; the last key should equal the first. */
export function keyed(p: number, keys: readonly (readonly [number, number])[]): number {
  const t = p - Math.floor(p);
  for (let k = 1; k < keys.length; k++) {
    const [t1, v1] = keys[k]!;
    if (t <= t1) {
      const [t0, v0] = keys[k - 1]!;
      return v0 + (v1 - v0) * ease((t - t0) / Math.max(1e-6, t1 - t0));
    }
  }
  return keys[keys.length - 1]![1];
}

/** Seconds per stroke, and the key poses of each work (arms: negative raises the arm forward and up). */
interface Stroke {
  readonly seconds: number;
  readonly armR: readonly (readonly [number, number])[];
  /** Left arm: the same keys as the right with this offset, or its own. */
  readonly armL: number | readonly (readonly [number, number])[];
  readonly lean: readonly (readonly [number, number])[];
  readonly bob?: readonly (readonly [number, number])[];
  readonly roll?: readonly (readonly [number, number])[];
}

const STROKES: Readonly<Record<number, Stroke>> = {
  // Hammering: lift, a quick blow, a short rest; the other hand steadies the work.
  [WORK_BUILD]: {
    seconds: 0.75,
    armR: [[0, -0.9], [0.48, -2.05], [0.62, -0.72], [0.8, -0.85], [1, -0.9]],
    armL: [[0, -0.75], [1, -0.75]],
    lean: [[0, 0.32], [0.48, 0.24], [0.62, 0.4], [1, 0.32]],
    bob: [[0, 0], [0.62, -0.02], [0.8, 0], [1, 0]],
  },
  // Felling: both hands raise the axe over the shoulder and swing it into the trunk.
  [WORK_CHOP]: {
    seconds: 1.45,
    armR: [[0, -0.7], [0.5, -2.7], [0.66, -0.5], [0.8, -0.6], [1, -0.7]],
    armL: -0.12,
    lean: [[0, 0.15], [0.5, -0.12], [0.66, 0.42], [1, 0.15]],
    roll: [[0, 0], [0.5, -0.12], [0.66, 0.08], [1, 0]],
  },
  // Mining: the pick goes high and comes down hard, the body following it.
  [WORK_MINE]: {
    seconds: 1.2,
    armR: [[0, -0.6], [0.48, -2.9], [0.62, -0.35], [0.78, -0.45], [1, -0.6]],
    armL: -0.1,
    lean: [[0, 0.25], [0.48, -0.06], [0.62, 0.55], [1, 0.25]],
    bob: [[0, 0], [0.62, -0.03], [0.78, 0], [1, 0]],
  },
  // Hoeing: short chops at the soil, bent over the crop.
  [WORK_FARM]: {
    seconds: 1.05,
    armR: [[0, -0.5], [0.42, -1.3], [0.62, -0.35], [1, -0.5]],
    armL: -0.08,
    lean: [[0, 0.34], [0.42, 0.26], [0.62, 0.42], [1, 0.34]],
  },
  // Reading: the book held up, a page turned every so often.
  [WORK_STUDY]: {
    seconds: 7,
    armR: [[0, -1.15], [0.82, -1.15], [0.88, -1.45], [0.94, -1.15], [1, -1.15]],
    armL: [[0, -1.1], [1, -1.1]],
    lean: [[0, 0.12], [1, 0.12]],
  },
};

/** Clears a pose to standing still. */
export function standPose(out: GuardPose): GuardPose {
  out.bob = 0;
  out.lean = 0;
  out.roll = 0;
  out.headYaw = 0;
  out.headRoll = 0;
  out.armL = 0;
  out.armR = 0;
  out.legL = 0;
  out.legR = 0;
  out.fall = 0;
  return out;
}

/**
 * The working pose for `work` at `time` (seconds), offset by `phase` (0..1, per citizen, so a crew is not in step).
 * `stepping` (0..1) adds the walk for a farmer walking its furrow.
 */
export function workPose(work: number, time: number, phase: number, stepping: number, out: GuardPose): GuardPose {
  standPose(out);
  const s = STROKES[work];
  if (!s) return out;
  const p = time / s.seconds + phase;
  if (stepping > 0) walkPose(time * TAU * 1.1 + phase * TAU, stepping, out);
  out.armR = keyed(p, s.armR);
  out.armL = typeof s.armL === 'number' ? out.armR + s.armL : keyed(p, s.armL);
  out.lean = keyed(p, s.lean);
  out.bob += s.bob ? keyed(p, s.bob) : 0;
  out.roll = s.roll ? keyed(p, s.roll) : 0;
  // Readers glance about now and then.
  if (work === WORK_STUDY) out.headYaw = 0.15 * Math.sin(time * 0.4 + phase * TAU);
  return out;
}

/** Standing about: breathing, and a slow look around. */
export function idlePose(time: number, phase: number, out: GuardPose): GuardPose {
  standPose(out);
  out.bob = 0.008 * Math.sin(time * 1.7 + phase * TAU);
  out.armL = -0.05 + 0.03 * Math.sin(time * 1.7 + phase * TAU);
  out.armR = -0.05 + 0.03 * Math.sin(time * 1.7 + phase * TAU + 0.4);
  out.headYaw = 0.35 * Math.sin(time * 0.23 + phase * TAU) * Math.max(0, Math.sin(time * 0.11 + phase * 3));
  return out;
}

/** Blends `b` into `a` by `w` (0 keeps `a`), into `out`. */
export function blendPose(a: GuardPose, b: GuardPose, w: number, out: GuardPose): GuardPose {
  for (const k of ['bob', 'lean', 'roll', 'headYaw', 'headRoll', 'armL', 'armR', 'legL', 'legR', 'fall'] as const) out[k] = a[k] + (b[k] - a[k]) * w;
  return out;
}

/**
 * A farmer's heading while it walks the furrow to and fro: it turns round
 * smoothly at each end instead of snapping. `swing` is the furrow's angle
 * (the walk goes +z while cos(swing) > 0).
 */
export function furrowHeading(swing: number): number {
  const c = Math.cos(swing);
  return Math.PI * ease(Math.min(1, Math.max(0, (0.35 - c) / 0.7)));
}
