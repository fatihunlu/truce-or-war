/**
 * Soldiers and other people of the field as rigs (decision 0085):
 * 'unit:<look>:<part>'. Every figure is a kit character cut at its joints,
 * with its dress sorted by the limb that carries it and its weapon as a part
 * of its own, so the renderer (packages/render/src/soldiers.ts) can walk it,
 * thrust its spear and draw its bow.
 *
 * All parts are placed in the standing figure's own space, never around a
 * joint: the renderer joins them into one mesh and knows where the joints
 * are. A rider is the same standing figure without legs; the renderer sets it
 * in the saddle. So a spearman and a lancer share their limbs in the file.
 */
import type { Part, Recipe } from './asset-recipes.js';
import { CREAM, HAND, LEATHER, S, WHITE, arc, box, taper } from './hero-recipes.js';
import { HORSE_PARTS } from './horse-recipes.js';

type Dress = readonly Part[];

/** What a figure wears and holds, by the limb that carries it. */
export interface Kit {
  readonly head?: Dress;
  readonly body?: Dress;
  /** On each arm: sleeves and shoulder plates. */
  readonly arms?: (side: -1 | 1) => Dress;
  /** Held in the right hand at HAND, upright: the renderer tips it. A crossbow alone is built level. */
  readonly right?: Dress;
  /** Held in the left hand, at HAND's mirror: a shield, or a bow. */
  readonly left?: Dress;
}

/** Parts of a figure on foot; a rider has a horse in place of legs. */
export const FOOT_PARTS = ['base', 'torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'] as const;
export const RIDER_PARTS = ['base', 'torso', 'head', 'arm-left', 'arm-right', ...HORSE_PARTS] as const;

const LEFT_HAND = [-HAND[0], HAND[1], HAND[2]] as const;

function figure(id: string, model: string, kit: Kit, joints: readonly string[]): Recipe[] {
  const glb = `mini:${model}`;
  const limb = (joint: string, dress: Dress = []): Recipe => ({ id: `unit:${id}:${joint}`, parts: [{ glb, pose: 'idle', s: S, team: 'cloth', joints: [joint] }, ...dress] });
  const dress: Readonly<Record<string, Dress | undefined>> = { torso: kit.body, head: kit.head, 'arm-left': kit.arms?.(1), 'arm-right': kit.arms?.(-1) };
  return [
    ...joints.map((j) => limb(j, dress[j])),
    ...(kit.right ? [{ id: `unit:${id}:held-right`, parts: kit.right }] : []),
    ...(kit.left ? [{ id: `unit:${id}:held-left`, parts: kit.left }] : []),
  ];
}

/**
 * The camera looks from above, where heads hide shirts: a coloured base shows the side at any zoom.
 * Its dark rim sets it off from the grass, and is needed: the game's loader skips a model that is all side's colour.
 */
export const base = (id: string, r: number): Recipe => ({ id: `unit:${id}:base`, parts: [{ disc: r, color: WHITE, team: true }, { lathe: [[r + 0.022, 0.014], [r - 0.006, 0.034]], sides: 8, color: '#2a2622', open: true }] });

export function footSoldier(id: string, model: string, kit: Kit): Recipe[] {
  return [base(id, 0.46), ...figure(id, model, kit, ['torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'])];
}

/* ------------------------------------------------------------------ weapons */

/** A long gun held upright, its butt below the hand: stock, lock, barrel and ramrod. */
export const musket = (h = 1.15, stock = '#6b4528'): Part[] => {
  const [x, y, z] = HAND;
  return [
    taper(0.07, 0.15, 0.06, 0.09, 0.24, stock, x, y - 0.24, z - 0.02),
    box(0.06, h * 0.55, 0.08, stock, x, y, z),
    box(0.075, 0.09, 0.05, '#c9a24a', x, y + 0.08, z + 0.02),
    box(0.04, h - 0.1, 0.045, '#3b4046', x, y + 0.08, z + 0.05),
    box(0.055, 0.03, 0.09, '#c9a24a', x, y + h * 0.5, z + 0.02),
    box(0.05, 0.04, 0.055, '#c9a24a', x, y + h - 0.05, z + 0.05),
  ];
};

/**
 * A strung bow in the left hand. At rest its limbs bend outward and the
 * string runs past the chest, so it is seen whole from above; the renderer
 * turns it to the target when the archer aims.
 */
export function bow(reach: number, spread: number, thick: number, color: string, tips: string): Part[] {
  const [hx, y, z] = LEFT_HAND;
  const x = hx - reach;
  const a = (spread * Math.PI) / 180;
  const half = reach * Math.sin(a);
  const string = x + reach * Math.cos(a);
  return [
    ...arc([x, y, z], reach, 90 - spread, 90 + spread, 8, thick, color, 0.05),
    box(0.018, half * 2, 0.018, CREAM, string, y - half, z),
    box(thick * 1.7, 0.16, 0.08, LEATHER, hx, y - 0.08, z),
    ...[-1, 1].map((k) => box(thick * 1.3, 0.07, 0.06, tips, string, y + k * half - 0.035, z)),
  ];
}

/** A quiver of arrows across the back. */
export function quiver(x = 0.06, fletch = '#b3302b'): Part[] {
  return [
    box(0.16, 0.42, 0.13, LEATHER, x, 0.17, -0.3, { rz: 40 }),
    // The feathers stand clear of the right shoulder, where the camera sees them past the hat.
    ...[-0.05, 0, 0.05].map((d) => taper(0.04, 0.04, 0.085, 0.04, 0.2, d === 0 ? fletch : CREAM, x - 0.26 + d * 0.77, 0.47 + d * 0.64, -0.3, { rz: 40 })),
  ];
}
