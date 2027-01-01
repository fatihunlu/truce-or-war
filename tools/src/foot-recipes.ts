/**
 * Soldiers on foot in the first four ages (decision 0086): what the Spearman,
 * the Archer, the Swordsman and the Musketeer of every nation wear and carry in
 * each, and what their levels add. The Age of Discovery is in
 * discovery-army-recipes.ts, the nations' special units in special-recipes.ts.
 *
 * From one age to the next the weapon changes as well as the clothes, so an
 * army is seen to have moved on without a single level bought:
 * - Spearman: spear and shield, a great shield, a halberd, a pike twice as tall;
 * - Archer: bow, long bow, crossbow, steel crossbow with a shield on the back;
 * - Swordsman: crest and shield, his sword longer with each.
 */
import { both, cape, capelet, chest, gilding, guards, pauldron, soldierLevels, type Gear, type Maker, type Side } from './army-gear.js';
import type { Part } from './asset-recipes.js';
import { BLADE, BRONZE, CREAM, FUR, GOLD, HAND, IRON, LEATHER, RED, STEEL, TEAM, WHITE, WOOD, box, cuirass, feather, pair, taper, turned } from './hero-recipes.js';
import { EDGE, LOOKS, METAL, bayonet, bracer, coatSleeve, shield, spear, strap, tabard, type Figure, type Nation, type ShieldShape } from './infantry-recipes.js';
import { bow, musket, quiver } from './soldier-recipes.js';
import { BARE, collar, crossed, sash, tunic } from './worker-recipes.js';

/* ------------------------------------------------------------------ clothes */

/** A stiff linen ruff. */
const ruff = (): Part => turned([[0.26, 0], [0.31, 0.035], [0.22, 0.085]], CREAM, [0, 0.385, -0.02], { sides: 12 });
/** A cowl over the shoulders. */
const cowl = (color: string): Part => ({ lathe: [[0.35, 0], [0.32, 0.07], [0.2, 0.15]], sides: 10, color, p: [0, 0.3, -0.02] });
/** A short sleeve in the side's colour, with a hem. */
const shortSleeve = (side: Side, hem: string): Part[] => [box(0.17, 0.16, 0.19, WHITE, side * 0.165, 0.3, -0.005, { rz: side * 45, ...TEAM }), box(0.18, 0.03, 0.2, hem, side * 0.205, 0.262, -0.005, { rz: side * 45 })];
const wristband = (side: Side, color: string): Part[] => [box(0.15, 0.05, 0.17, color, side * 0.31, 0.135, 0.005, { rz: side * 45 })];
/** Strips of leather hanging from the belt over the skirts. */
const strips = (color: string): Part[] => [-0.19, -0.065, 0.065, 0.19].flatMap((x) => [taper(0.075, 0.02, 0.07, 0.02, 0.13, color, x, 0.085, 0.262 - Math.abs(x) * 0.32, { rx: -14, rz: x * 40 }), taper(0.075, 0.02, 0.07, 0.02, 0.13, color, x, 0.085, -0.322 + Math.abs(x) * 0.32, { rx: 14, rz: x * 40 })]);

/**
 * The clothes of an age, under everything else: hides and bare arms; a tunic with short sleeves; a long surcoat
 * with a cowl, or a coat crossed over; a doublet with its ruff, or a buttoned coat with a collar. A rider's
 * skirts are short, to clear the saddle.
 */
export function clothes(n: Nation, age: number, mounted = false): Pick<Figure, 'sleeves' | 'legs' | 'skin' | 'bearded'> & { readonly body: readonly Part[][]; readonly arms: (side: Side) => Part[] } {
  const wear = { skin: n.skin, ...(n.bearded ? { bearded: true } : {}), legs: n.legs };
  const long = mounted ? 0.13 : [0.13, 0.16, 0.21, 0.18][age]!;
  const body = tunic(n.trim, LEATHER, long);
  if (age === 0) return { ...wear, sleeves: BARE[n.skin], body: [body, [strap(LEATHER), collar(n.skin === 'fair' ? FUR : '#7c6a52')]], arms: (s) => bracer(s, LEATHER) };
  if (age === 1) return { ...wear, sleeves: BARE[n.skin], body: [body, n.laced ? [...crossed(n.trim), ...sash(n.trim)] : [...strips('#8a5a34'), box(0.3, 0.03, 0.025, n.trim, 0, 0.395, 0.15)]], arms: (s) => [...shortSleeve(s, n.trim), ...wristband(s, LEATHER)] };
  if (age === 2) return { ...wear, sleeves: n.sleeves, body: [body, n.laced ? [...crossed(n.trim), collar(n.sleeves)] : [cowl(n.sleeves)]], arms: (s) => [...shortSleeve(s, n.trim), ...wristband(s, n.trim)] };
  return { ...wear, sleeves: n.sleeves, body: [body, n.laced ? [...crossed(n.trim), collar(n.trim)] : [ruff(), ...[0.25, 0.31, 0.37].map((y) => box(0.045, 0.03, 0.02, n.trim, 0, y, 0.158))]], arms: (s) => coatSleeve(s, n.trim) };
}

/* ------------------------------------------------------------------ weapons */

const [X, , Z] = HAND;
/** A pole arm as tall as its man again, by the nation: a bill, an axe, a winged blade, three blades or a crescent. */
function halberd(shape: Nation['spearhead']): Part[] {
  const top = 1.06;
  const heads: Record<Nation['spearhead'], Part[]> = {
    axe: [taper(0.13, 0.03, 0.32, 0.015, 0.2, BLADE, X - 0.03, top + 0.09, Z, { rz: 90 }), taper(0.07, 0.03, 0.01, 0.02, 0.15, BLADE, X + 0.03, top + 0.09, Z, { rz: -90 }), taper(0.07, 0.03, 0, 0.02, 0.26, BLADE, X, top + 0.2, Z)],
    hook: [box(0.13, 0.27, 0.022, BLADE, X - 0.035, top - 0.02, Z), taper(0.13, 0.022, 0.01, 0.02, 0.21, BLADE, X - 0.05, top + 0.24, Z, { rz: 66 }), taper(0.06, 0.022, 0.01, 0.02, 0.13, BLADE, X + 0.03, top + 0.12, Z, { rz: -90 }), taper(0.06, 0.022, 0, 0.02, 0.25, BLADE, X + 0.01, top + 0.24, Z)],
    wings: [taper(0.07, 0.03, 0.17, 0.025, 0.12, BLADE, X, top + 0.02, Z), taper(0.17, 0.025, 0, 0.02, 0.36, BLADE, X, top + 0.14, Z), ...pair((s) => [taper(0.07, 0.025, 0.01, 0.02, 0.17, BLADE, X + s * 0.04, top + 0.06, Z, { rz: -s * 52 })])],
    cross: [taper(0.06, 0.03, 0.09, 0.025, 0.1, BLADE, X, top + 0.02, Z), taper(0.09, 0.025, 0, 0.02, 0.34, BLADE, X, top + 0.12, Z), ...pair((s) => [taper(0.07, 0.022, 0.055, 0.02, 0.13, BLADE, X + s * 0.02, top + 0.06, Z, { rz: -s * 80 }), taper(0.055, 0.02, 0, 0.02, 0.13, BLADE, X + s * 0.14, top + 0.075, Z, { rz: -s * 42 })])],
    leaf: [taper(0.12, 0.03, 0.26, 0.02, 0.12, BLADE, X - 0.03, top + 0.06, Z, { rz: 90 }), taper(0.26, 0.02, 0.4, 0.012, 0.09, BLADE, X - 0.15, top + 0.06, Z, { rz: 90 }), taper(0.06, 0.03, 0, 0.02, 0.24, BLADE, X, top + 0.2, Z)],
  };
  return [
    box(0.044, top + 0.4, 0.044, WOOD, X, -0.34, Z), box(0.066, 0.32, 0.058, IRON, X, top - 0.1, Z), taper(0.15, 0.15, 0.05, 0.05, 0.12, WHITE, X, top - 0.22, Z, TEAM),
    ...heads[shape],
  ];
}
/** A pike more than twice as tall as its man, a pennon in the side's colour below the point. */
const pike = (badge: string): Part[] => [
  box(0.038, 1.95, 0.038, '#8a6238', X, -0.36, Z), box(0.05, 0.2, 0.05, IRON, X, 1.44, Z), taper(0.036, 0.03, 0.085, 0.026, 0.07, BLADE, X, 1.62, Z), taper(0.085, 0.026, 0, 0.02, 0.17, BLADE, X, 1.69, Z),
  taper(0.02, 0.26, 0.02, 0.2, 0.02, badge, X, 1.42, Z - 0.13), taper(0.018, 0.2, 0.018, 0.02, 0.34, WHITE, X, 1.335, Z - 0.02, { rx: -90, ...TEAM }),
];

/** Built level at the hand, as the renderer aims it: a tiller with its bow across the front. The later one is of steel, with a windlass to draw it. */
function crossbow(age: number, color: string): Part[] {
  const [x, y, z] = [X, HAND[1] + 0.02, Z];
  const steel = age === 3;
  const [stock, limb, k] = steel ? ['#7a4a2c', STEEL, 1.1] : [WOOD, color, 1];
  return [
    box(0.075, 0.08, 0.68, stock, x, y, z + 0.14), box(0.035, 0.025, 0.4, '#cdb78a', x, y + 0.08, z + 0.24), box(0.05, 0.06, 0.05, steel ? STEEL : BRONZE, x, y + 0.08, z + 0.04),
    ...pair((s) => [box(0.32 * k, 0.05, 0.06, limb, x + s * 0.15 * k, y + 0.025, z + 0.45, { ry: s * 22 }), box(0.035, 0.065, 0.06, steel ? IRON : LEATHER, x + s * 0.295 * k, y + 0.02, z + 0.385)]), box(0.59 * k, 0.015, 0.015, CREAM, x, y + 0.08, z + 0.37),
    // A stirrup to hold it down by the foot.
    ...pair((s) => [box(0.022, 0.022, 0.13, IRON, x + s * 0.055, y + 0.03, z + 0.56)]), box(0.135, 0.022, 0.022, IRON, x, y + 0.03, z + 0.625),
    ...(steel ? [turned([[0.05, 0], [0.05, 0.14]], IRON, [x + 0.07, y + 0.06, z - 0.2], { rz: 90, sides: 8 }), ...pair((s) => [box(0.02, 0.15, 0.03, IRON, x + s * 0.085, y + 0.06 - (s + 1) * 0.055, z - 0.2), box(0.07, 0.025, 0.025, WOOD, x + s * 0.12, y + (s > 0 ? -0.045 : 0.2), z - 0.2)])] : []),
  ];
}
/** A tall shield to load behind, carried on the back: the side's colour with a ridge of the nation's down its middle. */
const pavise = (badge: string, rim: string): Part[] => [
  box(0.54, 0.6, 0.035, rim, 0, 0.05, -0.385), box(0.47, 0.53, 0.025, WHITE, 0, 0.085, -0.41, TEAM), taper(0.13, 0.05, 0.13, 0.05, 0.6, badge, 0, 0.05, -0.42), box(0.47, 0.08, 0.02, badge, 0, 0.32, -0.422),
];
/** Bolts in a case at the hip. */
const bolts = (fletch: string): Part[] => [box(0.13, 0.17, 0.13, LEATHER, 0.25, 0.07, 0.02, { rz: -10 }), ...[-0.035, 0.035].map((d) => box(0.03, 0.1, 0.03, d < 0 ? fletch : CREAM, 0.27 + d, 0.23, 0.02 + d, { rz: -10 }))];

/* ------------------------------------------------------------------- levels */

/** Archers go light: a jerkin set with studs and a guard on the shoulder they turn to the foe, then a feather and their gear bound in metal. */
function jerkin(n: Nation, age: number): Gear {
  const stud = [CREAM, BRONZE, IRON, STEEL][age]!;
  return {
    body: [taper(0.47, 0.38, 0.47, 0.37, 0.19, [LEATHER, LEATHER, '#5c4a3a', '#54483c'][age]!, 0, 0.23, -0.03), ...[0.27, 0.34].flatMap((y) => [-0.17, 0.17].map((x) => box(0.04, 0.04, 0.02, stud, x, y, 0.158))), ...tabard(n.trim)],
    arms: (s) => (s === 1 ? pauldron(n, s, METAL[age]!, age === 0 ? CREAM : n.trim) : []),
  };
}
function fittings(age: number): Gear {
  const metal = METAL[age]!;
  const [x, y, z] = [X, HAND[1] + 0.02, Z];
  return {
    head: [feather(0.25, 0.77, -0.03, 0.36, CREAM, -16, -26), feather(0.28, 0.77, -0.08, 0.27, RED, -28, -34)], arms: (s) => bracer(s, metal),
    ...(age < 2
      ? { body: [box(0.175, 0.05, 0.145, EDGE[age]!, -0.16, 0.44, -0.3, { rz: 40 }), box(0.175, 0.04, 0.145, EDGE[age]!, 0.0, 0.25, -0.3, { rz: 40 })], left: [-1, 1].map((k) => box(0.105, 0.05, 0.095, EDGE[age]!, -HAND[0], HAND[1] - 0.025 + k * 0.1, Z)) }
      : { body: [box(0.145, 0.04, 0.145, EDGE[age]!, 0.256, 0.2, 0.02, { rz: -10 })], right: [-0.12, 0.3].map((d) => box(0.09, 0.095, 0.05, EDGE[age]!, x, y - 0.007, z + d)) }),
  };
}

const roundFor = (shape: ShieldShape): ShieldShape => (shape === 'tall' ? 'round' : shape);

/** The makers by kind id, for the ages before the last. */
export const FOOT: Readonly<Record<string, Maker>> = {
  spearman(n, age, nation) {
    const dress = clothes(n, age);
    // The second age brings the great shield; pole arms after it take both hands.
    const held: readonly [ShieldShape, number] | undefined = age < 2 ? [n.shields[age]!, age === 0 ? 0.94 : 1.2] : undefined;
    const levels = [chest(n, age), guards(n, nation, age, held), cape(n, age), gilding(n, n.gild)];
    return {
      figure: { ...dress, ownHair: n.ownHair === true && age === 0, head: [n.helms[age]!], right: age < 2 ? spear(age) : age === 2 ? halberd(n.spearhead) : pike(n.trim), ...(held ? { left: shield(held[0], age, n.trim, held[1]) } : {}) },
      gear: soldierLevels('spearman', age, levels),
    };
  },
  archer(n, age) {
    const dress = clothes(n, age);
    const [reach, spread, color] = n.bow;
    return {
      figure: {
        ...dress, ownHair: n.ownHair === true && age === 0, head: [n.hats[age]!],
        body: [dress.body[0]!, [...dress.body[1]!, ...(age < 2 ? quiver(0.06, n.trim) : [...pavise(n.trim, age === 3 ? '#5a5048' : WOOD), ...bolts(n.trim)])]],
        ...(age < 2 ? { left: bow(reach + age * 0.1, spread, 0.062 + age * 0.008, color, age === 0 ? CREAM : BRONZE) } : { right: crossbow(age, color) }),
      },
      gear: soldierLevels('archer', age, [jerkin(n, age), fittings(age), capelet(n.trim), { ...gilding(n, n.gildHat), arms: () => [] }]),
    };
  },
  swordsman(n, age, nation) {
    const dress = clothes(n, age);
    // Katanas are swung without a shield; the last of the four ages fights with a small round target.
    const held: readonly [ShieldShape, number] | undefined = n === LOOKS['japan'] ? undefined : age === 3 ? ['round', 0.84] : [roundFor(n.shields[age]!), 0.88];
    return {
      figure: { ...dress, head: [n.helms[age]!, n.crest(age)], right: n.sword(age), ...(held ? { left: shield(held[0], age, n.trim, held[1]) } : {}) },
      gear: soldierLevels('swordsman', age, [chest(n, age), guards(n, nation, age, held), cape(n, age)]),
    };
  },
  musketeer(n, age) {
    const flasks = (color: string): Part[] => [0, 1, 2, 3].map((i) => turned([[0.028, 0], [0.028, 0.08], [0.013, 0.1]], color, [-0.13 + i * 0.075, 0.33 - i * 0.052, 0.2], { sides: 6 }));
    return {
      figure: {
        skin: n.skin, bearded: n.bearded === true, legs: n.legs, sleeves: n.sleeves, head: [n.gunHat],
        // A crossbelt with its row of powder flasks, and a falling collar.
        body: [tunic(n.trim, LEATHER, 0.2), [...crossed(n.trim), box(0.075, 0.38, 0.425, LEATHER, 0, 0.17, -0.03, { rz: -40 }), ...flasks(WOOD), taper(0.5, 0.42, 0.34, 0.28, 0.07, n.laced ? n.trim : CREAM, 0, 0.385, -0.03), box(0.13, 0.12, 0.07, LEATHER, 0.22, 0.13, 0.12)]],
        arms: (s) => coatSleeve(s, n.trim), right: musket(1.12),
      },
      gear: soldierLevels('musketeer', age, [both(
        { body: [...cuirass(STEEL, GOLD).slice(0, 2), ...flasks(GOLD).map((p) => ({ ...p, p: [p.p![0], p.p![1], 0.212] as const }))], arms: (s) => pauldron(n, s, STEEL, GOLD) },
        { head: n.gunPlume, right: [...bayonet(1.12), ...[0.28, 0.7].map((y) => box(0.064, 0.03, 0.1, GOLD, X, HAND[1] + y, Z + 0.02))] },
      )]),
    };
  },
};
