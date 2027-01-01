/**
 * How ships and their people move (decision 0085). Cosmetic only, and pure,
 * for tests: under way the sails fill and the oars pull, at rest the canvas
 * hangs slack; archers draw their bows on the deck, gunners stand to their
 * guns, a fisher hauls the net.
 */
import { atRest, type RigPose } from './rig-pose.js';
import { ARM_L, ARM_R, LEAN, LEG_L, LEG_R, TWIST, fightPose, standPose, type Moment, type SoldierPose, type Weapon } from './soldier-motion.js';

export type ShipKind = 'fishing_boat' | 'transport_ship' | 'archer_ship' | 'bombard_ship';
/** Who is aboard, by the soldier's look they wear. */
export const SHIP_CREW: Readonly<Record<ShipKind, 'crew' | 'archer' | 'gunner'>> = { fishing_boat: 'crew', transport_ship: 'crew', archer_ship: 'archer', bombard_ship: 'gunner' };

export interface ShipMoment {
  /** 0 lying still, 1 under way. */
  sail: number;
  /** Tiles sailed so far, at scale 1. */
  way: number;
  /** Nets out. */
  fishing: boolean;
  time: number;
  seed: number;
  /** Seconds since the last shot (large when there was none), and which side it went to: 1 its left, -1 its right, 0 ahead. */
  since: number;
  side: number;
}

const TAU = Math.PI * 2;

export function shipPose(m: Readonly<ShipMoment>, out: RigPose): RigPose {
  atRest(out);
  const t = m.time + m.seed * 31;
  // The swell; a hull under way puts its shoulder into it.
  out.pitch = (0.028 + 0.012 * m.sail) * Math.sin(t * 1.1);
  out.roll = 0.035 * Math.sin(t * 0.83 + 1);
  out.fill = 0.32 + 0.68 * m.sail + (0.03 + 0.05 * (1 - m.sail)) * Math.sin(t * 2.3);
  out.yard = m.sail * (0.94 + 0.06 * Math.sin(t * 5));
  out.stone = m.fishing ? 1 : 0;
  // The blades bite while they go back, and come forward in the air; shipped level at rest.
  const a = m.way * TAU * 0.62;
  out.sweep = 0.5 * Math.cos(a) * m.sail;
  out.dip = -0.06 * (1 - m.sail) + (-0.16 - 0.15 * Math.sin(a)) * m.sail;
  // A broadside heels her away from it.
  if (m.since < 1.2) out.roll += m.side * 0.11 * Math.sin(Math.min(1, m.since / 1.2) * Math.PI) * (1 - m.since / 1.2);
  return out;
}

/** What one of the people aboard does. `aim` is where the target lies from the ship's bow (radians), `weapon` what the archers aboard shoot with; returns the way he faces. */
export function sailorPose(kind: ShipKind, i: number, m: Readonly<ShipMoment>, fight: Readonly<Moment> | null, aim: number, weapon: Weapon, out: SoldierPose): number {
  const seed = (m.seed + i * 0.29) % 1;
  if (kind === 'archer_ship' && fight) {
    fightPose(weapon, fight, m.time, seed, out);
    return aim;
  }
  standPose(kind === 'archer_ship' ? weapon : 'none', false, m.time, seed, out);
  if (kind === 'fishing_boat') {
    if (m.fishing) {
      // Hauling the net in, hand over hand.
      const pull = Math.sin(m.time * 2.6 + seed * TAU);
      out[LEAN] = 0.38 + 0.2 * pull;
      out[ARM_L] = -1.15 + 0.4 * pull;
      out[ARM_R] = -1.15 - 0.4 * pull;
      out[LEG_L] = -0.3;
      out[LEG_R] = 0.3;
      return -Math.PI / 2;
    }
    return 0;
  }
  if (kind === 'bombard_ship' && (i === 1 || i === 2)) {
    // One to each battery; the one whose guns fire bends to them.
    const own = i === 1 ? 1 : -1;
    if (fight && m.side === own) {
      out[LEAN] = 0.3;
      out[ARM_R] = -1.2;
      out[TWIST] = 0.25 * Math.sin(m.time * 2.2);
    }
    return (own * Math.PI) / 2;
  }
  return i === 0 ? 0 : Math.PI * 0.15;
}
