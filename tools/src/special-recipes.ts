/**
 * Nations' special units (decision 0083) in the ages before the last,
 * 'unit:<special id>@<age>', and the pieces of their levels (decision 0086,
 * army-gear.ts). Each keeps the outline that tells it from afar in every age:
 * the wide hat and tall bow of the Longbowman, the tall folded white hat of the
 * Janissary, the bow in the saddle of the Horse Archer, the plume and striped
 * lance of the Gendarme, the puffed sleeves, feathered beret and long sword of
 * the Landsknecht, the wide hat and boxed crossbow of the Repeating Crossbow,
 * the white hood and curved glaive of the Warrior Monk, the fur-edged tall hat
 * and crescent axe of the Strelets. Their last forms, of the Age of Discovery,
 * are in discovery-army-recipes.ts.
 */
import { both, cape, capelet, chestBand, forelock, gilding, goldRim, pauldron, soldierLevels, wreath, type Gear, type Maker, type Side } from './army-gear.js';
import type { Part } from './asset-recipes.js';
import { DUN, GREY, caparison, chestPlate, crinet, facePlate, horsePlume, neckPlates } from './cavalry-recipes.js';
import {
  BLACK, BLADE, BRONZE, CREAM, DARK_FUR, FUR, GOLD, HAND, IRON, LEATHER, RED, STEEL, TEAM, WHITE, WOOD,
  beard, blade, box, chestCross, cuirass, feather, frogs, greatAxe, greatHelm, hilt, lamellar, neckGuard, pair, plume, points, pole, sleeve, spired, taper, turned,
} from './hero-recipes.js';
import { bridle, saddle, saddleCloth, type Coat } from './horse-recipes.js';
import { EDGE, MAIL, METAL, bascinet, bayonet, bracer, coatSleeve, mantle, plumeOf, strap, tabard, topTassel } from './infantry-recipes.js';
import { bow, musket, quiver } from './soldier-recipes.js';
import { collar, crossed, furBrim, hood, moustache, sash, tunic } from './worker-recipes.js';

const GREEN = '#4f6b3a';
const YELLOW = '#e3c04a';
const STRAW = '#cdb27a';
const SLATE = '#3f4e63';
const LINEN = '#d8cdb4';
const LILY_BLUE = '#2f4f9e';
const [X, Y, Z] = HAND;

/** Gold bands on a long gun, and the blade at its muzzle. */
const fineGun = (h: number): Part[] => [...[0.3, 0.72].map((y) => box(0.064, 0.03, 0.1, GOLD, X, Y + y, Z + 0.02)), ...bayonet(h)];

/* ------------------------------------------------------------------ England */

/** A white panel front and back over the tunic, the red cross on its breast; `out` further from the body, over armour. */
const crossCoat = (out = 0): Part[] => [...[0.165 + out, -0.232 - out].map((z) => box(0.36, 0.215, 0.02, CREAM, 0, 0.222, z)), ...chestCross(RED).map((p) => ({ ...p, p: [p.p![0], p.p![1] - 0.005, 0.18 + out] as const }))];
const longbowman: Maker = (n, age) => {
  const late = age === 3;
  const ironHat = [
    turned(late ? [[0.47, 0], [0.47, 0.025], [0.33, 0.07], [0.31, 0.2], [0.17, 0.31], [0.03, 0.33]] : [[0.45, 0], [0.45, 0.025], [0.33, 0.07], [0.3, 0.16], [0.18, 0.25], [0.03, 0.28]], late ? STEEL : '#6f665a', [0, 0.67, -0.01], { sides: 12 }),
    turned([[late ? 0.485 : 0.465, 0], [late ? 0.485 : 0.465, 0.03]], late ? '#8b939b' : LEATHER, [0, 0.66, -0.01], { sides: 12 }), turned([[0.335, 0], [0.325, 0.05]], WHITE, [0, 0.735, -0.01], { sides: 12, ...TEAM }),
  ];
  const metal = METAL[age]!;
  const levels: Gear[] = [
    { head: [turned([[late ? 0.492 : 0.472, 0], [late ? 0.492 : 0.472, 0.036]], BRONZE, [0, 0.657, -0.01], { sides: 12 }), turned([[0.347, 0], [0.337, 0.022]], BRONZE, [0, 0.727, -0.01], { sides: 12 })], body: [taper(0.49, 0.41, 0.48, 0.385, 0.2, late ? STEEL : LEATHER, 0, 0.225, -0.03), ...crossCoat(0.022), mantle(MAIL)] },
    { head: [feather(0.28, 0.76, -0.06, 0.38, CREAM, -16, -30), feather(0.31, 0.76, -0.1, 0.3, RED, -30, -36)], arms: (s) => [...bracer(s, metal), ...(s === 1 ? pauldron(n, s, STEEL, EDGE[age]!) : [])], body: [box(0.175, 0.05, 0.145, EDGE[age]!, -0.16, 0.44, -0.3, { rz: 40 })], left: [-1, 1].map((k) => box(0.115, 0.05, 0.095, EDGE[age]!, -X, Y - 0.025 + k * 0.1, Z)) },
    capelet(n.trim),
    { ...gilding(n, [turned([[0.5, 0], [0.5, 0.044]], GOLD, [0, 0.653, -0.01], { sides: 12 }), turned([[0.2, 0], [0.11, 0.05], [0.03, 0.11]], GOLD, [0, 0.96, -0.01], { sides: 12 }), feather(0.24, 0.78, -0.02, 0.42, GOLD, -6, -26)]), arms: () => [] },
  ];
  return {
    figure: {
      skin: 'fair', sleeves: LINEN, legs: '#5d6b3c', head: [[...ironHat, ...(late ? neckGuard(MAIL) : hood(GREEN).slice(2, 5))]],
      body: [tunic(CREAM, LEATHER, late ? 0.18 : 0.13), [...crossCoat(), late ? turned([[0.26, 0], [0.31, 0.035], [0.22, 0.085]], CREAM, [0, 0.385, -0.02], { sides: 12 }) : mantle(GREEN), ...quiver(0.06, RED)]],
      arms: (s) => (late ? coatSleeve(s, CREAM) : bracer(s, LEATHER)), left: bow(late ? 1.08 : 1, 44, late ? 0.072 : 0.064, '#b98444', late ? BRONZE : CREAM),
    },
    gear: soldierLevels('archer', age, levels),
  };
};

/* ------------------------------------------------------------------ Türkiye */

const janissary: Maker = (n, age) => ({
  figure: {
    skin: 'fair', sleeves: LINEN, legs: RED,
    head: [[
      ...moustache(BLACK), turned([[0.35, 0], [0.35, 0.1]], GOLD, [0, 0.66, -0.01]), turned([[0.325, 0], [0.31, 0.2], [0.28, 0.42], [0.2, 0.48]], CREAM, [0, 0.74, -0.01]),
      // The fold hanging down the back.
      taper(0.5, 0.09, 0.44, 0.15, 0.64, CREAM, 0, 0.52, -0.36, { rx: 9 }), taper(0.52, 0.1, 0.5, 0.1, 0.05, WHITE, 0, 0.52, -0.362, { rx: 9, ...TEAM }), box(0.07, 0.1, 0.05, BRONZE, 0, 0.74, 0.33),
    ]],
    body: [tunic(GOLD, RED, 0.2), [
      ...sash(RED), ...frogs(0.24),
      // A curved blade through the sash, and the powder horn.
      ...blade([0.2, 0.1, 0.17], 0.28, 3, -9, 0.045).map((p) => ({ ...p, rx: 0 })), box(0.05, 0.1, 0.05, CREAM, 0.19, 0.02, 0.175), turned([[0.02, 0], [0.05, 0.08], [0.045, 0.16]], '#c9b48a', [-0.23, 0.05, 0.12], { rz: 24, sides: 6 }),
    ]],
    arms: (s) => coatSleeve(s, GOLD), right: musket(1.28, '#8a4a2c'),
  },
  gear: soldierLevels('musketeer', age, [{
    head: [box(0.1, 0.16, 0.05, GOLD, 0, 0.72, 0.34), feather(0, 0.84, 0.35, 0.42, WHITE, 0, -8), feather(0.05, 0.82, 0.34, 0.3, GOLD, -16, -8), feather(-0.05, 0.82, 0.34, 0.3, GOLD, 16, -8), turned([[0.335, 0], [0.33, 0.04]], RED, [0, 0.79, -0.01])],
    body: [turned([[0.15, 0], [0.13, 0.035]], STEEL, [0, 0.33, 0.158], { rx: 90, sides: 10 }), turned([[0.17, 0], [0.17, 0.02]], GOLD, [0, 0.33, 0.156], { rx: 90, sides: 10 }), ...cuirass(STEEL, GOLD).slice(0, 1)],
    arms: (s) => pauldron(n, s, STEEL, GOLD), right: fineGun(1.28),
  }]),
});

/* ------------------------------------------------------------------ Germany */

/** A sleeve puffed out in the side's colour and slashed in yellow. */
const puffed = (side: Side): Part[] => [
  turned([[0.09, 0], [0.16, 0.06], [0.16, 0.14], [0.09, 0.2]], WHITE, [side * 0.17, 0.25, 0], { rz: side * -45, sides: 7, ...TEAM }), turned([[0.08, 0], [0.13, 0.05], [0.12, 0.12], [0.07, 0.16]], WHITE, [side * 0.27, 0.14, 0], { rz: side * -45, sides: 7, ...TEAM }),
  ...[-0.09, 0, 0.09].flatMap((z) => [box(0.05, 0.17, 0.045, YELLOW, side * 0.21, 0.3, z * 1.45, { rz: side * 45 })]),
];
const landsknecht: Maker = (n, age) => ({
  figure: {
    skin: 'fair', bearded: true, sleeves: YELLOW, legs: '#8a2f2a',
    head: [[
      turned([[0.33, 0], [0.47, 0.05], [0.46, 0.1], [0.3, 0.15], [0, 0.17]], '#a8302a', [0, 0.7, -0.02], { sides: 12, rz: -8 }), turned([[0.34, 0], [0.34, 0.06]], BLACK, [0, 0.665, -0.01]),
      feather(0.2, 0.8, -0.08, 0.36, YELLOW, -8, -30), feather(0.27, 0.8, -0.08, 0.36, CREAM, -20, -30),
    ]],
    body: [tunic(YELLOW, LEATHER, 0.15), [taper(0.45, 0.37, 0.47, 0.37, 0.19, '#8a2f2a', 0, 0.23, -0.03), ...[-0.13, 0, 0.13].map((d) => box(0.04, 0.17, 0.02, YELLOW, d, 0.24, 0.155)), turned([[0.27, 0], [0.31, 0.04], [0.22, 0.09]], CREAM, [0, 0.385, -0.02], { sides: 12 })]],
    arms: puffed,
    right: [...hilt(0.38, IRON), box(0.045, 0.16, 0.045, LEATHER, X, -0.17, Z), box(0.085, 0.06, 0.085, IRON, X, -0.23, Z), box(0.17, 0.035, 0.05, IRON, X, 0.28, Z), ...blade([X, 0.19, Z], 1.08, 1, 0, 0.09)],
  },
  gear: soldierLevels('swordsman', age, [
    // Slashes round the brim.
    { head: [0, 60, 120, 180, 240, 300].map((d) => box(0.07, 0.045, 0.2, YELLOW, Math.sin((d * Math.PI) / 180) * 0.35, 0.808 - Math.sin((d * Math.PI) / 180) * 0.05, -0.02 + Math.cos((d * Math.PI) / 180) * 0.35, { ry: d, rx: 16 })), body: [...cuirass(STEEL, '#8b939b'), ...[0.17, -0.235].map((z) => box(0.05, 0.2, 0.02, WHITE, 0, 0.225, z, TEAM))] },
    // Skirt plates, mail at the throat and caps of steel over the puffs.
    {
      body: [...pair((s) => [taper(0.2, 0.06, 0.17, 0.05, 0.13, STEEL, s * 0.12, 0.08, 0.19, { rx: -18 }), box(0.2, 0.03, 0.065, '#8b939b', s * 0.12, 0.075, 0.2, { rx: -18 })]), turned([[0.28, 0], [0.32, 0.04], [0.23, 0.095]], MAIL, [0, 0.383, -0.02], { sides: 12 })],
      arms: (s) => [turned([[0.12, 0], [0.1, 0.06], [0.03, 0.1]], STEEL, [s * 0.2, 0.36, -0.01], { sides: 8 }), turned([[0.13, 0], [0.13, 0.025]], '#8b939b', [s * 0.2, 0.35, -0.01], { sides: 8 })],
      head: [turned([[0.24, 0], [0.2, 0.07], [0.05, 0.12]], STEEL, [0, 0.83, -0.02], { sides: 10 })],
    },
    { ...cape(n, age), head: [feather(0.14, 0.8, -0.08, 0.36, CREAM, 4, -30), feather(0.32, 0.8, -0.08, 0.36, RED, -34, -30)] },
  ]),
});

/* -------------------------------------------------------------------- China */

const repeatingCrossbow: Maker = (n, age) => {
  const [x, y, z] = [X, Y + 0.02, Z];
  const metal = ['', BRONZE, IRON, STEEL][age]!;
  const hat = ['', STRAW, '#3f4046', STEEL][age]!;
  const k = 0.95 + age * 0.05;
  const [chest_, lace] = [[LEATHER, LEATHER, MAIL, STEEL][age]!, '#b3302b'];
  return {
    figure: {
      skin: 'tan', sleeves: SLATE, legs: '#3f4350',
      head: [[
        turned([[0.56, 0], [0.5, 0.06], [0.26, 0.19], [0.03, 0.3]], hat, [0, 0.69, -0.01], { sides: 12 }), turned([[0.575, 0], [0.565, 0.035]], age === 1 ? '#9a8050' : metal, [0, 0.675, -0.01], { sides: 12 }),
        ...(age > 1 ? [turned([[0.3, 0], [0.14, 0.09], [0.04, 0.16]], metal, [0, 0.855, -0.01], { sides: 12 })] : []), topTassel(age === 1 ? 0.95 : 0.98, RED), ...(age === 3 ? neckGuard(RED, 0.12) : []),
      ]],
      body: [tunic('#b3302b', RED, 0.18), [
        ...crossed('#b3302b'), ...(age > 1 ? sash(RED) : [strap(LEATHER)]), ...(age === 3 ? [collar('#b3302b')] : []),
        // Bolts at the hip.
        box(0.13, 0.17, 0.13, LEATHER, 0.25, 0.07, 0.02, { rz: -10 }), ...[-0.03, 0.03].map((d) => box(0.03, 0.1, 0.03, CREAM, 0.27 + d, 0.23, 0.02 + d, { rz: -10 })),
      ]],
      arms: (s) => coatSleeve(s, '#b3302b'),
      // Built level, unlike every other weapon: the magazine and the lever sit on top.
      right: [
        box(0.07, 0.07, 0.66, WOOD, x, y, z + 0.18), box(0.1, 0.2 * k, 0.21 * k, age === 3 ? '#7a2f22' : '#8a5a34', x, y + 0.07, z + 0.22), box(0.11, 0.03, 0.22 * k, metal, x, y + 0.13, z + 0.22), box(0.045, 0.05, 0.23, metal, x, y + 0.07 + 0.2 * k, z + 0.22),
        box(0.035, 0.035, 0.38, metal, x, y + 0.15, z + 0.06, { rx: -22 }),
        // The bow lies flat across the front, its limbs swept back to the string.
        ...pair((s) => [box(0.34 * k, 0.05, 0.055, age === 3 ? '#7a2f22' : LEATHER, x + s * 0.16 * k, y + 0.02, z + 0.46, { ry: s * 24 }), box(0.04, 0.06, 0.06, metal, x + s * 0.31 * k, y + 0.015, z + 0.39)]), box(0.62 * k, 0.015, 0.015, CREAM, x, y + 0.06, z + 0.38),
      ],
    },
    gear: soldierLevels('archer', age, [
      { head: [turned([[0.582, 0], [0.572, 0.042]], age === 2 ? BRONZE : metal === STEEL ? '#8b2f2a' : metal, [0, 0.671, -0.01], { sides: 12 })], body: [...lamellar(chest_, lace), ...tabard(lace)] },
      // The side's colour round the hat, for from above there is little else to see of the man.
      { head: [turned([[0.435, 0], [0.36, 0.041]], WHITE, [0, 0.796, -0.01], { sides: 12, open: true, ...TEAM }), turned([[0.45, 0], [0.435, 0.009]], CREAM, [0, 0.787, -0.01], { sides: 12, open: true }), turned([[0.36, 0], [0.34, 0.011]], CREAM, [0, 0.837, -0.01], { sides: 12, open: true })], arms: (s) => pauldron(n, s, chest_, lace), right: [box(0.115, 0.025, 0.225 * k, metal, x, y + 0.2, z + 0.22), ...[-0.1, 0.42].map((d) => box(0.085, 0.085, 0.05, metal, x, y - 0.007, z + d))] },
      capelet(n.trim),
      gilding(n, [turned([[0.585, 0], [0.575, 0.045]], GOLD, [0, 0.67, -0.01], { sides: 12 }), turned([[0.31, 0], [0.15, 0.09], [0.05, 0.16]], GOLD, [0, 0.862, -0.01], { sides: 12 })]),
    ]),
  };
};

/* -------------------------------------------------------------------- Japan */

const warriorMonk: Maker = (n, age) => {
  const late = age === 3;
  const top = late ? 0.07 : 0;
  return {
    figure: {
      skin: 'tan', sleeves: late ? '#33333a' : CREAM, legs: late ? '#33333a' : CREAM,
      head: [[
        turned([[0.34, 0], [0.36, 0.12], [0.32, 0.25], [0.17, 0.33], [0, 0.35]], CREAM, [0, 0.66, -0.02]), taper(0.66, 0.08, 0.6, 0.08, 0.34, CREAM, 0, 0.36, -0.27), box(0.48, 0.13, 0.05, CREAM, 0, 0.45, 0.24), ...pair((s) => [taper(0.06, 0.34, 0.05, 0.3, 0.32, CREAM, s * 0.32, 0.4, -0.08)]),
      ], late ? [turned([[0.37, 0], [0.37, 0.06]], '#33333a', [0, 0.69, -0.02]), turned([[0.35, 0], [0.33, 0.045]], WHITE, [0, 0.77, -0.02], TEAM)] : [turned([[0.365, 0], [0.365, 0.05]], WHITE, [0, 0.7, -0.02], TEAM), box(0.06, 0.06, 0.03, '#7c6a52', 0, 0.7, 0.345)]],
      body: [tunic(BLACK, CREAM, 0.2), [
        ...(late ? [taper(0.46, 0.38, 0.47, 0.37, 0.18, '#33333a', 0, 0.24, -0.03), box(0.13, 0.36, 0.41, '#c9963a', 0, 0.17, -0.03, { rz: 38 })] : [...crossed(CREAM), strap(CREAM)]),
        // A string of great beads.
        ...[-60, -36, -12, 12, 36, 60].map((d) => turned([[0.02, 0], [0.04, 0.03], [0.02, 0.07]], '#8a4a2c', [Math.sin((d * Math.PI) / 180) * 0.2, 0.42 - Math.cos((d * Math.PI) / 180) * 0.13, 0.19], { sides: 6 })),
      ]],
      arms: (s) => sleeve(s, BLACK, CREAM),
      right: pole(1.18 + top, box(0.11, 0.05, 0.08, late ? BRONZE : BLACK, X, 1.1 + top, Z), ...(late ? [taper(0.13, 0.13, 0.05, 0.05, 0.1, WHITE, X, 0.98 + top, Z, TEAM)] : []), ...blade([X, 1.13 + top, Z], late ? 0.54 : 0.44, 4, 10, late ? 0.1 : 0.09, 0.013)),
    },
    gear: soldierLevels('swordsman', age, [
      { body: [...lamellar('#33333a', late ? '#7c2f2a' : CREAM), ...tabard(CREAM)], right: [taper(0.21, 0.21, 0.07, 0.07, 0.17, WHITE, X, 0.93 + top, Z, TEAM), box(0.12, 0.06, 0.09, BRONZE, X, 1.095 + top, Z), box(0.075, 0.04, 0.075, BRONZE, X, 0.6, Z)] },
      { arms: (s) => [...pauldron(n, s, '#33333a', late ? '#7c2f2a' : CREAM), ...bracer(s, '#33333a')], head: [box(0.24, 0.12, 0.04, BRONZE, 0, 0.7, 0.35), turned([[0.378, 0], [0.378, 0.03]], BRONZE, [0, 0.685, -0.02])] },
      cape(n, age),
    ]),
  };
};

/* ------------------------------------------------------------------- Russia */

const strelets: Maker = (n, age) => ({
  figure: {
    skin: 'fair', sleeves: '#7c2f2a', legs: '#6e4e33',
    head: [[beard('#5a3a22', 0.2), furBrim(DARK_FUR, 0.17), turned([[0.31, 0], [0.29, 0.2], [0.2, 0.34], [0.05, 0.4]], RED, [0, 0.79, -0.01]), turned([[0.05, 0], [0.03, 0.06]], FUR, [0, 1.17, -0.01], { sides: 6 })]],
    body: [tunic(YELLOW, YELLOW, 0.22), [
      ...frogs(0.26), collar(DARK_FUR), box(0.07, 0.38, 0.42, LEATHER, 0, 0.17, -0.03, { rz: -40 }), ...[0, 1, 2, 3].map((i) => turned([[0.026, 0], [0.026, 0.08], [0.012, 0.1]], WOOD, [-0.13 + i * 0.075, 0.33 - i * 0.052, 0.2], { sides: 6 })),
      // The axe that served as a rest for the gun, slung across the back.
      ...greatAxe(1.14, 0.23).map((p) => ({ ...p, p: [p.p![0] - X + 0.14, p.p![1] + 0.04, -0.32] as const })),
    ]],
    arms: (s) => coatSleeve(s, DARK_FUR), right: musket(1.18, '#8a4a2c'),
  },
  gear: soldierLevels('musketeer', age, [{
    head: [turned([[0.306, 0], [0.3, 0.05]], GOLD, [0, 0.9, -0.01]), box(0.12, 0.13, 0.04, GOLD, 0, 0.84, 0.3, { rx: -8 }), turned([[0.055, 0], [0.065, 0.05], [0, 0.12]], GOLD, [0, 1.17, -0.01], { sides: 6 }), feather(0.16, 0.86, 0.26, 0.34, CREAM, -10, -10)],
    body: [...cuirass(STEEL, GOLD, YELLOW), turned([[0.11, 0], [0.09, 0.03]], GOLD, [0, 0.34, 0.162], { rx: 90, sides: 8 }), box(0.1, 0.05, 0.08, GOLD, 0.14, 0.78, -0.32)],
    arms: (s) => pauldron(n, s, STEEL, GOLD), right: fineGun(1.18),
  }]),
});

/* ----------------------------------------------------------------- Mongolia */

const STEPPE_GREY: Coat = { ...GREY, body: '#a7a29a' };
const horseArcher: Maker = (n, age) => {
  const [metal, edge] = [[LEATHER, LEATHER, MAIL, STEEL][age]!, EDGE[age]!];
  const hat = age === 1
    ? [turned([[0.31, 0], [0.23, 0.14], [0.07, 0.29], [0.02, 0.36]], '#a03a2c', [0, 0.77, -0.01]), turned([[0.05, 0], [0.05, 0.07]], BRONZE, [0, 1.12, -0.01], { sides: 6 })]
    : [...spired(age === 2 ? IRON : STEEL, edge, 0.36 + age * 0.03), ...neckGuard(age === 2 ? LEATHER : MAIL, 0.07), topTassel(0.95 + age * 0.03, BLACK)];
  const [x, y, z] = [0.23, 0.02, -0.16];
  return {
    figure: {
      skin: 'tan', sleeves: '#7c6a52', legs: LEATHER, head: [[...hat, furBrim(age === 3 ? '#9a5a2f' : DARK_FUR, 0.15), beard(BLACK, 0.1)]],
      body: [tunic('#d98a2b', '#d98a2b', 0.14), [
        ...crossed('#d98a2b'), collar(FUR), ...quiver(0.08, RED),
        // A second case of arrows at the hip.
        box(0.12, 0.3, 0.17, '#8a4a2c', x, y, z, { rx: -24 }), box(0.13, 0.04, 0.18, edge, x, y + 0.24, z - 0.1, { rx: -24 }), ...[-0.03, 0.03].map((d) => box(0.03, 0.14, 0.05, d < 0 ? CREAM : RED, x + d, y + 0.28, z - 0.13, { rx: -24 })),
      ]],
      arms: (s) => sleeve(s, '#7c6a52', DARK_FUR), left: bow(0.59 + age * 0.03, 54, 0.066 + age * 0.004, '#a8542f', CREAM),
    },
    steed: { coat: age === 3 ? STEPPE_GREY : DUN, legs: '#5a4632', boots: '#8a3a2a', tack: [...saddleCloth('#d98a2b', 0.66, 0.3), ...saddle(LEATHER, edge)], bridle: bridle(LEATHER, edge) },
    gear: soldierLevels('light_cavalry', age, [
      { body: [...lamellar(metal, '#d98a2b'), ...tabard('#d98a2b')], arms: (s) => pauldron(n, s, metal, '#d98a2b') },
      { head: wreath(n, 'mongolia', 2), arms: (s) => bracer(s, edge), tack: chestBand(metal, edge) },
      both(capelet(n.trim), { bridle: [...facePlate(metal, edge), ...forelock()] }),
    ]),
  };
};

/* ------------------------------------------------------------------- France */

/** A heavy lance, its shaft striped in the side's colour, with a steel guard for the hand and a square banner. */
function jousting(): Part[] {
  return [
    taper(0.1, 0.1, 0.095, 0.095, 0.4, CREAM, X, Y - 0.35, Z), turned([[0.045, 0], [0.16, 0.12], [0.15, 0.15], [0.05, 0.17]], STEEL, [X, Y + 0.03, Z], { sides: 8 }),
    ...Array.from({ length: 6 }, (_, i) => { const w = 0.095 - i * 0.009; return taper(w, w, w - 0.009, w - 0.009, 0.245, i % 2 === 0 ? WHITE : CREAM, X, Y + 0.18 + i * 0.24, Z, i % 2 === 0 ? TEAM : {}); }),
    taper(0.09, 0.09, 0.05, 0.05, 0.07, STEEL, X, Y + 1.62, Z), taper(0.09, 0.04, 0, 0.03, 0.2, BLADE, X, Y + 1.68, Z),
    box(0.022, 0.26, 0.3, WHITE, X, Y + 1.3, Z - 0.19, TEAM), box(0.026, 0.2, 0.05, GOLD, X, Y + 1.33, Z - 0.19), box(0.026, 0.05, 0.18, GOLD, X, Y + 1.43, Z - 0.19),
  ];
}
/** Gold lilies on the horse's cloth. */
const lilies = (): Part[] => pair((s) => [[-0.42, 0.6], [-0.42, 0.44], [0.34, 0.55]].flatMap(([z, y]) => [taper(0.02, 0.05, 0.02, 0.13, 0.12, GOLD, s * (0.41 - y! * 0.155), y!, z!, { rz: s * 11 }), box(0.022, 0.03, 0.12, GOLD, s * (0.415 - y! * 0.155), y!, z!, { rz: s * 11 })]));
const gendarme: Maker = (n, age) => {
  const late = age === 3;
  const [metal, edge] = late ? [STEEL, GOLD] : [MAIL, BRONZE];
  const crown = late ? [turned([[0.35, 0], [0.35, 0.07]], GOLD, [0, 0.8, 0]), ...points([-40, 0, 40, 140, 180, 220], 0.05, 0.12, 0.15, 0.85)] : [goldRim(0.36, 0.655)];
  return {
    figure: {
      skin: 'fair', sleeves: metal, legs: MAIL, head: [late ? [...greatHelm(), ...plume(CREAM, 0.92)] : [...bascinet(BRONZE), ...plume(LILY_BLUE, 1.02)], plumeOf(late ? 0.96 : 1.04, GOLD)],
      body: [tunic(GOLD, LEATHER, 0.13), [...cuirass(metal, STEEL), ...tabard(GOLD), ...cape(n, age, true).body!]], arms: (s) => [...pauldron(n, s, metal, edge), ...bracer(s, metal)], right: jousting(),
    },
    steed: {
      coat: { body: '#e6dfd0', mane: '#c9bca2', socks: '#cfc5b2' }, legs: STEEL, boots: late ? STEEL : IRON,
      tack: [...caparison(GOLD), ...lilies(), ...saddle('#7c2f2a', GOLD)], bridle: [...bridle('#7c2f2a', GOLD), ...crinet(GOLD), ...facePlate(metal, GOLD)],
    },
    gear: soldierLevels('heavy_cavalry', age, [
      { tack: chestPlate(STEEL, GOLD), bridle: neckPlates(STEEL, MAIL) },
      both(gilding(n, [...crown, ...pair((s) => plume(CREAM, 0.9).map((p) => ({ ...p, p: [s * 0.11, p.p![1], p.p![2]] as const, rz: -s * 14 })))]), { bridle: horsePlume(), right: [turned([[0.05, 0], [0.17, 0.12], [0.16, 0.15]], GOLD, [X, Y + 0.025, Z], { sides: 8 })] }),
    ]),
  };
};

/** The makers by the special unit's id, for the ages before the last. */
export const SPECIALS: Readonly<Record<string, Maker>> = {
  longbowman, janissary, landsknecht, repeating_crossbow: repeatingCrossbow, warrior_monk: warriorMonk, strelets, horse_archer: horseArcher, gendarme,
};
