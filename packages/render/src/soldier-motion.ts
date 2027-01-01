/**
 * How soldiers, scouts, clergy and missionaries move (decision 0085).
 * Cosmetic only, and pure, for tests.
 *
 * A pose is a row of numbers, one per joint movement, which the vertex shader
 * in soldiers.ts turns into a moving figure. Each way of fighting has four key
 * poses: how the weapon is carried, on guard, wound up and at the end of the
 * blow. The moment of the fight (combat.ts) says how far between them a
 * soldier is, so every weapon meets its target when the simulation's hit lands.
 */

/** Places in a pose. Angles in radians; the arms' swing is negative forward, a weapon's grip 0 upright and a quarter turn level (a lean adds to it). */
export const [BOB, LEAN, ROLL, TWIST, HEAD_YAW, HEAD_PITCH, ARM_L, ARM_R, SPREAD_L, SPREAD_R, GRIP_L, GRIP_R, LEG_L, LEG_R, TURN_L, REAR] = Array.from({ length: 16 }, (_, i) => i) as unknown as readonly [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
/** A step along the facing (tiles). The shader does not use it: units.ts moves the figure. */
export const LUNGE = 16;
/** A horse's legs, each swinging at the hip (negative is forward) and folding at the knee; then its neck (positive is down) and tail (positive is up). */
export const [FRONT_L, FRONT_R, HIND_L, HIND_R, KNEE_FL, KNEE_FR, KNEE_HL, KNEE_HR] = Array.from({ length: 8 }, (_, i) => 17 + i) as unknown as readonly [17, 18, 19, 20, 21, 22, 23, 24];
/** A rider's own legs are still in the stirrups, so their places serve the horse. */
export const NECK = LEG_L;
export const TAIL = LEG_R;
export const POSE_SIZE = 25;
export type SoldierPose = Float32Array;

const NAMES = { bob: BOB, lean: LEAN, roll: ROLL, twist: TWIST, headYaw: HEAD_YAW, headPitch: HEAD_PITCH, armL: ARM_L, armR: ARM_R, spreadL: SPREAD_L, spreadR: SPREAD_R, gripL: GRIP_L, gripR: GRIP_R, legL: LEG_L, legR: LEG_R, turnL: TURN_L, rear: REAR, lunge: LUNGE, neck: NECK, tail: TAIL, frontL: FRONT_L, frontR: FRONT_R, hindL: HIND_L, hindR: HIND_R, kneeFL: KNEE_FL, kneeFR: KNEE_FR, kneeHL: KNEE_HL, kneeHR: KNEE_HR } as const;
type Keys = Partial<Record<keyof typeof NAMES, number>>;

export const newSoldierPose = (): SoldierPose => new Float32Array(POSE_SIZE);
function key(k: Keys): SoldierPose {
  const out = newSoldierPose();
  for (const [name, v] of Object.entries(k)) out[NAMES[name as keyof typeof NAMES]] = v;
  return out;
}

/** a * (1 - t) + b * t, into `out` (which may be either). */
export function mixPose(a: SoldierPose, b: SoldierPose, t: number, out: SoldierPose): SoldierPose {
  for (let i = 0; i < POSE_SIZE; i++) out[i] = a[i]! + (b[i]! - a[i]!) * t;
  return out;
}

export type Weapon = 'spear' | 'pike' | 'sword' | 'greatsword' | 'polearm' | 'bow' | 'crossbow' | 'gun' | 'bayonet' | 'lance' | 'riderSword' | 'riderBow' | 'staff' | 'none';

/**
 * What each look fights with, by the age it is dressed for: a soldier's weapon changes with its form
 * (decision 0086; tools/src/infantry-recipes.ts and its neighbours draw them). One for every age, or the first
 * age each is used from; anything not here is unarmed.
 */
const WEAPONS: Readonly<Record<string, Weapon | readonly (readonly [from: number, Weapon])[]>> = {
  spearman: [[0, 'spear'], [2, 'polearm'], [3, 'pike'], [4, 'bayonet']], archer: [[0, 'bow'], [2, 'crossbow'], [4, 'gun']], swordsman: 'sword', musketeer: 'gun',
  light_cavalry: [[0, 'lance'], [4, 'riderSword']], heavy_cavalry: [[0, 'riderSword'], [3, 'lance'], [4, 'riderSword']], rebel: 'sword', scout: 'staff',
  longbowman: [[0, 'bow'], [4, 'gun']], janissary: 'gun', gendarme: [[0, 'lance'], [4, 'riderSword']], landsknecht: [[0, 'greatsword'], [4, 'bayonet']],
  horse_archer: 'riderBow', repeating_crossbow: [[0, 'crossbow'], [4, 'bow']], warrior_monk: [[0, 'polearm'], [4, 'pike']], strelets: 'gun',
};
/** Heroes' weapons per nation and age (tools/src/hero-recipes.ts HERO_LOOKS, discovery-hero-recipes.ts); a sword or a mace unless named here. */
const HERO_WEAPONS: Readonly<Record<string, readonly Weapon[]>> = {
  germany: ['polearm', 'sword', 'sword', 'greatsword', 'polearm'], mongolia: ['riderSword', 'riderSword', 'lance', 'riderSword', 'lance'], china: ['polearm', 'sword', 'polearm', 'polearm'], russia: ['polearm', 'sword', 'sword', 'polearm'],
};
export const heroWeapon = (nation: string, age: number): Weapon => HERO_WEAPONS[nation]?.[age] ?? 'sword';
export function weaponOf(look: string, age: number): Weapon {
  const w = WEAPONS[look];
  if (!w) return look.startsWith('missionary') ? 'staff' : 'none';
  return typeof w === 'string' ? w : w.reduce((now, [from, next]) => (from <= age ? next : now), w[0]![1]);
}

interface Fight {
  /** Marching and standing at ease. */
  readonly carry: SoldierPose;
  readonly guard: SoldierPose;
  /** Weapon drawn back, or the shooter's aim with the string at the cheek. */
  readonly wind: SoldierPose;
  /** The blow landing, or the kick of the shot. */
  readonly hit: SoldierPose;
  /** A second blow, so a line does not strike as one. */
  readonly hit2?: SoldierPose;
  /** Shooters: loading for the next shot. */
  readonly load?: SoldierPose;
}

const QUARTER = Math.PI / 2;
/** Feet apart, left foot forward. */
const STAND = { legL: -0.3, legR: 0.32 } as const;
const LUNGE_STEP = { legL: -0.62, legR: 0.6 } as const;
/** Sideways to the target, the bow turned with its belly to it. */
const DRAW = { twist: -0.6, armL: -1.45, spreadL: 0.12, turnL: -QUARTER + 0.6, headYaw: 0.5 } as const;

/** The horse up on its hind legs, and come down with its weight behind the blow. */
const REARED = { rear: -0.36, bob: 0.03, frontL: -0.95, frontR: -0.6, kneeFL: 1.5, kneeFR: 1.2, hindL: 0.12, hindR: -0.12, neck: -0.12, tail: 0.5 } as const;
const PLUNGE = { rear: 0.07, frontL: -0.25, frontR: 0.35, kneeFR: 0.3, hindL: 0.4, hindR: 0.2, neck: 0.22, tail: 0.6 } as const;

const FIGHTS: Readonly<Record<Weapon, Fight>> = {
  spear: {
    carry: key({ armR: -0.25, gripR: 0.06 }),
    guard: key({ ...STAND, lean: 0.12, twist: -0.3, armR: -0.45, spreadR: 0.35, gripR: 1.18, armL: -0.95, spreadL: 0.45, headYaw: 0.25 }),
    wind: key({ ...STAND, lean: 0.02, twist: -0.65, armR: 0.45, spreadR: 0.35, gripR: 1.35, armL: -1.1, spreadL: 0.4, headYaw: 0.5 }),
    hit: key({ ...LUNGE_STEP, lean: 0.36, twist: 0.35, armR: -1.35, spreadR: 0.6, gripR: 1.16, armL: -0.5, headYaw: -0.25, lunge: 0.22 }),
    hit2: key({ ...LUNGE_STEP, lean: 0.3, twist: 0.3, armR: -2.1, spreadR: 0.5, gripR: 1.42, armL: -0.6, headYaw: -0.2, lunge: 0.2 }),
  },
  // Longer than a spear and in both hands: levelled at the hip, and pushed.
  pike: {
    carry: key({ armR: -0.25, gripR: 0.04 }),
    guard: key({ ...STAND, lean: 0.14, twist: -0.4, armR: -0.4, spreadR: 0.4, gripR: 1.3, armL: -1.0, spreadL: 0.95, headYaw: 0.35 }),
    wind: key({ ...STAND, lean: 0.04, twist: -0.6, armR: 0.2, spreadR: 0.4, gripR: 1.42, armL: -0.95, spreadL: 1.0, headYaw: 0.5 }),
    hit: key({ ...LUNGE_STEP, lean: 0.34, twist: 0.1, armR: -1.05, spreadR: 0.6, gripR: 1.2, armL: -1.35, spreadL: 0.85, headYaw: -0.05, lunge: 0.2 }),
    hit2: key({ ...LUNGE_STEP, lean: 0.26, twist: 0.05, armR: -1.45, spreadR: 0.55, gripR: 1.38, armL: -1.6, spreadL: 0.85, headYaw: 0, lunge: 0.18 }),
  },
  sword: {
    carry: key({ armR: -0.3, gripR: 0.35 }),
    guard: key({ ...STAND, lean: 0.12, twist: -0.2, armR: -0.85, spreadR: 0.3, gripR: 0.45, armL: -0.75, spreadL: 0.55, headYaw: 0.15 }),
    wind: key({ ...STAND, lean: -0.1, twist: -0.55, armR: -2.5, spreadR: 0.1, gripR: -0.75, armL: -0.85, spreadL: 0.6, headYaw: 0.4 }),
    hit: key({ ...LUNGE_STEP, lean: 0.4, twist: 0.45, armR: -0.95, spreadR: 0.65, gripR: 1.5, armL: 0.1, headYaw: -0.3, lunge: 0.24 }),
    hit2: key({ ...LUNGE_STEP, lean: 0.26, twist: 0.8, armR: -1.3, spreadR: 0.5, gripR: 1.25, armL: -0.2, headYaw: -0.6, lunge: 0.22 }),
  },
  greatsword: {
    // Upright beside the hat's wide brim.
    carry: key({ armR: -0.75, spreadR: 0.75, gripR: 0.08 }),
    guard: key({ ...STAND, lean: 0.12, twist: -0.25, armR: -0.95, spreadR: 0.6, gripR: 0.5, armL: -0.95, spreadL: 0.8, headYaw: 0.2 }),
    wind: key({ ...STAND, lean: -0.16, twist: -0.6, armR: -2.65, spreadR: 0.5, gripR: -0.95, armL: -2.3, spreadL: 0.9, headYaw: 0.45 }),
    hit: key({ ...LUNGE_STEP, lean: 0.46, twist: 0.4, armR: -0.9, spreadR: 0.75, gripR: 1.35, armL: -0.9, spreadL: 0.9, headYaw: -0.25, lunge: 0.22 }),
    hit2: key({ ...LUNGE_STEP, lean: 0.24, twist: 0.95, armR: -1.35, spreadR: 0.6, gripR: 1.28, armL: -1.2, spreadL: 0.8, headYaw: -0.7, lunge: 0.2 }),
  },
  polearm: {
    carry: key({ armR: -0.25, gripR: 0.06 }),
    guard: key({ ...STAND, lean: 0.12, twist: -0.35, armR: -0.7, spreadR: 0.5, gripR: 0.95, armL: -1.0, spreadL: 0.7, headYaw: 0.3 }),
    wind: key({ ...STAND, lean: -0.06, twist: -0.9, armR: -1.7, spreadR: 0.2, gripR: 0.2, armL: -1.5, spreadL: 0.9, headYaw: 0.7 }),
    hit: key({ ...LUNGE_STEP, lean: 0.28, twist: 0.85, armR: -1.25, spreadR: 0.6, gripR: 1.22, armL: -0.9, spreadL: 0.6, headYaw: -0.6, lunge: 0.2 }),
    hit2: key({ ...LUNGE_STEP, lean: 0.4, twist: 0.3, armR: -1.1, spreadR: 0.7, gripR: 1.4, armL: -0.9, spreadL: 0.7, headYaw: -0.2, lunge: 0.22 }),
  },
  bow: {
    // Held out level at the side: upright, a bow is a mere line to a camera above.
    carry: key({ armL: -0.6, spreadL: 0.5, gripL: 1.2 }),
    guard: key({ ...STAND, twist: -0.3, armL: -0.7, spreadL: 0.1, turnL: -0.8, armR: -0.6, spreadR: 0.4, headYaw: 0.25 }),
    wind: key({ ...STAND, ...DRAW, lean: -0.05, armR: -1.5, spreadR: -0.35 }),
    hit: key({ ...STAND, ...DRAW, lean: 0.03, armR: -1.1, spreadR: -0.75, gripL: 0.22 }),
    // Reaching over the shoulder for an arrow.
    load: key({ ...STAND, twist: -0.25, armL: -0.95, spreadL: 0.1, turnL: -1.0, armR: -2.8, spreadR: 0.5, headYaw: 0.2, headPitch: 0.08 }),
  },
  crossbow: {
    carry: key({ armR: -0.35, spreadR: 0.4, gripR: 0.35, armL: -0.4, spreadL: 0.5 }),
    guard: key({ ...STAND, lean: 0.05, armR: -0.8, spreadR: 0.6, armL: -0.9, spreadL: 0.8 }),
    wind: key({ ...STAND, lean: 0.06, twist: -0.1, armR: -1.15, spreadR: 0.65, armL: -1.25, spreadL: 0.95, headPitch: 0.1 }),
    hit: key({ ...STAND, lean: -0.08, twist: -0.1, armR: -1.1, spreadR: 0.65, gripR: -0.12, armL: -1.2, spreadL: 0.95, lunge: -0.03 }),
    // Working the lever over the magazine.
    load: key({ ...STAND, lean: 0.1, armR: -0.9, spreadR: 0.6, gripR: 0.1, armL: -1.7, spreadL: 1.1, headPitch: 0.15 }),
  },
  gun: {
    carry: key({ armR: -0.75, spreadR: 0.2, gripR: -0.4 }),
    guard: key({ ...STAND, lean: 0.06, twist: -0.25, armR: -0.8, spreadR: 0.55, gripR: 0.9, armL: -1.0, spreadL: 0.8, headYaw: 0.2 }),
    wind: key({ ...STAND, lean: 0.08, twist: -0.3, armR: -1.3, spreadR: 0.55, gripR: QUARTER - 0.1, armL: -1.5, spreadL: 0.75, headYaw: 0.25, headPitch: 0.1 }),
    hit: key({ ...STAND, lean: -0.2, twist: -0.42, armR: -1.35, spreadR: 0.5, gripR: 1.3, armL: -1.5, spreadL: 0.75, headYaw: 0.3, lunge: -0.09 }),
    // The butt on the ground, ramming the ball home.
    load: key({ ...STAND, lean: 0.14, armR: -0.6, spreadR: 0.75, gripR: 0.05, armL: -1.5, spreadL: 1.15, headPitch: 0.22 }),
  },
  // A gun that is not fired: carried like one, thrust like a short pike.
  bayonet: {
    carry: key({ armR: -0.75, spreadR: 0.2, gripR: -0.4 }),
    guard: key({ ...STAND, lean: 0.14, twist: -0.35, armR: -0.55, spreadR: 0.45, gripR: 1.25, armL: -1.05, spreadL: 0.95, headYaw: 0.3 }),
    wind: key({ ...STAND, lean: 0.02, twist: -0.6, armR: 0.25, spreadR: 0.4, gripR: 1.4, armL: -0.95, spreadL: 1.0, headYaw: 0.5 }),
    hit: key({ ...LUNGE_STEP, lean: 0.38, twist: 0.2, armR: -1.3, spreadR: 0.6, gripR: 1.2, armL: -1.45, spreadL: 0.8, headYaw: -0.15, lunge: 0.26 }),
    hit2: key({ ...LUNGE_STEP, lean: 0.28, twist: 0.15, armR: -1.8, spreadR: 0.55, gripR: 1.45, armL: -1.8, spreadL: 0.8, headYaw: -0.1, lunge: 0.22 }),
  },
  lance: {
    carry: key({ armR: -0.35, gripR: 0.1, armL: -0.6, spreadL: 0.6 }),
    guard: key({ lean: 0.08, armR: -0.35, spreadR: 0.25, gripR: 1.25, armL: -0.6, spreadL: 0.6 }),
    wind: key({ lean: 0.02, twist: -0.35, armR: 0.35, spreadR: 0.25, gripR: 1.35, armL: -0.7, spreadL: 0.6, headYaw: 0.3, ...REARED }),
    hit: key({ lean: 0.38, twist: 0.25, armR: -1.1, spreadR: 0.4, gripR: 1.22, armL: -0.5, spreadL: 0.6, headYaw: -0.2, ...PLUNGE, lunge: 0.3 }),
  },
  riderSword: {
    carry: key({ armR: -0.4, gripR: 0.25, armL: -0.5, spreadL: 0.5 }),
    guard: key({ lean: 0.06, armR: -1.1, spreadR: 0.1, gripR: 0.3, armL: -0.6, spreadL: 0.5 }),
    wind: key({ lean: -0.08, twist: -0.45, armR: -2.6, gripR: -0.7, armL: -0.7, spreadL: 0.5, headYaw: 0.35, ...REARED }),
    hit: key({ lean: 0.42, twist: 0.35, armR: -0.7, spreadR: 0.2, gripR: 1.65, armL: -0.4, spreadL: 0.5, headYaw: -0.25, ...PLUNGE, lunge: 0.28 }),
  },
  riderBow: {
    carry: key({ armL: -0.4, spreadL: 0.1, gripL: 0.1, armR: -0.5, spreadR: 0.5 }),
    guard: key({ twist: -0.3, armL: -0.8, spreadL: 0.1, turnL: -0.9, armR: -0.6, spreadR: 0.4, headYaw: 0.25 }),
    wind: key({ ...DRAW, armR: -1.5, spreadR: -0.35 }),
    hit: key({ ...DRAW, armR: -1.1, spreadR: -0.75, gripL: 0.22 }),
    load: key({ twist: -0.25, armL: -0.95, spreadL: 0.1, turnL: -1.0, armR: -2.8, spreadR: 0.5, headYaw: 0.2 }),
  },
  staff: { carry: key({ armR: -0.35 }), guard: key({}), wind: key({}), hit: key({}) },
  none: { carry: key({}), guard: key({}), wind: key({}), hit: key({}) },
};

const TAU = Math.PI * 2;
const smooth = (t: number): number => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

/** Walking cycles per tile covered, on foot and on horseback: the feet keep up with the ground. */
export const FOOT_GAIT = 1.2;
export const HORSE_GAIT = 0.62;

/** Standing at ease: breathing, shifting weight, a look around now and then. `seed` sets each one apart. */
export function standPose(weapon: Weapon, mounted: boolean, time: number, seed: number, out: SoldierPose): SoldierPose {
  out.set(FIGHTS[weapon].carry);
  const t = time + seed * 17.3;
  out[BOB]! += 0.008 * Math.sin(t * 1.9);
  out[ROLL]! += 0.02 * Math.sin(t * 0.55);
  // Looks aside, holds, and looks back.
  const look = Math.sin(t * 0.37) + 0.6 * Math.sin(t * 0.83 + seed * 9);
  out[HEAD_YAW]! += 0.5 * (smooth((look - 0.55) * 2.5) - smooth((-look - 0.55) * 2.5));
  out[ARM_L]! += 0.03 * Math.sin(t * 1.9 + 0.6);
  out[ARM_R]! += 0.02 * Math.sin(t * 1.9);
  if (mounted) {
    // A horse nods, swishes its tail, and paws the ground once in a while.
    out[NECK]! += 0.05 * Math.sin(t * 0.9) + 0.22 * smooth((Math.sin(t * 0.31 + seed * 5) - 0.6) * 3);
    out[TAIL]! += 0.06 + 0.16 * Math.max(0, Math.sin(t * 0.8)) * Math.sin(t * 4.2);
    const paw = smooth((Math.sin(t * 0.47) - 0.9) * 10) * Math.abs(Math.sin(t * 4));
    out[FRONT_R]! -= 0.55 * paw;
    out[KNEE_FR]! += 1.1 * paw;
    // One hind leg at rest.
    out[HIND_L]! += 0.1;
  }
  return out;
}

/** Each leg's place in a gallop: when it follows the first (radians), how far it reaches and how much it folds. */
const GALLOP = [[HIND_L, 0, 0.72, 1.0], [HIND_R, 0.7, 0.72, 1.0], [FRONT_L, 2.9, 0.78, 1.35], [FRONT_R, 3.6, 0.78, 1.35]] as const;

/** Marching; `cycle` counts strides (FOOT_GAIT or HORSE_GAIT times the way covered). */
export function marchPose(weapon: Weapon, mounted: boolean, cycle: number, out: SoldierPose): SoldierPose {
  out.set(FIGHTS[weapon].carry);
  const a = cycle * TAU;
  const s = Math.sin(a);
  if (mounted) {
    // A gallop: the hind pair drives, the fore pair catches, each leg a beat after its neighbour and folding as it
    // comes forward; the horse rocks between them with its neck, and the rider gives with it.
    for (const [leg, beat, reach, fold] of GALLOP) {
      const b = a - beat;
      out[leg]! += reach * Math.sin(b);
      out[leg + (KNEE_FL - FRONT_L)]! += fold * Math.max(0, -Math.cos(b));
    }
    out[BOB]! += 0.08 * Math.max(0, Math.sin(a + 0.9));
    out[REAR]! += 0.08 * Math.sin(a + 2.4);
    out[NECK]! += 0.12 - 0.14 * Math.sin(a + 2.1);
    out[TAIL]! += 0.75 + 0.14 * Math.sin(a + 0.6);
    out[LEAN]! += 0.14 + 0.05 * Math.sin(a + 1.2);
    out[ARM_R]! += 0.06 * Math.sin(a + 0.5);
    return out;
  }
  out[LEG_L]! += 0.68 * s;
  out[LEG_R]! -= 0.68 * s;
  // The free arm swings against its leg; the arm with the weapon only a little.
  out[ARM_L]! -= (weapon === 'bow' || weapon === 'crossbow' ? 0.18 : 0.5) * s;
  out[ARM_R]! += (weapon === 'none' ? 0.5 : 0.12) * s;
  out[BOB]! += 0.035 * Math.abs(Math.cos(a));
  out[ROLL]! += 0.055 * s;
  out[TWIST]! += 0.09 * s;
  out[HEAD_YAW]! -= 0.07 * s;
  out[LEAN]! += 0.08;
  return out;
}

/** The moment of a fight, from combat.ts. */
export interface Moment {
  /** Seconds since the last blow or shot (large when there was none). */
  since: number;
  /** Seconds between blows. */
  interval: number;
  /** Blows struck so far: every other one is the second kind. */
  blows: number;
  /** Seconds since it was last hurt. */
  hurt: number;
  /** A gunner with the enemy upon it fights hand to hand. */
  close: boolean;
}

/** The blade meets the target this long after the strike shows (combat.ts CONTACT_S). */
const CONTACT = 0.1;
const RECOVER = 0.38;
const WINDUP = 0.3;

const guardMoved = newSoldierPose();

/** Fighting: on guard, winding up in time for the next blow, striking and recovering; or loading, aiming and loosing. */
export function fightPose(weapon: Weapon, m: Readonly<Moment>, time: number, seed: number, out: SoldierPose): SoldierPose {
  const w = weapon === 'gun' && m.close ? 'bayonet' : weapon;
  const f = FIGHTS[w];
  const struck = m.blows > 0;
  // Short intervals leave less time for each part of the blow.
  const pace = Math.min(1, m.interval / 0.95);
  if (f.load) {
    if (!struck) return mixPose(f.guard, f.wind, 0.85, out);
    const kick = 0.12 * pace;
    const u = Math.min(1, (m.since - kick) / Math.max(0.1, m.interval - kick));
    if (m.since < kick) mixPose(f.wind, f.hit, smooth(m.since / (kick * 0.4)), out);
    else if (u < 0.25) mixPose(f.hit, f.load, smooth(u / 0.25), out);
    else if (u < 0.6) {
      out.set(f.load);
      // The left hand works the ramrod or the lever.
      if (w === 'gun' || w === 'crossbow') out[ARM_L]! += 0.4 * Math.sin(((u - 0.25) / 0.35) * TAU * 2);
    } else mixPose(f.load, f.wind, smooth((u - 0.6) / 0.28), out);
    return out;
  }
  // On guard, never quite still.
  guardMoved.set(f.guard);
  guardMoved[BOB]! += 0.016 * Math.abs(Math.sin(time * 3.6 + seed * 11));
  guardMoved[TWIST]! += 0.09 * Math.sin(time * 2.1 + seed * 23);
  guardMoved[GRIP_R]! += 0.07 * Math.sin(time * 2.7 + seed * 31);
  const hit = f.hit2 && ((m.blows + (seed > 0.5 ? 1 : 0)) & 1) === 1 ? f.hit2 : f.hit;
  const recover = RECOVER * pace;
  if (struck && m.since < CONTACT) return mixPose(f.wind, hit, (m.since / CONTACT) ** 2, out);
  if (struck && m.since < CONTACT + recover) return mixPose(hit, guardMoved, smooth((m.since - CONTACT) / recover), out);
  const wind = WINDUP * pace;
  const k = struck ? smooth((m.since - (m.interval - wind)) / wind) : 0;
  return mixPose(guardMoved, f.wind, k, out);
}

/** A jolt when hit, on top of any pose. */
export function flinch(hurt: number, out: SoldierPose): void {
  const s = 0.24;
  if (hurt < 0 || hurt >= s) return;
  const k = Math.sin((hurt / s) * Math.PI);
  out[LEAN]! -= 0.2 * k;
  out[HEAD_PITCH]! -= 0.18 * k;
  out[SPREAD_L]! -= 0.25 * k;
}

const LIMP = key({ frontL: -0.5, frontR: 0.1, hindL: 0.3, hindR: -0.25, kneeFL: 0.9, kneeFR: 0.4, kneeHL: 0.3, kneeHR: 0.7, armL: -0.9, armR: -1.9, spreadL: -0.5, spreadR: -0.6, gripR: 0.25, gripL: 0.2, legL: 0.28, legR: -0.22, headYaw: 0.5, headPitch: 0.15 });
/** A fallen soldier: from its carry to limp as it topples (`k` 0 to 1). */
export const fallenPose = (weapon: Weapon, k: number, out: SoldierPose): SoldierPose => mixPose(FIGHTS[weapon].carry, LIMP, smooth(k), out);
