/**
 * Heroes (decision 0076): one look per nation and age, 'hero:<nation>@<age>'.
 * Each is a rig like the city guards: a character cut at its joints, dressed
 * in code-built armour, hats, cloaks and weapons, so the renderer can walk it
 * and swing its arms. Limbs under the dress are the same models in every look
 * and are kept once in the built file.
 *
 * Dress is told by silhouette: the camera looks from above, so the hat, the
 * cloak and the standard on the back carry the nation. Cloaks and standards
 * take the side's colour. Parts are placed in the standing figure's own space:
 * eyes at y = 0.6, crown at 0.83, right hand at HAND, left at its mirror.
 */
import type { Part, Recipe } from './asset-recipes.js';

type P3 = readonly [number, number, number];
type Dress = readonly Part[];
type More = Partial<{ rx: number; ry: number; rz: number; team: true; sides: number; open: boolean }>;

const S = 1.25;
const POSE = 'idle';
const HAND: P3 = [-0.37, 0.1, 0.06];
const LEFT: P3 = [0.37, 0.1, 0.06];

const GOLD = '#e0b040';
const STEEL = '#bcc4cc';
const IRON = '#70777f';
const BRONZE = '#b98544';
const LEATHER = '#6b4528';
const WOOD = '#6b4a2f';
const FUR = '#6e4e33';
const DARK_FUR = '#3c2d22';
const CREAM = '#f2ebdb';
const RED = '#b3302b';
const BLUE = '#2f4f9e';
const BLACK = '#27272c';
const SILK = '#2f7f86';
const BLADE = '#dfe5ea';

/* ------------------------------------------------------------------- pieces */

const box = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, more: More = {}): Part => ({ box: [w, h, d], color, p: [x, y, z], ...more });
const taper = (w: number, d: number, topW: number, topD: number, h: number, color: string, x: number, y: number, z: number, more: More = {}): Part => ({ taper: [w, d, topW, topD, h], color, p: [x, y, z], ...more });
const turned = (lathe: readonly (readonly [number, number])[], color: string, p: P3, more: More = {}): Part => ({ lathe, sides: 10, color, p, ...more });
const pair = (make: (side: -1 | 1) => Part[]): Part[] => [...make(-1), ...make(1)];
const TEAM = { team: true } as const;
const WHITE = '#ffffff';

/** Segments along an arc of radius `r` about `c`, from `from` to `to` degrees clockwise from the top, seen from the front. */
function arc(c: P3, r: number, from: number, to: number, n: number, thick: number, color: string, depth = 0.03): Part[] {
  const step = (to - from) / n;
  const len = 2 * r * Math.tan((Math.abs(step) * Math.PI) / 360) + thick * 0.4;
  return Array.from({ length: n }, (_, i) => {
    const deg = from + (i + 0.5) * step;
    const a = (deg * Math.PI) / 180;
    return box(len, thick, depth, color, c[0] + Math.sin(a) * r, c[1] + Math.cos(a) * r, c[2], { rz: -deg });
  });
}

/** A blade rising from `p` in `n` pieces, each leaning `bend` degrees further outward (-x); `grow` widens it toward the tip. */
function blade(p: P3, len: number, n: number, bend: number, w: number, grow = 0): Part[] {
  const out: Part[] = [];
  let [x, y] = p;
  for (let i = 0; i < n; i++) {
    const a = (bend * i * Math.PI) / 180;
    const step = len / n;
    out.push(box(w + grow * i, step + 0.015, 0.02, BLADE, x, y, p[2], { rz: bend * i }));
    x -= Math.sin(a) * step;
    y += Math.cos(a) * step;
  }
  out.push(taper(w + grow * (n - 1), 0.02, 0, 0.02, 0.09, BLADE, x, y, p[2], { rz: bend * (n - 1) }));
  return out;
}

/** A hilt in the right hand: grip, guard and pommel. */
function hilt(guard: number, color = GOLD): Part[] {
  return [box(0.045, 0.17, 0.045, LEATHER, HAND[0], 0, HAND[2]), box(guard, 0.04, 0.06, color, HAND[0], 0.16, HAND[2]), box(0.07, 0.05, 0.07, color, HAND[0], -0.04, HAND[2])];
}
const broadsword = (len = 0.72): Part[] => [...hilt(0.24), ...blade([HAND[0], 0.19, HAND[2]], len, 1, 0, 0.075)];
const sabre = (): Part[] => [...hilt(0.17), ...blade([HAND[0], 0.19, HAND[2]], 0.66, 4, 11, 0.065, 0.006)];
const katana = (): Part[] => [box(0.04, 0.26, 0.04, BLACK, HAND[0], -0.06, HAND[2]), turned([[0.07, 0], [0.07, 0.025]], GOLD, [HAND[0], 0.19, HAND[2]]), ...blade([HAND[0], 0.21, HAND[2]], 0.7, 4, 5, 0.045)];
const rapier = (): Part[] => [box(0.035, 0.15, 0.035, LEATHER, HAND[0], 0, HAND[2]), turned([[0.02, 0], [0.09, 0.03], [0.1, 0.07]], GOLD, [HAND[0], 0.13, HAND[2]]), ...blade([HAND[0], 0.18, HAND[2]], 0.74, 1, 0, 0.032)];
/** A pole in the right hand, `h` tall, with what sits on its head. */
const pole = (h: number, ...head: readonly Part[]): Part[] => [box(0.045, h, 0.045, WOOD, HAND[0], -0.06, HAND[2]), ...head];
const tassel = (y: number, color: string): Part => taper(0.16, 0.16, 0.05, 0.05, 0.14, color, HAND[0], y, HAND[2]);
/** A crest along the crown of a helmet, from brow to nape. */
const ridge = (color: string, y: number): Part[] => [box(0.06, 0.07, 0.24, color, 0, y, -0.02), ...[-1, 1].map((k) => box(0.06, 0.06, 0.24, color, 0, y - 0.07, -0.02 + k * 0.2, { rx: k * 38 }))];
/** A long axe whose crescent blade faces outward. */
const greatAxe = (h: number, r: number): Part[] => pole(h, taper(r * 0.6, 0.03, r * 1.9, 0.02, r * 0.95, BLADE, HAND[0], h - r - 0.06, HAND[2], { rz: 90 }), box(0.09, 0.14, 0.07, IRON, HAND[0], h - r - 0.13, HAND[2]));
const guandao = (h: number): Part[] => pole(h, tassel(h - 0.2, RED), box(0.11, 0.05, 0.08, GOLD, HAND[0], h - 0.07, HAND[2]), ...blade([HAND[0], h - 0.04, HAND[2]], 0.4, 4, 13, 0.1, 0.015));
const mace = (): Part[] => pole(0.62, turned([[0.05, 0], [0.12, 0.07], [0.12, 0.14], [0.05, 0.2]], GOLD, [HAND[0], 0.52, HAND[2]], { sides: 6 }));

/** A round shield on the left arm, facing the front, with a rim, a boss and a painted cross. */
function roundShield(r: number, face: string, rim: string, mark?: string): Part[] {
  const p: P3 = [LEFT[0] + 0.05, 0.27, 0.14];
  return [
    turned([[r, 0], [r, 0.04]], rim, p, { rx: 90, sides: 12 }),
    turned([[r * 0.86, 0], [r * 0.8, 0.06]], face, p, { rx: 90, sides: 12 }),
    ...(mark ? [box(0.07, r * 1.5, 0.02, mark, p[0], p[1] - r * 0.75, p[2] + 0.06), box(r * 1.5, 0.07, 0.02, mark, p[0], p[1] - 0.035, p[2] + 0.06)] : []),
    turned([[0.08, 0], [0.03, 0.07]], rim, [p[0], p[1], p[2] + 0.06], { rx: 90, sides: 8 }),
  ];
}

/** A pointed knight's shield on the left arm, with a cross. `long` draws the kite of the east and the north. */
function pointedShield(face: string, cross: string, rim: string, long = false): Part[] {
  const [x, y, z]: P3 = [LEFT[0] + 0.05, 0.22, 0.15];
  const drop = long ? 0.36 : 0.24;
  return [
    box(0.44, 0.28, 0.04, rim, x, y, z),
    taper(0.44, 0.04, 0, 0.04, drop, rim, x, y, z, { rz: 180 }),
    box(0.37, 0.24, 0.02, face, x, y + 0.005, z + 0.025),
    taper(0.37, 0.02, 0, 0.02, drop - 0.04, face, x, y + 0.005, z + 0.025, { rz: 180 }),
    box(0.08, 0.36, 0.02, cross, x, y - 0.13, z + 0.035),
    box(0.35, 0.08, 0.02, cross, x, y + 0.07, z + 0.035),
  ];
}

/** Body armour over the chest: a block with a lighter band and a belt with its buckle. */
function cuirass(color: string, band: string, belt = LEATHER): Part[] {
  return [
    taper(0.44, 0.36, 0.5, 0.38, 0.2, color, 0, 0.245, -0.03),
    box(0.47, 0.035, 0.385, band, 0, 0.33, -0.03),
    box(0.46, 0.055, 0.385, belt, 0, 0.2, -0.03),
    box(0.1, 0.075, 0.03, GOLD, 0, 0.19, 0.165),
  ];
}

/** Scale or lamellar armour: rows of plates laced over each other. */
const lamellar = (color: string, lace: string): Part[] => [0, 1, 2, 3].map((i) => taper(0.5 - i * 0.012, 0.4 - i * 0.012, 0.44, 0.35, 0.062, i % 2 === 0 ? color : lace, 0, 0.2 + i * 0.058, -0.03));
/** A cross painted on the chest. */
const chestCross = (color: string): Part[] => [box(0.09, 0.22, 0.02, color, 0, 0.23, 0.175), box(0.34, 0.07, 0.02, color, 0, 0.32, 0.175)];
/** A round plate on the chest. */
const disc = (r: number, color: string, x = 0): Part => turned([[r, 0], [r * 0.9, 0.035]], color, [x, 0.34, 0.155], { rx: 90 });
/** Rows of frogging down the front of a coat. */
const frogs = (w: number): Part[] => [0.25, 0.31, 0.37].map((y) => box(w, 0.025, 0.02, GOLD, 0, y, 0.17));

/** The skirts of a coat or surcoat, open enough for the legs, with a hem. `h` is how low they hang. */
const skirts = (color: string, hem: string, h = 0.17): Part[] => [
  { lathe: [[0.31, 0], [0.24, h]], sides: 8, color, open: true, p: [0, 0.23 - h, -0.03] },
  { lathe: [[0.325, 0], [0.315, 0.045]], sides: 8, color: hem, open: true, p: [0, 0.225 - h, -0.03] },
];

/** A cloak in the side's colour, its collar of cloth or fur, its hem edged in gold. */
const cloak = (collar: string, long = 0.4): Part[] => [
  taper(0.62, 0.05, 0.42, 0.05, long, WHITE, 0, 0.43 - long, -0.3 - long * 0.14, { rx: 10, ...TEAM }),
  taper(0.635, 0.055, 0.6, 0.055, 0.045, GOLD, 0, 0.425 - long, -0.303 - long * 0.14, { rx: 10 }),
  taper(0.56, 0.42, 0.42, 0.32, 0.09, collar, 0, 0.4, -0.04),
];

/** A rounded plate on each shoulder. */
const shoulder = (side: -1 | 1, color: string, rim = GOLD): Part[] => [
  turned([[0.14, 0], [0.12, 0.08], [0.05, 0.13]], color, [side * 0.22, 0.3, -0.01], { sides: 8 }),
  turned([[0.15, 0], [0.15, 0.03]], rim, [side * 0.22, 0.285, -0.01], { sides: 8 }),
];
/** The square hanging shoulder guard of Japan and of the steppe. */
const squareShoulder = (side: -1 | 1, color: string, lace: string): Part[] => [0, 1, 2].map((i) => box(0.06, 0.085, 0.3, i % 2 === 0 ? color : lace, side * (0.25 + i * 0.045), 0.35 - i * 0.07, -0.01, { rz: side * 18 }));
/** A wide sleeve from shoulder to wrist with a cuff. */
const sleeve = (side: -1 | 1, color: string, cuff: string): Part[] => [
  box(0.17, 0.19, 0.19, color, side * 0.17, 0.27, -0.005, { rz: side * 45 }),
  box(0.19, 0.17, 0.21, color, side * 0.26, 0.19, 0, { rz: side * 45 }),
  box(0.205, 0.045, 0.225, cuff, side * 0.31, 0.135, 0, { rz: side * 45 }),
];

/** A helmet bowl over the crown with a rim; eyes stay clear below it. */
const bowl = (color: string, rim: string, h = 0.28): Part[] => [
  turned([[0.325, 0], [0.32, 0.08], [0.26, h * 0.68], [0.1, h]], color, [0, 0.68, -0.01]),
  turned([[0.345, 0], [0.345, 0.06]], rim, [0, 0.67, -0.01]),
];
/** A tall helmet drawn up into a spike: the steppe, Anatolia and Rus. */
const spired = (color: string, rim: string, h = 0.5): Part[] => [
  turned([[0.325, 0], [0.32, 0.08], [0.24, h * 0.42], [0.11, h * 0.66], [0.035, h * 0.8], [0.012, h]], color, [0, 0.68, -0.01]),
  turned([[0.345, 0], [0.345, 0.06]], rim, [0, 0.67, -0.01]),
];
/** A closed knight's helm with its sight and a ridge down the front. */
const greatHelm = (): Part[] => [turned([[0.31, 0], [0.33, 0.06], [0.33, 0.42], [0.25, 0.48]], STEEL, [0, 0.42, 0]), box(0.5, 0.05, 0.05, BLACK, 0, 0.62, 0.3), box(0.05, 0.4, 0.04, GOLD, 0, 0.45, 0.32)];
/** Points standing round the helmet at these degrees, 0 at the front: a crown, or lilies when they open upward. */
const points = (degrees: readonly number[], w: number, topW: number, h: number, y: number): Part[] => degrees.map((d) => taper(w, 0.04, topW, 0.03, h, GOLD, Math.sin((d * Math.PI) / 180) * 0.34, y, Math.cos((d * Math.PI) / 180) * 0.34, { ry: d }));
/** Mail or lacing round the back and sides of the head, the face left open. */
const neckGuard = (color: string, flare = 0): Part[] => [
  taper(0.64 + flare, 0.06, 0.6, 0.06, 0.3, color, 0, 0.4, -0.28 - flare * 0.3, { rx: flare > 0 ? 12 : 0 }),
  ...pair((x) => [box(0.05, 0.3, 0.36, color, x * (0.31 + flare * 0.2), 0.41, -0.12)]),
];
/** Long hair at the back of the neck. */
const hair = (color: string): Part => taper(0.6, 0.1, 0.56, 0.08, 0.3, color, 0, 0.4, -0.27);
const nose = (color: string): Part => box(0.06, 0.2, 0.04, color, 0, 0.53, 0.29);
/** A feather standing at (x, y, z), leaning `rz` across and `rx` back (negative). */
const feather = (x: number, y: number, z: number, h: number, color: string, rz = 0, rx = 0): Part => taper(0.09, 0.035, 0.03, 0.02, h, color, x, y, z, { rz, rx });
/** A plume arching back over the crown. */
const plume = (color: string, y: number): Part[] => [feather(0, y, 0, 0.2, color, 0, -20), taper(0.11, 0.1, 0.07, 0.06, 0.24, color, 0, y + 0.13, -0.05, { rx: -75 }), taper(0.07, 0.06, 0.03, 0.03, 0.18, color, 0, y + 0.17, -0.26, { rx: -120 })];
const beard = (color: string, long = 0.16): Part => taper(0.16, 0.06, 0.42, 0.1, long, color, 0, 0.56 - long, 0.21);
/** A pair of wings rising from the helmet. */
const wings = (color: string, h: number, spread = 24): Part[] => pair((x) => [0, 1, 2].map((i) => taper(0.12, 0.05, 0.07, 0.03, h * (1 - i * 0.22), color, x * (0.31 + i * 0.05), 0.74 - i * 0.03, -0.04 - i * 0.02, { rz: -x * (spread + i * 13) })));
/** A wide-brimmed felt hat, one side pinned up, with ostrich plumes. */
const feltHat = (color: string, plumeColor: string): Part[] => [
  turned([[0.5, 0], [0.5, 0.025], [0.3, 0.04]], color, [0, 0.69, -0.01], { sides: 12, rz: 6 }),
  turned([[0.27, 0], [0.25, 0.18], [0.16, 0.22]], color, [0, 0.71, -0.02]),
  turned([[0.285, 0], [0.28, 0.055]], GOLD, [0, 0.73, -0.02]),
  taper(0.1, 0.14, 0.12, 0.12, 0.26, plumeColor, 0.26, 0.76, 0.06, { rx: -62, rz: -12 }),
  taper(0.12, 0.12, 0.04, 0.05, 0.26, plumeColor, 0.31, 0.88, -0.17, { rx: -105, rz: -10 }),
];

/* ---------------------------------------------------------- standards on the back */

const [STAFF_Y, STAFF_Z] = [0.2, -0.27];
const staff = (h: number, color = WOOD): Part => box(0.035, h, 0.035, color, 0, STAFF_Y, STAFF_Z);
/** A cloth hanging from a crossbar, in the side's colour with a cross on both faces. */
function gonfalon(device: string, h = 1.25): Part[] {
  const top = STAFF_Y + h;
  return [
    staff(h),
    box(0.5, 0.035, 0.035, GOLD, 0, top - 0.06, STAFF_Z),
    turned([[0.05, 0], [0.015, 0.12]], GOLD, [0, top, STAFF_Z], { sides: 6 }),
    box(0.44, 0.34, 0.025, WHITE, 0, top - 0.41, STAFF_Z - 0.02, TEAM),
    ...pair((x) => [taper(0.2, 0.025, 0, 0.025, 0.13, WHITE, x * 0.12, top - 0.41, STAFF_Z - 0.02, { rz: 180, ...TEAM })]),
    ...[-0.038, -0.002].flatMap((z) => [box(0.08, 0.3, 0.012, device, 0, top - 0.4, STAFF_Z + z), box(0.32, 0.08, 0.012, device, 0, top - 0.26, STAFF_Z + z)]),
  ];
}
/** A horsetail standard (tug) of the steppe and of Anatolia: hair under a gilt ball, a pennant of the side. `moon` tops it with a crescent. */
function horsetail(color: string, moon: boolean, h = 1.3): Part[] {
  const top = STAFF_Y + h;
  return [
    staff(h),
    turned([[0.02, 0], [0.065, 0.05], [0.02, 0.11]], GOLD, [0, top, STAFF_Z], { sides: 8 }),
    ...(moon ? arc([0, top + 0.2, STAFF_Z], 0.09, 60, 300, 6, 0.035, GOLD) : []),
    { lathe: [[0.05, 0], [0.13, 0.05], [0.12, 0.24], [0.06, 0.42]], sides: 8, color, p: [0, top - 0.46, STAFF_Z] },
    turned([[0.1, 0], [0.1, 0.05]], GOLD, [0, top - 0.06, STAFF_Z], { sides: 8 }),
    box(0.3, 0.2, 0.02, WHITE, 0.16, top - 0.66, STAFF_Z, TEAM),
    taper(0.2, 0.02, 0, 0.02, 0.2, WHITE, 0.31, top - 0.56, STAFF_Z, { rz: -90, ...TEAM }),
  ];
}
/** The narrow back flag of a Japanese commander. */
const sashimono = (mark: string): Part[] => [
  staff(1.35, BLACK), box(0.34, 0.03, 0.03, BLACK, 0.16, STAFF_Y + 1.31, STAFF_Z), box(0.32, 0.72, 0.022, WHITE, 0.18, STAFF_Y + 0.59, STAFF_Z, TEAM),
  turned([[0.11, 0], [0.11, 0.035]], mark, [0.18, STAFF_Y + 1.08, STAFF_Z - 0.017], { rx: 90 }),
];
/** The fan of pennants on the back of a Chinese general. */
const backFlags = (n: number): Part[] => Array.from({ length: n }, (_, i): Part[] => {
  const deg = (i - (n - 1) / 2) * 24;
  const a = (deg * Math.PI) / 180;
  const at = (r: number): P3 => [-Math.sin(a) * r, 0.3 + Math.cos(a) * r, STAFF_Z];
  return [
    box(0.028, 0.86, 0.028, GOLD, 0, 0.3, STAFF_Z, { rz: deg }),
    taper(0.02, 0.02, 0.26, 0.02, 0.36, WHITE, ...at(0.46), { rz: deg, ...TEAM }),
    taper(0.07, 0.07, 0, 0, 0.1, RED, ...at(0.85), { rz: deg }),
  ];
}).flat();

/* -------------------------------------------------------------------- looks */

interface HeroLook {
  /** The character under the dress: clean-shaven and fair, moustached, or dark-haired. */
  readonly face: 'male-b' | 'male-d' | 'male-f';
  readonly head: Dress;
  readonly body: Dress;
  /** Worn on both arms alike (the piece for one side). */
  readonly arms?: (side: -1 | 1) => Part[];
  readonly right: Dress;
  readonly left?: Dress;
}

const JADE = '#2f7a52';
const KHAN = '#2f6fa8';
const NAVY = '#2f3550';
const WINE = '#7c2f2a';
const PELT = '#7a736a';
const SUN = '#e7bf3f';
const PLUM = '#8a2f2a';
const LINEN = '#d8cdb4';
const DEEL = '#8f6a42';

/** Looks per nation id, one per age. A mounted nation rides in every age. */
export const HERO_LOOKS: Readonly<Record<string, { readonly mounted?: boolean; readonly ages: readonly HeroLook[] }>> = {
  // Celtic chief, Saxon lord, knight of St George, captain of horse.
  england: {
    ages: [
      { face: 'male-d', head: [...bowl(BRONZE, GOLD), ...wings(BRONZE, 0.24, 40), beard('#b5602c')], body: [...cuirass('#4f6b3c', GOLD), ...skirts('#3f5a34', GOLD), ...cloak(FUR), ...gonfalon(CREAM)], right: broadsword(0.6), left: roundShield(0.27, '#3f6b4a', BRONZE) },
      { face: 'male-d', head: [...bowl(STEEL, GOLD, 0.31), ...ridge(GOLD, 0.97), nose(GOLD), ...neckGuard(IRON), ...pair((x) => [box(0.13, 0.04, 0.03, GOLD, x * 0.13, 0.67, 0.325)])], body: [...lamellar(STEEL, IRON), ...skirts(WINE, GOLD), ...cloak(FUR), ...gonfalon(CREAM)], arms: (s) => shoulder(s, STEEL), right: broadsword(0.68), left: roundShield(0.29, RED, GOLD, CREAM) },
      { face: 'male-d', head: [...greatHelm(), turned([[0.35, 0], [0.35, 0.07]], GOLD, [0, 0.8, 0]), ...points([0, 60, 120, 180, 240, 300], 0.1, 0, 0.12, 0.86), ...plume(RED, 0.9)], body: [...cuirass(CREAM, CREAM, RED), ...chestCross(RED), ...skirts(CREAM, RED, 0.2), ...cloak(STEEL), ...gonfalon(RED)], arms: (s) => shoulder(s, STEEL), right: broadsword(0.78), left: pointedShield(CREAM, RED, STEEL) },
      { face: 'male-d', head: [...feltHat(BLACK, CREAM), hair('#8a5a2c')], body: [...cuirass(STEEL, GOLD), box(0.12, 0.34, 0.42, WHITE, 0.12, 0.18, -0.03, { rz: 35, ...TEAM }), ...skirts(RED, GOLD, 0.2), ...cloak(CREAM), ...gonfalon(CREAM)], arms: (s) => sleeve(s, RED, CREAM), right: rapier() },
    ],
  },
  // Steppe alp, Seljuk emir, sipahi, pasha.
  turkiye: {
    ages: [
      { face: 'male-b', head: [turned([[0.34, 0], [0.37, 0.07], [0.33, 0.14]], DARK_FUR, [0, 0.67, 0]), turned([[0.31, 0], [0.22, 0.16], [0.03, 0.26]], RED, [0, 0.78, 0]), feather(0.24, 0.82, 0.12, 0.3, CREAM, -12, -12)], body: [...lamellar('#8a6a3c', LEATHER), ...skirts('#8a3a2a', GOLD, 0.19), ...cloak(DARK_FUR), ...horsetail(CREAM, false)], arms: (s) => squareShoulder(s, '#8a6a3c', LEATHER), right: sabre(), left: roundShield(0.26, '#9a5a2c', BRONZE) },
      { face: 'male-b', head: [...spired(STEEL, GOLD, 0.46), ...neckGuard(IRON), nose(GOLD), beard(BLACK, 0.12)], body: [...lamellar(STEEL, GOLD), ...skirts(SILK, GOLD, 0.2), ...cloak(SILK), ...horsetail(BLACK, true)], arms: (s) => shoulder(s, STEEL), right: sabre(), left: roundShield(0.28, SILK, GOLD) },
      { face: 'male-b', head: [...spired(STEEL, GOLD, 0.6), turned([[0.33, 0], [0.4, 0.06], [0.4, 0.13], [0.33, 0.2]], CREAM, [0, 0.66, -0.01], { sides: 12 }), box(0.07, 0.11, 0.05, '#2f9a6a', 0, 0.71, 0.4), feather(0, 0.8, 0.37, 0.28, CREAM)], body: [...cuirass(STEEL, GOLD, GOLD), disc(0.13, GOLD), ...skirts(RED, GOLD, 0.21), ...cloak(RED), ...horsetail(RED, true, 1.4)], arms: (s) => [...sleeve(s, RED, GOLD), ...shoulder(s, STEEL)], right: sabre(), left: roundShield(0.29, RED, GOLD) },
      { face: 'male-b', head: [turned([[0.33, 0], [0.46, 0.09], [0.48, 0.22], [0.38, 0.36], [0.2, 0.43]], CREAM, [0, 0.66, -0.01], { sides: 12 }), turned([[0.19, 0], [0.15, 0.14], [0.04, 0.2]], RED, [0, 1.07, -0.01]), box(0.08, 0.12, 0.05, RED, 0, 0.78, 0.46), feather(-0.03, 0.88, 0.45, 0.36, CREAM, 6), feather(0.04, 0.88, 0.45, 0.28, '#2f9a6a', -8), beard('#4a3424', 0.15)], body: [...cuirass(RED, GOLD, GOLD), ...frogs(0.22), ...skirts(RED, FUR, 0.22), ...cloak(FUR, 0.42), ...horsetail(CREAM, true, 1.45)], arms: (s) => sleeve(s, RED, FUR), right: sabre() },
    ],
  },
  // Gaulish chief, Frankish lord, paladin of the lilies, musketeer.
  france: {
    ages: [
      { face: 'male-b', head: [...bowl(BRONZE, GOLD, 0.24), ...wings(CREAM, 0.4, 14), hair('#d9a441'), box(0.36, 0.06, 0.05, '#d9a441', 0, 0.51, 0.24)], body: [...cuirass(BLUE, GOLD), ...skirts('#4a6fb8', CREAM), turned([[0.2, 0], [0.2, 0.05]], GOLD, [0, 0.41, -0.02]), ...cloak(FUR), ...gonfalon(GOLD)], right: broadsword(0.62), left: pointedShield(BLUE, GOLD, BRONZE) },
      { face: 'male-b', head: [...bowl(STEEL, GOLD, 0.27), ...ridge(GOLD, 0.93), ...[-1, 1].map((k) => box(0.26, 0.05, 0.06, GOLD, k * 0.2, 0.86, -0.02, { rz: -k * 38 })), ...neckGuard(BLUE)], body: [...lamellar(GOLD, BRONZE), ...skirts(BLUE, GOLD, 0.19), ...cloak(BLUE), ...gonfalon(GOLD)], arms: (s) => shoulder(s, GOLD, BLUE), right: broadsword(0.68), left: roundShield(0.29, BLUE, GOLD, GOLD) },
      { face: 'male-b', head: [...bowl(STEEL, GOLD, 0.3), ...neckGuard(STEEL), ...points([-40, 0, 40, 140, 180, 220], 0.05, 0.12, 0.15, 0.72), ...plume(CREAM, 0.94)], body: [...cuirass(BLUE, GOLD, GOLD), ...([[-0.12, 0.31], [0.12, 0.31], [0, 0.23]] as const).map(([x, y]) => taper(0.03, 0.02, 0.09, 0.02, 0.08, GOLD, x, y, 0.17)), ...skirts(BLUE, GOLD, 0.21), ...cloak(CREAM), ...gonfalon(GOLD)], arms: (s) => shoulder(s, STEEL), right: broadsword(0.8), left: pointedShield(BLUE, GOLD, GOLD) },
      { face: 'male-b', head: [...feltHat('#3b3f55', CREAM), hair('#4a2f1e'), taper(0.02, 0.04, 0.1, 0.05, 0.1, '#4a2f1e', 0, 0.4, 0.22)], body: [taper(0.58, 0.44, 0.5, 0.4, 0.24, BLUE, 0, 0.2, -0.02), box(0.07, 0.22, 0.02, CREAM, 0, 0.2, 0.21), box(0.24, 0.06, 0.02, CREAM, 0, 0.3, 0.21), ...skirts(BLUE, CREAM), turned([[0.26, 0], [0.22, 0.06]], CREAM, [0, 0.4, -0.02]), ...cloak(BLUE), ...gonfalon(GOLD)], arms: (s) => sleeve(s, CREAM, BLUE), right: rapier() },
    ],
  },
  // Wolf-cloaked chief, Ostrogothic king, knight of the order, landsknecht captain.
  germany: {
    ages: [
      { face: 'male-b', head: [taper(0.68, 0.6, 0.5, 0.46, 0.22, PELT, 0, 0.7, -0.06), taper(0.3, 0.26, 0.18, 0.14, 0.14, '#8d857a', 0, 0.74, 0.26, { rx: 60 }), box(0.1, 0.06, 0.06, BLACK, 0, 0.77, 0.4), ...pair((x) => [taper(0.14, 0.08, 0, 0.02, 0.18, '#6a635a', x * 0.22, 0.88, -0.06)]), ...neckGuard(PELT), beard('#a8632f', 0.18)], body: [...cuirass(LEATHER, BRONZE), ...skirts('#54462f', BRONZE), ...cloak(PELT), ...gonfalon(BLACK)], right: greatAxe(1.05, 0.2), left: roundShield(0.27, '#8a5a2c', IRON) },
      { face: 'male-b', head: [...bowl(GOLD, BRONZE, 0.3), ...[0, 60, 120].map((d) => box(0.05, 0.04, 0.6, IRON, 0, 0.78, -0.01, { ry: d })), ...neckGuard(GOLD), feather(0, 0.95, 0, 0.26, BLACK), beard('#a8632f', 0.14)], body: [...lamellar(IRON, GOLD), ...skirts(BLACK, GOLD, 0.19), ...cloak(DARK_FUR), ...gonfalon(BLACK)], arms: (s) => shoulder(s, GOLD, BLACK), right: broadsword(0.7), left: roundShield(0.29, BLACK, GOLD, GOLD) },
      { face: 'male-b', head: [...greatHelm(), ...wings(BLACK, 0.5, 12)], body: [...cuirass(CREAM, CREAM, BLACK), ...chestCross(BLACK), ...skirts(CREAM, BLACK, 0.21), ...cloak(CREAM), ...gonfalon(BLACK)], arms: (s) => shoulder(s, STEEL, BLACK), right: broadsword(0.82), left: pointedShield(CREAM, BLACK, BLACK) },
      { face: 'male-b', head: [turned([[0.44, 0], [0.5, 0.06], [0.42, 0.16], [0.2, 0.22]], PLUM, [0, 0.69, -0.02], { sides: 12, rz: 10 }), ...[-50, -15, 20, 55].map((d, i) => taper(0.1, 0.05, 0.16, 0.05, 0.36, i % 2 === 0 ? SUN : CREAM, 0.12 + i * 0.04, 0.8, -0.05 - i * 0.04, { rz: -d * 0.5, rx: -50 })), beard('#7a4a26', 0.15)], body: [...cuirass(STEEL, GOLD, PLUM), ...skirts(SUN, PLUM, 0.15), ...cloak(PLUM), ...gonfalon(BLACK)], arms: (s) => [box(0.25, 0.22, 0.27, SUN, s * 0.18, 0.24, 0, { rz: s * 45 }), ...[-0.07, 0.07].map((z) => box(0.265, 0.23, 0.05, PLUM, s * 0.18, 0.235, z, { rz: s * 45 })), ...sleeve(s, BLACK, GOLD).slice(1)], right: [...hilt(0.36, IRON), box(0.14, 0.03, 0.05, IRON, HAND[0], 0.28, HAND[2]), ...blade([HAND[0], 0.19, HAND[2]], 1, 1, 0, 0.085)] },
    ],
  },
  // Rides in every age: steppe rider, noyan in lamellar, guard of the Great Khan, prince in silk.
  mongolia: {
    mounted: true,
    ages: [
      { face: 'male-f', head: [turned([[0.35, 0], [0.4, 0.08], [0.34, 0.16]], FUR, [0, 0.67, 0]), turned([[0.31, 0], [0.2, 0.14], [0.03, 0.2]], '#8a5a34', [0, 0.8, 0]), ...neckGuard(FUR)], body: [...cuirass(DEEL, FUR), ...skirts(DEEL, FUR, 0.16), ...cloak(FUR), ...horsetail(BLACK, false, 1.2)], arms: (s) => sleeve(s, DEEL, FUR), right: sabre(), left: arc([0.2, 0.3, 0.22], 0.3, 15, 165, 6, 0.045, WOOD) },
      { face: 'male-f', head: [...spired(IRON, BRONZE, 0.42), ...neckGuard(LEATHER, 0.06), turned([[0.03, 0], [0.09, 0.08], [0.02, 0.2]], BLACK, [0, 1.08, -0.01], { sides: 6 })], body: [...lamellar(IRON, RED), ...skirts(LEATHER, RED), ...cloak(DARK_FUR), ...horsetail(BLACK, false)], arms: (s) => squareShoulder(s, IRON, RED), right: sabre(), left: roundShield(0.26, LEATHER, BRONZE) },
      { face: 'male-f', head: [...spired(GOLD, KHAN, 0.46), ...neckGuard(GOLD, 0.08), turned([[0.02, 0], [0.12, 0.05], [0.15, 0.16], [0.05, 0.26]], CREAM, [0, 1.06, -0.01], { sides: 8 })], body: [...lamellar(GOLD, KHAN), disc(0.12, STEEL), ...skirts(KHAN, GOLD, 0.18), ...cloak(CREAM), ...horsetail(CREAM, false, 1.4)], arms: (s) => squareShoulder(s, GOLD, KHAN), right: pole(1.15, tassel(0.95, BLACK), ...blade([HAND[0], 1.08, HAND[2]], 0.24, 1, 0, 0.08)), left: roundShield(0.27, KHAN, GOLD) },
      { face: 'male-f', head: [turned([[0.36, 0], [0.43, 0.07], [0.43, 0.13], [0.35, 0.19]], DARK_FUR, [0, 0.67, 0], { sides: 12 }), turned([[0.33, 0], [0.24, 0.14], [0.05, 0.24]], '#c9382f', [0, 0.84, 0]), turned([[0.05, 0], [0.07, 0.06], [0.01, 0.14]], GOLD, [0, 1.06, 0], { sides: 6 }), ...pair((x) => [box(0.07, 0.3, 0.02, '#c9382f', x * 0.1, 0.5, -0.36)]), beard(BLACK, 0.09)], body: [...cuirass(KHAN, GOLD, '#d98a2b'), box(0.16, 0.2, 0.02, GOLD, 0.1, 0.25, 0.17, { rz: 20 }), ...skirts(KHAN, GOLD, 0.2), ...cloak(DARK_FUR), ...horsetail(CREAM, false, 1.45)], arms: (s) => sleeve(s, KHAN, GOLD), right: sabre() },
    ],
  },
  // Bronze-helmed lord of Zhou, general of Han, general of Tang and Song, commander of Ming.
  china: {
    ages: [
      { face: 'male-f', head: [...bowl(BRONZE, '#8a6a34', 0.29), ...neckGuard(BRONZE), box(0.2, 0.16, 0.04, GOLD, 0, 0.74, 0.32), feather(0, 0.93, 0, 0.24, RED)], body: [...lamellar(LEATHER, RED), ...skirts(WINE, BLACK, 0.2), ...cloak(WINE), ...backFlags(1)], arms: (s) => sleeve(s, WINE, BLACK), right: pole(1.1, tassel(0.84, RED), box(0.34, 0.07, 0.025, BRONZE, HAND[0] - 0.12, 0.98, HAND[2]), taper(0.07, 0.025, 0, 0.025, 0.2, BRONZE, HAND[0], 1.04, HAND[2])), left: [box(0.42, 0.5, 0.03, BRONZE, 0.42, 0.04, 0.14), box(0.36, 0.44, 0.03, WINE, 0.42, 0.07, 0.155), box(0.14, 0.14, 0.03, BRONZE, 0.42, 0.22, 0.175)] },
      { face: 'male-f', head: [box(0.5, 0.1, 0.46, BLACK, 0, 0.8, -0.03), taper(0.24, 0.34, 0.16, 0.3, 0.2, BLACK, 0, 0.88, -0.06, { rx: -12 }), box(0.3, 0.05, 0.05, RED, 0, 0.83, 0.22), ...pair((x) => [taper(0.05, 0.03, 0.09, 0.02, 0.34, '#8a5a2c', x * 0.14, 0.95, -0.12, { rz: -x * 22, rx: -20 })]), beard(BLACK, 0.2)], body: [...lamellar('#4a4e57', RED), ...skirts(RED, BLACK, 0.21), ...cloak(RED), ...backFlags(2)], arms: (s) => [...sleeve(s, RED, BLACK), ...squareShoulder(s, '#4a4e57', RED)], right: [...hilt(0.14, BRONZE), box(0.03, 0.12, 0.03, RED, HAND[0], -0.08, HAND[2] + 0.04), ...blade([HAND[0], 0.19, HAND[2]], 0.74, 1, 0, 0.06)] },
      { face: 'male-f', head: [...spired(GOLD, STEEL, 0.34), ...neckGuard(STEEL, 0.1), ...wings(GOLD, 0.26, 46), turned([[0.02, 0], [0.12, 0.07], [0.03, 0.2]], RED, [0, 0.98, -0.01], { sides: 8 }), beard(BLACK, 0.24)], body: [...lamellar(GOLD, JADE), disc(0.085, STEEL, -0.12), disc(0.085, STEEL, 0.12), ...skirts(JADE, GOLD, 0.21), ...cloak(JADE), ...backFlags(3)], arms: (s) => [...sleeve(s, JADE, GOLD), ...shoulder(s, GOLD, RED)], right: guandao(1.12) },
      { face: 'male-f', head: [...spired(STEEL, GOLD, 0.6), ...neckGuard(RED, 0.12), box(0.14, 0.16, 0.04, GOLD, 0, 0.74, 0.32), turned([[0.02, 0], [0.15, 0.05], [0.12, 0.12], [0.02, 0.2]], RED, [0, 1.1, -0.01], { sides: 8 }), beard(BLACK, 0.2)], body: [...cuirass(RED, GOLD, GOLD), ...([[-0.15, 0.26], [0, 0.26], [0.15, 0.26], [-0.15, 0.38], [0.15, 0.38]] as const).map(([x, y]) => box(0.04, 0.04, 0.02, GOLD, x, y, 0.17)), disc(0.1, STEEL), ...skirts(RED, GOLD, 0.22), ...cloak(GOLD), ...backFlags(4)], arms: (s) => [...sleeve(s, RED, GOLD), ...shoulder(s, GOLD, RED)], right: guandao(1.2) },
    ],
  },
  // Warrior of Yamato, court guard of Heian, samurai lord, daimyo of the age of guns.
  japan: {
    ages: [
      { face: 'male-f', head: [...bowl(IRON, GOLD, 0.28), taper(0.4, 0.2, 0.3, 0.16, 0.04, GOLD, 0, 0.67, 0.36), ...neckGuard(CREAM), feather(0, 0.9, -0.02, 0.2, CREAM)], body: [...lamellar(IRON, CREAM), ...skirts(CREAM, RED, 0.2), ...cloak(CREAM), ...sashimono(CREAM)], arms: (s) => sleeve(s, CREAM, RED), right: broadsword(0.64), left: [box(0.34, 0.5, 0.04, '#8a5a34', 0.42, 0.06, 0.15), box(0.16, 0.16, 0.03, RED, 0.42, 0.24, 0.17, { rz: 45 })] },
      { face: 'male-f', head: [turned([[0.3, 0], [0.29, 0.05]], BLACK, [0, 0.74, -0.02]), taper(0.3, 0.34, 0.16, 0.26, 0.42, BLACK, 0, 0.78, -0.06, { rx: -12 }), box(0.34, 0.04, 0.03, CREAM, 0, 0.75, 0.24)], body: [...lamellar('#c9563c', '#e9c26a'), ...skirts('#3b5f8f', CREAM, 0.21), ...cloak('#3b5f8f'), ...sashimono(CREAM)], arms: (s) => [...sleeve(s, '#3b5f8f', CREAM), ...squareShoulder(s, '#c9563c', '#e9c26a')], right: katana(), left: arc([0.03, 0.42, 0.24], 0.46, 22, 158, 8, 0.04, BLACK) },
      { face: 'male-f', head: [...bowl(BLACK, GOLD, 0.27), ...neckGuard(BLACK, 0.2), ...pair((x) => [taper(0.1, 0.04, 0.13, 0.04, 0.16, RED, x * 0.34, 0.6, 0.02, { rz: -x * 50 })]), ...arc([0, 1, 0.33], 0.24, 80, 280, 9, 0.055, GOLD), box(0.26, 0.13, 0.05, '#7c1f1c', 0, 0.45, 0.24)], body: [...lamellar(BLACK, RED), ...skirts(RED, GOLD, 0.2), ...cloak(BLACK), ...sashimono(CREAM)], arms: (s) => [...sleeve(s, RED, BLACK), ...squareShoulder(s, BLACK, RED)], right: katana() },
      { face: 'male-f', head: [...bowl(NAVY, GOLD, 0.3), ...neckGuard(NAVY, 0.22), ...pair((x) => [taper(0.08, 0.05, 0.06, 0.04, 0.3, GOLD, x * 0.16, 0.8, 0.28, { rz: -x * 38 }), taper(0.06, 0.04, 0.02, 0.03, 0.3, GOLD, x * 0.34, 1.03, 0.28, { rz: -x * 6 }), taper(0.05, 0.04, 0.02, 0.03, 0.14, GOLD, x * 0.28, 0.96, 0.28, { rz: -x * 70 })]), turned([[0.09, 0], [0.09, 0.04]], GOLD, [0, 0.82, 0.29], { rx: 90 }), box(0.26, 0.13, 0.05, BLACK, 0, 0.45, 0.24)], body: [...lamellar(NAVY, GOLD), ...pair((x) => [box(0.13, 0.27, 0.42, '#d9862f', x * 0.2, 0.19, -0.03)]), ...skirts(NAVY, GOLD, 0.2), ...cloak('#d9862f', 0.43), ...sashimono(GOLD)], arms: (s) => [...sleeve(s, CREAM, NAVY), ...squareShoulder(s, NAVY, GOLD)], right: katana(), left: [box(0.05, 0.3, 0.04, GOLD, 0.4, 0.06, 0.08), taper(0.06, 0.02, 0.3, 0.02, 0.2, CREAM, 0.4, 0.3, 0.08), box(0.1, 0.1, 0.024, RED, 0.4, 0.36, 0.08)] },
    ],
  },
  // Axeman of the rivers, warrior of the Kievan guard, bogatyr, captain of the streltsy.
  russia: {
    ages: [
      { face: 'male-b', head: [turned([[0.34, 0], [0.39, 0.07], [0.37, 0.17]], FUR, [0, 0.66, 0]), turned([[0.33, 0], [0.25, 0.1], [0.06, 0.16]], '#8a3a2a', [0, 0.82, 0]), beard('#b07a3c', 0.22)], body: [...cuirass(LINEN, RED), ...skirts(LINEN, RED, 0.2), ...cloak(FUR), ...gonfalon(GOLD)], arms: (s) => sleeve(s, LINEN, RED), right: greatAxe(1, 0.18), left: roundShield(0.28, RED, IRON) },
      { face: 'male-b', head: [...spired(STEEL, GOLD, 0.48), nose(GOLD), ...neckGuard(IRON), beard('#8a5a2c', 0.2)], body: [...lamellar(IRON, STEEL), ...skirts(RED, GOLD, 0.19), ...cloak(RED), ...gonfalon(GOLD)], arms: (s) => shoulder(s, STEEL), right: broadsword(0.68), left: pointedShield(RED, GOLD, IRON, true) },
      { face: 'male-b', head: [...spired(GOLD, RED, 0.62), turned([[0.02, 0], [0.05, 0.04], [0.02, 0.08]], CREAM, [0, 1.28, -0.01], { sides: 8 }), ...neckGuard(STEEL, 0.06), beard('#a86a34', 0.26)], body: [...lamellar(GOLD, STEEL), disc(0.12, STEEL), ...skirts(RED, GOLD, 0.21), ...cloak(FUR, 0.42), ...gonfalon(GOLD, 1.35)], arms: (s) => shoulder(s, GOLD, STEEL), right: mace(), left: pointedShield(RED, GOLD, GOLD, true) },
      { face: 'male-b', head: [turned([[0.33, 0], [0.36, 0.06], [0.41, 0.4], [0.36, 0.44]], DARK_FUR, [0, 0.66, 0]), turned([[0.3, 0], [0.1, 0.08]], RED, [0, 1.09, 0]), box(0.09, 0.12, 0.05, GOLD, 0, 0.84, 0.38), feather(0, 0.94, 0.38, 0.22, CREAM), beard('#5a3a22', 0.26)], body: [...cuirass(RED, RED, GOLD), ...frogs(0.28), ...skirts(RED, GOLD, 0.22), ...cloak(DARK_FUR, 0.42), ...gonfalon(GOLD, 1.35)], arms: (s) => sleeve(s, RED, DARK_FUR), right: greatAxe(1.2, 0.26) },
    ],
  },
};

/* --------------------------------------------------------------------- rigs */

/** A gilded ring under the hero, the side's colour inside it: it reads from far above. */
const groundRing = (r: number): Part[] => [
  { lathe: [[r, 0.012], [r, 0.03], [r * 0.82, 0.03]], sides: 16, color: GOLD, open: true },
  { lathe: [[r * 0.84, 0.026]], sides: 16, color: WHITE, team: true },
  ...[0, 90, 180, 270].map((d) => taper(r * 0.3, r * 0.22, r * 0.1, 0.02, 0.03, GOLD, Math.sin((d * Math.PI) / 180) * r, 0.005, Math.cos((d * Math.PI) / 180) * r, { ry: d })),
];

/** How a rider sits: the whole figure this much smaller, and this high and far back. */
const SEAT = { s: 0.86, y: 0.63, z: -0.12 } as const;
const seated = (part: Part): Part => {
  const p = part.p ?? [0, 0, 0];
  return { ...part, s: (part.s ?? 1) * SEAT.s, p: [p[0] * SEAT.s, p[1] * SEAT.s + SEAT.y, p[2] * SEAT.s + SEAT.z] };
};

/** Height of the joints the horse's legs swing about. */
const LEG_Y = 0.48;
/** The steppe horse under its trappings, richer each age; its legs are the rig's (front pair left, hind pair right). */
function horseBody(age: number): Part[] {
  const coat = ['#8a6444', '#4c3a2c', '#e6ddca', '#3a2f2a'][age]!;
  const mane = age === 2 ? '#b9ad94' : '#221a14';
  const trim = [LEATHER, BRONZE, GOLD, GOLD][age]!;
  return [
    taper(0.4, 1.06, 0.46, 1, 0.42, coat, 0, 0.42, 0),
    taper(0.26, 0.36, 0.2, 0.24, 0.5, coat, 0, 0.7, 0.4, { rx: 24 }),
    taper(0.2, 0.24, 0.17, 0.2, 0.42, coat, 0, 1.08, 0.58, { rx: 105 }),
    box(0.07, 0.46, 0.14, mane, 0, 0.8, 0.3, { rx: 24 }),
    ...pair((x) => [taper(0.06, 0.04, 0.02, 0.02, 0.12, coat, x * 0.07, 1.2, 0.58)]),
    taper(0.05, 0.06, 0.12, 0.14, 0.5, mane, 0, 0.3, -0.62, { rx: 12 }),
    // Saddle cloth in the side's colour, its border, and the straps.
    taper(0.62, 0.66, 0.5, 0.6, 0.34, WHITE, 0, 0.54, -0.1, TEAM),
    taper(0.64, 0.68, 0.62, 0.66, 0.05, trim, 0, 0.52, -0.1),
    box(0.49, 0.07, 1.04, trim, 0, 0.66, 0.01),
    box(0.24, 0.05, 0.06, trim, 0, 1.06, 0.8),
    ...(age >= 1 ? [box(0.3, 0.12, 0.3, trim, 0, 0.74, 0.47, { rx: 24 })] : []),
    ...(age >= 2 ? [taper(0.5, 0.08, 0.36, 0.06, 0.32, trim, 0, 0.42, 0.56), feather(0, 1.2, 0.62, 0.2, '#c9382f')] : []),
    // The rider's boots in the stirrups.
    ...pair((x) => [box(0.11, 0.34, 0.15, age === 3 ? KHAN : LEATHER, x * 0.31, 0.5, -0.04), box(0.11, 0.09, 0.24, BLACK, x * 0.31, 0.42, 0.02)]),
  ];
}
const horseLegs = (z: number): Part[] => pair((x) => [taper(0.11, 0.12, 0.15, 0.17, LEG_Y - 0.06, '#4a382a', x * 0.14, 0.07, z), box(0.13, 0.09, 0.15, BLACK, x * 0.14, 0, z)]);

export const HERO_PARTS = ['base', 'torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'] as const;
type Limb = Exclude<(typeof HERO_PARTS)[number], 'base'>;

/** 'hero:<nation>@<age>:<part>' for what is under the dress, and '...:<part>+' for the dress on it. */
function rig(nation: string, age: number, look: HeroLook, mounted: boolean): Recipe[] {
  const id = `hero:${nation}@${age}`;
  const glb = `mini:character-${look.face}`;
  const put = mounted ? seated : (p: Part): Part => p;
  const at = mounted ? { s: S * SEAT.s, p: [0, SEAT.y, SEAT.z] as P3 } : { s: S };
  const limb = (joint: Limb, dress: Dress = []): Recipe[] => {
    const pivot = { glb, pose: POSE, joint, ...at };
    const under: Recipe = { id: `${id}:${joint}`, pivot, parts: [{ glb, pose: POSE, ...at, joints: [joint] }] };
    return dress.length > 0 ? [under, { id: `${id}:${joint}+`, pivot, parts: dress.map(put) }] : [under];
  };
  const horse: Recipe[] = [
    { id: `${id}:mount`, parts: horseBody(age) },
    ...([['leg-left', 0.36], ['leg-right', -0.38]] as const).map(([part, z]): Recipe => ({ id: `${id}:${part}`, pivot: { at: [0, LEG_Y, z] }, parts: horseLegs(z) })),
  ];
  return [
    { id: `${id}:base`, parts: groundRing(mounted ? 0.82 : 0.56) },
    ...limb('torso', look.body),
    ...limb('head', look.head),
    ...limb('arm-left', [...(look.arms?.(1) ?? []), ...(look.left ?? [])]),
    ...limb('arm-right', [...(look.arms?.(-1) ?? []), ...look.right]),
    ...(mounted ? horse : [...limb('leg-left'), ...limb('leg-right')]),
  ];
}

export const HEROES: readonly Recipe[] = Object.entries(HERO_LOOKS).flatMap(([nation, { mounted, ages }]) => ages.flatMap((look, age) => rig(nation, age, look, mounted === true)));
