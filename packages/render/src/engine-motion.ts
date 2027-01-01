/**
 * How siege engines and the men who work them move (decision 0085). Cosmetic
 * only, and pure, for tests: the moment of the fight (combat.ts) says how far
 * into its shot and its loading an engine is.
 */
import { atRest, type RigPose } from './rig-pose.js';
import {
  ARM_L, ARM_R, GRIP_R, HEAD_PITCH, LEAN, LEG_L, LEG_R, SPREAD_L, SPREAD_R, TWIST, marchPose, standPose, type SoldierPose,
} from './soldier-motion.js';

export type EngineKind = 'ram' | 'catapult' | 'trebuchet' | 'siege_cannon' | 'field_gun';
/** Those that shoot with powder: served from the muzzle, and thrown back by the shot. */
export const isGun = (kind: string): boolean => kind === 'siege_cannon' || kind === 'field_gun';

/** What the simulation says of an engine now. */
export interface EngineMoment {
  /** Seconds since its last blow or shot, seconds between them, and how many there were. */
  since: number;
  interval: number;
  blows: number;
  /** 0 standing at its work, 1 on the road; between them its men change places. */
  road: number;
  /** 0 to 1: how much it is in the fight. */
  fight: number;
  /** 0 packed for the road, 1 set up to throw (a trebuchet; others are always set up). */
  setUp: number;
  time: number;
  /** 0 to 1, sets each apart. */
  seed: number;
}

/** The shot leaves this long after the strike shows, when the arm reaches the top of its swing (s); combat.ts holds the stone back until then. */
export const RELEASE_S: Readonly<Record<EngineKind, number>> = { ram: 0, catapult: 0.12, trebuchet: 0.42, siege_cannon: 0, field_gun: 0 };
/** Where the shot leaves an engine, in tiles at scale 1: ahead of its middle and above the ground. */
export const MUZZLE: Readonly<Record<EngineKind, readonly [number, number]>> = { ram: [1.2, 0.5], catapult: [0.1, 1.32], trebuchet: [0.1, 2.75], siege_cannon: [1.0, 0.6], field_gun: [0.78, 0.52] };
/** The ram's head meets the wall this long after the strike shows (combat.ts). */
export const RAM_CONTACT_S = 0.16;

const CATAPULT = { cocked: -1.36, up: -0.03 } as const;
/** Sling angles here are the world's: a quarter turn is forward, a half turn down. */
const TREBUCHET = { packed: -1.75, cocked: -2.45, up: 0.12, slingCocked: 1.83 } as const;
const ELEVATION = -0.12;
const TAU = Math.PI * 2;

const clamp = (t: number): number => Math.min(1, Math.max(0, t));
const smooth = (t: number): number => {
  const k = clamp(t);
  return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Eases from 0 to 1 while `u` goes from `from` to `to`. */
const span = (u: number, from: number, to: number): number => smooth((u - from) / (to - from));

export function enginePose(kind: EngineKind, m: Readonly<EngineMoment>, out: RigPose): RigPose {
  const fired = m.blows > 0;
  const u = fired ? m.since / m.interval : 1;
  const t = fired ? m.since : 99;
  atRest(out);
  out.yard = m.road < 0.5 ? 1 : 0;
  // Jolted along the road.
  out.pitch += m.road * 0.012 * Math.sin(m.time * 9 + m.seed * TAU);
  if (kind === 'ram') {
    const [back, home] = [-0.34, 0.24];
    const drawn = back * span(u, 0.35, 0.92);
    const slide = t < RAM_CONTACT_S ? mix(back, home, (t / RAM_CONTACT_S) ** 2) : t < 99 ? mix(home, 0, smooth((t - RAM_CONTACT_S) / 0.5)) + drawn : back;
    out.slide = slide * m.fight;
    if (t >= RAM_CONTACT_S && t < 0.6) out.pitch -= 0.03 * (1 - (t - RAM_CONTACT_S) / 0.44);
  } else if (kind === 'catapult') {
    const release = RELEASE_S.catapult;
    if (t < release) out.arm = mix(CATAPULT.cocked, CATAPULT.up, (t / release) ** 2);
    else {
      const after = t - release;
      // It bounces off the beam, rests, and is wound back down tooth by tooth.
      out.arm = CATAPULT.up - 0.22 * Math.exp(-5 * after) * Math.abs(Math.sin(13 * after));
      const wound = span(u, 0.2, 0.72);
      out.arm = mix(out.arm, CATAPULT.cocked, wound) + (wound > 0 && wound < 1 ? 0.012 * Math.sin(m.time * 14) : 0);
      out.pitch += 0.07 * Math.exp(-6 * after) * Math.cos(16 * after);
    }
    out.stone = m.road < 0.5 && (t < release || u > 0.86) ? 1 : 0;
  } else if (kind === 'trebuchet') {
    const { cocked, up, packed, slingCocked } = TREBUCHET;
    const release = RELEASE_S.trebuchet;
    let sling: number;
    let sway = 0;
    if (t < release) {
      // The weight falls; the sling runs along its trough, down behind, and whips over the top.
      const k = t / release;
      out.arm = mix(cocked, up, k * k);
      sling = mix(slingCocked, TAU + 0.1, k ** 1.7);
    } else {
      const after = t - release;
      const wound = span(u, 0.26, 0.76);
      out.arm = mix(up + 0.42 * Math.exp(-1.8 * after) * Math.sin(4.2 * after), cocked, wound) + (wound > 0 && wound < 1 ? 0.008 * Math.sin(m.time * 12) : 0);
      // It falls on over the front and hangs, then is laid back in the trough.
      sling = mix(mix(TAU + 0.1, TAU + Math.PI, smooth(after / 0.7)), TAU + slingCocked, wound);
      sway = 0.3 * Math.exp(-1.4 * after) * Math.sin(5 * after);
      out.pitch += 0.03 * Math.exp(-1.5 * after) * Math.sin(4.2 * after + 0.6);
    }
    out.arm = mix(packed, out.arm, m.setUp);
    out.weight = sway - out.arm;
    // Packed, the sling is folded back along the arm.
    out.sling = mix(Math.PI, (sling >= TAU + slingCocked - 1e-6 && t >= release ? sling - TAU : sling) - out.arm, m.setUp);
    out.stone = m.setUp > 0.97 && (t < release || u > 0.86) ? 1 : 0;
    if (m.setUp > 0 && m.setUp < 1) out.pitch += 0.012 * Math.sin(m.time * 5.3);
  } else {
    // It leaps back with its smoke, is loaded there, and is run up again; a light gun gives less.
    const force = kind === 'field_gun' ? 0.75 : 1;
    const kick = t < 0.1 ? smooth(t / 0.1) : 1;
    out.lunge = t < 99 ? -0.3 * force * kick * (1 - span(u, 0.62, 0.84)) : 0;
    const jump = t < 0.45 ? Math.sin(clamp(t / 0.45) * Math.PI) : 0;
    out.pitch -= 0.07 * force * jump;
    out.arm = ELEVATION * (1 - 0.6 * (fired ? span(u, 0.1, 0.16) - span(u, 0.55, 0.62) : 0));
    out.slide = -0.06 * jump;
  }
  return out;
}

/** An engine brought down: thrown askew, its arm hanging (`k` 0 to 1 as it breaks), to its left or right by `side`. */
export function wreckPose(kind: EngineKind, k: number, side: number, out: RigPose): RigPose {
  const w = smooth(k);
  atRest(out);
  out.arm = kind === 'catapult' ? mix(CATAPULT.cocked, -1.7, w) : kind === 'trebuchet' ? mix(TREBUCHET.packed, -2.5, w) : isGun(kind) ? 0.22 * w : 0;
  out.weight = -out.arm;
  out.sling = Math.PI;
  out.slide = 0.2 * w;
  out.pitch = 0.1 * w;
  out.roll = side * 0.2 * w;
  return out;
}

/* -------------------------------------------------------------------- crew */

type Job = 'push' | 'wind' | 'load' | 'sponge' | 'fire';
/** Across, along, and the way he faces (radians from the engine's front). */
type Spot = readonly [number, number, number];
interface Hand {
  readonly job: Job;
  readonly road: Spot;
  readonly work: Spot;
  /** Where he stands clear while the shot goes. */
  readonly clear?: Spot;
}
const LEFTWARD = -Math.PI / 2;
const RIGHTWARD = Math.PI / 2;

/** The men who work each engine, in tiles at the engine's scale 1. */
export const CREW: Readonly<Record<EngineKind, readonly Hand[]>> = {
  ram: [{ job: 'push', road: [0.3, -1.1, 0], work: [0.3, -1.1, 0] }, { job: 'push', road: [-0.3, -1.16, 0], work: [-0.3, -1.16, 0] }],
  catapult: [{ job: 'wind', road: [0.3, -1.12, 0], work: [0.76, -0.72, LEFTWARD] }, { job: 'load', road: [-0.3, -1.18, 0], work: [-0.72, -0.46, RIGHTWARD] }],
  trebuchet: [
    { job: 'wind', road: [0.32, -1.24, 0], work: [0.84, -0.8, LEFTWARD] }, { job: 'wind', road: [-0.32, -1.3, 0], work: [-0.84, -0.8, RIGHTWARD] }, { job: 'load', road: [0.86, 0.1, 0], work: [0.8, -0.14, LEFTWARD] },
  ],
  siege_cannon: [
    { job: 'sponge', road: [0.34, -1.12, 0], work: [0.34, 1.16, Math.PI + 0.35], clear: [0.72, 0.5, 0.1] }, { job: 'fire', road: [-0.34, -1.18, 0], work: [-0.52, -0.5, 0.75], clear: [-0.62, -0.42, 0.75] }, { job: 'load', road: [-0.66, 0.2, 0], work: [0.62, -0.95, LEFTWARD + 0.7] },
  ],
  // Two men are enough for a light gun.
  field_gun: [{ job: 'sponge', road: [0.26, -1.16, 0], work: [0.3, 0.94, Math.PI + 0.35], clear: [0.66, 0.3, 0.1] }, { job: 'fire', road: [-0.26, -1.22, 0], work: [-0.46, -0.52, 0.7], clear: [-0.56, -0.44, 0.7] }],
};

export interface Place { x: number; z: number; yaw: number }

/** Where man `i` of an engine's crew stands, and what he is doing. `stride` counts paces (soldier-motion.ts FOOT_GAIT). */
export function crewPose(kind: EngineKind, i: number, m: Readonly<EngineMoment>, engine: Readonly<RigPose>, stride: number, place: Place, out: SoldierPose): SoldierPose {
  const man = CREW[kind][i]!;
  const seed = (m.seed + i * 0.37) % 1;
  const fired = m.blows > 0;
  const u = fired ? m.since / m.interval : 1;
  const weapon = 'none';
  const road = smooth(m.road);
  // Back from the muzzle before the shot, and in again once it is off.
  const aside = man.clear ? 1 - (fired ? span(u, 0.08, 0.16) - span(u, 0.5, 0.6) : 0) : 0;
  const c = man.clear ?? man.work;
  const spot = (k: 0 | 1 | 2): number => mix(mix(man.work[k], c[k], aside), man.road[k], road);
  place.x = spot(0);
  place.z = spot(1);
  place.yaw = spot(2);
  const stepping = (m.road > 0 && m.road < 1) || (aside > 0 && aside < 1);
  if (m.road > 0 || stepping) {
    marchPose(weapon, false, m.road > 0 && m.road < 1 ? m.time * 1.6 + seed : m.road >= 1 ? stride + seed : m.time * 1.4, out);
    if (m.road >= 1 && Math.abs(man.road[0]) < 0.5) {
      // Shoulders to the frame.
      out[LEAN]! += 0.28;
      out[ARM_L] = out[ARM_R] = -1.3;
    }
    return out;
  }
  standPose(weapon, false, m.time, seed, out);
  const apart = (): void => {
    out[LEG_L] = -0.32;
    out[LEG_R] = 0.34;
  };
  /** Turning a handle hand over hand. */
  const wind = (rate: number): void => {
    apart();
    const a = m.time * rate + seed * TAU;
    out[LEAN] = 0.3 + 0.1 * Math.sin(a);
    out[ARM_L] = -1.25 + 0.5 * Math.sin(a);
    out[ARM_R] = -1.25 - 0.5 * Math.sin(a);
  };
  const lift = (k: number): void => {
    // Down to the pile, and up with a stone.
    const bend = Math.sin(clamp(k * 2) * Math.PI);
    out[LEAN] = 0.75 * bend;
    out[ARM_L] = out[ARM_R] = -0.9 - 1.0 * smooth(k) * (k < 1 ? 1 : 0);
    out[SPREAD_L] = out[SPREAD_R] = -0.15;
    out[TWIST] = 0.6 * (1 - smooth(k));
  };
  if (m.setUp > 0 && m.setUp < 1) {
    wind(6.5);
    return out;
  }
  if (man.job === 'push') {
    // The two swing the beam between them.
    if (m.fight > 0) {
      apart();
      out[ARM_L] = out[ARM_R] = -1.35;
      out[LEAN] = 0.12 + engine.slide * 1.1;
      place.z += engine.slide * 0.6;
    }
    return out;
  }
  const winding = kind === 'trebuchet' ? u > 0.26 && u < 0.76 : u > 0.2 && u < 0.72;
  if (man.job === 'wind') {
    if (fired && winding) wind(7);
  } else if (man.job === 'load') {
    if (fired && !isGun(kind) && u > 0.72 && u < 0.9) lift((u - 0.72) / 0.18);
    // Running the gun up again.
    else if (fired && isGun(kind) && u > 0.6 && u < 0.86) {
      apart();
      out[LEAN] = 0.5;
      out[ARM_L] = out[ARM_R] = -1.2;
    }
  } else if (man.job === 'sponge') {
    out[GRIP_R] = 0.1;
    if (fired && u > 0.16 && u < 0.5) {
      // The staff down the barrel, in and out.
      const stroke = Math.sin(m.time * 5.5);
      apart();
      out[LEAN] = 0.22 + 0.14 * stroke;
      out[ARM_R] = -1.2 - 0.3 * stroke;
      out[SPREAD_R] = -0.25;
      out[ARM_L] = -1.25 - 0.3 * stroke;
      out[SPREAD_L] = -0.3;
      out[GRIP_R] = Math.PI / 2 - 0.2;
    }
  } else if (m.fight > 0 && (u > 0.86 || m.since < 0.12)) {
    // The match lowered to the touch-hole.
    out[ARM_R] = -1.1;
    out[LEAN] = 0.15;
    out[GRIP_R] = 0.95;
  }
  // Everyone ducks from the bang.
  if (isGun(kind) && fired && m.since < 0.7) {
    const k = Math.sin(clamp(m.since / 0.7) * Math.PI);
    out[LEAN]! += 0.25 * k;
    out[HEAD_PITCH]! += 0.25 * k;
    out[ARM_L] = mix(out[ARM_L]!, -2.5, k);
  }
  return out;
}
