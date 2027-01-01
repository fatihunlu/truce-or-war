/**
 * Upgrades manager (decisions 0050, 0051, 0073): when the side has resources
 * to spare, a level for the soldier kind it fields most, an addition to a
 * city, and levels for its towers, workshops and temples. Never while saving for the next age; one order per think.
 */
import { BUILDING_KINDS, CITY_WORKS, RESOURCES, UNIT_KINDS } from '@truce-or-war/content';
import {
  C_BUILDING, C_COMPLETE, C_UNIT, HARBOR_KIND, SIEGE_WORKSHOP_KIND, TEMPLE_KIND, checkCityWork, checkSeaTrade, seaTradePrice, buildingLevelPrice, buildingPath, buildingPaths, checkBuildingUpgrade, checkUnitUpgrade, handleOf, stockOf, unitLevel, unitLevelPrice, workLevel, workPriceFor,
} from '@truce-or-war/sim';
import type { Ctx } from './context.js';

/** Only spend when every resource of the price is held this many times over (per mille). */
const SPARE_MILLI = 1800;
/** A kind needs this many soldiers in the field before it is worth a level. */
const MIN_SOLDIERS = 4;
const MIN_ENGINES = 2;

function spare(c: Ctx, price: readonly number[]): boolean {
  // What is kept back for a Great Work is not to spare (decision 0092).
  return price.every((v, r) => v === 0 || (stockOf(c.w.sides, c.p, r) - (c.reserve?.[r] ?? 0)) * 1000 >= v * SPARE_MILLI);
}

export function upgradeManager(c: Ctx): void {
  const { w, p, out } = c;
  if (c.saving) return;
  const cols = w.cols;
  const fielded = new Array<number>(UNIT_KINDS.length).fill(0);
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (cols.mask[s]! & C_UNIT) !== 0 && cols.owner[s] === p) fielded[cols.kind[s]!] = (fielded[cols.kind[s]!] ?? 0) + 1;
  }
  // Soldiers: the most fielded kind first.
  // Siege engines come in fewer numbers, so fewer earn a level (decision 0072).
  const kinds = UNIT_KINDS.map((_, k) => k)
    .filter((k) => fielded[k]! >= (UNIT_KINDS[k]!.unitClass === 'siege' ? MIN_ENGINES : MIN_SOLDIERS))
    .sort((a, b) => fielded[b]! - fielded[a]! || a - b);
  for (const k of kinds) {
    const price = unitLevelPrice(k, unitLevel(w, p, k) + 1);
    if (!price || !spare(c, price)) continue;
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] !== 1 || (cols.mask[s]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE) || cols.owner[s] !== p) continue;
      const h = handleOf(w.entities, s);
      if (checkUnitUpgrade(w, p, h, k) !== 'ok') continue;
      out.push({ kind: 'upgradeUnit', units: [], building: h, unit: k });
      return;
    }
  }
  // Sea Trade: one level serves every Harbor (decision 0069).
  const trade = seaTradePrice(w.sides.seaTrade[p]! + 1);
  if (trade && spare(c, trade)) {
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] !== 1 || cols.kind[s] !== HARBOR_KIND || (cols.mask[s]! & C_BUILDING) === 0 || cols.owner[s] !== p) continue;
      const h = handleOf(w.entities, s);
      if (checkSeaTrade(w, p, h) !== 'ok') continue;
      out.push({ kind: 'upgradeSeaTrade', units: [], building: h });
      return;
    }
  }
  // City works: the resource it holds least of first; its oldest city first.
  const works = CITY_WORKS.map((_, k) => k)
    .sort((a, b) => stockOf(w.sides, p, RESOURCES.indexOf(CITY_WORKS[a]!.resource)) - stockOf(w.sides, p, RESOURCES.indexOf(CITY_WORKS[b]!.resource)) || a - b);
  for (const city of c.cities) {
    // One at a time, so its resources are not tied up in a queue.
    if (cols.workNow[city] !== 0) continue;
    for (const k of works) {
      const price = workPriceFor(w, p, k, workLevel(w, city, k) + 1);
      const h = handleOf(w.entities, city);
      if (!price || !spare(c, price) || checkCityWork(w, p, h, k) !== 'ok') continue;
      out.push({ kind: 'upgradeCityWork', units: [], building: h, work: k });
      return;
    }
  }
  // Towers (and Harbors): keep to the path taken; a new tower alternates paths by slot, so defences mix.
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE) || cols.owner[s] !== p) continue;
    const paths = buildingPaths(cols.kind[s]!);
    // Buildings that shoot, the Siege Workshop's works (decision 0072) and the temple's (decision 0084).
    if (paths.length === 0 || (!BUILDING_KINDS[cols.kind[s]!]?.attack && cols.kind[s] !== SIEGE_WORKSHOP_KIND && cols.kind[s] !== TEMPLE_KIND)) continue;
    const path = buildingPath(w, s) >= 0 ? buildingPath(w, s) : s % paths.length;
    const price = buildingLevelPrice(cols.kind[s]!, path, cols.upTier[s]! + 1);
    const h = handleOf(w.entities, s);
    if (!price || !spare(c, price) || checkBuildingUpgrade(w, p, h, path) !== 'ok') continue;
    out.push({ kind: 'upgradeBuilding', units: [], building: h, path });
    return;
  }
}
