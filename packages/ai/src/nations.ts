/**
 * How each nation's AI leans toward its own powers (decision 0083): a seafaring
 * merchant builds for trade, a nation of riders raises Stables, strikes more
 * often and burns what it passes for the loot; artists raise Culture Centers,
 * scholars Libraries, fishers Harbors, a vast land more cities, and a nation
 * of foot soldiers fields more of them. Leanings only shift choices the
 * side would weigh anyway; the rules are the same for every side.
 */
import { NATIONS, UNIT_KINDS, isSpecialForm, unitForm } from '@truce-or-war/content';
import { C_BUILDING, C_COMPLETE, atWar, handleOf, isCityCentre, isVisible, slotOf, type World } from '@truce-or-war/sim';
import { tile, type Ctx } from './context.js';

export interface Leaning {
  /** Added to the score of a building the side is considering, by id. */
  readonly build: Readonly<Record<string, number>>;
  /** Time between waves and soldiers per wave, per mille of the difficulty's. */
  readonly waveEveryMilli: number;
  readonly waveMinMilli: number;
  /** Added to a unit's training score by its class: a nation that trains riders faster fields more of them. */
  readonly unitClass: Readonly<Partial<Record<string, number>>>;
  /** Idle riders set fire to enemy buildings near them, this many together (0 = never). */
  readonly raidMin: number;
}

const PLAIN: Leaning = { build: {}, unitClass: {}, waveEveryMilli: 1000, waveMinMilli: 1000, raidMin: 0 };
const LEANINGS: Readonly<Record<string, Partial<Leaning>>> = {
  england: { build: { harbor: 20 } },
  turkiye: { build: { stable: 12 }, unitClass: { cavalry: 30 } },
  mongolia: { build: { stable: 20 }, waveEveryMilli: 800, waveMinMilli: 800, raidMin: 5 },
  france: { build: { culture_center: 15 } },
  germany: { unitClass: { infantry: 15 } },
  china: { build: { library: 12 } },
  japan: { build: { harbor: 15 } },
  russia: { build: { city_center: 8 } },
};

export function leaningOf(w: World, p: number): Leaning {
  return { ...PLAIN, ...LEANINGS[NATIONS[w.sides.nation[p]!]?.id ?? ''] };
}

/** What a special unit is worth over the common one it replaces, in trainManager's scores: about an age. */
const SPECIAL_SCORE = 60;

/** The unit as this side fields it, and what its nation adds to its score: its own special unit, and the class it leans to. */
export function fielded(w: World, p: number, unit: number): { readonly bonus: Readonly<Partial<Record<string, number>>>; readonly extra: number } {
  const k = unitForm(w.sides.nation[p]!, w.sides.age[p]!, unit)!;
  return { bonus: k.bonus, extra: (isSpecialForm(w.sides.nation[p]!, w.sides.age[p]!, unit) ? SPECIAL_SCORE : 0) + (leaningOf(w, p).unitClass[k.unitClass ?? ''] ?? 0) };
}

/** How near an enemy building must be to raiders (tiles). */
const RAID_TILES = 18;

/**
 * Raiders: idle riders at war burn the nearest enemy building they see, not a
 * City Center, for the loot. Returns the riders sent, so the wave leaves them.
 */
export function raidManager(c: Ctx, idle: readonly number[]): ReadonlySet<number> {
  const { w, p, out } = c;
  const sent = new Set<number>();
  const min = leaningOf(w, p).raidMin;
  if (min === 0) return sent;
  const cols = w.cols;
  const riders = idle.filter((h) => UNIT_KINDS[cols.kind[slotOf(h)]!]!.unitClass === 'cavalry');
  if (riders.length < min) return sent;
  const x = tile(cols.posX[slotOf(riders[0]!)]!);
  const y = tile(cols.posY[slotOf(riders[0]!)]!);
  let best = -1;
  let bestD = RAID_TILES * RAID_TILES + 1;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE) || !atWar(w.sides, p, cols.owner[s]!) || isCityCentre(w, s)) continue;
    const bx = tile(cols.posX[s]!);
    const by = tile(cols.posY[s]!);
    const d = (bx - x) * (bx - x) + (by - y) * (by - y);
    if (d < bestD && isVisible(w, p, bx, by)) {
      best = s;
      bestD = d;
    }
  }
  if (best < 0) return sent;
  const near = riders.filter((h) => {
    const dx = tile(cols.posX[slotOf(h)]!) - x;
    const dy = tile(cols.posY[slotOf(h)]!) - y;
    return dx * dx + dy * dy <= RAID_TILES * RAID_TILES;
  });
  if (near.length < min) return sent;
  out.push({ kind: 'attack', units: near, target: handleOf(w.entities, best) });
  for (const h of near) sent.add(h);
  return sent;
}
