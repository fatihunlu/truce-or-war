/** Economy manager: how many citizens to train and where they work. */
import { BUILDING_KINDS, RESOURCES } from '@truce-or-war/content';
import { C_UNIT, checkTrain, handleOf, idleCitizens, isCitizen, popCap, queueKinds, queueLength, stockOf } from '@truce-or-war/sim';
import { CULTURE, FAITH, U, freeSlots, gatherers, type Ctx } from './context.js';

const CITIZEN = U('citizen');
const SCOUT = U('scout');
/** Citizens wanted: a share of the population cap (per mille), at least a floor, at most a ceiling. */
const CITIZEN_SHARE_MILLI = 700;
const MIN_CITIZENS = 24;
const MAX_CITIZENS = 48;

/** Target share of gathering citizens per resource index, per mille: Ancient, then later ages. */
const LABOR_SHARE_MILLI: readonly (readonly number[])[] = [
  [450, 350, 100, 100, 0, 0, 0],
  [320, 230, 130, 170, 0, 90, 60],
];
/** Extra share for artists while a city is unsettled. */
const UNSETTLED_CULTURE_MILLI = 150;
/** A stock below this, with another above REBALANCE_HIGH, moves one worker across. */
const REBALANCE_LOW = 100;
const REBALANCE_HIGH = 700;
const WORKERS_PER_RESOURCE_FLOOR = 3;

export function citizensManager(c: Ctx): void {
  const { w, p, out, home } = c;
  let citizens = 0;
  for (let s = 0; s < w.entities.highWater; s++) if (isCitizen(w, s) && w.cols.owner[s] === p) citizens++;
  const cap = popCap(w, p);
  const want = Math.min(MAX_CITIZENS, cap, Math.max(MIN_CITIZENS, Math.floor((cap * CITIZEN_SHARE_MILLI) / 1000)));
  const homeHandle = handleOf(w.entities, home);
  if (citizens < want && queueLength(w, home) < 2 && checkTrain(w, p, homeHandle, CITIZEN) === 'ok') {
    out.push({ kind: 'train', units: [], building: homeHandle, unit: CITIZEN, count: 1 });
  }
}

/** Keeps the difficulty's number of scouts in the field; new scouts explore on their own. */
export function scoutManager(c: Ctx): void {
  const { w, p, out, home, options } = c;
  let scouts = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === p && w.cols.kind[s] === SCOUT) scouts++;
  }
  // Queued scouts count too, so one think does not queue several.
  scouts += queueKinds(w, home).filter((k) => k === SCOUT).length;
  const handle = handleOf(w.entities, home);
  if (scouts < options.scouts && checkTrain(w, p, handle, SCOUT) === 'ok') out.push({ kind: 'train', units: [], building: handle, unit: SCOUT, count: 1 });
}

/**
 * Sends idle citizens to the resource furthest below its target share. When
 * one stock is far above another, moves one worker across; while saving, for
 * an age or a Great Work, only what its price still lacks counts as poor.
 * Culture pulls workers only when a city needs calming, and Faith keeps its
 * share and no more.
 */
export function laborManager(c: Ctx): void {
  const { w, p, out, used } = c;
  const free = freeSlots(c);
  const gath = gatherers(c);
  const idle = idleCitizens(w, p).filter((h) => !used.has(h));
  let total = 0;
  for (const list of gath.values()) total += list.length;
  const base = LABOR_SHARE_MILLI[Math.min(w.sides.age[p]!, LABOR_SHARE_MILLI.length - 1)]!;
  const shares = base.map((v, r) => (r === CULTURE && c.unsettled.length > 0 ? v + UNSETTLED_CULTURE_MILLI : v));
  for (const h of idle) {
    let best = -1;
    let bestGap = 0;
    for (const [r, list] of free) {
      if (list.length === 0) continue;
      const gap = (shares[r] ?? 0) * (total + 1) - (gath.get(r)?.length ?? 0) * 1000;
      if (best < 0 || gap > bestGap) {
        best = r;
        bestGap = gap;
      }
    }
    if (best < 0) return;
    out.push({ kind: 'work', units: [h], target: free.get(best)!.shift()! });
    gath.set(best, [...(gath.get(best) ?? []), h]);
    total++;
    used.add(h);
  }
  // An unsettled city gets artists before anything else moves.
  const culture = free.get(CULTURE);
  if (c.unsettled.length > 0 && culture && culture.length > 0 && moveWorker(c, gath, culture[0]!, 0)) return;
  // While it saves, for the next age or a Great Work, workers go to what is still missing.
  const price = c.saving ? c.reserve : null;
  let low = -1;
  for (const [r, list] of free) {
    if (list.length === 0 || r === CULTURE || r === FAITH || (price && stockOf(w.sides, p, r) >= price[r]!)) continue;
    if (low < 0 || stockOf(w.sides, p, r) < stockOf(w.sides, p, low)) low = r;
  }
  if (low < 0 || (!price && stockOf(w.sides, p, low) > REBALANCE_LOW)) return;
  moveWorker(c, gath, free.get(low)![0]!, REBALANCE_HIGH, low);
}

/** Moves one worker from the richest resource holding at least `minStock` to `target`. */
function moveWorker(c: Ctx, gath: Map<number, number[]>, target: number, minStock: number, exclude = -1): boolean {
  const { w, p, out, used } = c;
  const sources = [...gath]
    .filter(([r, list]) => r !== exclude && r !== CULTURE && r !== FAITH && list.length >= WORKERS_PER_RESOURCE_FLOOR && stockOf(w.sides, p, r) >= minStock)
    .sort((a, b) => stockOf(w.sides, p, b[0]) - stockOf(w.sides, p, a[0]) || a[0] - b[0]);
  for (const [, list] of sources) {
    const h = list.find((x) => !used.has(x));
    if (h === undefined) continue;
    out.push({ kind: 'work', units: [h], target });
    used.add(h);
    return true;
  }
  return false;
}

/** Whether some citizen could use another work place for this resource. */
export function wantsSlots(c: Ctx, resource: (typeof RESOURCES)[number]): boolean {
  const r = RESOURCES.indexOf(resource);
  return BUILDING_KINDS.some((k) => k.workers?.resource === resource) && (freeSlots(c).get(r)?.length ?? 0) === 0;
}
