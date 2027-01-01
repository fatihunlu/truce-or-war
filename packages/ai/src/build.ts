/**
 * Building and expansion manager: a fixed opening, then the highest-scoring
 * building for what the side lacks right now. Each think places at most one
 * building. Ties go to the lower building index, so choices are deterministic.
 */
import { BUILDING_KINDS, ECONOMY, GREAT_WORK_KIND, GUILD_KIND, RESOURCES, buildingAge, type ResourceId } from '@truce-or-war/content';
import {
  C_BUILDING, C_COMPLETE, buildingPrice, canAfford, capitalSlot, cappedRate, countBuildings, handleOf, idleCitizens, isCitizen, limitedCities, popCap, rawRates, stockOf,
} from '@truce-or-war/sim';
import { B, findSpot, siteRegion, takeBuilders, type Ctx } from './context.js';
import { greatWorkPick, readyForGreatWork, safestCity } from './great-work.js';
import { leaningOf } from './nations.js';
import { wantsSlots } from './economy.js';
import { nearSea, overseas } from './naval.js';

/** A construction site with no progress for this long is demolished (ticks). */
const SITE_TIMEOUT = 20 * 60;
const MAX_OPEN_SITES = 2;
/** Builders sent per building (default 2). */
const BUILDERS: Readonly<Record<string, number>> = { city_center: 4, great_work: ECONOMY.maxBuilders };
/** With nowhere to put its Great Work, a side looks again after this long (ticks). */
const GREAT_WORK_RETRY = 20 * 20;
const GREAT_WORK_TURN = GREAT_WORK_RETRY / 8;

/** Workers one Farm takes. */
const FARM_WORKERS = BUILDING_KINDS.find((k) => k.id === 'farm')!.workers!.max;

/** Opening: [building id, how many in total]. Earlier entries come first. */
const OPENING: readonly (readonly [string, number])[] = [
  ['farm', 2], ['woodcutter_camp', 1], ['farm', 3], ['woodcutter_camp', 2], ['farm', 4], ['farm', 5], ['farm', 6],
  ['library', 1], ['market', 1], ['mine', 1], ['woodcutter_camp', 3], ['university', 1],
];

interface Choice {
  readonly kind: number;
  /** The city to build around. */
  readonly city: number;
  readonly score: number;
}

/** Buildings of a kind in one city, finished or not. */
function inCity(c: Ctx, city: number, kind: number): number {
  const { w } = c;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_BUILDING) !== 0 && w.cols.kind[s] === kind && w.cols.city[s] === w.cols.city[city]) n++;
  }
  return n;
}

/** Sends builders back to an abandoned site, and gives up on one that makes no progress. True when it acted. */
function tendSites(c: Ctx): boolean {
  const { w, p, out, memory } = c;
  const cols = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & (C_BUILDING | C_COMPLETE)) !== C_BUILDING || cols.owner[s] !== p) continue;
    const h = handleOf(w.entities, s);
    if (cols.progress[s]! > 0) memory.siteSeen.delete(h);
    else {
      const seen = memory.siteSeen.get(h) ?? w.tick;
      memory.siteSeen.set(h, seen);
      if (w.tick - seen >= SITE_TIMEOUT) {
        out.push({ kind: 'demolish', units: [], target: h });
        memory.siteSeen.delete(h);
        return true;
      }
    }
    let builders = 0;
    for (let u = 0; u < w.entities.highWater; u++) if (isCitizen(w, u) && cols.taskTarget[u] === h) builders++;
    if (builders > 0) continue;
    const crew = takeBuilders(c, BUILDERS[BUILDING_KINDS[cols.kind[s]!]!.id] ?? 2, siteRegion(w, cols.tileX[s]!, cols.tileY[s]!, BUILDING_KINDS[cols.kind[s]!]!.size));
    if (crew.length === 0) return false;
    out.push({ kind: 'work', units: crew, target: h });
    return true;
  }
  return false;
}

function openSites(c: Ctx): number {
  const { w, p } = c;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & (C_BUILDING | C_COMPLETE)) === C_BUILDING && w.cols.owner[s] === p) n++;
  }
  return n;
}

function place(c: Ctx, kind: number, city: number): 'placed' | 'noSpot' | 'noBuilders' {
  const id = BUILDING_KINDS[kind]!.id;
  const spot = findSpot(c, city, kind);
  if (!spot) return 'noSpot';
  const units = takeBuilders(c, BUILDERS[id] ?? 2, siteRegion(c.w, spot[0], spot[1], BUILDING_KINDS[kind]!.size));
  if (units.length === 0) return 'noBuilders';
  c.out.push({ kind: 'build', building: kind, tileX: spot[0], tileY: spot[1], units, ...(kind === GREAT_WORK_KIND ? { choice: greatWorkPick(c.w, c.p) } : {}) });
  return 'placed';
}

/** On a land apart from every enemy the Harbor comes in the opening, after the Market (decision 0069). */
const SEA_OPENING: readonly (readonly [string, number])[] = OPENING.flatMap((step) => (step[0] === 'market' ? [step, ['harbor', 1] as const] : [step]));

/** The opening steps still to take, in order. */
function openingSteps(c: Ctx): number[] {
  const opening = overseas(c) && nearSea(c, c.home) ? SEA_OPENING : OPENING;
  return [...new Set(opening.filter(([id, n]) => countBuildings(c.w, c.p, B(id)) < n).map(([id]) => B(id)))];
}

const WORK_PLACES: readonly (readonly [string, ResourceId])[] = [['farm', 'food'], ['woodcutter_camp', 'timber'], ['mine', 'metal']];

/** Room for another city, from the Classical age on. */
function wantsCity(c: Ctx): boolean {
  return c.w.sides.age[c.p]! >= 1 && limitedCities(c.w, c.p) < c.w.sides.cityLimit[c.p]!;
}

function choices(c: Ctx): Choice[] {
  const { w, p, cities, warFooting, unsettled, home } = c;
  const out: Choice[] = [];
  const count = (id: string): number => countBuildings(w, p, B(id));
  const age = w.sides.age[p]!;
  const hasSpareHands = idleCitizens(w, p).length > 0 || count('farm') * FARM_WORKERS < popCap(w, p);

  for (const [id, resource] of WORK_PLACES) {
    if (!hasSpareHands || !wantsSlots(c, resource)) continue;
    const short = stockOf(w.sides, p, RESOURCES.indexOf(resource)) < 300;
    for (const city of cities) {
      if (id === 'farm' && inCity(c, city, B('farm')) >= w.sides.farmsPerCity[p]!) continue;
      out.push({ kind: B(id), city, score: 50 + (short ? 20 : 0) });
    }
  }

  // A Harbor in every city by the sea: trade and fish, and on a land apart the way to war (decision 0069).
  const sea = overseas(c);
  for (const city of cities) if (inCity(c, city, B('harbor')) === 0 && nearSea(c, city)) out.push({ kind: B('harbor'), city, score: sea ? 66 : 33 });

  for (const city of cities) {
    const calm = !unsettled.includes(city);
    if (inCity(c, city, B('culture_center')) === 0) out.push({ kind: B('culture_center'), city, score: calm ? (count('culture_center') === 0 ? 62 : 35) : 85 });
    if (inCity(c, city, B('police_station')) === 0) out.push({ kind: B('police_station'), city, score: calm ? (count('police_station') === 0 ? 61 : 30) : 90 });
    // A temple in every city (decision 0084): Faith for its levels and clergy, and a little calm.
    if (inCity(c, city, B('temple')) === 0) out.push({ kind: B('temple'), city, score: calm ? (count('temple') === 0 ? 44 : 31) : 50 });
    if (inCity(c, city, B('market')) === 0) out.push({ kind: B('market'), city, score: 40 });
    if (inCity(c, city, B('university')) === 0) out.push({ kind: B('university'), city, score: 32 });
    // Each Library researches one tech at a time, so every city gets one (decision 0044).
    if (inCity(c, city, B('library')) === 0) out.push({ kind: B('library'), city, score: count('library') === 0 ? 55 : 36 });
  }

  if (count('barracks') === 0) out.push({ kind: B('barracks'), city: home, score: warFooting ? 95 : 60 });
  else if (age >= 1 && count('barracks') < 2) out.push({ kind: B('barracks'), city: home, score: warFooting ? 45 : 28 });
  if (age >= 1 && count('stable') === 0) out.push({ kind: B('stable'), city: home, score: warFooting ? 70 : 45 });
  else if (age >= 2 && count('stable') < 2) out.push({ kind: B('stable'), city: home, score: 26 });
  if (warFooting && count('tower') < cities.length) out.push({ kind: B('tower'), city: cities[count('tower') % cities.length]!, score: 38 });
  // Siege (decision 0072): a Workshop once at war from the difficulty's age, with a Barracks to escort its engines; a second, where the difficulty allows, from the Medieval age.
  const siege = c.options;
  if (warFooting && age >= siege.siegeFromAge && count('barracks') > 0) {
    const want = age >= 2 ? siege.siegeWorkshops : 1;
    const city = cities.find((x) => inCity(c, x, B('siege_workshop')) === 0);
    if (count('siege_workshop') < want && city !== undefined) out.push({ kind: B('siege_workshop'), city, score: count('siege_workshop') === 0 ? 48 : 27 });
  }

  // The Hall of Heroes (decision 0076): in the capital, once there are soldiers to lead; from the Classical age, or sooner at war.
  const capital = capitalSlot(w, p);
  if (capital >= 0 && count('barracks') > 0 && count('hero_hall') === 0 && (age >= 1 || warFooting)) out.push({ kind: B('hero_hall'), city: capital, score: warFooting ? 52 : 37 });

  // Explorers' Guilds (decision 0086): one as soon as the age allows, a second later on.
  if (age >= buildingAge(GUILD_KIND) && count('explorers_guild') < 2) {
    const city = cities.find((x) => inCity(c, x, GUILD_KIND) === 0);
    if (city !== undefined) out.push({ kind: GUILD_KIND, city, score: count('explorers_guild') === 0 ? 58 : 25 });
  }

  // Expansion: a new city whenever the limit allows, once the home economy stands. The second comes before more work places (decision 0081).
  if (wantsCity(c)) out.push({ kind: B('city_center'), city: home, score: limitedCities(w, p) === 1 ? 72 : 64 });

  // Each nation leans toward the buildings its powers work through (decision 0083).
  const lean = leaningOf(w, p).build;
  const score = (x: Choice): number => x.score + (lean[BUILDING_KINDS[x.kind]!.id] ?? 0);
  return out.sort((a, b) => score(b) - score(a) || a.kind - b.kind || a.city - b.city);
}

export function buildManager(c: Ctx): void {
  const { w, p } = c;
  if (tendSites(c)) return;
  // The Great Work comes before every other site, in the safest city (decision 0092). The sides look at different times, so two that wait for a third's do not begin at once.
  if (!c.rivalWork && (w.tick + p * GREAT_WORK_TURN) % GREAT_WORK_RETRY < c.options.thinkEveryTicks && readyForGreatWork(w, p) && canAfford(w.sides, p, buildingPrice(w, p, GREAT_WORK_KIND))) {
    const city = safestCity(c);
    if (city >= 0 && place(c, GREAT_WORK_KIND, city) === 'placed') return;
  }
  if (openSites(c) >= MAX_OPEN_SITES) return;
  if (c.saving) {
    // A side with a single city does not let the next age keep it waiting (decision 0081).
    const city = B('city_center');
    if (wantsCity(c) && limitedCities(w, p) === 1 && canAfford(w.sides, p, buildingPrice(w, p, city))) place(c, city, c.home);
    return;
  }
  // A building with nowhere to stand must not hold up the rest of the opening.
  for (const step of openingSteps(c)) if (!canAfford(w.sides, p, buildingPrice(w, p, step)) || place(c, step, c.home) !== 'noSpot') return;
  const raw = rawRates(w);
  for (const choice of choices(c)) {
    const price = buildingPrice(w, p, choice.kind);
    if (!canAfford(w.sides, p, price)) {
      // Save for it, unless nothing is coming in of what is missing.
      const hopeless = RESOURCES.some((_, r) => stockOf(w.sides, p, r) < price[r]! && cappedRate(w, raw, p, r) === 0);
      if (hopeless) continue;
      return;
    }
    const result = place(c, choice.kind, choice.city);
    if (result === 'placed' || result === 'noBuilders') return;
  }
}
