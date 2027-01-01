/**
 * How a soldier's look is put together (decision 0086).
 *
 * - The age of its side is the dress: 'unit:<kind>_<nation>@<age>:<part>',
 *   clothes, helmet and the shape of the weapon. A soldier in the field
 *   changes when its side enters an age, with no level bought.
 * - Every level bought adds a piece: 'unit:<kind>_<nation>@<age>.<level>:<part>',
 *   drawn over the dress and over the levels before it. The pieces come in the
 *   same order in every age, in that age's metal: armour on chest and shoulders,
 *   a wreath and a bound shield, a cape, gilding, a plume. A kind with fewer
 *   levels to buy starts with some of them on, or gets two at once.
 *
 * packages/render/src/soldiers.ts joins the two. This file holds the steps of
 * the first four ages; discovery-gear.ts has those of the Age of Discovery.
 */
import { AGES, UNIT_KINDS, UNIT_UPGRADES } from '@truce-or-war/content';
import type { Part, Recipe } from './asset-recipes.js';
import { BRONZE, GOLD, IRON, LEATHER, STEEL, TEAM, WHITE, box, cuirass, lamellar, pair, taper, turned } from './hero-recipes.js';
import { horse, type Steed } from './horse-recipes.js';
import { EDGE, MAIL, METAL, bracer, figure, shieldIron, tabard, type Figure, type Nation, type ShieldShape } from './infantry-recipes.js';

type Dress = readonly Part[];
export type Side = -1 | 1;

/** What one level adds, by the part of the figure or the horse that carries it. */
export interface Gear {
  readonly head?: Dress;
  readonly body?: Dress;
  readonly arms?: (side: Side) => Dress;
  readonly right?: Dress;
  readonly left?: Dress;
  readonly tack?: Dress;
  readonly bridle?: Dress;
}
/** A soldier in one age: its dress, and what each level adds, from the first. */
export interface Outfit {
  readonly figure: Figure;
  readonly steed?: Steed;
  readonly gear: readonly Gear[];
}

/** Dresses a kind of soldier for a nation in an age. */
export type Maker = (n: Nation, age: number, nation: string) => Outfit;

const ageOf = (id: string): number => AGES.findIndex((a) => a.id === id);
/** The age a kind is first trained in. */
export const kindAge = (kind: string): number => ageOf(UNIT_KINDS.find((k) => k.id === kind)!.age);
/** How many levels of a kind a side in this age may have bought: one for each age since the kind's own. A scout has none. */
export const levelsAt = (kind: string, age: number): number => (UNIT_UPGRADES[kind] ? age - kindAge(kind) + 1 : 0);
/** The first of the steps, as many as the kind has levels by this age. */
export function soldierLevels(kind: string, age: number, steps: readonly Gear[]): readonly Gear[] {
  const n = levelsAt(kind, age);
  if (steps.length < n) throw new Error(`${kind} in age ${age} has ${n} levels and ${steps.length} steps drawn`);
  return steps.slice(0, n);
}

/** Two steps, or more, bought at once. */
export function both(...steps: readonly Gear[]): Gear {
  const all = (of: (g: Gear) => Dress | undefined): Dress => steps.flatMap((g) => of(g) ?? []);
  return { head: all((g) => g.head), body: all((g) => g.body), arms: (s) => all((g) => g.arms?.(s)), right: all((g) => g.right), left: all((g) => g.left), tack: all((g) => g.tack), bridle: all((g) => g.bridle) };
}

/** The models of a soldier: its dress as `id`, then its levels' pieces. */
export function soldier(id: string, o: Outfit): Recipe[] {
  const piece = (level: number, g: Gear): Recipe[] => ([
    ['torso', g.body], ['head', g.head], ['arm-left', g.arms?.(1)], ['arm-right', g.arms?.(-1)], ['held-right', g.right], ['held-left', g.left], ['mount', g.tack], ['mount-neck', g.bridle],
  ] as const).flatMap(([part, parts]) => (parts?.length ? [{ id: `unit:${id}.${level}:${part}`, parts }] : []));
  return [...figure(id, o.figure, o.steed !== undefined), ...(o.steed ? horse(id, o.steed) : []), ...o.gear.flatMap((g, i) => piece(i + 1, g))];
}

/* -------------------------------------------------- the steps of the first ages */

/**
 * The camera looks down on heads as wide as the shoulders, so every step shows past the helmet or on it: guards
 * that stand out over the arms, a wreath or a feather, a cape wider than its man, gold round the brow.
 */

/** A guard on the shoulder, standing out past the helmet: rows of laced plates for the steppe and the far east, a round plate with a rim elsewhere. */
export const pauldron = (n: Nation, side: Side, metal: string, edge: string): Part[] => (n.square
  ? [0, 1, 2].map((i) => box(0.075, 0.1, 0.34 + i * 0.01, i === 1 ? edge : metal, side * (0.285 + i * 0.055), 0.355 - i * 0.08, -0.01, { rz: side * 24 }))
  : [turned([[0.165, 0], [0.145, 0.08], [0.055, 0.145]], metal, [side * 0.285, 0.265, -0.01], { sides: 8, rz: side * -16 }), turned([[0.178, 0], [0.176, 0.035]], edge, [side * 0.282, 0.248, -0.01], { sides: 8, rz: side * -16 })]);
/** Gold along its edge. */
const gildedPauldron = (n: Nation, side: Side): Part[] => (n.square
  ? [0, 1, 2].map((i) => box(0.083, 0.028, 0.352 + i * 0.01, GOLD, side * (0.294 + i * 0.055), 0.345 - i * 0.08, -0.01, { rz: side * 24 }))
  : [turned([[0.186, 0], [0.184, 0.044]], GOLD, [side * 0.281, 0.243, -0.01], { sides: 8, rz: side * -16 }), turned([[0.062, 0], [0.03, 0.045]], GOLD, [side * 0.325, 0.395, -0.01], { sides: 6, rz: side * -16 })]);

/** Armour over the tunic with a panel in the side's colour, and guards on the shoulders. */
export function chest(n: Nation, age: number): Gear {
  const metal = METAL[age]!;
  const arms = (s: Side): Part[] => pauldron(n, s, metal, age === 0 ? BRONZE : n.trim);
  if (age === 0) return { arms, body: [taper(0.46, 0.38, 0.48, 0.37, 0.17, LEATHER, 0, 0.25, -0.03), ...[0.18, -0.24].map((z) => turned([[0.13, 0], [0.11, 0.025]], BRONZE, [0, 0.335, z > 0 ? z - 0.02 : z + 0.025], { rx: z > 0 ? 90 : -90 }))] };
  const plates = n.laced ? lamellar(metal, n.trim) : age === 2 ? [taper(0.5, 0.4, 0.48, 0.37, 0.22, MAIL, 0, 0.225, -0.03), box(0.47, 0.05, 0.39, LEATHER, 0, 0.2, -0.03)] : cuirass(metal, EDGE[age]!);
  return { arms, body: [...plates, ...tabard(n.trim)] };
}

/** Where a wreath sits on a helmet: how wide, how high. Fur brims, wound cloths and war hats carry it higher than a plain bowl does. */
const WREATH: Readonly<Record<string, readonly [r: number, y: number]>> = { 'turkiye@3': [0.3, 0.82], 'germany@3': [0.335, 0.795], 'mongolia@1': [0.3, 0.785], 'mongolia@2': [0.31, 0.775], 'japan@3': [0.31, 0.8] };
/** A twist of cloth in the side's colour and the nation's round the helmet. */
export function wreath(n: Nation, nation: string, age: number): Part[] {
  const [r, y] = WREATH[`${nation}@${age}`] ?? [0.335, 0.735];
  return [
    turned([[r - 0.01, 0], [r + 0.035, 0.03], [r - 0.01, 0.07]], WHITE, [0, y, -0.01], { open: true, ...TEAM }),
    ...[36, 108, 180, 252, 324].map((d) => { const a = (d * Math.PI) / 180; return box(0.05, 0.088, 0.05, n.trim, Math.sin(a) * (r + 0.004), y - 0.008, -0.01 + Math.cos(a) * (r + 0.004), { ry: d, rz: 24 }); }),
  ];
}
/** The wreath, guards on the forearms and iron round the shield. */
export function guards(n: Nation, nation: string, age: number, shield?: readonly [ShieldShape, k: number]): Gear {
  const metal = METAL[age]!;
  return { head: wreath(n, nation, age), arms: (s) => bracer(s, metal), ...(shield ? { left: shieldIron(shield[0], age, n.trim, shield[1], age === 1 ? BRONZE : age === 2 ? IRON : STEEL) } : {}) };
}

/** A broad cape in the side's colour, held by two clasps; a rider's spreads over his horse's back. */
export const cloak = (hem: string, clasp: string, mounted = false): Gear => ({
  body: [
    ...(mounted ? [taper(0.9, 0.045, 0.48, 0.045, 0.4, WHITE, 0, 0.17, -0.5, { rx: 38, ...TEAM }), taper(0.915, 0.05, 0.86, 0.05, 0.05, hem, 0, 0.165, -0.503, { rx: 38 })]
      : [taper(0.94, 0.045, 0.48, 0.045, 0.37, WHITE, 0, 0.075, -0.37, { rx: 14, ...TEAM }), taper(0.955, 0.05, 0.9, 0.05, 0.05, hem, 0, 0.07, -0.372, { rx: 14 })]),
    ...pair((x) => [turned([[0.05, 0], [0.04, 0.03]], clasp, [x * 0.17, 0.4, 0.12], { rx: 60, sides: 6 })]),
  ],
});
export const cape = (n: Nation, age: number, mounted = false): Gear => cloak(n.trim, EDGE[age]!, mounted);
/** ... or for those with something on their back already, a round one that covers the shoulders. */
export const capelet = (hem: string): Gear => ({
  body: [
    { lathe: [[0.47, 0], [0.42, 0.1], [0.25, 0.205]], sides: 10, color: WHITE, team: true, p: [0, 0.245, -0.03] },
    { lathe: [[0.482, 0], [0.466, 0.045]], sides: 10, color: hem, open: true, p: [0, 0.236, -0.03] },
  ],
});

/** Gold on the armour: round the shoulder guards, along the hem and as a disc on the breast. What the helmet gets is the nation's. */
export const gilding = (n: Nation, head: Dress, shield?: readonly [ShieldShape, k: number]): Gear => ({
  head,
  body: [turned([[0.085, 0], [0.06, 0.03]], GOLD, [0, 0.335, 0.175], { rx: 90, sides: 8 }), box(0.27, 0.035, 0.03, GOLD, 0, 0.212, 0.183)],
  arms: (s) => gildedPauldron(n, s),
  ...(shield ? { left: [turned([[0.1, 0], [0.08, 0.05], [0.02, 0.1]], GOLD, [0.43, 0.26, 0.215], { rx: 90, sides: 8 })] } : {}),
});

/** A ring of gold round a helmet's rim. */
export const goldRim = (r = 0.355, y = 0.668, h = 0.07): Part => turned([[r, 0], [r, h]], GOLD, [0, y, -0.01]);

/* ------------------------------------------------------------- on the horse */

/** A broad strap of plates across the horse's chest, then on its face, in the metal of the age. */
export const chestBand = (metal: string, edge: string): Part[] => [taper(0.56, 0.1, 0.5, 0.12, 0.17, metal, 0, 0.6, 0.53, { rx: -6 }), turned([[0.065, 0], [0.03, 0.05]], edge, [0, 0.69, 0.6], { rx: 90, sides: 8 }), ...pair((x) => [box(0.03, 0.15, 0.5, metal, x * 0.265, 0.62, 0.3)])];
/** Ribbons and a tuft in the side's colour behind the horse's ears. */
export const forelock = (): Part[] => [turned([[0.05, 0], [0.035, 0.045]], GOLD, [0, 1.2, 0.6], { sides: 6 }), taper(0.05, 0.05, 0.12, 0.1, 0.16, WHITE, 0, 1.24, 0.59, { rx: -20, ...TEAM })];
