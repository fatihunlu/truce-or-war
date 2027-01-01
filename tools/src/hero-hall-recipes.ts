/**
 * The Hall of Heroes (decision 0076), one look per nation and age:
 * 'hero_hall:<nation>@<age>', and a plain 'building:hero_hall' for where the
 * nation is not known. Every Hall keeps to its 3 x 3 footprint and to one
 * plan, so it reads as the same building everywhere: a paved court open
 * toward the camera (+z), the side's carpet leading from a gilded hero on a
 * plinth to the door, and the hall at the back, whose walls and roof belong
 * to the nation and its age. The Age of Discovery's are in
 * discovery-hall-recipes.ts.
 */
import type { Part, Recipe } from './asset-recipes.js';
import { BRICK, GLASS, GLOW, GREY, GREY_DARK, MARBLE, MARBLE_DARK, PLASTER, TIMBER, TRIM, archWindow, block, column, pointedWindow, portico } from './civic-parts.js';

type More = Partial<{ rx: number; ry: number; rz: number; team: true; sides: number; open: boolean }>;
export const box = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, more: More = {}): Part => ({ box: [w, h, d], color, p: [x, y, z], ...more });
export const taper = (w: number, d: number, topW: number, topD: number, h: number, color: string, x: number, y: number, z: number, more: More = {}): Part => ({ taper: [w, d, topW, topD, h], color, p: [x, y, z], ...more });
export const turned = (lathe: readonly (readonly [number, number])[], color: string, x: number, y: number, z: number, more: More = {}): Part => ({ lathe, sides: 12, color, p: [x, y, z], ...more });
export const gable = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, more: More = {}): Part => ({ gable: [w, h, d], color, p: [x, y, z], ...more });
export const pair = (make: (side: -1 | 1) => Part[]): Part[] => [...make(-1), ...make(1)];

export const GOLD = '#e0b040';
export const THATCH = '#c2a25c';
export const THATCH_DARK = '#9c7f45';
export const LOG = '#8a5f3a';
export const LOG_DARK = '#5f4128';
export const STONE = '#8f897f';
export const SLATE = '#4d5f78';
export const LEAD = '#6f8797';
export const TILE_RED = '#a8492f';
export const TILE_GREY = '#59616b';
export const TILE_GREEN = '#3f7d5a';
export const TILE_GOLD = '#dba437';
export const LACQUER = '#b5392c';
export const VERMILION = '#d0492f';
export const WHITEWASH = '#f0ebdf';
export const FELT = '#ece4d2';
export const TURQUOISE = '#3a9c9c';
export const KHAN_BLUE = '#2f6fa8';
export const BLACKWOOD = '#3a322d';
const NAVY_WOOD = '#2f3550';

/** Height of the court's paving: what stands on it starts here. */
export const COURT = 0.1;
/** The hall stands behind the court, its front at this z. */
const BACK = -0.55;

/** The paved court with its edge, the side's carpet and steps to the door. */
export function court(paving: string, edge: string): Part[] {
  return [
    box(2.9, 0.07, 2.9, edge, 0, 0, 0), box(2.74, COURT, 2.74, paving, 0, 0, 0),
    box(0.62, 0.02, 1.5, GOLD, 0, COURT - 0.004, 0.62), box(0.52, 0.03, 1.48, '#ffffff', 0, COURT - 0.004, 0.62, { team: true }),
  ];
}

/** A gilded hero on a plinth: one hand on the sword, the other raised. */
export function statue(x: number, z: number, base: string, s = 1): Part[] {
  const y = COURT;
  const at = (w: number, h: number, d: number, px: number, py: number, pz: number, more: More = {}): Part => box(w * s, h * s, d * s, GOLD, x + px * s, y + py * s, z + pz * s, more);
  return [
    box(0.36 * s, 0.06 * s, 0.36 * s, base, x, y, z), box(0.28 * s, 0.22 * s, 0.28 * s, base, x, y + 0.06 * s, z), box(0.34 * s, 0.04 * s, 0.34 * s, base, x, y + 0.28 * s, z),
    at(0.06, 0.16, 0.08, -0.045, 0.32, 0), at(0.06, 0.16, 0.08, 0.045, 0.32, 0), at(0.18, 0.19, 0.11, 0, 0.47, 0), at(0.12, 0.12, 0.12, 0, 0.67, 0), at(0.15, 0.04, 0.15, 0, 0.77, 0),
    at(0.05, 0.2, 0.05, 0.11, 0.6, 0, { rz: -25 }), at(0.05, 0.17, 0.05, -0.12, 0.46, 0.02), at(0.025, 0.42, 0.02, 0.2, 0.7, 0), at(0.2, 0.22, 0.02, 0, 0.42, -0.07, { rx: -8 }),
  ];
}

/** A banner of the side on a pole, gilt at its top. */
export const banner = (x: number, z: number, h = 1.1, w = 0.26): Part[] => [box(0.04, h, 0.04, TIMBER, x, COURT, z), box(w + 0.05, 0.03, 0.03, GOLD, x, COURT + h - 0.05, z + 0.02), box(w, h * 0.5, 0.02, '#ffffff', x, COURT + h * 0.45 - 0.02, z + 0.03, { team: true }), taper(w, 0.02, 0, 0.02, 0.12, '#ffffff', x, COURT + h * 0.45 - 0.02, z + 0.03, { rz: 180, team: true })];
/** A fire bowl on a stand. */
export const fire = (x: number, z: number, stand = STONE): Part[] => [box(0.09, 0.2, 0.09, stand, x, COURT, z), turned([[0.05, 0], [0.13, 0.08]], '#3b3632', x, COURT + 0.2, z, { sides: 8 }), turned([[0.1, 0], [0.05, 0.08], [0.01, 0.17]], '#f2a13a', x, COURT + 0.26, z, { sides: 6 })];
export const door = (z: number, w: number, h: number, frame: string, leaf: string, y = COURT): Part[] => [box(w + 0.12, h + 0.06, 0.05, frame, 0, y, z), box(w, h, 0.07, leaf, 0, y, z), box(0.02, h, 0.075, GOLD, 0, y, z)];

/** A roof of Asia: steep above, flaring out flat at the eaves, with a ridge. */
export const sweep = (w: number, d: number, h: number, color: string, ridge: string, x: number, y: number, z: number): Part[] => [
  taper(w, d, w * 0.78, d * 0.74, h * 0.28, color, x, y, z), taper(w * 0.78, d * 0.74, w * 0.5, 0.05, h * 0.72, color, x, y + h * 0.28, z),
  box(w * 0.54, 0.06, 0.09, ridge, x, y + h - 0.02, z),
  ...pair((s) => [taper(0.07, 0.07, 0.05, 0.12, 0.12, ridge, x + s * w * 0.27, y + h - 0.01, z), box(0.06, 0.05, d * 0.99, ridge, x + s * w * 0.485, y + 0.015, z)]),
];
/** Timber posts along a front. */
export const posts = (n: number, w: number, z: number, h: number, color: string, y: number): Part[] => Array.from({ length: n }, (_, i) => box(0.08, h, 0.08, color, (i / (n - 1) - 0.5) * w, y, z));
/** A dome on its drum, a gilt finial on top. */
export const dome = (x: number, z: number, r: number, y: number, color: string, drum: string, h = 0.9): Part[] => [turned([[r, 0], [r, r * 0.35]], drum, x, y, z), turned([[r * 1.06, 0], [r, r * 0.35], [r * 0.72, r * h * 0.78], [0.02, r * h]], color, x, y + r * 0.32, z), turned([[0.03, 0], [0.05, 0.05], [0.01, 0.18]], GOLD, x, y + r * (h + 0.3), z, { sides: 6 })];
/** An onion dome of the Rus on its drum. */
export const onion = (x: number, z: number, r: number, y: number, color: string, drum = WHITEWASH, tall = 0.34): Part[] => [turned([[r * 0.8, 0], [r * 0.8, tall]], drum, x, y, z, { sides: 8 }), turned([[r * 0.95, 0], [r * 0.95, 0.04]], GOLD, x, y + tall - 0.04, z, { sides: 8 }), turned([[r * 0.8, 0], [r * 1.18, r * 0.55], [r * 1.08, r], [r * 0.5, r * 1.6], [r * 0.14, r * 2], [0.012, r * 2.5]], color, x, y + tall, z, { sides: 10 }), turned([[0.02, 0], [0.035, 0.03], [0.02, 0.07]], GOLD, x, y + tall + r * 2.4, z, { sides: 6 })];
/** A round tower with a pointed roof. */
export const turret = (x: number, z: number, r: number, h: number, wall: string, roof: string, spire = 0.6): Part[] => [turned([[r, 0], [r, h]], wall, x, COURT, z), turned([[r * 1.14, 0], [r * 1.14, 0.06]], TRIM, x, COURT + h - 0.06, z), turned([[r * 1.2, 0], [r * 0.5, spire * 0.55], [0.015, spire]], roof, x, COURT + h, z), turned([[0.025, 0], [0.03, 0.04], [0.01, 0.12]], GOLD, x, COURT + h + spire - 0.02, z, { sides: 6 })];
/** A felt tent of the steppe: walls, roof with its crown, the door and bands of pattern. */
export const ger = (x: number, z: number, r: number, felt: string, band: string, y = COURT, trim = GOLD): Part[] => [
  turned([[r, 0], [r * 1.02, r * 0.6]], felt, x, y, z, { sides: 14 }), turned([[r * 1.04, 0], [r * 1.04, 0.08]], band, x, y + r * 0.48, z, { sides: 14 }), turned([[r * 1.03, 0], [r * 1.03, 0.06]], trim, x, y + 0.02, z, { sides: 14 }),
  turned([[r * 1.12, 0], [r * 0.66, r * 0.36], [r * 0.24, r * 0.56]], felt, x, y + r * 0.58, z, { sides: 14 }), turned([[r * 0.26, 0], [r * 0.22, 0.08], [r * 0.12, 0.12]], band, x, y + r * 1.12, z, { sides: 10 }),
  ...[45, 135, 225, 315].map((d) => box(0.05, 0.03, r * 0.84, band, x + Math.sin((d * Math.PI) / 180) * r * 0.66, y + r * 0.9, z + Math.cos((d * Math.PI) / 180) * r * 0.66, { ry: d, rx: 32 })),
];
/** A round hut under a thatch cone. */
const hut = (x: number, z: number, r: number, h: number, wall: string): Part[] => [turned([[r, 0], [r, h]], wall, x, COURT, z), turned([[r * 1.24, 0], [r * 0.5, r * 0.78], [0.04, r * 1.12]], THATCH, x, COURT + h - 0.05, z), turned([[r * 0.34, 0], [r * 0.16, r * 0.3]], THATCH_DARK, x, COURT + h + r * 0.72, z)];
/** Standing stones with a lintel. */
const trilithon = (x: number, z: number, ry = 0): Part[] => { const c = Math.cos((ry * Math.PI) / 180) * 0.17, s = -Math.sin((ry * Math.PI) / 180) * 0.17; return [box(0.14, 0.5, 0.12, STONE, x - c, COURT, z - s, { ry }), box(0.14, 0.48, 0.12, '#9a948a', x + c, COURT, z + s, { ry }), box(0.52, 0.12, 0.15, STONE, x, COURT + 0.47, z, { ry })]; };
/** A palisade of sharpened logs along the sides of the court. */
const palisade = (z0: number, z1: number, h = 0.42): Part[] => pair((s) => Array.from({ length: Math.round((z1 - z0) / 0.2) }, (_, i) => taper(0.14, 0.14, 0.05, 0.05, h + (i % 2) * 0.05, i % 2 === 0 ? LOG : LOG_DARK, s * 1.3, COURT, z0 + i * 0.2 + 0.1)));
/** Battlements round the top of a block. */
export const battlements = (x: number, z: number, w: number, d: number, y: number, color: string): Part[] => [...Array.from({ length: Math.round(w / 0.24) }, (_, i) => -w / 2 + 0.06 + i * ((w - 0.12) / (Math.round(w / 0.24) - 1))).flatMap((dx) => [d / 2 - 0.04, -d / 2 + 0.04].map((dz) => box(0.12, 0.12, 0.08, color, x + dx, y, z + dz)))];
/** Half-timbering on a front: posts, rails and braces. */
const framing = (w: number, h: number, y: number, z: number, n: number, color = LOG_DARK): Part[] => [...posts(n, w - 0.06, z, h, color, y).map((p): Part => ({ ...p, box: [0.05, h, 0.03] } as Part)), box(w, 0.05, 0.03, color, 0, y + h * 0.5, z), box(w, 0.05, 0.03, color, 0, y + h - 0.05, z), ...pair((s) => [box(0.045, h * 0.62, 0.028, color, s * w * 0.3, y + 0.02, z, { rz: s * 28 })])];
/** A carved horse or dragon head crossing at a gable's peak. */
const crossedGable = (x: number, y: number, z: number, color = LOG_DARK, h = 0.36): Part[] => pair((s) => [box(0.05, h, 0.05, color, x - s * 0.06, y - 0.1, z, { rz: -s * 34 })]);
/** A long hall whose gable faces the camera. */
const longhall = (w: number, h: number, d: number, pitch: number, wall: string, roof: string, z = BACK): Part[] => [box(w, h, d, wall, 0, COURT, z), gable(d + 0.22, pitch, w + 0.3, roof, 0, COURT + h - 0.06, z, { ry: 90 }), gable(d + 0.24, pitch * 0.84, w * 0.9, wall, 0, COURT + h - 0.07, z, { ry: 90 })];
export const torii = (z: number, color: string): Part[] => [...pair((s) => [box(0.07, 0.68, 0.07, color, s * 0.42, COURT, z)]), box(0.98, 0.06, 0.06, color, 0, COURT + 0.5, z), taper(1.02, 0.1, 1.24, 0.14, 0.08, color, 0, COURT + 0.68, z), box(1.26, 0.035, 0.15, BLACKWOOD, 0, COURT + 0.755, z)];
export const pine = (x: number, z: number, s = 1): Part[] => [box(0.06, 0.2 * s, 0.06, LOG_DARK, x, COURT, z), ...[0, 1, 2].map((i) => turned([[(0.2 - i * 0.045) * s, 0], [0.02, 0.22 * s]], '#3f6b45', x, COURT + (0.14 + i * 0.13) * s, z, { sides: 7 }))];
/** Chimney-like finials and a watch of lions: a stone beast on a block. */
export const beast = (x: number, z: number, color: string): Part[] => [box(0.2, 0.14, 0.24, GREY, x, COURT, z), box(0.13, 0.16, 0.18, color, x, COURT + 0.14, z - 0.01), box(0.14, 0.14, 0.13, color, x, COURT + 0.26, z + 0.06)];

const WOODEN: readonly [string, string] = ['#a48b66', '#7d6747'];
const PALE: readonly [string, string] = [MARBLE, MARBLE_DARK];
const COBBLE: readonly [string, string] = [GREY, GREY_DARK];
const FINE: readonly [string, string] = ['#d9cdb6', '#a8906e'];

/** What stands on the court, per nation id and age: hall, ornaments, banners. */
const LOOKS: Readonly<Record<string, readonly (readonly Part[])[]>> = {
  england: [
    // A great roundhouse within its ring of standing stones.
    [...court(...WOODEN), ...hut(0, -0.6, 0.66, 0.5, '#c9a878'), ...door(0.06, 0.3, 0.42, LOG_DARK, LOG), ...trilithon(-1.06, -0.45, 75), ...trilithon(1.06, -0.45, -75), ...trilithon(-1.02, 0.5, 100), ...trilithon(1.02, 0.5, 80), ...fire(-0.5, 0.95), ...statue(0.62, 1.02, STONE, 0.8)],
    // A Saxon mead hall: a steep gable with gilded cross-beams.
    [...court(...PALE), ...longhall(1.3, 0.62, 1.5, 0.95, '#b58a57', THATCH_DARK), ...framing(1.3, 0.62, COURT, 0.215, 5), ...crossedGable(0, 1.62, 0.32, GOLD), ...door(0.22, 0.34, 0.46, GOLD, LOG_DARK), ...turned16Shields(0.36, 0.26), ...banner(-1.12, 0.35), ...banner(1.12, 0.35), ...fire(-0.72, 1.05), ...statue(0.82, 1.02, MARBLE_DARK, 0.9)],
    // A Gothic hall between battlemented towers, the rose window over the door.
    [...court(...COBBLE), ...block(0, -0.6, 1.5, 0.92, 1.1, COURT, GREY, 0), gable(1.2, 0.66, 1.5, SLATE, 0, COURT + 0.9, -0.6, { ry: 90 }), gable(1.24, 0.6, 1.36, GREY, 0, COURT + 0.89, -0.6, { ry: 90 }), ...pair((s) => [box(0.44, 1.5, 0.44, '#a59f94', s * 0.95, COURT, -0.4), ...battlements(s * 0.95, -0.4, 0.5, 0.5, COURT + 1.5, '#a59f94'), box(0.5, 0.07, 0.5, TRIM, s * 0.95, COURT + 1.44, -0.4), ...pointedWindow(s * 0.95, COURT + 0.6, -0.17, 0.13, 0.5, GLASS)]), turned([[0.19, 0], [0.19, 0.04]], TRIM, 0, COURT + 0.88, -0.06, { rx: 90 }), turned([[0.14, 0], [0.14, 0.05]], '#4f7fb8', 0, COURT + 0.88, -0.055, { rx: 90 }), ...pointedWindow(-0.5, COURT + 0.3, -0.04, 0.16, 0.5, GLASS), ...pointedWindow(0.5, COURT + 0.3, -0.04, 0.16, 0.5, GLASS), ...door(-0.04, 0.36, 0.5, TRIM, LOG_DARK), ...banner(-0.95, 0.45), ...banner(0.95, 0.45), ...statue(0, 1.08, MARBLE)],
    // A Tudor gatehouse in brick and white stone, its turrets capped with lead.
    [...court(...FINE), ...block(0, -0.62, 2.1, 0.86, 1.05, COURT, BRICK, 0), taper(2.2, 1.15, 1.9, 0.3, 0.5, TILE_RED, 0, COURT + 0.84, -0.62), ...pair((s) => [gable(0.2, 0.5, 0.74, TRIM, s * 0.68, COURT + 0.8, -0.04, { ry: 90 }), gable(0.22, 0.42, 0.62, BRICK, s * 0.68, COURT + 0.8, -0.035, { ry: 90 }), ...[0.14, 0.52].map((y) => box(0.42, 0.24, 0.04, TRIM, s * 0.68, COURT + y, -0.09)), ...[0.16, 0.54].flatMap((y) => [-0.1, 0.1].map((dx) => box(0.16, 0.2, 0.05, GLASS, s * 0.68 + dx, COURT + y, -0.085))), box(0.16, 0.62, 0.16, BRICK, s * 0.95, COURT + 0.95, -0.85), box(0.2, 0.06, 0.2, TRIM, s * 0.95, COURT + 1.52, -0.85)]), ...pair((s) => [turned([[0.17, 0], [0.17, 1.3]], BRICK, s * 0.31, COURT, -0.02, { sides: 8 }), turned([[0.2, 0], [0.2, 0.07]], TRIM, s * 0.31, COURT + 1.28, -0.02, { sides: 8 }), turned([[0.18, 0], [0.19, 0.12], [0.08, 0.25], [0.02, 0.36]], LEAD, s * 0.31, COURT + 1.35, -0.02, { sides: 8 })]), box(0.4, 1.02, 0.3, BRICK, 0, COURT, -0.1), ...archWindow(0, COURT, 0.055, 0.32, 0.5, LOG_DARK), box(0.24, 0.24, 0.04, GOLD, 0, COURT + 0.64, 0.05), ...banner(-1.15, 0.5), ...banner(1.15, 0.5), ...statue(0, 1.1, TRIM)],
  ],
  turkiye: [
    // The khagan's tent on the steppe, carved ancestor stones before it.
    [...court(...WOODEN), ...ger(0, -0.55, 0.72, '#d8c7a0', '#a33a2c', COURT, '#8a5a34'), ...door(0.17, 0.3, 0.4, '#a33a2c', LOG), ...pair((s) => [taper(0.2, 0.14, 0.16, 0.12, 0.42, STONE, s * 1.05, COURT, 0.25), box(0.15, 0.14, 0.13, '#9a948a', s * 1.05, COURT + 0.42, 0.25), taper(0.2, 0.14, 0.16, 0.12, 0.34, '#9a948a', s * 1.1, COURT, 0.85), box(0.14, 0.13, 0.12, STONE, s * 1.1, COURT + 0.34, 0.85)]), ...banner(-1.1, -0.65, 1.3), ...banner(1.1, -0.65, 1.3), ...fire(-0.5, 0.9), ...statue(0.62, 1.05, STONE, 0.8)],
    // A Seljuk hall: a tall carved portal between faceted towers with stone cones.
    [...court(...PALE), ...block(0, -0.65, 1.7, 0.8, 1, COURT, PLASTER, 0), box(1.8, 0.1, 1.1, MARBLE_DARK, 0, COURT + 0.78, -0.65), ...pair((s) => [turned([[0.28, 0], [0.28, 1.05]], PLASTER, s * 0.98, COURT, -0.55, { sides: 8 }), turned([[0.31, 0], [0.31, 0.08]], TURQUOISE, s * 0.98, COURT + 0.98, -0.55, { sides: 8 }), turned([[0.32, 0], [0.02, 0.62]], '#b3a483', s * 0.98, COURT + 1.05, -0.55, { sides: 8 }), turned([[0.03, 0], [0.045, 0.04], [0.01, 0.14]], GOLD, s * 0.98, COURT + 1.64, -0.55, { sides: 6 })]), box(0.86, 1.18, 0.34, MARBLE, 0, COURT, -0.08), box(0.94, 0.08, 0.4, TURQUOISE, 0, COURT + 1.14, -0.08), ...pointedWindow(0, COURT, 0.1, 0.52, 0.94, TURQUOISE, MARBLE_DARK), ...pointedWindow(0, COURT, 0.12, 0.3, 0.6, LOG_DARK, GOLD), ...dome(0, -0.75, 0.4, COURT + 0.86, TURQUOISE, PLASTER), ...banner(-1.1, 0.45), ...banner(1.1, 0.45), ...fire(-0.75, 1.08), ...statue(0.8, 1.05, MARBLE_DARK, 0.9)],
    // An early Ottoman hall: one great dome of lead behind a three-arched porch.
    [...court(...COBBLE), ...block(0, -0.68, 1.7, 0.78, 1.2, COURT, MARBLE_DARK, 0), ...dome(0, -0.7, 0.68, COURT + 0.8, LEAD, MARBLE_DARK, 0.86), ...pair((s) => [...dome(s * 0.62, 0.08, 0.2, COURT + 0.66, LEAD, MARBLE), ...archWindow(s * 0.55, COURT, 0.26, 0.36, 0.56, '#5b4a3c', MARBLE), turned([[0.09, 0], [0.09, 1.55]], MARBLE, s * 1.14, COURT, -1, { sides: 8 }), turned([[0.13, 0], [0.13, 0.07]], GOLD, s * 1.14, COURT + 1.2, -1, { sides: 8 }), turned([[0.12, 0], [0.015, 0.4]], LEAD, s * 1.14, COURT + 1.55, -1, { sides: 8 })]), ...dome(0, 0.08, 0.24, COURT + 0.7, LEAD, MARBLE), box(1.8, 0.68, 0.34, MARBLE, 0, COURT, 0.08), box(1.86, 0.05, 0.4, '#b3402f', 0, COURT + 0.66, 0.08), ...archWindow(0, COURT, 0.26, 0.42, 0.6, LOG_DARK, '#b3402f'), ...banner(-1.15, 0.62), ...banner(1.15, 0.62), ...statue(0, 1.12, MARBLE)],
    // A sultan's kiosk: wide eaves over tiled walls, clustered domes and gilt crescents.
    [...court(...FINE), box(2.3, 0.14, 1.5, MARBLE, 0, COURT, -0.55), box(1.7, 0.72, 1, WHITEWASH, 0, COURT + 0.14, -0.6), ...[-0.62, -0.28, 0.28, 0.62].flatMap((x) => archWindow(x, COURT + 0.26, -0.095, 0.2, 0.44, '#2f6f9a', GOLD)), box(1.72, 0.14, 1.02, TURQUOISE, 0, COURT + 0.68, -0.6), ...door(-0.08, 0.28, 0.46, GOLD, '#7a2c24', COURT + 0.14), ...[-1.02, -0.5, 0.5, 1.02].flatMap((x) => column(x, 0.06, 0.66, COURT + 0.14, MARBLE, 0.045)), taper(2.46, 1.72, 2.2, 1.4, 0.1, '#8a2f2a', 0, COURT + 0.8, -0.52), taper(2.2, 1.4, 1.3, 0.8, 0.26, LEAD, 0, COURT + 0.9, -0.52), ...dome(0, -0.55, 0.46, COURT + 1.1, LEAD, WHITEWASH, 1), ...pair((s) => [...dome(s * 0.8, -0.2, 0.2, COURT + 0.96, GOLD, WHITEWASH), ...dome(s * 0.8, -0.9, 0.2, COURT + 0.96, GOLD, WHITEWASH)]), ...crescent(0, COURT + 1.86, -0.55, 0.1), ...banner(-1.2, 0.5), ...banner(1.2, 0.5), ...statue(0, 1.12, MARBLE), ...pair((s) => [box(0.34, 0.1, 0.34, '#5d8a49', s * 0.95, COURT, 1.05), turned([[0.1, 0], [0.03, 0.16]], '#c9382f', s * 0.95, COURT + 0.08, 1.05, { sides: 6 })])],
  ],
  france: [
    // A Gaulish hall in its palisade, menhirs at the gate.
    [...court(...WOODEN), ...longhall(1.35, 0.5, 1.35, 0.82, '#d2b98c', THATCH, -0.6), ...framing(1.35, 0.5, COURT, 0.09, 4), ...door(0.09, 0.3, 0.42, LOG_DARK, LOG), ...palisade(-1.35, 0.4), ...pair((s) => [taper(0.26, 0.2, 0.1, 0.08, 0.62, STONE, s * 1.05, COURT, 0.75)]), ...crossedGable(0, 1.32, 0.18), ...fire(-0.55, 1.05), ...statue(0.6, 1.08, STONE, 0.8)],
    // A Gallo-Roman temple of fame.
    [...court(...PALE), ...block(0, -0.75, 1.6, 0.86, 0.95, COURT, MARBLE, 0), gable(1.15, 0.36, 1.74, TILE_RED, 0, COURT + 0.84, -0.75, { ry: 90 }), ...portico(0, 0, 1.6, 0.76, 0.5, COURT, 6, MARBLE, MARBLE_DARK), ...door(-0.26, 0.36, 0.56, GOLD, '#2f4f9e'), ...pair((s) => [...column(s * 1.15, 0.35, 0.8, COURT, MARBLE, 0.07), taper(0.16, 0.06, 0.28, 0.04, 0.2, GOLD, s * 1.15, COURT + 0.8, 0.35)]), ...banner(-1.15, -0.5), ...banner(1.15, -0.5), ...statue(0, 1.1, MARBLE_DARK)],
    // A chateau of round towers under blue slate.
    [...court(...COBBLE), ...block(0, -0.62, 1.5, 0.95, 1, COURT, '#d6cdb9', 0), taper(1.56, 1.06, 1.2, 0.06, 0.72, '#42597f', 0, COURT + 0.93, -0.62), box(1.22, 0.05, 0.07, GOLD, 0, COURT + 1.62, -0.62), ...pair((s) => [...turret(s * 0.92, -0.25, 0.3, 1.05, '#dcd4c2', '#42597f', 0.8), ...turret(s * 0.98, -1.02, 0.24, 1.25, '#dcd4c2', '#42597f', 0.66), ...pointedWindow(s * 0.92, COURT + 0.5, 0.05, 0.13, 0.36, GLASS), ...pointedWindow(s * 0.42, COURT + 0.34, -0.1, 0.17, 0.46, '#4f7fb8')]), ...door(-0.1, 0.36, 0.52, TRIM, '#2f4f9e'), ...lilies(0, COURT + 0.66, -0.08), ...banner(-0.5, 0.36, 0.9, 0.2), ...banner(0.5, 0.36, 0.9, 0.2), ...statue(0, 1.1, MARBLE), ...pair((s) => fire(s * 1, 0.95))],
    // A royal palace: white stone, tall windows and a mansard roof with gilt.
    [...court(...FINE), ...block(0, -0.65, 2.3, 0.84, 0.95, COURT, WHITEWASH, 0), ...[-0.96, -0.66, -0.38, 0.38, 0.66, 0.96].flatMap((x) => archWindow(x, COURT + 0.2, -0.17, 0.17, 0.48, GLASS, GOLD)), taper(2.36, 1.02, 2.02, 0.7, 0.42, SLATE, 0, COURT + 0.84, -0.65), taper(2.02, 0.7, 1.7, 0.4, 0.1, LEAD, 0, COURT + 1.26, -0.65), ...[-0.8, 0.8].flatMap((x) => [box(0.2, 0.26, 0.16, WHITEWASH, x, COURT + 0.88, -0.22), gable(0.2, 0.12, 0.26, SLATE, x, COURT + 1.14, -0.22, { ry: 90 }), box(0.11, 0.16, 0.17, GLASS, x, COURT + 0.93, -0.215)]), box(0.72, 1, 0.3, WHITEWASH, 0, COURT, -0.1), ...column(-0.28, 0.1, 0.78, COURT, MARBLE), ...column(0.28, 0.1, 0.78, COURT, MARBLE), gable(0.42, 0.26, 0.84, WHITEWASH, 0, COURT + 0.98, -0.06, { ry: 90 }), turned([[0.3, 0], [0.3, 0.14], [0.2, 0.36], [0.07, 0.46]], SLATE, 0, COURT + 1.16, -0.5), turned([[0.07, 0], [0.07, 0.14], [0.01, 0.3]], GOLD, 0, COURT + 1.6, -0.5, { sides: 8 }), ...archWindow(0, COURT, 0.06, 0.28, 0.56, '#2f4f9e', GOLD), ...lilies(0, COURT + 0.7, 0.07), ...banner(-1.2, 0.42), ...banner(1.2, 0.42), ...statue(0, 1.12, MARBLE), ...pair((s) => [box(0.5, 0.1, 0.4, '#5d8a49', s * 0.92, COURT, 1.02), box(0.36, 0.05, 0.26, '#d06a8a', s * 0.92, COURT + 0.1, 1.02)])],
  ],
  germany: [
    // A forest chief's longhouse: a roof to the ground, antlers over the door.
    [...court(...WOODEN), ...longhall(1.3, 0.34, 1.55, 1.1, LOG, THATCH_DARK, -0.58), ...door(0.2, 0.3, 0.44, LOG_DARK, LOG_DARK), ...crossedGable(0, 1.5, 0.3, '#e6dcc6', 0.4), ...palisade(-1.35, 0.2, 0.34), ...pine(-1.08, 0.55), ...pine(1.1, 0.5, 1.15), ...pine(1.02, 0.95, 0.8), ...fire(-0.5, 1.02), ...statue(0.55, 1.08, STONE, 0.8)],
    // The king's octagon: two storeys of pale stone under a faceted dome.
    [...court(...PALE), turned([[0.98, 0], [0.98, 0.62]], MARBLE_DARK, 0, COURT, -0.45, { sides: 8 }), turned([[1.04, 0], [0.62, 0.26]], TILE_RED, 0, COURT + 0.6, -0.45, { sides: 8 }), turned([[0.6, 0], [0.6, 0.56]], PLASTER, 0, COURT + 0.78, -0.45, { sides: 8 }), turned([[0.66, 0], [0.66, 0.06]], TRIM, 0, COURT + 1.3, -0.45, { sides: 8 }), turned([[0.66, 0], [0.4, 0.32], [0.05, 0.5]], TILE_RED, 0, COURT + 1.36, -0.45, { sides: 8 }), turned([[0.05, 0], [0.08, 0.08], [0.02, 0.22]], GOLD, 0, COURT + 1.84, -0.45, { sides: 6 }), ...archWindow(0, COURT + 0.86, 0.115, 0.22, 0.38, GLASS), box(0.6, 0.66, 0.3, MARBLE_DARK, 0, COURT, 0.42), gable(0.36, 0.26, 0.7, TILE_RED, 0, COURT + 0.64, 0.42, { ry: 90 }), ...archWindow(0, COURT, 0.58, 0.32, 0.5, LOG_DARK, GOLD), ...banner(-1.1, 0.5), ...banner(1.1, 0.5), ...fire(-0.7, 1.1), ...statue(0.75, 1.1, MARBLE_DARK, 0.9)],
    // A castle of the order: red brick, stepped gables and a black cross.
    [...court(...COBBLE), ...block(0, -0.62, 1.5, 1.05, 1.1, COURT, '#a4573f', 0, '#e2d8c6'), gable(1.04, 0.8, 1.46, TILE_RED, 0, COURT + 1.03, -0.62, { ry: 90 }), ...[0, 1, 2, 3].flatMap((i) => [box(1.5 - i * 0.36, 0.24, 0.12, i % 2 === 0 ? '#a4573f' : '#96503a', 0, COURT + 1.03 + i * 0.22, -0.1)]), box(0.2, 0.2, 0.14, '#a4573f', 0, COURT + 1.9, -0.1), ...pair((s) => [box(0.4, 1.55, 0.4, '#96503a', s * 0.98, COURT, -0.35), ...battlements(s * 0.98, -0.35, 0.48, 0.48, COURT + 1.55, '#e2d8c6'), taper(0.4, 0.4, 0, 0, 0.5, TILE_RED, s * 0.98, COURT + 1.58, -0.35), ...pointedWindow(s * 0.98, COURT + 0.75, -0.14, 0.12, 0.42, GLASS, '#e2d8c6'), ...pointedWindow(s * 0.48, COURT + 0.36, -0.06, 0.18, 0.56, GLASS, '#e2d8c6')]), box(0.34, 0.42, 0.03, WHITEWASH, 0, COURT + 0.98, -0.03), box(0.09, 0.36, 0.04, BLACKWOOD, 0, COURT + 1.01, -0.025), box(0.28, 0.09, 0.04, BLACKWOOD, 0, COURT + 1.18, -0.025), ...door(-0.06, 0.36, 0.56, '#e2d8c6', LOG_DARK), ...banner(-0.98, 0.45), ...banner(0.98, 0.45), ...statue(0, 1.1, GREY_DARK)],
    // A town hall of the free cities: half-timber over stone, a clock turret.
    [...court(...FINE), ...block(0, -0.62, 1.7, 0.5, 1.1, COURT, MARBLE_DARK, 0), box(1.84, 0.56, 1.22, WHITEWASH, 0, COURT + 0.5, -0.6), ...framing(1.84, 0.56, COURT + 0.5, 0.02, 7), ...[-0.62, -0.3, 0.3, 0.62].map((x) => box(0.16, 0.22, 0.04, GLASS, x, COURT + 0.68, 0.025)), gable(1.34, 1.02, 1.98, TILE_RED, 0, COURT + 1.02, -0.6, { ry: 90 }), gable(1.36, 0.9, 1.72, WHITEWASH, 0, COURT + 1.015, -0.6, { ry: 90 }), ...[0.12, 0.42].map((y, i) => box(1.4 - i * 0.6, 0.05, 0.03, LOG_DARK, 0, COURT + 1.02 + y, 0.085)), ...[-0.3, 0, 0.3].map((x) => box(0.05, x === 0 ? 0.8 : 0.42, 0.03, LOG_DARK, x, COURT + 1.04, 0.085)), turned([[0.15, 0], [0.15, 0.04]], GOLD, 0, COURT + 1.26, 0.09, { rx: 90 }), turned([[0.12, 0], [0.12, 0.05]], WHITEWASH, 0, COURT + 1.26, 0.092, { rx: 90 }), box(0.28, 0.34, 0.28, WHITEWASH, 0, COURT + 1.86, -0.6), turned([[0.2, 0], [0.23, 0.12], [0.08, 0.26], [0.02, 0.46]], '#3f7d6a', 0, COURT + 2.18, -0.6, { sides: 8 }), ...pair((s) => archWindow(s * 0.55, COURT, -0.06, 0.3, 0.42, '#5b4a3c')), ...door(-0.05, 0.3, 0.42, TRIM, '#3f5a3a'), ...banner(-1.15, 0.5), ...banner(1.15, 0.5), ...statue(0, 1.1, MARBLE_DARK), ...pair((s) => [box(0.12, 0.1, 0.12, LOG, s * 1, COURT, 1.05), turned([[0.14, 0], [0.03, 0.18]], '#c9382f', s * 1, COURT + 0.1, 1.05, { sides: 7 })])],
  ],
  mongolia: [
    // A felt tent among the herds: hitching rail and cart.
    [...court(...WOODEN), ...ger(0, -0.5, 0.74, '#cfc2a6', '#7d5a3a', COURT, '#7d5a3a'), ...door(0.25, 0.28, 0.4, '#7d5a3a', LOG), ...pair((s) => [box(0.06, 0.4, 0.06, LOG_DARK, s * 1.1, COURT, 0.4), box(0.06, 0.4, 0.06, LOG_DARK, s * 1.1, COURT, 1.0), box(0.05, 0.05, 0.75, LOG, s * 1.1, COURT + 0.34, 0.7)]), ...tug(-1.08, -0.5, '#27272c'), ...tug(1.08, -0.5, '#27272c'), ...fire(-0.5, 0.95), ...statue(0.55, 1.05, STONE, 0.8)],
    // The great tent on a timber platform, with its smaller neighbours.
    [...court(...PALE), box(2, 0.12, 1.5, LOG, 0, COURT, -0.5), box(2.06, 0.05, 1.56, GOLD, 0, COURT + 0.02, -0.5), ...ger(0, -0.5, 0.7, FELT, '#a33a2c', COURT + 0.12), ...door(0.2, 0.3, 0.4, GOLD, '#a33a2c', COURT + 0.12), ...ger(-1.02, 0.4, 0.3, FELT, KHAN_BLUE), ...ger(1.02, 0.4, 0.3, FELT, KHAN_BLUE), ...tug(-0.95, -1.12, '#27272c', 1.5), ...tug(0.95, -1.12, '#27272c', 1.5), ...fire(-0.62, 1.08), ...statue(0.7, 1.08, MARBLE_DARK, 0.9)],
    // The Khan's golden tent, ringed by the white standards.
    [...court(...COBBLE), turned([[1.12, 0], [1.06, 0.14]], MARBLE, 0, COURT, -0.35, { sides: 16 }), ...ger(0, -0.4, 0.88, '#e3bd55', KHAN_BLUE, COURT + 0.14, '#a33a2c'), turned([[0.2, 0], [0.2, 0.16], [0.28, 0.2], [0.02, 0.42]], KHAN_BLUE, 0, COURT + 1.18, -0.4, { sides: 10 }), turned([[0.03, 0], [0.06, 0.06], [0.01, 0.2]], GOLD, 0, COURT + 1.58, -0.4, { sides: 6 }), ...door(0.5, 0.32, 0.44, GOLD, '#a33a2c', COURT + 0.14), ...pair((s) => [...tug(s * 1.2, 0.35, '#f2ebdb', 1.5), ...tug(s * 1.2, 0.9, '#f2ebdb', 1.35), ...tug(s * 1.2, -1.2, '#f2ebdb', 1.6)]), ...statue(0, 1.16, MARBLE, 0.9)],
    // A palace of Karakorum: green tiles in two tiers, a tent at each hand.
    [...court(...FINE), box(1.9, 0.14, 1.3, MARBLE, 0, COURT, -0.6), box(1.6, 0.56, 1, LACQUER, 0, COURT + 0.14, -0.6), ...posts(6, 1.64, -0.06, 0.56, GOLD, COURT + 0.14), ...sweep(2.2, 1.6, 0.5, TILE_GREEN, GOLD, 0, COURT + 0.68, -0.6), box(0.9, 0.36, 0.6, WHITEWASH, 0, COURT + 0.95, -0.6), ...posts(4, 0.92, -0.28, 0.36, LACQUER, COURT + 0.95), ...sweep(1.4, 1.1, 0.5, TILE_GREEN, GOLD, 0, COURT + 1.3, -0.6), ...door(-0.08, 0.32, 0.42, GOLD, KHAN_BLUE, COURT + 0.14), ...ger(-1, 0.5, 0.32, FELT, KHAN_BLUE), ...ger(1, 0.5, 0.32, FELT, KHAN_BLUE), ...tug(-1.2, -0.1, '#f2ebdb', 1.4), ...tug(1.2, -0.1, '#f2ebdb', 1.4), ...statue(0, 1.1, MARBLE), ...pair((s) => beast(s * 0.6, 1.12, GOLD))],
  ],
  china: [
    // A hall of Zhou on rammed earth, bronze cauldrons before it.
    [...court(...WOODEN), taper(2.2, 1.5, 2, 1.3, 0.22, '#b5935f', 0, COURT, -0.55), box(1.5, 0.5, 0.86, '#d2b98c', 0, COURT + 0.22, -0.6), ...posts(5, 1.6, -0.12, 0.5, '#8a3a2a', COURT + 0.22), taper(2.1, 1.5, 1.1, 0.1, 0.66, THATCH, 0, COURT + 0.68, -0.58), box(1.16, 0.08, 0.14, THATCH_DARK, 0, COURT + 1.3, -0.58), ...door(-0.14, 0.3, 0.4, '#8a3a2a', LOG, COURT + 0.22), box(0.5, 0.11, 0.24, '#b5935f', 0, COURT, 0.28), ...pair((s) => ding(s * 0.8, 0.62)), ...banner(-1.2, 0.1), ...banner(1.2, 0.1), ...statue(0, 1.12, STONE, 0.85)],
    // A palace of Han between its gate towers.
    [...court(...PALE), box(2, 0.2, 1.3, MARBLE_DARK, 0, COURT, -0.62), box(1.5, 0.56, 0.8, WHITEWASH, 0, COURT + 0.2, -0.65), ...posts(6, 1.56, -0.2, 0.56, LACQUER, COURT + 0.2), ...sweep(2.1, 1.36, 0.56, TILE_GREY, '#3e444c', 0, COURT + 0.76, -0.65), ...door(-0.22, 0.34, 0.42, LACQUER, BLACKWOOD, COURT + 0.2), ...pair((s) => [taper(0.4, 0.36, 0.3, 0.28, 0.9, MARBLE_DARK, s * 1.12, COURT, 0.34), box(0.4, 0.14, 0.36, LACQUER, s * 1.12, COURT + 0.88, 0.34), ...sweep(0.62, 0.56, 0.26, TILE_GREY, '#3e444c', s * 1.12, COURT + 1.02, 0.34)]), ...pair((s) => ding(s * 0.62, 0.7)), ...statue(0, 1.12, MARBLE_DARK, 0.9)],
    // A pavilion of Tang: broad eaves in two storeys, vermilion posts.
    [...court(...COBBLE), box(2.1, 0.18, 1.5, GREY, 0, COURT, -0.55), box(1.5, 0.5, 0.9, WHITEWASH, 0, COURT + 0.18, -0.6), ...posts(6, 1.64, -0.1, 0.5, VERMILION, COURT + 0.18), box(1.72, 0.07, 1.1, TILE_GREEN, 0, COURT + 0.66, -0.6), ...sweep(2.3, 1.7, 0.42, TILE_GREY, '#3e444c', 0, COURT + 0.72, -0.6), box(1.1, 0.4, 0.66, WHITEWASH, 0, COURT + 0.96, -0.6), ...posts(4, 1.16, -0.25, 0.4, VERMILION, COURT + 0.96), box(1.3, 0.05, 0.86, VERMILION, 0, COURT + 1.02, -0.6), ...sweep(1.8, 1.3, 0.6, TILE_GREY, '#3e444c', 0, COURT + 1.34, -0.6), ...door(-0.13, 0.34, 0.4, VERMILION, LOG_DARK, COURT + 0.18), ...pair((s) => lantern(s * 0.62, COURT + 0.5, 0.16)), ...banner(-1.2, 0.5), ...banner(1.2, 0.5), ...pair((s) => beast(s * 0.6, 0.72, '#9aa59a')), ...statue(0, 1.12, MARBLE)],
    // The great hall of Ming: yellow glazed tiles in double eaves over white terraces.
    [...court(...FINE), box(2.5, 0.12, 1.7, WHITEWASH, 0, COURT, -0.48), box(2.2, 0.12, 1.45, WHITEWASH, 0, COURT + 0.12, -0.52), ...pair((s) => [...posts(4, 0.78, 0.35, 0.16, WHITEWASH, COURT + 0.1).map((p): Part => ({ ...p, p: [p.p![0] + s * 0.78, p.p![1], p.p![2]] })), box(0.84, 0.04, 0.05, WHITEWASH, s * 0.78, COURT + 0.2, 0.35)]), box(1.7, 0.5, 0.92, LACQUER, 0, COURT + 0.24, -0.58), ...posts(8, 1.86, -0.08, 0.5, '#c23b2c', COURT + 0.24), box(1.94, 0.09, 1.1, '#2f6f7f', 0, COURT + 0.72, -0.58), ...sweep(2.5, 1.74, 0.36, TILE_GOLD, '#b9822a', 0, COURT + 0.8, -0.58), box(1.5, 0.24, 0.8, '#2f6f7f', 0, COURT + 1, -0.58), ...sweep(2.1, 1.44, 0.66, TILE_GOLD, '#b9822a', 0, COURT + 1.22, -0.58), box(0.36, 0.2, 0.05, '#2f4f9e', 0, COURT + 1.02, -0.16), box(0.28, 0.13, 0.06, GOLD, 0, COURT + 1.05, -0.155), ...door(-0.11, 0.36, 0.42, GOLD, '#8a2a20', COURT + 0.24), ...pair((s) => lantern(s * 0.5, COURT + 0.55, 0.02)), ...banner(-1.24, 0.62), ...banner(1.24, 0.62), ...pair((s) => beast(s * 0.6, 0.8, GOLD)), ...statue(0, 1.14, MARBLE)],
  ],
  japan: [
    // A raised hall of Yamato: crossed finials over thatch, a plain wooden gate.
    [...court(...WOODEN), ...[-0.6, -0.2, 0.2, 0.6].flatMap((x) => [-0.95, -0.3].map((z) => box(0.1, 0.34, 0.1, LOG_DARK, x, COURT, z))), box(1.6, 0.07, 1, LOG, 0, COURT + 0.32, -0.62), box(1.3, 0.42, 0.74, '#b98a58', 0, COURT + 0.39, -0.62), gable(1.8, 0.72, 1.2, THATCH, 0, COURT + 0.78, -0.62), ...[-0.5, -0.17, 0.17, 0.5].map((x) => turned([[0.05, 0], [0.05, 0.24]], LOG_DARK, x, COURT + 1.5, -0.74, { rx: 90, sides: 6 })), ...pair((s) => [box(0.05, 0.5, 0.05, LOG, s * 0.88, COURT + 1.32, -0.6, { rx: 35 }), box(0.05, 0.5, 0.05, LOG, s * 0.88, COURT + 1.32, -0.64, { rx: -35 })]), taper(0.36, 0.5, 0.36, 0.06, 0.36, LOG, 0, COURT, 0.02), ...door(-0.23, 0.26, 0.34, LOG_DARK, '#8a5f3a', COURT + 0.39), ...torii(0.72, LOG), ...fire(-1.05, 0.9), ...statue(0.98, 0.98, STONE, 0.8)],
    // A hall of the Heian court: cypress bark roofs and a vermilion gate.
    [...court('#e6dfcd', MARBLE_DARK), box(1.9, 0.14, 1.2, LOG, 0, COURT, -0.62), box(1.4, 0.46, 0.8, WHITEWASH, 0, COURT + 0.14, -0.66), ...posts(6, 1.6, -0.14, 0.46, VERMILION, COURT + 0.14), box(1.7, 0.06, 0.05, VERMILION, 0, COURT + 0.26, -0.1), ...sweep(2.2, 1.5, 0.66, '#7a5f4a', '#54402f', 0, COURT + 0.58, -0.64), ...door(-0.24, 0.4, 0.38, VERMILION, GLOW, COURT + 0.14), ...pair((s) => [box(0.5, 0.36, 0.5, WHITEWASH, s * 1.06, COURT, 0.08), ...sweep(0.76, 0.76, 0.34, '#7a5f4a', '#54402f', s * 1.06, COURT + 0.34, 0.08)]), ...torii(0.82, VERMILION), ...blossom(-1.08, 0.86), ...statue(1.02, 0.98, MARBLE_DARK, 0.85)],
    // A warlord's hall: stone footing, white plaster and dark timber, grey tiles.
    [...court(...COBBLE), taper(2.3, 1.6, 2, 1.3, 0.34, STONE, 0, COURT, -0.55), box(1.6, 0.46, 0.96, WHITEWASH, 0, COURT + 0.34, -0.6), box(1.62, 0.2, 0.98, BLACKWOOD, 0, COURT + 0.34, -0.6), ...posts(7, 1.6, -0.12, 0.46, BLACKWOOD, COURT + 0.34), ...sweep(2.1, 1.5, 0.4, TILE_GREY, WHITEWASH, 0, COURT + 0.78, -0.6), box(0.9, 0.36, 0.6, WHITEWASH, 0, COURT + 1, -0.6), ...posts(4, 0.9, -0.3, 0.36, BLACKWOOD, COURT + 1), ...sweep(1.4, 1.1, 0.56, TILE_GREY, WHITEWASH, 0, COURT + 1.32, -0.6), taper(0.6, 0.5, 0.5, 0.08, 0.34, GREY, 0, COURT, 0.34), ...door(-0.1, 0.32, 0.34, BLACKWOOD, LOG, COURT + 0.36), ...banner(-1.2, 0.4, 1.4, 0.2), ...banner(1.2, 0.4, 1.4, 0.2), ...pine(-1.1, 0.95, 1.1), ...statue(0, 1.12, GREY_DARK), ...lanternStone(1.1, 1)],
    // A castle keep: tier over tier, white walls, gilt fish on the ridge.
    [...court(...FINE), taper(2.4, 1.8, 1.9, 1.35, 0.5, '#8a857b', 0, COURT, -0.48), ...[[1.7, 1.2, 0.6, 0.42], [1.25, 0.9, 1.22, 0.36], [0.82, 0.6, 1.76, 0.32]].flatMap(([w, d, y, h], i): Part[] => [box(w!, h!, d!, WHITEWASH, 0, COURT + y! - 0.1, -0.5), box(w! + 0.02, 0.08, d! + 0.02, NAVY_WOOD, 0, COURT + y! - 0.1, -0.5), ...[-0.3, 0, 0.3].slice(i === 2 ? 1 : 0, i === 2 ? 2 : 3).map((k) => box(0.14, 0.14, 0.04, GLASS, k * w!, COURT + y! + 0.06, -0.5 + d! / 2)), ...(i < 2 ? [taper(w! + 0.5, d! + 0.5, w! * 0.76, d! * 0.74, 0.22, '#3f5f6f', 0, COURT + y! + h! - 0.12, -0.5), gable(0.16, 0.24, 0.5, '#3f5f6f', 0, COURT + y! + h! - 0.06, -0.5 + d! / 2 + 0.08, { ry: 90 }), gable(0.17, 0.16, 0.34, WHITEWASH, 0, COURT + y! + h! - 0.06, -0.5 + d! / 2 + 0.085, { ry: 90 })] : sweep(w! + 0.46, d! + 0.46, 0.46, '#3f5f6f', '#2c4450', 0, COURT + y! + h! - 0.12, -0.5))]), ...pair((s) => [taper(0.08, 0.06, 0.03, 0.04, 0.2, GOLD, s * 0.34, COURT + 2.38, -0.5, { rz: s * 20 })]), taper(0.6, 0.6, 0.5, 0.06, 0.46, GREY, 0, COURT, 0.46), ...door(0.11, 0.32, 0.34, NAVY_WOOD, GOLD, COURT + 0.5), ...banner(-1.22, 0.6, 1.5, 0.2), ...banner(1.22, 0.6, 1.5, 0.2), ...banner(-1.22, 1.1, 1.3, 0.2), ...banner(1.22, 1.1, 1.3, 0.2), ...statue(0, 1.14, GREY_DARK)],
  ],
  russia: [
    // A log hall with carved eaves and a carved idol's post.
    [...court(...WOODEN), ...logHouse(0, -0.6, 1.5, 0.6, 1.2), gable(1.4, 0.82, 1.86, LOG_DARK, 0, COURT + 0.58, -0.6, { ry: 90 }), gable(1.42, 0.66, 1.46, LOG, 0, COURT + 0.575, -0.6, { ry: 90 }), ...crossedGable(0, 1.36, 0.1, '#e6c27a', 0.4), ...door(0.02, 0.3, 0.42, '#e6c27a', LOG_DARK), ...pair((s) => [box(0.2, 0.2, 0.05, '#e6c27a', s * 0.48, COURT + 0.24, 0.01), box(0.13, 0.13, 0.06, GLOW, s * 0.48, COURT + 0.275, 0.012)]), ...pair((s) => [box(0.16, 0.7, 0.16, LOG, s * 1.1, COURT, 0.45), box(0.2, 0.2, 0.2, '#e6c27a', s * 1.1, COURT + 0.5, 0.45), taper(0.24, 0.24, 0.06, 0.06, 0.14, LOG_DARK, s * 1.1, COURT + 0.7, 0.45)]), ...palisade(-1.35, 0.1), ...fire(-0.5, 1.02), ...statue(0.55, 1.08, STONE, 0.8)],
    // A wooden kremlin tower: a tented roof over the gate, log walls at its sides.
    [...court(...PALE), ...logHouse(0, -0.65, 2.2, 0.5, 0.9), taper(2.34, 1.06, 2, 0.1, 0.46, '#7a5a3c', 0, COURT + 0.48, -0.65), ...logHouse(0, -0.4, 0.9, 0.95, 0.9), taper(1.12, 1.12, 0.82, 0.82, 0.14, '#7a5a3c', 0, COURT + 0.93, -0.4), box(0.62, 0.3, 0.62, LOG, 0, COURT + 1.05, -0.4), turned([[0.6, 0], [0.22, 0.6], [0.04, 0.98]], '#7a5a3c', 0, COURT + 1.32, -0.4, { sides: 8 }), turned([[0.05, 0], [0.08, 0.07], [0.015, 0.24]], GOLD, 0, COURT + 2.28, -0.4, { sides: 6 }), ...archWindow(0, COURT, 0.07, 0.36, 0.56, LOG_DARK, '#e6c27a'), ...pair((s) => [box(0.22, 0.22, 0.05, '#e6c27a', s * 0.8, COURT + 0.18, -0.19), box(0.14, 0.14, 0.06, GLOW, s * 0.8, COURT + 0.22, -0.188)]), ...banner(-1.1, 0.35), ...banner(1.1, 0.35), ...fire(-0.72, 1.06), ...statue(0.78, 1.04, MARBLE_DARK, 0.9)],
    // White stone and five helmet domes of gold.
    [...court(...COBBLE), ...block(0, -0.6, 1.7, 1, 1.3, COURT, WHITEWASH, 0), ...[-0.56, 0, 0.56].flatMap((x): Part[] => [turned([[0.28, 0], [0.28, 0.08]], WHITEWASH, x, COURT + 1, 0.01, { rx: 90 }), turned([[0.2, 0], [0.2, 0.1]], TRIM, x, COURT + 1, 0.005, { rx: 90 }), ...archWindow(x, COURT + (x === 0 ? 0.62 : 0.42), 0.055, 0.12, 0.36, GLASS)]), taper(1.76, 1.36, 1.5, 1.1, 0.12, '#6f8a5a', 0, COURT + 1, -0.6), ...onion(0, -0.6, 0.27, COURT + 1.08, GOLD, WHITEWASH, 0.46), ...pair((s) => [...onion(s * 0.56, -0.28, 0.16, COURT + 1.06, GOLD, WHITEWASH, 0.28), ...onion(s * 0.56, -0.95, 0.16, COURT + 1.06, GOLD, WHITEWASH, 0.28)]), ...door(0.06, 0.32, 0.46, GOLD, '#7a2c24'), ...banner(-1.15, 0.4), ...banner(1.15, 0.4), ...pair((s) => fire(s * 0.95, 1.02)), ...statue(0, 1.12, MARBLE)],
    // Red brick and many-coloured domes about a tented tower.
    [...court(...FINE), ...block(0, -0.58, 2, 0.62, 1.3, COURT, '#a8452f', 0, WHITEWASH), ...[-0.7, -0.35, 0.35, 0.7].flatMap((x) => archWindow(x, COURT + 0.14, 0.075, 0.2, 0.36, '#5f2a20', WHITEWASH)), taper(2.04, 1.34, 1.7, 1, 0.14, TILE_GREEN, 0, COURT + 0.62, -0.58), box(0.66, 0.7, 0.66, '#a8452f', 0, COURT + 0.7, -0.58), ...[0, 1].map((i) => box(0.72 - i * 0.06, 0.07, 0.72 - i * 0.06, WHITEWASH, 0, COURT + 1.0 + i * 0.34, -0.58)), turned([[0.46, 0], [0.2, 0.56], [0.1, 0.8]], '#b85a3c', 0, COURT + 1.4, -0.58, { sides: 8 }), ...onion(0, -0.58, 0.12, COURT + 2.14, GOLD, WHITEWASH, 0.1), ...onion(-0.72, -0.18, 0.21, COURT + 0.72, '#3f8f6a', '#a8452f', 0.36), ...onion(0.72, -0.18, 0.21, COURT + 0.72, '#2f6fa8', '#a8452f', 0.36), ...onion(-0.72, -0.98, 0.19, COURT + 0.72, '#d9a032', '#a8452f', 0.5), ...onion(0.72, -0.98, 0.19, COURT + 0.72, '#b5392c', '#a8452f', 0.5), box(0.6, 0.5, 0.3, WHITEWASH, 0, COURT, 0.16), taper(0.7, 0.4, 0.06, 0.4, 0.36, TILE_GREEN, 0, COURT + 0.5, 0.16), ...archWindow(0, COURT, 0.32, 0.28, 0.42, '#7a2c24', GOLD), ...banner(-1.2, 0.55), ...banner(1.2, 0.55), ...statue(0, 1.12, MARBLE)],
  ],
};

/* Ornaments the looks above use by name. */

/** Round shields hung along a hall's front, on both sides of the door. */
function turned16Shields(y: number, z: number): Part[] {
  return [-0.5, -0.29, 0.29, 0.5].flatMap((x, i) => [turned([[0.1, 0], [0.1, 0.03]], i % 2 === 0 ? '#b3302b' : '#3f6b4a', x, COURT + y, z, { rx: 90 }), turned([[0.035, 0], [0.02, 0.05]], GOLD, x, COURT + y, z + 0.01, { rx: 90, sides: 6 })]);
}
/** A gilt crescent on a finial, seen from the front. */
export function crescent(x: number, y: number, z: number, r: number): Part[] {
  return [75, 125, 180, 235, 285].map((deg) => box(r * 0.95, 0.035, 0.03, GOLD, x + Math.sin((deg * Math.PI) / 180) * r, y + r + Math.cos((deg * Math.PI) / 180) * r, z, { rz: -deg }));
}
/** Three gold lilies over a door. */
export function lilies(x: number, y: number, z: number): Part[] {
  return ([[-0.1, 0.12], [0.1, 0.12], [0, 0]] as const).flatMap(([dx, dy]) => [taper(0.03, 0.03, 0.11, 0.02, 0.11, GOLD, x + dx, y + dy, z), box(0.08, 0.02, 0.035, GOLD, x + dx, y + dy + 0.03, z)]);
}
/** A horsetail standard: hair under a gilt ball, a ribbon of the side. */
export function tug(x: number, z: number, hair: string, h = 1.3): Part[] {
  return [box(0.04, h, 0.04, LOG_DARK, x, COURT, z), turned([[0.05, 0], [0.12, 0.05], [0.11, 0.24], [0.05, 0.38]], hair, x, COURT + h - 0.42, z, { sides: 8 }), turned([[0.08, 0], [0.08, 0.04], [0.02, 0.14]], GOLD, x, COURT + h - 0.04, z, { sides: 8 }), box(0.2, 0.26, 0.02, '#ffffff', x + (x < 0 ? 0.1 : -0.1), COURT + h - 0.74, z, { team: true })];
}
/** A bronze cauldron on three legs. */
function ding(x: number, z: number): Part[] {
  return [...[0, 120, 240].map((d) => box(0.05, 0.16, 0.05, '#7d6a3f', x + Math.sin((d * Math.PI) / 180) * 0.09, COURT, z + Math.cos((d * Math.PI) / 180) * 0.09)), turned([[0.1, 0], [0.16, 0.08], [0.15, 0.18]], '#8f7a48', x, COURT + 0.13, z, { sides: 10 }), turned([[0.11, 0], [0.02, 0.1]], '#f2a13a', x, COURT + 0.3, z, { sides: 6 })];
}
/** A hanging paper lantern. */
export function lantern(x: number, y: number, z: number): Part[] {
  return [box(0.015, 0.14, 0.015, BLACKWOOD, x, y + 0.14, z), turned([[0.05, 0], [0.09, 0.05], [0.09, 0.11], [0.05, 0.16]], '#e0503a', x, y, z, { sides: 8 }), box(0.06, 0.02, 0.06, GOLD, x, y + 0.15, z)];
}
/** A stone garden lantern. */
export function lanternStone(x: number, z: number): Part[] {
  return [box(0.16, 0.05, 0.16, GREY_DARK, x, COURT, z), box(0.08, 0.24, 0.08, GREY, x, COURT + 0.05, z), box(0.16, 0.12, 0.16, GLOW, x, COURT + 0.29, z), taper(0.28, 0.28, 0.05, 0.05, 0.12, GREY_DARK, x, COURT + 0.41, z)];
}
/** A cherry in blossom. */
function blossom(x: number, z: number): Part[] {
  return [box(0.06, 0.36, 0.06, LOG_DARK, x, COURT, z, { rz: 8 }), ...([[-0.06, 0.34, 0, 0.2], [0.12, 0.4, 0.06, 0.16], [-0.02, 0.5, -0.06, 0.16]] as const).map(([dx, dy, dz, r]) => turned([[r * 0.5, 0], [r, r * 0.6], [r * 0.8, r * 1.2], [r * 0.2, r * 1.6]], '#efb3c4', x + dx, COURT + dy, z + dz, { sides: 7 }))];
}
/** Walls of laid logs, their ends crossing at the corners. */
function logHouse(x: number, z: number, w: number, h: number, d: number): Part[] {
  const n = Math.round(h / 0.15);
  return [box(w, h, d, LOG, x, COURT, z), ...Array.from({ length: n }, (_, i) => box(w + (i % 2 === 0 ? 0.16 : 0.05), 0.06, d + (i % 2 === 0 ? 0.05 : 0.16), i % 2 === 0 ? '#9c6f46' : LOG_DARK, x, COURT + i * (h / n) + 0.03, z))];
}

export const HERO_HALLS: readonly Recipe[] = [
  ...Object.entries(LOOKS).flatMap(([nation, ages]) => ages.map((parts, age): Recipe => ({ id: `hero_hall:${nation}@${age}`, parts }))),
  // Where the nation is not told: the same as an English Hall, one look per age.
  ...LOOKS['england']!.map((parts, age): Recipe => ({ id: age === 0 ? 'building:hero_hall' : `building:hero_hall@${age}`, parts })),
];
