/**
 * Nations' special units (decision 0083), 'unit:<special id>@<level>:<part>',
 * a look per level bought (decision 0085). Each keeps the outline that tells
 * it from afar at every level: the wide iron hat and tall bow of the
 * Longbowman, the tall folded white hat of the Janissary, the bow in the
 * saddle of the Horse Archer, the plume and striped lance of the Gendarme, the
 * puffed sleeves, feathered beret and long sword of the Landsknecht, the wide
 * hat and boxed crossbow of the Repeating Crossbow, the white hood and curved
 * glaive of the Warrior Monk, the fur-edged tall hat and crescent axe of the
 * Strelets. Levels add armour and gilding; tunics and coats take the side's colour.
 */
import { NATIONS, UNIT_UPGRADES } from '@truce-or-war/content';
import type { Part, Recipe } from './asset-recipes.js';
import { DUN, GREY, caparison, chestPlate, crinet, facePlate, horsePlume, neckPlates } from './cavalry-recipes.js';
import {
  BLACK, BLADE, BRONZE, CREAM, DARK_FUR, FUR, GOLD, HAND, IRON, LEATHER, RED, STEEL, TEAM, WHITE, WOOD,
  beard, blade, box, chestCross, cuirass, feather, frogs, greatAxe, greatHelm, hilt, lamellar, neckGuard, pair, plume, points, pole, shoulder, sleeve, spired, squareShoulder, taper, turned,
} from './hero-recipes.js';
import { bridle, horse, saddle, saddleCloth, type Coat, type Steed } from './horse-recipes.js';
import { MAIL, bascinet, bayonet, bracer, coatSleeve, figure, halfCape, mantle, plumeOf, strap, tabard, topTassel, type Figure } from './infantry-recipes.js';
import { bow, musket, quiver } from './soldier-recipes.js';
import { collar, crossed, furBrim, hood, moustache, sash, tunic } from './worker-recipes.js';

const GREEN = '#4f6b3a';
const YELLOW = '#e3c04a';
const STRAW = '#cdb27a';
const SLATE = '#3f4e63';
const LINEN = '#d8cdb4';
const LILY_BLUE = '#2f4f9e';
/** The metal and its edging at each level, for units that come with iron. */
const PLATE = [IRON, IRON, MAIL, STEEL, STEEL] as const;
const RIM = [LEATHER, IRON, BRONZE, '#8b939b', GOLD] as const;

interface Special { readonly figure: Figure; readonly steed?: Steed }

/** A white panel front and back over the tunic, the red cross on its breast. */
const crossCoat = (): Part[] => [...[0.165, -0.232].map((z) => box(0.36, 0.215, 0.02, CREAM, 0, 0.222, z)), ...chestCross(RED).map((p) => ({ ...p, p: [p.p![0], p.p![1] - 0.005, 0.18] as const }))];

function longbowman(level: number): Special {
  const [metal, rim] = [PLATE[level]!, RIM[level]!];
  const ironHat = [
    turned([[0.45, 0], [0.45, 0.025], [0.33, 0.07], [0.3, 0.16], [0.18, 0.25], [0.03, 0.28]], level === 0 ? '#6f665a' : metal, [0, 0.67, -0.01], { sides: 12 }),
    turned([[0.465, 0], [0.465, 0.03]], rim, [0, 0.66, -0.01], { sides: 12 }), turned([[0.335, 0], [0.325, 0.05]], WHITE, [0, 0.735, -0.01], { sides: 12, ...TEAM }),
  ];
  return {
    figure: {
      skin: 'fair', sleeves: level >= 2 ? MAIL : LINEN, legs: '#5d6b3c',
      head: [[...ironHat, ...(level >= 2 ? neckGuard(MAIL) : hood(GREEN).slice(2, 5))], level === 4 ? [feather(0.28, 0.76, -0.06, 0.38, CREAM, -16, -30), feather(0.31, 0.76, -0.1, 0.3, RED, -30, -36)] : []],
      body: [tunic(CREAM, LEATHER, 0.13), [...crossCoat(), mantle(level >= 2 ? MAIL : GREEN), ...quiver(0.06, RED), ...(level === 4 ? [box(0.175, 0.05, 0.145, GOLD, -0.16, 0.44, -0.3, { rz: 40 })] : [])]],
      arms: (s) => [...bracer(s, level >= 3 ? rim : LEATHER), ...(level >= 3 ? shoulder(s, STEEL, rim) : [])],
      left: bow(1.0 + level * 0.03, 44, 0.062 + level * 0.005, '#b98444', level === 4 ? GOLD : CREAM),
    },
  };
}

function janissary(level: number): Special {
  const fine = level > 0;
  return {
    figure: {
      skin: 'fair', sleeves: LINEN, legs: RED,
      head: [[
        ...moustache(BLACK), turned([[0.35, 0], [0.35, 0.1]], GOLD, [0, 0.66, -0.01]), turned([[0.325, 0], [0.31, 0.2], [0.28, 0.42], [0.2, 0.48]], CREAM, [0, 0.74, -0.01]),
        // The fold hanging down the back.
        taper(0.5, 0.09, 0.44, 0.15, 0.64, CREAM, 0, 0.52, -0.36, { rx: 9 }), taper(0.52, 0.1, 0.5, 0.1, 0.05, WHITE, 0, 0.52, -0.362, { rx: 9, ...TEAM }),
      ], fine ? [box(0.1, 0.16, 0.05, GOLD, 0, 0.72, 0.33), feather(0, 0.84, 0.34, 0.42, WHITE, 0, -8), feather(0.05, 0.82, 0.33, 0.3, GOLD, -16, -8), feather(-0.05, 0.82, 0.33, 0.3, GOLD, 16, -8), turned([[0.335, 0], [0.33, 0.04]], RED, [0, 0.79, -0.01])] : [box(0.07, 0.1, 0.05, BRONZE, 0, 0.74, 0.33), feather(0, 0.8, 0.33, 0.24, GOLD)]],
      body: [tunic(GOLD, RED, 0.2), [
        ...sash(RED), ...(fine ? [turned([[0.15, 0], [0.13, 0.035]], STEEL, [0, 0.33, 0.15], { rx: 90, sides: 10 }), turned([[0.17, 0], [0.17, 0.02]], GOLD, [0, 0.33, 0.148], { rx: 90, sides: 10 }), ...cuirass(STEEL, GOLD).slice(0, 1)] : frogs(0.24)),
        // A curved blade through the sash, and the powder horn.
        ...blade([0.2, 0.1, 0.17], 0.28, 3, -9, 0.045).map((p) => ({ ...p, rx: 0 })), box(0.05, 0.1, 0.05, CREAM, 0.19, 0.02, 0.175), turned([[0.02, 0], [0.05, 0.08], [0.045, 0.16]], fine ? GOLD : '#c9b48a', [-0.23, 0.05, 0.12], { rz: 24, sides: 6 }),
      ]],
      arms: (s) => [...coatSleeve(s, GOLD), ...(fine ? shoulder(s, STEEL) : [])],
      right: fine ? [...musket(1.3, '#8a4a2c'), ...[0.3, 0.75].map((y) => box(0.062, 0.03, 0.098, GOLD, HAND[0], HAND[1] + y, HAND[2] + 0.02)), ...bayonet(1.3)] : musket(1.25),
    },
  };
}

/** A sleeve puffed out in the side's colour and slashed in yellow. */
const puffed = (side: -1 | 1): Part[] => [
  turned([[0.09, 0], [0.16, 0.06], [0.16, 0.14], [0.09, 0.2]], WHITE, [side * 0.17, 0.25, 0], { rz: side * -45, sides: 7, ...TEAM }), turned([[0.08, 0], [0.13, 0.05], [0.12, 0.12], [0.07, 0.16]], WHITE, [side * 0.27, 0.14, 0], { rz: side * -45, sides: 7, ...TEAM }),
  ...[-0.09, 0, 0.09].flatMap((z) => [box(0.05, 0.17, 0.045, YELLOW, side * 0.21, 0.3, z * 1.45, { rz: side * 45 })]),
];
function landsknecht(level: number): Special {
  // From the last level the blade waves like a flame.
  const long = 0.98 + level * 0.05;
  const [x, , z] = HAND;
  const wave = level === 3 ? Array.from({ length: 7 }, (_, i) => box(0.075, long / 7 + 0.03, 0.022, BLADE, x + (i % 2 === 0 ? 0.014 : -0.014), 0.3 + (i * long) / 7, z, { rz: i % 2 === 0 ? 9 : -9 })) : [];
  const steel = level === 3 ? GOLD : STEEL;
  const feathers: readonly (readonly [number, number, string])[] = [[0.2, -8, YELLOW], [0.27, -20, CREAM], [0.14, 4, CREAM], [0.32, -34, RED], [0.08, 14, YELLOW]];
  return {
    figure: {
      skin: 'fair', bearded: true, sleeves: YELLOW, legs: level >= 2 ? MAIL : '#8a2f2a',
      head: [[
        turned([[0.33, 0], [0.47, 0.05], [0.46, 0.1], [0.3, 0.15], [0, 0.17]], '#a8302a', [0, 0.7, -0.02], { sides: 12, rz: -8 }), turned([[0.34, 0], [0.34, 0.06]], level >= 2 ? steel : BLACK, [0, 0.665, -0.01]),
        // Slashes round the brim, then a steel cap laced over the crown.
        ...(level >= 1 ? [0, 60, 120, 180, 240, 300].map((d) => box(0.06, 0.045, 0.18, level === 3 ? GOLD : YELLOW, Math.sin((d * Math.PI) / 180) * 0.36, 0.805 - Math.sin((d * Math.PI) / 180) * 0.05, -0.02 + Math.cos((d * Math.PI) / 180) * 0.36, { ry: d, rx: 16 })) : []),
        ...(level >= 2 ? [turned([[0.24, 0], [0.2, 0.07], [0.05, 0.12]], steel, [0, 0.83, -0.02], { sides: 10 })] : []),
        ...feathers.slice(0, 2 + level).map(([fx, r, c]) => feather(fx, 0.8, -0.08, 0.36, c, r, -30)),
      ]],
      body: [tunic(YELLOW, LEATHER, 0.15), [
        ...(level === 0 ? [taper(0.45, 0.37, 0.47, 0.37, 0.19, '#8a2f2a', 0, 0.23, -0.03), ...[-0.13, 0, 0.13].map((d) => box(0.04, 0.17, 0.02, YELLOW, d, 0.24, 0.155))] : [...cuirass(STEEL, steel), ...[0, -0.2].map((d) => box(0.05, 0.2, 0.02, WHITE, 0, 0.225, d === 0 ? 0.17 : -0.235, TEAM))]),
        // Skirt plates in the last two.
        ...(level >= 2 ? pair((s) => [taper(0.2, 0.06, 0.17, 0.05, 0.13, STEEL, s * 0.12, 0.08, 0.19, { rx: -18 }), box(0.2, 0.03, 0.065, steel, s * 0.12, 0.075, 0.2, { rx: -18 })]) : []),
        turned([[0.27, 0], [0.31, 0.04], [0.22, 0.09]], level >= 2 ? MAIL : CREAM, [0, 0.385, -0.02], { sides: 12 }),
      ]],
      arms: (s) => [...puffed(s), ...(level >= 2 ? [turned([[0.12, 0], [0.1, 0.06], [0.03, 0.1]], STEEL, [s * 0.2, 0.36, -0.01], { sides: 8 }), turned([[0.13, 0], [0.13, 0.025]], steel, [s * 0.2, 0.35, -0.01], { sides: 8 })] : [])],
      right: [
        ...hilt(0.38, level === 3 ? GOLD : IRON), box(0.045, 0.16, 0.045, LEATHER, x, -0.17, z), box(0.085, 0.06, 0.085, level === 3 ? GOLD : IRON, x, -0.23, z), box(0.17, 0.035, 0.05, level === 3 ? GOLD : IRON, x, 0.28, z),
        ...(level === 3 ? [box(0.07, 0.14, 0.022, BLADE, x, 0.19, z), ...wave, taper(0.075, 0.02, 0, 0.02, 0.14, BLADE, x, 0.31 + long, z)] : blade([x, 0.19, z], long, 1, 0, 0.085)),
      ],
    },
  };
}

function repeatingCrossbow(level: number): Special {
  const [x, y, z] = [HAND[0], HAND[1] + 0.02, HAND[2]];
  const metal = [BRONZE, BRONZE, IRON, STEEL, GOLD][level]!;
  const k = 1 + level * 0.05;
  const hat = level < 2 ? STRAW : level === 2 ? IRON : STEEL;
  return {
    figure: {
      skin: 'tan', sleeves: SLATE, legs: '#3f4350',
      head: [[
        turned([[0.56, 0], [0.5, 0.06], [0.26, 0.19], [0.03, 0.3]], hat, [0, 0.69, -0.01], { sides: 12 }), turned([[0.575, 0], [0.565, 0.035]], level === 0 ? '#9a8050' : metal, [0, 0.675, -0.01], { sides: 12 }),
        ...(level === 0 ? [] : [turned([[0.3, 0], [0.14, 0.09], [0.04, 0.16]], metal, [0, 0.855, -0.01], { sides: 12 })]), topTassel(level === 0 ? 0.95 : 0.98, RED), ...(level >= 3 ? neckGuard(RED, 0.12) : []),
      ]],
      body: [tunic('#b3302b', RED, 0.18), [
        ...(level === 0 ? [...crossed('#b3302b'), strap(LEATHER)] : [...lamellar([LEATHER, LEATHER, MAIL, STEEL, STEEL][level]!, level === 4 ? GOLD : '#b3302b'), ...tabard('#b3302b')]),
        // Bolts at the hip.
        box(0.13, 0.17, 0.13, LEATHER, 0.25, 0.07, 0.02, { rz: -10 }), ...[-0.03, 0.03].map((d) => box(0.03, 0.1, 0.03, CREAM, 0.27 + d, 0.23, 0.02 + d, { rz: -10 })),
      ]],
      arms: (s) => [...coatSleeve(s, '#b3302b'), ...(level >= 2 ? squareShoulder(s, PLATE[level]!, level === 4 ? GOLD : '#b3302b') : [])],
      // Built level, unlike every other weapon: the magazine and the lever sit on top.
      right: [
        box(0.07, 0.07, 0.66, WOOD, x, y, z + 0.18), box(0.1, 0.2 * k, 0.21 * k, level >= 3 ? '#7a2f22' : '#8a5a34', x, y + 0.07, z + 0.22), box(0.11, 0.03, 0.22 * k, metal, x, y + 0.13, z + 0.22), box(0.045, 0.05, 0.23, metal, x, y + 0.07 + 0.2 * k, z + 0.22),
        box(0.035, 0.035, 0.38, metal, x, y + 0.15, z + 0.06, { rx: -22 }),
        // The bow lies flat across the front, its limbs swept back to the string.
        ...pair((s) => [box(0.34 * k, 0.05, 0.055, level >= 3 ? '#7a2f22' : LEATHER, x + s * 0.16 * k, y + 0.02, z + 0.46, { ry: s * 24 }), box(0.04, 0.06, 0.06, metal, x + s * 0.31 * k, y + 0.015, z + 0.39)]), box(0.62 * k, 0.015, 0.015, CREAM, x, y + 0.06, z + 0.38),
      ],
    },
  };
}

function warriorMonk(level: number): Special {
  const gilt = level === 3 ? GOLD : level === 0 ? BLACK : BRONZE;
  const lace = level === 3 ? GOLD : CREAM;
  return {
    figure: {
      skin: 'tan', sleeves: level >= 2 ? '#33333a' : CREAM, legs: level >= 2 ? '#33333a' : CREAM,
      head: [[
        turned([[0.34, 0], [0.36, 0.12], [0.32, 0.25], [0.17, 0.33], [0, 0.35]], CREAM, [0, 0.66, -0.02]), taper(0.66, 0.08, 0.6, 0.08, 0.34, CREAM, 0, 0.36, -0.27), box(0.48, 0.13, 0.05, CREAM, 0, 0.45, 0.24), ...pair((s) => [taper(0.06, 0.34, 0.05, 0.3, 0.32, CREAM, s * 0.32, 0.4, -0.08)]),
      ], level === 0 ? [turned([[0.365, 0], [0.365, 0.05]], WHITE, [0, 0.7, -0.02], TEAM), box(0.06, 0.06, 0.03, '#7c6a52', 0, 0.7, 0.345)]
        : [turned([[0.37, 0], [0.37, 0.07]], level === 1 ? BRONZE : '#33333a', [0, 0.69, -0.02]), box(0.2, 0.12, 0.04, gilt, 0, 0.7, 0.34), ...(level === 3 ? pair((s) => [taper(0.08, 0.03, 0.02, 0.02, 0.3, GOLD, s * 0.05, 0.79, 0.34, { rz: -s * 40 })]) : [])]],
      body: [tunic(BLACK, CREAM, 0.2), [
        ...(level === 0 ? [...crossed(CREAM), strap(CREAM)] : level === 1 ? [taper(0.46, 0.38, 0.47, 0.37, 0.18, '#33333a', 0, 0.24, -0.03), strap(CREAM)] : [...lamellar('#33333a', lace), ...tabard(lace)]),
        // A string of great beads.
        ...[-60, -36, -12, 12, 36, 60].map((d) => turned([[0.02, 0], [0.04, 0.03], [0.02, 0.07]], level === 3 ? GOLD : '#8a4a2c', [Math.sin((d * Math.PI) / 180) * 0.2, 0.42 - Math.cos((d * Math.PI) / 180) * 0.13, 0.19], { sides: 6 })),
      ]],
      arms: (s) => (level >= 2 ? [...squareShoulder(s, '#33333a', lace), ...bracer(s, '#33333a')] : sleeve(s, BLACK, CREAM)),
      right: pole(1.18 + level * 0.03, box(0.11, 0.05, 0.08, gilt, HAND[0], 1.1 + level * 0.03, HAND[2]), ...(level >= 1 ? [taper(0.13, 0.13, 0.05, 0.05, 0.1, WHITE, HAND[0], 0.98 + level * 0.03, HAND[2], TEAM)] : []), ...blade([HAND[0], 1.13 + level * 0.03, HAND[2]], 0.44 + level * 0.05, 4, 10, 0.09 + level * 0.006, 0.012)),
    },
  };
}

function strelets(level: number): Special {
  const fine = level > 0;
  return {
    figure: {
      skin: 'fair', sleeves: '#7c2f2a', legs: '#6e4e33',
      head: [[beard('#5a3a22', 0.2), furBrim(DARK_FUR, 0.17), turned([[0.31, 0], [0.29, 0.2], [0.2, 0.34], [0.05, 0.4]], RED, [0, 0.79, -0.01])], fine
        ? [turned([[0.306, 0], [0.3, 0.05]], GOLD, [0, 0.9, -0.01]), box(0.12, 0.13, 0.04, GOLD, 0, 0.84, 0.3, { rx: -8 }), turned([[0.05, 0], [0.06, 0.05], [0, 0.12]], GOLD, [0, 1.17, -0.01], { sides: 6 }), feather(0.16, 0.86, 0.26, 0.34, CREAM, -10, -10)]
        : [turned([[0.05, 0], [0.03, 0.06]], FUR, [0, 1.17, -0.01], { sides: 6 })]],
      body: [tunic(fine ? GOLD : YELLOW, YELLOW, 0.22), [
        ...(fine ? [...cuirass(STEEL, GOLD, YELLOW), turned([[0.11, 0], [0.09, 0.03]], GOLD, [0, 0.34, 0.155], { rx: 90, sides: 8 })] : frogs(0.26)), collar(DARK_FUR),
        box(0.07, 0.38, 0.42, LEATHER, 0, 0.17, -0.03, { rz: -40 }), ...[0, 1, 2, 3].map((i) => turned([[0.026, 0], [0.026, 0.08], [0.012, 0.1]], fine ? GOLD : WOOD, [-0.13 + i * 0.075, 0.33 - i * 0.052, 0.2], { sides: 6 })),
        // The axe that served as a rest for the gun, slung across the back.
        ...greatAxe(1.12 + level * 0.06, 0.22 + level * 0.03).map((p) => ({ ...p, p: [p.p![0] - HAND[0] + 0.14, p.p![1] + 0.04, -0.32] as const })), ...(fine ? [box(0.1, 0.05, 0.08, GOLD, 0.14, 0.78, -0.32)] : []),
      ]],
      arms: (s) => [...coatSleeve(s, fine ? GOLD : DARK_FUR), ...(fine ? shoulder(s, STEEL) : [])],
      right: fine ? [...musket(1.22, '#8a4a2c'), ...[0.3, 0.7].map((y) => box(0.062, 0.03, 0.098, GOLD, HAND[0], HAND[1] + y, HAND[2] + 0.02)), ...bayonet(1.22)] : musket(1.15),
    },
  };
}

const STEPPE_GREY: Coat = { ...GREY, body: '#a7a29a' };
function horseArcher(level: number): Special {
  const [metal, rim] = [[LEATHER, BRONZE, STEEL, STEEL][level]!, [LEATHER, BRONZE, BRONZE, GOLD][level]!];
  const hat = level === 0
    ? [turned([[0.31, 0], [0.23, 0.14], [0.07, 0.29], [0.02, 0.36]], '#a03a2c', [0, 0.77, -0.01]), turned([[0.05, 0], [0.05, 0.07]], BRONZE, [0, 1.12, -0.01], { sides: 6 })]
    : [...spired(level === 1 ? IRON : STEEL, rim, 0.38 + level * 0.04), ...neckGuard(level === 3 ? GOLD : LEATHER, 0.07), topTassel(0.98 + level * 0.04, level === 3 ? CREAM : BLACK)];
  const [x, y, z] = [0.23, 0.02, -0.16];
  return {
    figure: {
      skin: 'tan', sleeves: '#7c6a52', legs: LEATHER,
      head: [[...hat, furBrim(level === 3 ? CREAM : DARK_FUR, 0.15), beard(BLACK, 0.1)]],
      body: [tunic('#d98a2b', '#d98a2b', 0.14), [
        ...(level === 0 ? [...crossed('#d98a2b'), collar(FUR)] : [...lamellar(metal === BRONZE ? LEATHER : metal, level === 3 ? GOLD : '#d98a2b'), ...tabard('#d98a2b')]), ...quiver(0.08, RED),
        // A second case of arrows at the hip.
        box(0.12, 0.3, 0.17, '#8a4a2c', x, y, z, { rx: -24 }), box(0.13, 0.04, 0.18, rim, x, y + 0.24, z - 0.1, { rx: -24 }), ...[-0.03, 0.03].map((d) => box(0.03, 0.14, 0.05, d < 0 ? CREAM : RED, x + d, y + 0.28, z - 0.13, { rx: -24 })),
      ]],
      arms: (s) => (level === 0 ? sleeve(s, '#7c6a52', DARK_FUR) : [...squareShoulder(s, metal === BRONZE ? LEATHER : metal, level === 3 ? GOLD : '#d98a2b'), ...bracer(s, rim)]),
      left: bow(0.62 + level * 0.03, 54, 0.07 + level * 0.004, '#a8542f', level === 3 ? GOLD : CREAM),
    },
    steed: {
      coat: level >= 2 ? STEPPE_GREY : DUN, legs: '#5a4632', boots: '#8a3a2a',
      tack: [...saddleCloth('#d98a2b', 0.66, 0.3), ...saddle(LEATHER, rim), ...(level >= 2 ? chestPlate(level === 3 ? STEEL : LEATHER, rim) : [])],
      bridle: [...bridle(LEATHER, rim), ...(level >= 2 ? facePlate(level === 3 ? STEEL : LEATHER, rim) : []), ...(level === 3 ? [...neckPlates(STEEL, '#d98a2b'), ...horsePlume()] : [])],
    },
  };
}

/** A heavy lance, its shaft striped in the side's colour, with a steel guard for the hand and a square banner. */
function jousting(level: number): Part[] {
  const [x, y, z] = HAND;
  const rim = level === 2 ? GOLD : STEEL;
  return [
    taper(0.1, 0.1, 0.095, 0.095, 0.4, CREAM, x, y - 0.35, z), turned([[0.045, 0], [0.16, 0.12], [0.15, 0.15], [0.05, 0.17]], rim, [x, y + 0.03, z], { sides: 8 }),
    ...Array.from({ length: 6 }, (_, i) => { const w = 0.095 - i * 0.009; return taper(w, w, w - 0.009, w - 0.009, 0.245, i % 2 === 0 ? WHITE : CREAM, x, y + 0.18 + i * 0.24, z, i % 2 === 0 ? TEAM : {}); }),
    taper(0.09, 0.09, 0.05, 0.05, 0.07, rim, x, y + 1.62, z), taper(0.09, 0.04, 0, 0.03, 0.2, BLADE, x, y + 1.68, z),
    box(0.022, 0.26, 0.3, WHITE, x, y + 1.3, z - 0.19, TEAM), box(0.026, 0.2, 0.05, GOLD, x, y + 1.33, z - 0.19), box(0.026, 0.05, 0.18, GOLD, x, y + 1.43, z - 0.19),
  ];
}
/** Gold lilies on the horse's cloth. */
const lilies = (): Part[] => pair((s) => [[-0.42, 0.6], [-0.42, 0.44], [0.34, 0.55]].flatMap(([z, y]) => [taper(0.02, 0.05, 0.02, 0.13, 0.12, GOLD, s * (0.41 - y! * 0.155), y!, z!, { rz: s * 11 }), box(0.022, 0.03, 0.12, GOLD, s * (0.415 - y! * 0.155), y!, z!, { rz: s * 11 })]));
function gendarme(level: number): Special {
  const rim = level === 2 ? GOLD : STEEL;
  const helm = level === 0 ? [...bascinet(BRONZE), ...plume(LILY_BLUE, 1.02)] : level === 1 ? [...greatHelm(), ...plume(CREAM, 0.92)] : [...greatHelm(), turned([[0.35, 0], [0.35, 0.07]], GOLD, [0, 0.8, 0]), ...points([-40, 0, 40, 140, 180, 220], 0.05, 0.12, 0.15, 0.85), ...pair((s) => plume(CREAM, 0.9).map((p) => ({ ...p, p: [s * 0.11, p.p![1], p.p![2]] as const, rz: -s * 14 })))];
  return {
    figure: {
      skin: 'fair', sleeves: level === 0 ? MAIL : STEEL, legs: MAIL,
      head: [helm, plumeOf(level === 0 ? 1.04 : 0.96, GOLD)],
      body: [tunic(GOLD, LEATHER, 0.13), [...cuirass(level === 0 ? MAIL : STEEL, rim), ...tabard(GOLD), ...halfCape(GOLD, GOLD)]],
      arms: (s) => [...shoulder(s, level === 0 ? MAIL : STEEL, level === 0 ? BRONZE : GOLD), ...bracer(s, level === 0 ? MAIL : STEEL)],
      right: jousting(level),
    },
    steed: {
      coat: { body: '#e6dfd0', mane: '#c9bca2', socks: '#cfc5b2' }, legs: STEEL, boots: level === 0 ? IRON : STEEL,
      tack: [...caparison(GOLD), ...lilies(), ...saddle('#7c2f2a', GOLD), ...(level >= 1 ? chestPlate(STEEL, GOLD) : [])],
      bridle: [...bridle('#7c2f2a', GOLD), ...(level === 0 ? crinet(GOLD) : neckPlates(STEEL, level === 2 ? GOLD : MAIL)), ...facePlate(level === 0 ? MAIL : STEEL, GOLD), ...(level === 2 ? horsePlume() : [])],
    },
  };
}

const MAKE: Readonly<Record<string, (level: number) => Special>> = {
  longbowman, janissary, landsknecht, repeating_crossbow: repeatingCrossbow, warrior_monk: warriorMonk, strelets, horse_archer: horseArcher, gendarme,
};
/** Every level of the kind a special unit replaces is its own too. */
export const SPECIALS: readonly Recipe[] = NATIONS.flatMap(({ special }) => (special ? Array.from({ length: UNIT_UPGRADES[special.replaces]!.length + 1 }, (_, level) => {
  const id = `${special.id}@${level}`;
  const { figure: f, steed } = MAKE[special.id]!(level);
  return [...figure(id, f, steed !== undefined), ...(steed ? horse(id, steed) : [])];
}).flat() : []));
