/**
 * Nations. Names are data and may change. In Stage 1 nations differ by how
 * many soldiers one production yields, per unit and age (1, 2 or 3).
 * Each nation also carries its flag as a few drawing layers, so the menu
 * and the renderer draw the same flag from the same data.
 */

/**
 * One layer of a flag, on a 90 x 60 canvas (3:2). Layers are drawn in order.
 * Stripes split the whole flag into equal bands; rects, discs and stars use
 * canvas units. A crescent is a disc followed by a smaller disc in the field colour.
 */
export type FlagLayer =
  | { readonly kind: 'field'; readonly color: string }
  | { readonly kind: 'hstripes'; readonly colors: readonly string[] }
  | { readonly kind: 'vstripes'; readonly colors: readonly string[] }
  | { readonly kind: 'rect'; readonly color: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number }
  | { readonly kind: 'disc'; readonly color: string; readonly cx: number; readonly cy: number; readonly r: number }
  /** Five-pointed star; `turn` rotates it in turns (0 = one point up). */
  | { readonly kind: 'star'; readonly color: string; readonly cx: number; readonly cy: number; readonly r: number; readonly turn: number };

export const FLAG_WIDTH = 90;
export const FLAG_HEIGHT = 60;

export interface NationKind {
  readonly id: string;
  readonly nameKey: string;
  /** Soldiers per production, per unit id, one entry per age (missing = 1). */
  readonly batch: Readonly<Record<string, readonly number[]>>;
  /** How long an AI of this nation waits before it offers trade, per mille of the difficulty's time: below 1000 its merchants are eager, above it they take their time (decision 0074). */
  readonly tradePaceMilli: number;
  readonly flag: readonly FlagLayer[];
}

/**
 * Order is the nation index used in state, and the menu order. Changing it
 * changes the content fingerprint, so older saves and replays are refused.
 */
export const NATIONS: readonly NationKind[] = [
  {
    id: 'england', nameKey: 'nation.england.name', tradePaceMilli: 800,
    // Foot and missile troops: infantry and ranged come in larger batches.
    batch: {
      spearman: [1, 2, 2, 2],
      archer: [1, 1, 2, 3],
      light_cavalry: [1, 1, 1, 2],
      swordsman: [1, 2, 2, 2],
      heavy_cavalry: [1, 1, 1, 2],
      musketeer: [1, 1, 1, 3],
    },
    flag: [
      { kind: 'field', color: '#ffffff' },
      { kind: 'rect', color: '#ce1124', x: 39, y: 0, w: 12, h: 60 },
      { kind: 'rect', color: '#ce1124', x: 0, y: 24, w: 90, h: 12 },
    ],
  },
  {
    id: 'turkiye', nameKey: 'nation.turkiye.name', tradePaceMilli: 750,
    // Horse peoples: cavalry and archers come in larger batches early.
    batch: {
      spearman: [1, 1, 2, 2],
      archer: [1, 2, 2, 2],
      light_cavalry: [1, 2, 2, 3],
      swordsman: [1, 1, 1, 2],
      heavy_cavalry: [1, 1, 2, 2],
      musketeer: [1, 1, 1, 2],
    },
    flag: [
      { kind: 'field', color: '#e30a17' },
      { kind: 'disc', color: '#ffffff', cx: 33, cy: 30, r: 15 },
      { kind: 'disc', color: '#e30a17', cx: 36.75, cy: 30, r: 12 },
      { kind: 'star', color: '#ffffff', cx: 53, cy: 30, r: 7.5, turn: -0.25 },
    ],
  },
  {
    id: 'france', nameKey: 'nation.france.name', tradePaceMilli: 1000,
    // Knights: heavy cavalry and swordsmen come in larger batches.
    batch: {
      spearman: [1, 1, 2, 2],
      archer: [1, 1, 1, 2],
      light_cavalry: [1, 1, 2, 2],
      swordsman: [1, 2, 2, 2],
      heavy_cavalry: [1, 2, 2, 3],
      musketeer: [1, 1, 1, 2],
    },
    flag: [{ kind: 'vstripes', colors: ['#0055a4', '#ffffff', '#ef4135'] }],
  },
  {
    id: 'germany', nameKey: 'nation.germany.name', tradePaceMilli: 1150,
    // Heavy foot: spearmen and swordsmen come in the largest batches.
    batch: {
      spearman: [1, 2, 2, 3],
      archer: [1, 1, 1, 2],
      light_cavalry: [1, 1, 1, 2],
      swordsman: [1, 2, 2, 3],
      heavy_cavalry: [1, 1, 2, 2],
      musketeer: [1, 1, 1, 2],
    },
    flag: [{ kind: 'hstripes', colors: ['#000000', '#dd0000', '#ffce00'] }],
  },
  {
    id: 'mongolia', nameKey: 'nation.mongolia.name', tradePaceMilli: 700,
    // Steppe riders: light cavalry comes in the largest batches of all (the only 3 in the Medieval Age), archers early.
    batch: {
      spearman: [1, 1, 1, 2],
      archer: [1, 2, 2, 2],
      light_cavalry: [1, 2, 3, 3],
      swordsman: [1, 1, 1, 2],
      heavy_cavalry: [1, 1, 2, 2],
      musketeer: [1, 1, 1, 2],
    },
    // Red-blue-red with a simplified gold emblem in the hoist stripe: flame, sun, crescent, bars, disc and pillars.
    flag: [
      { kind: 'vstripes', colors: ['#c4272f', '#015197', '#c4272f'] },
      { kind: 'star', color: '#f9cf02', cx: 15, cy: 8, r: 3.5, turn: 0 },
      { kind: 'disc', color: '#f9cf02', cx: 15, cy: 19.5, r: 5 },
      { kind: 'disc', color: '#c4272f', cx: 15, cy: 17.6, r: 4.6 },
      { kind: 'disc', color: '#f9cf02', cx: 15, cy: 15, r: 3.2 },
      { kind: 'rect', color: '#f9cf02', x: 9, y: 27, w: 12, h: 2.2 },
      { kind: 'disc', color: '#f9cf02', cx: 15, cy: 37, r: 4.6 },
      { kind: 'rect', color: '#f9cf02', x: 9, y: 44.8, w: 12, h: 2.2 },
      { kind: 'rect', color: '#f9cf02', x: 5, y: 27, w: 2.2, h: 23 },
      { kind: 'rect', color: '#f9cf02', x: 22.8, y: 27, w: 2.2, h: 23 },
    ],
  },
  {
    id: 'china', nameKey: 'nation.china.name', tradePaceMilli: 900,
    // Massed ranks: spearmen and archers come in larger batches, musketeers in the largest late.
    batch: {
      spearman: [1, 2, 2, 2],
      archer: [1, 2, 2, 2],
      light_cavalry: [1, 1, 1, 2],
      swordsman: [1, 1, 2, 2],
      heavy_cavalry: [1, 1, 1, 2],
      musketeer: [1, 1, 2, 3],
    },
    // One large star and four small ones, each small star pointing at the large one.
    flag: [
      { kind: 'field', color: '#ee1c25' },
      { kind: 'star', color: '#ffff00', cx: 15, cy: 15, r: 9, turn: 0 },
      { kind: 'star', color: '#ffff00', cx: 30, cy: 6, r: 3, turn: -0.336 },
      { kind: 'star', color: '#ffff00', cx: 36, cy: 12, r: 3, turn: -0.273 },
      { kind: 'star', color: '#ffff00', cx: 36, cy: 21, r: 3, turn: -0.206 },
      { kind: 'star', color: '#ffff00', cx: 30, cy: 27, r: 3, turn: -0.143 },
    ],
  },
  {
    id: 'japan', nameKey: 'nation.japan.name', tradePaceMilli: 1400,
    // Archers and swordsmen come in larger batches.
    batch: {
      spearman: [1, 1, 2, 2],
      archer: [1, 2, 2, 3],
      light_cavalry: [1, 1, 1, 2],
      swordsman: [1, 2, 2, 2],
      heavy_cavalry: [1, 1, 1, 2],
      musketeer: [1, 1, 2, 2],
    },
    flag: [
      { kind: 'field', color: '#ffffff' },
      { kind: 'disc', color: '#bc002d', cx: 45, cy: 30, r: 18 },
    ],
  },
  {
    id: 'russia', nameKey: 'nation.russia.name', tradePaceMilli: 1250,
    // Streltsy and Cossacks: musketeers come in the largest batches, light cavalry late.
    batch: {
      spearman: [1, 1, 2, 2],
      archer: [1, 1, 1, 2],
      light_cavalry: [1, 1, 2, 3],
      swordsman: [1, 1, 1, 2],
      heavy_cavalry: [1, 1, 2, 2],
      musketeer: [1, 2, 2, 3],
    },
    flag: [{ kind: 'hstripes', colors: ['#ffffff', '#0039a6', '#d52b1e'] }],
  },
];

/**
 * Cost and time trade-off of a batch, per mille of one unit's price and
 * time, by batch size (index 0 = 1 soldier). Larger batches are cheaper and
 * faster per soldier but cost more up front and take longer to arrive.
 */
export const BATCH = {
  costMilli: [1000, 1900, 2700],
  timeMilli: [1000, 1500, 1900],
} as const;

export function nationIndex(id: string): number {
  return NATIONS.findIndex((n) => n.id === id);
}

/** Corner points of a five-pointed star as [x, y] pairs, for SVG and canvas alike. */
export function starPoints(cx: number, cy: number, r: number, turn: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = (turn + i / 10) * Math.PI * 2 - Math.PI / 2;
    const d = i % 2 === 0 ? r : r * 0.382;
    pts.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d]);
  }
  return pts;
}
