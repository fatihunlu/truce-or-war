/**
 * Temples (decision 0084): one look per religion and level,
 * 'temple:<religion>@<level>' with level 0 as built and 1-4 for the levels of
 * its works, and a plain 'building:temple' for where the religion is not
 * known. Every temple keeps to its 3 x 3 footprint and grows grander with each
 * level. They are drawn as architecture only: no holy person and no holy sign
 * is pictured, and every religion is drawn with the same care. The side's
 * colour runs as a carpet to the door.
 */
import type { Part, Recipe } from './asset-recipes.js';
import { GLASS, GREY, GREY_DARK, MARBLE, MARBLE_DARK, TRIM, archWindow, pointedWindow } from './civic-parts.js';
import {
  BLACKWOOD, COURT, GOLD, LACQUER, LEAD, LOG, LOG_DARK, SLATE, STONE, THATCH_DARK, TILE_GOLD, TILE_GREEN, TILE_GREY, TURQUOISE, VERMILION, WHITEWASH,
  box, door, gable, onion, pair, posts, sweep, taper, turned, dome,
} from './hero-hall-recipes.js';

const SANDSTONE = '#cdb796';
const LIMESTONE = '#d8cfbe';
const OCHRE = '#c98c3a';
const MAROON = '#8a2e2a';
const CYPRESS = '#6a4a35';
const PLANK = '#9c7a52';

/** The temple's ground: an edged pavement and the side's carpet to the door. */
function ground(paving: string, edge: string, carpet = 1.1): Part[] {
  return [
    box(2.9, 0.07, 2.9, edge, 0, 0, 0), box(2.74, COURT, 2.74, paving, 0, 0, 0),
    box(0.5, 0.02, carpet, GOLD, 0, COURT - 0.004, 1.35 - carpet / 2), box(0.4, 0.03, carpet - 0.02, '#ffffff', 0, COURT - 0.004, 1.35 - carpet / 2, { team: true }),
  ];
}

/* --------------------------------------------------------- Western churches */

/** A nave whose gable faces the camera: walls, roof, and its front at z + d/2. */
function nave(w: number, h: number, d: number, z: number, wall: string, roof: string, pitch = 0.55): Part[] {
  return [box(w, h, d, wall, 0, COURT, z), gable(d + 0.12, pitch, w + 0.16, roof, 0, COURT + h - 0.03, z, { ry: 90 }), gable(d + 0.14, pitch * 0.86, w * 0.92, wall, 0, COURT + h - 0.04, z, { ry: 90 })];
}
/** A square tower with a pointed spire and a gilt finial. */
function steeple(x: number, z: number, w: number, h: number, wall: string, roof: string, spire = 0.7): Part[] {
  return [
    box(w, h, w, wall, x, COURT, z), box(w + 0.05, 0.05, w + 0.05, TRIM, x, COURT + h - 0.05, z),
    taper(w + 0.04, w + 0.04, 0.02, 0.02, spire, roof, x, COURT + h, z), turned([[0.025, 0], [0.04, 0.04], [0.012, 0.12]], GOLD, x, COURT + h + spire - 0.02, z, { sides: 6 }),
    ...pointedWindow(x, COURT + h * 0.62, z + w / 2, 0.1, 0.24, GLASS),
  ];
}
/** A sloping buttress against a wall at x, leaning outward to `side`. */
const buttress = (x: number, z: number, h: number, side: -1 | 1, color: string): Part => taper(0.12, 0.16, 0.08, 0.1, h, color, x + side * 0.05, COURT, z, { rz: -side * 8 });

const WESTERN: readonly (readonly Part[])[] = [
  // As built: a small timber chapel with a bell-cot.
  [...ground(GREY, GREY_DARK, 0.9), ...nave(0.8, 0.6, 1.2, -0.3, PLANK, THATCH_DARK), ...door(0.31, 0.22, 0.36, LOG_DARK, LOG), box(0.16, 0.22, 0.16, LOG_DARK, 0, COURT + 1.04, 0.1), gable(0.22, 0.14, 0.22, THATCH_DARK, 0, COURT + 1.24, 0.1, { ry: 90 })],
  // Chapel: rubble stone under slate, a small bell tower at its front.
  [...ground(GREY, GREY_DARK), ...nave(0.95, 0.72, 1.5, -0.4, STONE, SLATE), ...steeple(0, 0.45, 0.36, 0.95, STONE, SLATE, 0.45), ...door(0.64, 0.2, 0.34, TRIM, LOG_DARK), ...pair((s) => pointedWindow(s * 0.48, COURT + 0.3, -0.4, 0.1, 0.26, GLASS).map((p) => ({ ...p, ry: 90 }) as Part))],
  // Church: a longer nave, a tall west tower with its spire.
  [...ground(GREY, GREY_DARK), ...nave(1.1, 0.9, 1.7, -0.45, LIMESTONE, SLATE, 0.62), ...steeple(0, 0.6, 0.46, 1.4, LIMESTONE, SLATE, 0.8), ...door(0.84, 0.22, 0.38, TRIM, LOG_DARK), ...pair((s) => [buttress(s * 0.58, -0.2, 0.7, s, LIMESTONE), buttress(s * 0.58, -0.8, 0.7, s, LIMESTONE)])],
  // Abbey church: a cross plan with its transept, a crossing tower and the cloister walls beside it.
  [
    ...ground(GREY, GREY_DARK), ...nave(1.1, 1.0, 2.0, -0.35, LIMESTONE, LEAD, 0.65), box(2.2, 0.85, 0.7, LIMESTONE, 0, COURT, -0.55), gable(2.34, 0.55, 0.82, LEAD, 0, COURT + 0.82, -0.55),
    box(0.56, 1.75, 0.56, LIMESTONE, 0, COURT, -0.55), taper(0.6, 0.6, 0.02, 0.02, 0.6, LEAD, 0, COURT + 1.75, -0.55), turned([[0.03, 0], [0.012, 0.12]], GOLD, 0, COURT + 2.33, -0.55, { sides: 6 }),
    ...door(0.67, 0.26, 0.44, TRIM, LOG_DARK), turned([[0.16, 0], [0.16, 0.03]], TRIM, 0, COURT + 0.72, 0.66, { rx: 90 }), turned([[0.12, 0], [0.12, 0.04]], '#4f7fb8', 0, COURT + 0.72, 0.665, { rx: 90 }),
    ...pair((s) => [box(0.06, 0.34, 1.3, GREY, s * 1.25, COURT, 0.55), box(0.5, 0.34, 0.06, GREY, s * 1.0, COURT, 1.2), buttress(s * 0.58, 0.2, 0.8, s, LIMESTONE)]),
  ],
  // Cathedral: a high nave between two west towers, buttresses down its sides and the rose window over the door.
  [
    ...ground(MARBLE, MARBLE_DARK), ...nave(1.2, 1.25, 1.96, -0.32, SANDSTONE, LEAD, 0.75), box(2.3, 1.05, 0.66, SANDSTONE, 0, COURT, -0.75), gable(2.44, 0.6, 0.78, LEAD, 0, COURT + 1.02, -0.75),
    ...pair((s) => [...steeple(s * 0.58, 0.72, 0.5, 1.85, SANDSTONE, LEAD, 0.95), ...[-0.1, -0.5, -1.15].map((z) => buttress(s * 0.68, z, 1.0, s, SANDSTONE)), ...pointedWindow(s * 0.58, COURT + 0.25, 0.97, 0.14, 0.4, GLASS)]),
    box(0.66, 1.3, 0.1, SANDSTONE, 0, COURT, 0.68), turned([[0.22, 0], [0.22, 0.03]], TRIM, 0, COURT + 1.0, 0.74, { rx: 90 }), turned([[0.17, 0], [0.17, 0.04]], '#4f7fb8', 0, COURT + 1.0, 0.745, { rx: 90 }),
    ...door(0.76, 0.3, 0.56, GOLD, LOG_DARK), turned([[0.05, 0], [0.012, 0.3]], GOLD, 0, COURT + 1.95, -0.75, { sides: 6 }),
  ],
];

/* ------------------------------------------------------- Orthodox churches */

/** A log church with a tent roof rising to its onion. */
function tentChurch(w: number, h: number, roof: number, z: number, onionColor: string): Part[] {
  return [box(w, h, w, LOG, 0, COURT, z), ...[0.15, 0.35, 0.55].map((f) => box(w + 0.03, 0.04, w + 0.03, LOG_DARK, 0, COURT + h * f, z)), taper(w + 0.12, w + 0.12, 0.16, 0.16, roof, THATCH_DARK, 0, COURT + h, z), ...onion(0, z, 0.1, COURT + h + roof, onionColor, LOG, 0.12)];
}

const ORTHODOX: readonly (readonly Part[])[] = [
  // As built: a small log church with one small onion.
  [...ground(GREY, GREY_DARK, 0.9), ...tentChurch(0.8, 0.6, 0.35, -0.3, LEAD), ...door(0.11, 0.22, 0.36, LOG_DARK, LOG_DARK)],
  // Wooden church: taller, its tent roof high, a porch in front.
  [...ground(GREY, GREY_DARK), ...tentChurch(0.95, 0.75, 0.6, -0.35, LEAD), box(0.6, 0.45, 0.4, LOG, 0, COURT, 0.32), gable(0.44, 0.3, 0.7, THATCH_DARK, 0, COURT + 0.43, 0.32, { ry: 90 }), ...door(0.53, 0.22, 0.36, LOG_DARK, LOG_DARK)],
  // Stone church: whitewashed walls, rounded gables and one gilt onion on its drum.
  [
    ...ground(GREY, GREY_DARK), box(1.2, 0.95, 1.4, WHITEWASH, 0, COURT, -0.4), ...pair((s) => [turned([[0.3, 0], [0.3, 0.04]], WHITEWASH, s * 0.3, COURT + 0.92, 0.3, { rx: 90 })]),
    taper(1.26, 1.46, 0.6, 0.7, 0.25, TILE_GREEN, 0, COURT + 0.95, -0.4), ...onion(0, -0.4, 0.2, COURT + 1.2, GOLD), ...archWindow(-0.3, COURT + 0.4, 0.31, 0.12, 0.3, GLASS), ...archWindow(0.3, COURT + 0.4, 0.31, 0.12, 0.3, GLASS), ...door(0.31, 0.26, 0.42, TRIM, LOG_DARK),
  ],
  // Church of domes: three onions, a gilt one over the middle, and a bell tower.
  [
    ...ground(GREY, GREY_DARK), box(1.4, 1.05, 1.5, WHITEWASH, 0, COURT, -0.45), taper(1.46, 1.56, 0.7, 0.76, 0.25, TILE_GREEN, 0, COURT + 1.05, -0.45),
    ...onion(0, -0.45, 0.24, COURT + 1.3, GOLD), ...pair((s) => onion(s * 0.42, -0.05, 0.14, COURT + 1.08, TURQUOISE)),
    box(0.42, 1.5, 0.42, WHITEWASH, 0.95, COURT, 0.65), taper(0.46, 0.46, 0.1, 0.1, 0.4, TILE_GREEN, 0.95, COURT + 1.5, 0.65), ...onion(0.95, 0.65, 0.09, COURT + 1.9, GOLD, WHITEWASH, 0.06),
    ...archWindow(-0.35, COURT + 0.45, 0.31, 0.14, 0.34, GLASS), ...archWindow(0.35, COURT + 0.45, 0.31, 0.14, 0.34, GLASS), ...door(0.31, 0.3, 0.48, GOLD, LOG_DARK),
  ],
  // Cathedral of many domes: five onions of many colours over a raised church, and a tall bell tower.
  [
    ...ground(MARBLE, MARBLE_DARK), box(1.8, 1.25, 1.8, WHITEWASH, 0, COURT, -0.4), box(1.86, 0.08, 1.86, MAROON, 0, COURT + 1.18, -0.4), taper(1.9, 1.9, 1.0, 1.0, 0.3, TILE_GREEN, 0, COURT + 1.25, -0.4),
    ...onion(0, -0.4, 0.3, COURT + 1.55, GOLD, WHITEWASH, 0.4),
    ...([[-0.55, 0.15, TURQUOISE], [0.55, 0.15, MAROON], [-0.55, -0.95, '#2f6fa8'], [0.55, -0.95, '#3f8a4a']] as const).flatMap(([x, z, c]) => onion(x, z, 0.17, COURT + 1.4, c, WHITEWASH, 0.3)),
    box(0.44, 2.05, 0.44, WHITEWASH, -1.0, COURT, 0.8), box(0.48, 0.06, 0.48, MAROON, -1.0, COURT + 1.6, 0.8), taper(0.48, 0.48, 0.1, 0.1, 0.45, TILE_GREEN, -1.0, COURT + 2.05, 0.8), ...onion(-1.0, 0.8, 0.09, COURT + 2.5, GOLD, WHITEWASH, 0.05),
    ...[-0.5, 0, 0.5].flatMap((x) => archWindow(x, COURT + 0.55, 0.51, 0.13, 0.36, GLASS)), ...door(0.51, 0.34, 0.5, GOLD, LOG_DARK),
  ],
];

/* ------------------------------------------------------------------ Mosques */

/** A slender minaret: shaft, a balcony, a narrower upper shaft and its pointed cap. */
function minaret(x: number, z: number, h: number, color = WHITEWASH, cap = LEAD, balconies = 1): Part[] {
  const out: Part[] = [box(0.24, 0.16, 0.24, color, x, COURT, z), turned([[0.085, 0], [0.08, h * 0.7]], color, x, COURT + 0.16, z, { sides: 10 })];
  for (let i = 0; i < balconies; i++) out.push(turned([[0.13, 0], [0.13, 0.04], [0.09, 0.07]], TRIM, x, COURT + 0.16 + h * (0.45 + i * 0.22), z, { sides: 10 }));
  out.push(turned([[0.07, 0], [0.065, h * 0.22]], color, x, COURT + 0.16 + h * 0.7, z, { sides: 10 }), turned([[0.085, 0], [0.01, h * 0.28]], cap, x, COURT + 0.16 + h * 0.92, z, { sides: 10 }), turned([[0.015, 0], [0.006, 0.08]], GOLD, x, COURT + 0.16 + h * 1.2, z, { sides: 6 }));
  return out;
}
/** A portico of arches along a front. */
const arcade = (n: number, w: number, z: number, h: number, color: string): Part[] => [box(w, h, 0.26, color, 0, COURT, z), ...Array.from({ length: n }, (_, i) => archWindow((i / (n - 1) - 0.5) * (w - 0.24), COURT, z + 0.13, 0.14, h - 0.08, '#5a4a3a', TRIM)).flat(), box(w + 0.04, 0.05, 0.3, TRIM, 0, COURT + h - 0.02, z)];

const ISLAM: readonly (readonly Part[])[] = [
  // As built: a small masjid, flat-roofed, with a little porch.
  [...ground(SANDSTONE, OCHRE, 0.9), box(1.0, 0.6, 1.0, LIMESTONE, 0, COURT, -0.35), box(1.06, 0.05, 1.06, TRIM, 0, COURT + 0.58, -0.35), box(0.6, 0.4, 0.3, LIMESTONE, 0, COURT, 0.3), ...door(0.46, 0.22, 0.32, TRIM, LOG_DARK)],
  // Domed masjid: a cube under one dome.
  [...ground(SANDSTONE, OCHRE), box(1.1, 0.7, 1.1, LIMESTONE, 0, COURT, -0.35), box(1.16, 0.05, 1.16, TRIM, 0, COURT + 0.68, -0.35), ...dome(0, -0.35, 0.42, COURT + 0.72, LEAD, LIMESTONE), ...arcade(3, 1.1, 0.4, 0.45, LIMESTONE), ...door(0.54, 0.2, 0.32, TRIM, LOG_DARK)],
  // Domed mosque with its minaret.
  [
    ...ground(SANDSTONE, OCHRE), box(1.3, 0.8, 1.3, LIMESTONE, 0, COURT, -0.4), box(1.36, 0.05, 1.36, TRIM, 0, COURT + 0.78, -0.4), ...dome(0, -0.4, 0.52, COURT + 0.82, LEAD, LIMESTONE),
    ...pair((s) => dome(s * 0.45, 0.45, 0.16, COURT + 0.5, LEAD, LIMESTONE, 0.8)), ...arcade(4, 1.3, 0.45, 0.5, LIMESTONE), ...minaret(1.0, -0.6, 1.7), ...door(0.6, 0.22, 0.36, TRIM, LOG_DARK),
  ],
  // Mosque with minarets: a central dome on half-domes, two minarets and the courtyard's arcades.
  [
    ...ground(MARBLE, MARBLE_DARK), box(1.5, 0.9, 1.4, LIMESTONE, 0, COURT, -0.55), ...dome(0, -0.55, 0.58, COURT + 0.95, LEAD, LIMESTONE),
    ...pair((s) => [...dome(s * 0.62, -0.55, 0.3, COURT + 0.75, LEAD, LIMESTONE, 0.7), ...minaret(s * 1.08, -0.95, 2.0, WHITEWASH, LEAD, 2)]),
    ...pair((s) => [box(0.24, 0.42, 1.1, LIMESTONE, s * 1.1, COURT, 0.65), ...[0.3, 0.65, 1.0].flatMap((z) => dome(s * 1.1, z, 0.1, COURT + 0.42, LEAD, LIMESTONE, 0.8))]),
    ...arcade(5, 1.5, 0.25, 0.55, LIMESTONE), turned([[0.12, 0], [0.12, 0.12]], WHITEWASH, 0, COURT, 0.85, { sides: 8 }), ...door(0.4, 0.24, 0.4, GOLD, LOG_DARK),
  ],
  // Great mosque and its külliye: a cascade of domes, four minarets, the court with its fountain and the schools beside it.
  [
    ...ground(MARBLE, MARBLE_DARK), box(1.6, 1.0, 1.5, LIMESTONE, 0, COURT, -0.6), ...dome(0, -0.6, 0.66, COURT + 1.05, LEAD, LIMESTONE),
    ...pair((s) => dome(s * 0.62, -0.6, 0.34, COURT + 0.85, LEAD, LIMESTONE, 0.7)), ...dome(0, 0.05, 0.3, COURT + 0.8, LEAD, LIMESTONE, 0.7), box(0.9, 0.78, 0.3, LIMESTONE, 0, COURT, 0.05),
    ...([[-1.12, -1.22], [1.12, -1.22], [-1.12, 1.12], [1.12, 1.12]] as const).flatMap(([x, z]) => minaret(x, z, 2.2, WHITEWASH, LEAD, 3)),
    ...pair((s) => [box(0.42, 0.45, 1.2, SANDSTONE, s * 1.02, COURT, 0.25), ...[-0.15, 0.25, 0.65].flatMap((z) => dome(s * 1.02, z, 0.12, COURT + 0.45, LEAD, SANDSTONE, 0.8))]),
    ...arcade(5, 1.4, 0.32, 0.5, LIMESTONE), turned([[0.16, 0], [0.16, 0.14]], WHITEWASH, 0, COURT, 0.95, { sides: 8 }), ...dome(0, 0.95, 0.15, COURT + 0.14, LEAD, WHITEWASH, 0.8), ...door(0.47, 0.26, 0.44, GOLD, LOG_DARK),
  ],
];

/* --------------------------------------------------------- Tibetan Buddhism */

/** A stupa: stepped base, white dome, and its gilt spire of rings. */
function stupa(x: number, z: number, s: number): Part[] {
  return [
    box(0.62 * s, 0.12 * s, 0.62 * s, WHITEWASH, x, COURT, z), box(0.5 * s, 0.1 * s, 0.5 * s, WHITEWASH, x, COURT + 0.12 * s, z), box(0.4 * s, 0.08 * s, 0.4 * s, MAROON, x, COURT + 0.22 * s, z),
    turned([[0.22 * s, 0], [0.24 * s, 0.1 * s], [0.18 * s, 0.24 * s], [0.06 * s, 0.3 * s]], WHITEWASH, x, COURT + 0.3 * s, z), box(0.14 * s, 0.07 * s, 0.14 * s, WHITEWASH, x, COURT + 0.58 * s, z),
    turned([[0.06 * s, 0], [0.02 * s, 0.34 * s]], GOLD, x, COURT + 0.65 * s, z, { sides: 8 }), turned([[0.07 * s, 0], [0.07 * s, 0.02 * s]], GOLD, x, COURT + 0.97 * s, z, { sides: 8 }),
  ];
}
/** A whitewashed hall with sloping walls, a maroon band under its flat roof, and gilt eaves on top. */
function hall(x: number, z: number, w: number, d: number, h: number, base: number, roof = true): Part[] {
  return [
    taper(w, d, w * 0.9, d * 0.9, h, WHITEWASH, x, base, z), box(w * 0.92, 0.1, d * 0.92, MAROON, x, base + h - 0.1, z), box(w * 0.94, 0.04, d * 0.94, OCHRE, x, base + h, z),
    ...Array.from({ length: Math.max(1, Math.round(w / 0.35)) }, (_, i) => box(0.1, 0.16, 0.03, '#3a2a22', x + ((i + 0.5) / Math.max(1, Math.round(w / 0.35)) - 0.5) * w * 0.8, base + h * 0.45, z + d * 0.46)),
    ...(roof ? [...sweep(w * 0.5, d * 0.5, 0.3, TILE_GOLD, GOLD, x, base + h + 0.04, z)] : []),
  ];
}

const TIBETAN: readonly (readonly Part[])[] = [
  // As built: a white shrine tent with its painted band.
  [...ground(STONE, GREY_DARK, 0.9), turned([[0.55, 0], [0.56, 0.38]], WHITEWASH, 0, COURT, -0.3, { sides: 14 }), turned([[0.57, 0], [0.57, 0.08]], MAROON, 0, COURT + 0.3, -0.3, { sides: 14 }), turned([[0.62, 0], [0.3, 0.26], [0.04, 0.4]], WHITEWASH, 0, COURT + 0.38, -0.3, { sides: 14 }), turned([[0.05, 0], [0.02, 0.2]], GOLD, 0, COURT + 0.78, -0.3, { sides: 6 }), box(0.22, 0.3, 0.06, MAROON, 0, COURT, 0.26)],
  // Stupa: a white stupa on its court, a small shrine behind.
  [...ground(STONE, GREY_DARK), ...stupa(0, 0.0, 1.5), ...hall(0, -0.95, 1.0, 0.5, 0.5, COURT, false)],
  // Monastery: the hall with its sloping walls and gilt roof, a stupa in front.
  [...ground(STONE, GREY_DARK), ...hall(0, -0.45, 1.6, 1.1, 0.85, COURT), ...stupa(-0.85, 0.75, 0.9), ...stupa(0.85, 0.75, 0.9), ...door(0.11, 0.24, 0.4, MAROON, '#3a2a22')],
  // Great hall: a raised hall over a wider one, gilt roofs, stupas at its corners.
  [...ground(STONE, GREY_DARK), ...hall(0, -0.4, 2.1, 1.4, 0.8, COURT, false), ...hall(0, -0.55, 1.2, 0.9, 0.6, COURT + 0.84), ...pair((s) => [...stupa(s * 1.05, 0.95, 0.75), ...sweep(0.3, 0.25, 0.22, TILE_GOLD, GOLD, s * 0.75, COURT + 0.84, 0.05)]), ...door(0.31, 0.28, 0.44, MAROON, '#3a2a22')],
  // Great monastery on terraces: three tiers of sloping white walls, the maroon hall on top with gilt roofs.
  [
    ...ground(STONE, GREY_DARK), taper(2.6, 1.6, 2.4, 1.45, 0.45, WHITEWASH, 0, COURT, -0.45), box(2.42, 0.06, 1.46, OCHRE, 0, COURT + 0.45, -0.45),
    taper(1.9, 1.2, 1.75, 1.1, 0.55, WHITEWASH, 0, COURT + 0.5, -0.55), box(1.76, 0.1, 1.12, MAROON, 0, COURT + 0.95, -0.55),
    taper(1.2, 0.8, 1.1, 0.72, 0.5, MAROON, 0, COURT + 1.05, -0.6), box(1.12, 0.04, 0.74, OCHRE, 0, COURT + 1.55, -0.6), ...sweep(0.6, 0.4, 0.32, TILE_GOLD, GOLD, 0, COURT + 1.59, -0.6),
    ...pair((s) => sweep(0.28, 0.24, 0.24, TILE_GOLD, GOLD, s * 0.75, COURT + 1.05, -0.4)),
    ...[-0.9, -0.3, 0.3, 0.9].map((x) => box(0.1, 0.15, 0.03, '#3a2a22', x, COURT + 0.15, 0.36)), ...[-0.6, 0, 0.6].map((x) => box(0.1, 0.17, 0.03, '#3a2a22', x, COURT + 0.65, 0.06)),
    ...pair((s) => stupa(s * 1.05, 0.95, 0.7)), ...door(0.36, 0.26, 0.36, MAROON, '#3a2a22'),
  ],
];

/* --------------------------------------------------------- Chinese Buddhism */

/** A hall on a stone platform: red columns, walls and a sweeping roof. */
function chineseHall(z: number, w: number, d: number, h: number, roof: string, ridge: string, base = COURT, double = false): Part[] {
  return [
    box(w + 0.2, 0.12, d + 0.2, MARBLE_DARK, 0, base, z), box(w, h, d, '#c8b28e', 0, base + 0.12, z),
    ...posts(Math.max(3, Math.round(w / 0.28)), w - 0.06, z + d / 2 + 0.02, h, LACQUER, base + 0.12),
    ...(double ? [...sweep(w + 0.4, d + 0.4, 0.28, roof, ridge, 0, base + 0.12 + h, z), box(w * 0.7, 0.2, d * 0.7, LACQUER, 0, base + 0.36 + h, z), ...sweep(w * 0.8, d * 0.8, 0.42, roof, ridge, 0, base + 0.54 + h, z)] : sweep(w + 0.36, d + 0.36, 0.45, roof, ridge, 0, base + 0.12 + h, z)),
  ];
}
/** A pagoda of `n` storeys, each smaller than the last, with its spire. */
function pagoda(x: number, z: number, n: number, w: number, roof: string): Part[] {
  const out: Part[] = [box(w + 0.1, 0.1, w + 0.1, MARBLE_DARK, x, COURT, z)];
  let y = COURT + 0.1;
  for (let i = 0; i < n; i++) {
    const s = w * (1 - i * 0.1);
    out.push(box(s * 0.72, 0.24, s * 0.72, i === 0 ? LACQUER : '#c8b28e', x, y, z), ...sweep(s * 1.05, s * 1.05, 0.14, roof, GOLD, x, y + 0.24, z));
    y += 0.36;
  }
  out.push(turned([[0.035, 0], [0.01, 0.3]], GOLD, x, y, z, { sides: 6 }));
  return out;
}

const BUDDHISM: readonly (readonly Part[])[] = [
  // As built: a small shrine hall, posts and a grey roof.
  [...ground(STONE, GREY_DARK, 0.9), ...chineseHall(-0.3, 0.9, 0.7, 0.4, TILE_GREY, BLACKWOOD)],
  // Temple hall: a wider hall under green tiles, an incense burner before it.
  [...ground(STONE, GREY_DARK), ...chineseHall(-0.35, 1.3, 0.9, 0.5, TILE_GREEN, GOLD), box(0.2, 0.14, 0.2, BLACKWOOD, 0, COURT, 0.65), turned([[0.12, 0], [0.13, 0.08]], '#6b5a3a', 0, COURT + 0.14, 0.65, { sides: 8 })],
  // Pagoda: the hall and a three-storeyed pagoda beside it.
  [...ground(STONE, GREY_DARK), ...chineseHall(-0.5, 1.3, 0.9, 0.5, TILE_GREEN, GOLD), ...pagoda(0.9, 0.75, 3, 0.62, TILE_GREEN)],
  // A greater hall under a double roof, and a five-storeyed pagoda.
  [...ground(MARBLE, MARBLE_DARK), ...chineseHall(-0.55, 1.5, 1.0, 0.5, TILE_GOLD, GOLD, COURT, true), ...pagoda(0.95, 0.8, 5, 0.6, TILE_GREEN), box(0.2, 0.14, 0.2, BLACKWOOD, -0.6, COURT, 0.7), turned([[0.12, 0], [0.13, 0.08]], '#6b5a3a', -0.6, COURT + 0.14, 0.7, { sides: 8 })],
  // Great pagoda temple: the double-roofed hall on a high platform, a seven-storeyed pagoda and the gate.
  [
    ...ground(MARBLE, MARBLE_DARK), box(1.9, 0.2, 1.3, MARBLE, 0, COURT, -0.6), ...chineseHall(-0.6, 1.6, 1.0, 0.55, TILE_GOLD, GOLD, COURT + 0.2, true),
    ...pagoda(-1.0, 0.75, 7, 0.56, TILE_GREEN), box(0.9, 0.42, 0.2, LACQUER, 0.45, COURT, 1.05), ...sweep(1.1, 0.4, 0.22, TILE_GOLD, GOLD, 0.45, COURT + 0.42, 1.05), ...pair((s) => [box(0.16, 0.2, 0.22, GREY, 0.45 + s * 0.6, COURT, 1.05)]),
  ],
];

/* --------------------------------------------------------------------- Shinto */

/** A shrine on posts: a raised floor, a cypress-bark gable roof, the crossed boards at its ends and the logs along its ridge. */
function shrine(z: number, w: number, d: number, h: number, roof: string, raise = 0.18): Part[] {
  const y = COURT + raise;
  return [
    ...posts(3, w - 0.06, z + d / 2 - 0.03, raise, BLACKWOOD, COURT), ...posts(3, w - 0.06, z - d / 2 + 0.03, raise, BLACKWOOD, COURT),
    box(w + 0.14, 0.05, d + 0.14, PLANK, 0, y, z), box(w, h, d, CYPRESS, 0, y + 0.05, z), ...posts(Math.max(3, Math.round(w / 0.3)), w - 0.04, z + d / 2 + 0.01, h, '#e7dcc4', y + 0.05),
    gable(w + 0.36, h * 0.9, d + 0.3, roof, 0, y + 0.05 + h - 0.02, z),
    // The ridge runs along x: the crossed boards rise from its two ends, the logs lie across it.
    ...pair((s) => [-1, 1].map((e) => box(0.04, 0.26, 0.04, roof, e * (w / 2 + 0.12), y + h * 1.78, z + s * 0.05, { rx: s * 30 }))).flat(),
    ...[-0.25, 0, 0.25].map((f) => turned([[0.035, 0], [0.035, 0.18]], GOLD, f * w, y + 0.03 + h + h * 0.88, z - 0.09, { rx: 90, sides: 8 })),
  ];
}
/** A torii gate of `w` across at z. */
function gate(z: number, w: number, color: string, h = 0.7): Part[] {
  return [...pair((s) => [box(0.07, h, 0.07, color, s * w * 0.42, COURT, z)]), box(w * 0.96, 0.06, 0.06, color, 0, COURT + h * 0.72, z), taper(w, 0.1, w * 1.2, 0.14, 0.08, color, 0, COURT + h, z), box(w * 1.22, 0.035, 0.15, BLACKWOOD, 0, COURT + h + 0.08, z)];
}
/** A low wooden fence along the sides and back. */
const fence = (color: string): Part[] => [...pair((s) => [box(0.05, 0.22, 2.3, color, s * 1.25, COURT, -0.1)]), box(2.5, 0.22, 0.05, color, 0, COURT, -1.25)];

const SHINTO: readonly (readonly Part[])[] = [
  // As built: a small shrine on posts and a plain gate.
  [...ground('#b9ad93', GREY_DARK, 0.9), ...shrine(-0.4, 0.6, 0.6, 0.32, THATCH_DARK), ...gate(0.75, 0.8, PLANK, 0.6)],
  // Shrine hall: larger, a vermilion gate before it.
  [...ground('#b9ad93', GREY_DARK), ...shrine(-0.45, 0.85, 0.75, 0.4, THATCH_DARK), ...gate(0.75, 1.0, VERMILION)],
  // Shrine with its fence, a hall of worship in front of the inner shrine.
  [...ground('#b9ad93', GREY_DARK), ...shrine(-0.75, 0.8, 0.7, 0.42, BLACKWOOD), box(1.2, 0.36, 0.5, CYPRESS, 0, COURT, 0.05), ...sweep(1.4, 0.7, 0.3, BLACKWOOD, GOLD, 0, COURT + 0.36, 0.05), ...fence(VERMILION), ...gate(1.05, 1.0, VERMILION)],
  // Gated shrine: the inner shrine, the hall of worship, and a two-storeyed vermilion gate.
  [
    ...ground('#b9ad93', GREY_DARK), ...shrine(-0.8, 0.9, 0.7, 0.46, BLACKWOOD), box(1.3, 0.4, 0.55, CYPRESS, 0, COURT, 0.0), ...sweep(1.5, 0.75, 0.32, BLACKWOOD, GOLD, 0, COURT + 0.4, 0.0),
    ...fence(VERMILION), box(0.9, 0.5, 0.3, VERMILION, 0, COURT, 0.95), ...sweep(1.05, 0.45, 0.2, BLACKWOOD, GOLD, 0, COURT + 0.5, 0.95), box(0.6, 0.22, 0.24, VERMILION, 0, COURT + 0.7, 0.95), ...sweep(0.8, 0.4, 0.18, BLACKWOOD, GOLD, 0, COURT + 0.92, 0.95),
  ],
  // Grand shrine: a great inner shrine on a high floor, the hall of worship, the gate tower and a row of gates.
  [
    ...ground('#b9ad93', GREY_DARK), ...shrine(-0.75, 1.2, 0.85, 0.7, BLACKWOOD, 0.36), box(1.6, 0.45, 0.6, CYPRESS, 0, COURT, 0.1), ...sweep(1.8, 0.8, 0.36, BLACKWOOD, GOLD, 0, COURT + 0.45, 0.1),
    ...fence(VERMILION), ...pair((s) => [box(0.32, 0.6, 0.32, VERMILION, s * 0.95, COURT, 0.55), ...sweep(0.42, 0.42, 0.2, BLACKWOOD, GOLD, s * 0.95, COURT + 0.6, 0.55)]), ...gate(0.95, 1.0, VERMILION, 0.75), ...gate(1.25, 1.1, VERMILION, 0.8),
  ],
];

const LOOKS: Readonly<Record<string, readonly (readonly Part[])[]>> = { western: WESTERN, orthodox: ORTHODOX, islam: ISLAM, tibetan: TIBETAN, buddhism: BUDDHISM, shinto: SHINTO };

export const TEMPLES: readonly Recipe[] = [
  ...Object.entries(LOOKS).flatMap(([religion, levels]) => levels.map((parts, level): Recipe => ({ id: `temple:${religion}@${level}`, parts }))),
  // Where the religion is not told: a plain chapel.
  { id: 'building:temple', parts: WESTERN[0]! },
];
