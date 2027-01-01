/**
 * UI digest: a read-only summary of one side's economy and an inspected
 * building, built in the Worker for the HUD. Never mutates the world.
 */
import { AGES, BUILDING_KINDS, CITY_STATE, CITY_STATES, CITY_WORKS, CLERGY_KIND, EXPEDITIONS, EXPEDITION_GOALS, GUILD_KIND, HERO_KIND, POLICE, SEA_TRADE, RESOURCES, RESOURCE_COUNT, REVOLT, TECHS, UNIT_KINDS, VICTORY, stabilityState, buildingAge, upgradeAge } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { handleOf, isAlive, slotOf } from './ecs/entities.js';
import { MISSION_SLOTS, RELATION_WIDTH, atWar } from './sides.js';
import { allied, checkBreakAlliance, checkCancelTrade, checkDeclareWar, checkProposal, lastAnswer, pendingProposal, relationScore, sameTeam, trading } from './systems/diplomacy.js';
import { batchSize, unitAge, unitArmor, unitAttack, unitMaxHp } from './units/stats.js';
import {
  buildingAttack, buildingLevel, buildingLevelPrice, buildingPath, buildingPaths, checkBuildingUpgrade, checkUnitUpgrade, progressMilli, unitLevel, unitLevelCount, unitLevelData,
  unitLevelPrice, unitUpgradeInProgress,
} from './systems/upgrades.js';
import { activeResearch, checkAdvance, idleLibrary, libraries, techStatus, techTally } from './systems/research.js';
import { territoryCounts } from './systems/territory.js';
import { isExplored, isVisible } from './systems/fog.js';
import { checkGift, giftPrice, guardSlots, guardsWanted, isBesieged } from './systems/city-states.js';
import { standingWith, stateCitySlot, stateTie, tieAmount } from './systems/state-powers.js';
import { ORDER_IDLE } from './systems/combat.js';
import { tileOfFx } from './nav/grid.js';
import { hasWon, isConquest, landTileCount, matchWinner, scoreOf, victoryReason } from './systems/victory.js';
import type { AgeInfo, BuildingInfo, BuildingUpgradeInfo, CapturedCapital, CityStateInfo, ExpeditionNews, GreatWorkInfo, GuildInfo, HarborInfo, HeroInfo, SiegeWorkshopInfo, UnitUpgradeInfo, CityStatus, CityWorksInfo, DigestMessage, FaithInfo, IntelInfo, JobCount, MatchInfo, PoliceInfo, ProductionEntry, ResearchInfo, SideInfo, TrainOption, WorkPlace } from '@truce-or-war/protocol';
import { C_CAPITAL, C_CARRIED, C_COMPLETE, C_MOVING, C_UNIT } from './ecs/columns.js';
import { buildingPrice, buildingSlot, countBuildings, isBuilding, kindOf, maxHp } from './buildings/buildings.js';
import { capitalSlot, citySlots, limitedCities, provinceSlots } from './buildings/cities.js';
import { stockOf } from './sides.js';
import { cappedRate, commerceLimit, idleCitizens, provinceIncome, rawRates } from './systems/economy.js';
import { checkTrain, frontTicks, hasRally, popCap, popUsed, queueBatches, queueKinds, unitCount, unitPrice } from './systems/production.js';
import { FX_ONE, floorDiv } from './math/fixed.js';
import { POLICE_STATION, checkPoliceUpgrade, policeActive, stationOf, upgradePrice } from './systems/police.js';
import { rebelsOf } from './systems/revolt.js';
import { hungerSecondsLeft, stabilityParts } from './systems/stability.js';
import { TASK_GATHER, assignedWorkers, isCitizen } from './systems/tasks.js';
import { NO_TEAM, firstStateSide, type World } from './world.js';
import { HARBOR_KIND, checkSeaTrade, harborBoats, harborCatchMilli, harborLevel, harborTowers, harborTrade, seaTradeMilli, seaTradePrice } from './systems/harbor.js';
import { checkCityWork, workAgeFor, workGain, workInProgress, workQueue, workLevel, workPriceFor } from './systems/city-works.js';
import { fishersAt } from './systems/fishing.js';
import { inHeroAura } from './systems/hero.js';
import { bestTempleLevel, clergyLimit } from './systems/religion.js';
import { checkExpedition, expeditionWealth } from './systems/expeditions.js';
import { partiesAway } from './systems/parties.js';
import { intelCode, returnOdds } from './systems/missionary.js';
import { SIEGE_WORKSHOP_KIND, priceOffAt, sideRepairMilli, sideSiegeDamageMilli, trainOffAt } from './systems/siege.js';

function cityStatus(w: World, city: number): CityStatus {
  const c = w.cols;
  const handle = c.city[city]!;
  const { target, ...parts } = stabilityParts(w, city);
  const station = stationOf(w, handle);
  const half = kindOf(w, city).size >> 1;
  return {
    handle,
    capital: (c.mask[city]! & C_CAPITAL) !== 0,
    tileX: c.tileX[city]! + half,
    tileY: c.tileY[city]! + half,
    stability: c.stability[city]!,
    target,
    state: stabilityState(c.stability[city]!),
    loseSeconds: c.revolt[city]! > 0 ? Math.ceil(Math.max(0, REVOLT.loseAfterTicks - c.revolt[city]!) / TICK_RATE) : 0,
    rebels: rebelsOf(w, handle),
    policeTier: station >= 0 ? c.policeLevel[station]! + 1 : 0,
    policeOnDuty: station >= 0 && policeActive(w, station),
    parts,
  };
}

/** Gather workers (walking or working) per target building handle, in one pass. */
function gatherCounts(w: World): Map<number, number> {
  const c = w.cols;
  const out = new Map<number, number>();
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && c.task[s] === TASK_GATHER) out.set(c.taskTarget[s]!, (out.get(c.taskTarget[s]!) ?? 0) + 1);
  }
  return out;
}

/** The side's finished buildings that employ workers, with how many they have, ascending by handle. */
function workPlaces(w: World, player: number, gathering: ReadonlyMap<number, number>): WorkPlace[] {
  const c = w.cols;
  const out: WorkPlace[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isBuilding(w, s) || c.owner[s] !== player || (c.mask[s]! & C_COMPLETE) === 0) continue;
    const jobs = kindOf(w, s).workers;
    if (!jobs) continue;
    const handle = handleOf(w.entities, s);
    out.push({ handle, workers: gathering.get(handle) ?? 0, slots: jobs.max });
  }
  return out.sort((a, b) => a.handle - b.handle);
}

const FARM_KIND = BUILDING_KINDS.findIndex((k) => k.id === 'farm');

/**
 * Per resource: workers assigned, and the work places the side's finished
 * cities allow. A kind limited per city (Farms by the side's farms per city,
 * others by `perCity`) counts every place its cities could hold, built or
 * not; a kind with no such limit (camps, mines) counts the places built.
 */
function jobCounts(w: World, player: number, gathering: ReadonlyMap<number, number>): JobCount[] {
  const c = w.cols;
  const workers = new Array<number>(RESOURCE_COUNT).fill(0);
  const built = new Array<number>(RESOURCE_COUNT).fill(0);
  const cities = citySlots(w, player).filter((s) => (c.mask[s]! & C_COMPLETE) !== 0).length;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isBuilding(w, s) || c.owner[s] !== player) continue;
    const jobs = kindOf(w, s).workers;
    if (!jobs) continue;
    const r = RESOURCES.indexOf(jobs.resource);
    workers[r] = workers[r]! + (gathering.get(handleOf(w.entities, s)) ?? 0);
    if ((c.mask[s]! & C_COMPLETE) !== 0 && perCityLimit(w, player, kindOf(w, s)) === 0) built[r] = built[r]! + jobs.max;
  }
  const capacity = new Array<number>(RESOURCE_COUNT).fill(0);
  const limited = new Array<boolean>(RESOURCE_COUNT).fill(false);
  for (const k of BUILDING_KINDS) {
    const limit = perCityLimit(w, player, k);
    if (!k.workers || limit === 0) continue;
    const r = RESOURCES.indexOf(k.workers.resource);
    capacity[r] = capacity[r]! + cities * limit * k.workers.max;
    limited[r] = true;
  }
  return workers.map((n, r) => ({ workers: n, slots: built[r]! + capacity[r]!, perCity: limited[r]! }));
}

/** How many of a building kind one city may hold (0 = no limit per city). */
function perCityLimit(w: World, player: number, k: (typeof BUILDING_KINDS)[number]): number {
  return k === BUILDING_KINDS[FARM_KIND] ? w.sides.farmsPerCity[player]! : k.perCity;
}

function workersAt(w: World, handle: number): number[] {
  const c = w.cols;
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && c.task[s] === TASK_GATHER && c.taskTarget[s] === handle) out.push(handleOf(w.entities, s));
  }
  return out;
}

function finishedBuildings(w: World, player: number, kind: number): number {
  const c = w.cols;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) if (isBuilding(w, s) && c.owner[s] === player && c.kind[s] === kind && (c.mask[s]! & C_COMPLETE) !== 0) n++;
  return n;
}

function citizenHandles(w: World, player: number): number[] {
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) if (isCitizen(w, s) && w.cols.owner[s] === player) out.push(handleOf(w.entities, s));
  return out;
}

function policeInfo(w: World, player: number, handle: number, b: number): PoliceInfo {
  const c = w.cols;
  const level = c.policeLevel[b]!;
  const next = POLICE.tiers[level + 1];
  const timer = c.policeTimer[b]!;
  return {
    tier: level + 1,
    maxTier: POLICE.tiers.length,
    officers: POLICE.tiers[level]!.officers,
    lost: c.policeLost[b]!,
    onDuty: policeActive(w, b),
    upgradeCode: checkPoliceUpgrade(w, player, handle),
    upgradePrice: upgradePrice(level),
    upgradeMilli: next && timer > 0 ? Math.floor(((next.upgradeTicks - timer) * 1000) / next.upgradeTicks) : 0,
  };
}

/** The finished own city of a building, as a status, or null. */
function ownCityStatus(w: World, player: number, b: number): CityStatus | null {
  const c = w.cols;
  const city = c.city[b]!;
  if (city === 0 || !isAlive(w.entities, city)) return null;
  const s = slotOf(city);
  if (c.owner[s] !== player || (c.mask[s]! & C_COMPLETE) === 0) return null;
  return cityStatus(w, s);
}

/** A unit kind's levels for the side, as the training panel shows them (decision 0050). */
function unitUpgradeInfo(w: World, player: number, handle: number, unit: number): UnitUpgradeInfo | null {
  const levels = unitLevelCount(unit);
  if (levels === 0) return null;
  const level = unitLevel(w, player, unit);
  const data = unitLevelData(unit, level + 1);
  const busy = unitUpgradeInProgress(w, player, unit);
  return {
    level,
    levels,
    hp: unitMaxHp(w, player, unit),
    attack: unitAttack(w, player, unit),
    armor: unitArmor(w, player, unit),
    next: data
      ? { level: level + 1, hp: data.hp, attack: data.attack, armor: data.armor, price: unitLevelPrice(unit, level + 1)!, ticks: data.ticks, age: upgradeAge(unitAge(unit), level + 1), code: checkUnitUpgrade(w, player, handle, unit), catchMilli: data.catchMilli ?? 0 }
      : null,
    upgrading: busy.ticks > 0,
    here: busy.ticks > 0 && busy.building === handle,
    progressMilli: busy.ticks > 0 && data ? progressMilli(busy.ticks, data.ticks) : 0,
  };
}

/** A building's upgrade paths, as its panel shows them (decision 0051). */
function buildingUpgradeInfo(w: World, player: number, handle: number, b: number): BuildingUpgradeInfo | null {
  const kind = w.cols.kind[b]!;
  const paths = buildingPaths(kind);
  if (paths.length === 0) return null;
  const path = buildingPath(w, b);
  const level = buildingLevel(w, b);
  const options = paths
    .map((p, i) => ({ p, i }))
    .filter(({ i }) => path < 0 || i === path)
    .map(({ p, i }) => {
      const l = p.levels[level];
      return {
        path: i,
        levels: p.levels.length,
        next: l
          ? {
              level: level + 1, age: upgradeAge(buildingAge(kind), level + 1), damage: l.damage, rangeTiles: l.rangeTiles, attackTicks: l.attackTicks, hp: l.hp, splashTenths: l.splashTenths, splashMilli: l.splashMilli,
              price: buildingLevelPrice(kind, i, level + 1)!, ticks: l.ticks, towers: l.towers ?? 0, boats: l.boats ?? 0, trade: l.trade ?? 0,
              trainMilli: l.trainMilli ?? 0, priceMilli: l.priceMilli ?? 0, repairMilli: l.repairMilli ?? 0, siegeDamageMilli: l.siegeDamageMilli ?? 0,
            }
          : null,
        code: checkBuildingUpgrade(w, player, handle, i),
      };
    });
  // A Siege Workshop's levels give no weapon (decision 0072).
  const atk = buildingAttack(w, b) ?? { damage: 0, attackTicks: 0, rangeTiles: 0, splashTenths: 0 };
  const timer = w.cols.upTimer[b]!;
  const working = path >= 0 ? paths[path]!.levels[level] : undefined;
  return {
    path,
    level,
    options,
    upgrading: timer > 0,
    progressMilli: timer > 0 && working ? progressMilli(timer, working.ticks) : 0,
    damage: atk.damage,
    attackTicks: atk.attackTicks,
    rangeTiles: atk.rangeTiles,
    splashTenths: atk.splashTenths,
  };
}

/** A Siege Workshop's gains and its side's, as its panel shows them (decision 0072). */
function siegeInfo(w: World, player: number, b: number): SiegeWorkshopInfo {
  return {
    level: buildingLevel(w, b),
    levels: buildingPaths(w.cols.kind[b]!)[0]?.levels.length ?? 0,
    trainMilli: trainOffAt(w, b),
    priceMilli: priceOffAt(w, b),
    repairMilli: sideRepairMilli(w, player),
    siegeDamageMilli: sideSiegeDamageMilli(w, player),
  };
}

/** A City Center's works, as its panel shows them (decision 0073). */
function cityWorksInfo(w: World, player: number, handle: number, b: number): CityWorksInfo {
  const busy = workInProgress(w, b);
  const total = busy.work >= 0 ? CITY_WORKS[busy.work]!.levels[workLevel(w, b, busy.work)]!.ticks : 0;
  return {
    works: CITY_WORKS.map((k, work) => {
      const level = workLevel(w, b, work);
      const data = k.levels[level];
      return {
        work,
        level,
        levels: k.levels.length,
        ...workGain(work, level),
        next: data
          ? { level: level + 1, age: workAgeFor(w, player, level + 1), outputMilli: data.outputMilli, commerce: data.commerce, price: workPriceFor(w, player, work, level + 1)!, ticks: data.ticks, code: checkCityWork(w, player, handle, work) }
          : null,
      };
    }),
    now: busy.work,
    queue: workQueue(w, b),
    progressMilli: busy.work >= 0 ? progressMilli(busy.ticks, total) : 0,
  };
}

/** A Harbor and its side's Sea Trade, as the Harbor's panel shows them (decision 0069). */
function harborInfo(w: World, player: number, handle: number, b: number): HarborInfo {
  const level = w.sides.seaTrade[player]!;
  const data = SEA_TRADE[level];
  const timer = w.sides.seaTradeTimer[player]!;
  return {
    level: harborLevel(w, b),
    towers: harborTowers(w, b),
    boats: fishersAt(w, handle),
    boatSlots: harborBoats(w, b),
    tradePerMin: harborTrade(w, b),
    catchMilli: harborCatchMilli(w, b),
    seaTrade: {
      level,
      levels: SEA_TRADE.length,
      tradeMilli: seaTradeMilli(w, player),
      next: data
        ? { level: level + 1, tradeMilli: data.tradeMilli, commerce: data.commerce, price: seaTradePrice(level + 1)!, ticks: data.ticks, age: upgradeAge(0, level + 1), code: checkSeaTrade(w, player, handle) }
        : null,
      upgrading: timer > 0,
      here: timer > 0 && w.sides.seaTradeAt[player] === handle,
      progressMilli: timer > 0 && data ? progressMilli(timer, data.ticks) : 0,
    },
  };
}

/** An Explorers' Guild, as its panel shows it (decision 0086). */
function guildInfo(w: World, player: number, handle: number, b: number): GuildInfo {
  const goal = w.cols.partyGoal[b]! - 1;
  const trip = goal >= 0 ? w.cols.partyTrip[b]! : -1;
  const left = w.cols.partyTimer[b]!;
  const ticks = EXPEDITIONS.trips[trip]?.ticks ?? 1;
  return {
    goal,
    trip,
    secondsLeft: Math.ceil(left / TICK_RATE),
    progressMilli: goal >= 0 ? progressMilli(left, ticks) : 0,
    away: partiesAway(w, player, b),
    options: EXPEDITION_GOALS.flatMap((_, g) => EXPEDITIONS.trips.map((_t, i) => ({ goal: g, trip: i, wealth: expeditionWealth(w, player, i, b), code: checkExpedition(w, player, handle, g, i) }))),
  };
}

/** The last expedition of the side that ended. */
function expeditionNews(w: World, player: number): ExpeditionNews {
  const s = w.sides;
  const tile = s.partyTile[player]!;
  return { seq: s.partySeq[player]!, goal: s.partyGoal[player]!, trip: s.partyTrip[player]!, lost: s.partyLost[player] === 1, tileX: tile % w.map.width, tileY: floorDiv(tile, w.map.width) };
}

function inspect(w: World, player: number, handle: number): BuildingInfo | null {
  const b = buildingSlot(w, handle);
  if (b < 0) return null;
  const c = w.cols;
  const k = kindOf(w, b);
  const own = c.owner[b] === player;
  const queue = queueKinds(w, b);
  const front = queue[0];
  const trains: TrainOption[] = own
    ? (k.trains ?? []).map((id) => {
        const unit = UNIT_KINDS.findIndex((u) => u.id === id);
        return { unit, price: unitPrice(w, player, unit, handle), code: checkTrain(w, player, handle, unit), batch: batchSize(w, player, unit), upgrade: unitUpgradeInfo(w, player, handle, unit) };
      })
    : [];
  const cityBuildings = new Map<number, { kind: number; count: number; workers: number; slots: number }>();
  if (k.category === 'city') {
    const gathering = gatherCounts(w);
    for (let s = 0; s < w.entities.highWater; s++) {
      if (s === b || !isBuilding(w, s) || c.city[s] !== handle) continue;
      const kind = c.kind[s]!;
      const row = cityBuildings.get(kind) ?? { kind, count: 0, workers: 0, slots: 0 };
      row.count++;
      const jobs = kindOf(w, s).workers;
      if (jobs && (c.mask[s]! & C_COMPLETE) !== 0) {
        row.workers += gathering.get(handleOf(w.entities, s)) ?? 0;
        row.slots += jobs.max;
      }
      cityBuildings.set(kind, row);
    }
  }
  return {
    handle,
    kind: c.kind[b]!,
    owner: c.owner[b]!,
    hp: c.hp[b]!,
    maxHp: maxHp(w, b),
    complete: (c.mask[b]! & C_COMPLETE) !== 0,
    capital: (c.mask[b]! & C_CAPITAL) !== 0,
    progressMilli: Math.floor((c.progress[b]! * 1000) / k.buildTicks),
    workers: k.workers ? assignedWorkers(w, handle) : 0,
    maxWorkers: k.workers?.max ?? 0,
    workerHandles: own && k.workers ? workersAt(w, handle) : [],
    queue,
    queueMilli: front === undefined ? 0 : Math.floor((c.qProgress[b]! * 1000) / frontTicks(w, b)),
    trains,
    cityBuildings: [...cityBuildings.values()].sort((a, z) => a.kind - z.kind),
    assimilateSeconds: assimilateSeconds(w, b),
    brings: own && provinceSlots(w, player).includes(b) ? RESOURCES.map((_, r) => provinceIncome(w, b, r)) : null,
    city: ownCityStatus(w, player, b),
    police: own && c.kind[b] === POLICE_STATION && (c.mask[b]! & C_COMPLETE) !== 0 ? policeInfo(w, player, handle, b) : null,
    upgrades: own && (c.mask[b]! & C_COMPLETE) !== 0 ? buildingUpgradeInfo(w, player, handle, b) : null,
    harbor: own && c.kind[b] === HARBOR_KIND && (c.mask[b]! & C_COMPLETE) !== 0 ? harborInfo(w, player, handle, b) : null,
    siege: own && c.kind[b] === SIEGE_WORKSHOP_KIND && (c.mask[b]! & C_COMPLETE) !== 0 ? siegeInfo(w, player, b) : null,
    guild: own && c.kind[b] === GUILD_KIND && (c.mask[b]! & C_COMPLETE) !== 0 ? guildInfo(w, player, handle, b) : null,
    greatWork: c.greatWork[b]! > 0 ? { choice: c.greatWork[b]! - 1, seconds: Math.floor(c.holdTicks[b]! / TICK_RATE), needSeconds: Math.floor(VICTORY.greatWorkHoldTicks / TICK_RATE) } : null,
    works: own && k.category === 'city' && (c.mask[b]! & C_COMPLETE) !== 0 ? cityWorksInfo(w, player, handle, b) : null,
    rallyable: own && (k.trains?.length ?? 0) > 0,
    rally: own && hasRally(w, b)
      ? { x: c.rallyX[b]!, y: c.rallyY[b]!, target: c.rallyTarget[b]!, fromX: c.tileX[b]! * FX_ONE + ((k.size * FX_ONE) >> 1), fromY: c.tileY[b]! * FX_ONE + ((k.size * FX_ONE) >> 1) }
      : null,
  };
}

/** Seconds of assimilation left for the building's city (0 = none). */
function assimilateSeconds(w: World, b: number): number {
  const city = w.cols.city[b]!;
  if (city === 0 || !isAlive(w.entities, city)) return 0;
  return Math.ceil(w.cols.assimilate[slotOf(city)]! / TICK_RATE);
}


function ageInfo(w: World, player: number): AgeInfo {
  const s = w.sides;
  const age = s.age[player]!;
  const next = AGES[age + 1];
  const tally = techTally(w, player, age);
  return {
    age,
    code: checkAdvance(w, player),
    advancing: s.advancing[player] !== 0,
    progressMilli: next && s.advancing[player] !== 0 ? Math.floor((s.ageProgress[player]! * 1000) / next.advance.ticks) : 0,
    needTechs: next?.advance.minTechs ?? 0,
    haveTechs: tally.total,
    needFields: next?.advance.minFields ?? 0,
    haveFields: tally.fields,
    needPrevious: next?.advance.minFromPreviousAge ?? 0,
    havePrevious: tally.fromAge,
  };
}

function researchInfo(w: World, player: number): ResearchInfo {
  const library = idleLibrary(w, player);
  return {
    active: activeResearch(w, player).map((r) => ({ tech: r.tech, progressMilli: Math.floor((r.progress * 1000) / TECHS[r.tech]!.ticks), library: r.library })),
    library,
    libraries: libraries(w, player).length,
    status: TECHS.map((_, t) => techStatus(w, player, t, library)),
  };
}

function sideInfos(w: World, player: number): SideInfo[] {
  const tiles = territoryCounts(w);
  return Array.from({ length: w.playerCount }, (_, p) => ({
    player: p,
    nation: w.sides.nation[p]!,
    relation: p === player ? ('self' as const) : atWar(w.sides, player, p) ? ('war' as const) : allied(w.sides, player, p) ? ('alliance' as const) : ('neutral' as const),
    relationScore: p === player ? 0 : relationScore(w.sides, player, p),
    teammate: sameTeam(w, player, p),
    team: w.teams[p] === NO_TEAM ? -1 : w.teams[p]!,
    trading: trading(w.sides, player, p),
    incoming: pendingProposal(w.sides, p, player),
    outgoing: pendingProposal(w.sides, player, p),
    answer: lastAnswer(w.sides, player, p),
    actions: {
      declareWar: checkDeclareWar(w, player, p),
      peace: checkProposal(w, player, p, 'peace'),
      alliance: checkProposal(w, player, p, 'alliance'),
      trade: checkProposal(w, player, p, 'trade'),
      breakAlliance: checkBreakAlliance(w, player, p),
      cancelTrade: checkCancelTrade(w, player, p),
    },
    age: w.sides.age[p]!,
    tiles: tiles[p] ?? 0,
    score: scoreOf(w, p, tiles[p]),
    intelCode: intelCode(w, player, p),
    intelOdds: p === player ? 0 : returnOdds(w, player, p),
    intel: intelInfo(w, player, p),
  }));
}

/** The side's last report on `p` (decision 0084). */
function intelInfo(w: World, player: number, p: number): IntelInfo | null {
  const r = player * RELATION_WIDTH + p;
  const at = w.sides.intelAt[r]!;
  if (p === player || at === 0) return null;
  return { soldiers: w.sides.intelSoldiers[r]!, strength: w.sides.intelStrength[r]!, age: w.sides.intelAge[r]!, secondsAgo: Math.floor((w.tick - (at - 1)) / TICK_RATE) };
}

/** Missionaries away and the news about them (decision 0084). */
function faithInfo(w: World, player: number): FaithInfo {
  const s = w.sides;
  const missions: { target: number; seconds: number }[] = [];
  for (let i = 0; i < MISSION_SLOTS; i++) {
    const at = player * MISSION_SLOTS + i;
    if (s.mission[at] !== 0) missions.push({ target: s.mission[at]! - 1, seconds: Math.max(0, Math.ceil((s.missionBack[at]! - w.tick) / TICK_RATE)) });
  }
  return { missions, caughtFrom: s.caughtFrom[player]! - 1, caughtSeq: s.caughtSeq[player]!, lostTo: s.lostTo[player]! - 1, lostSeq: s.lostSeq[player]!, wonOver: s.wonOver[player]!, wonAway: s.wonAway[player]! };
}

/** Soldiers, engines and warships standing about: no order, no enemy, not aboard a ship. Rebels are no side's. */
function idleSoldiers(w: World, player: number): number[] {
  const c = w.cols;
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & (C_UNIT | C_CARRIED | C_MOVING)) !== C_UNIT || c.owner[s] !== player) continue;
    if (UNIT_KINDS[c.kind[s]!]?.role === 'military' && c.order[s] === ORDER_IDLE && c.target[s] === 0) out.push(handleOf(w.entities, s));
  }
  return out;
}

/** One city-state as a side knows it (decision 0093). */
function cityStateInfo(w: World, player: number, side: number): CityStateInfo {
  const c = w.cols;
  const kind = w.sides.cityState[side]! - 1;
  const city = stateCitySlot(w, side);
  const x = tileOfFx(c.posX[city]!);
  const y = tileOfFx(c.posY[city]!);
  const holder = c.owner[city]!;
  const found = holder === player || isExplored(w, player, x, y);
  const age = w.sides.age[side]!;
  const war = atWar(w.sides, player, side);
  const tie = stateTie(w, player, side);
  return {
    side, kind, holder,
    besieged: isBesieged(w, side),
    found,
    handle: found ? handleOf(w.entities, city) : 0,
    tileX: found ? x : -1,
    tileY: found ? y : -1,
    age,
    guards: isVisible(w, player, x, y) ? guardSlots(w, side).length : -1,
    guardsFull: guardsWanted(w, side),
    towersFull: CITY_STATE.towers[age] ?? 0,
    standing: standingWith(w, player, side),
    war,
    peaceSeconds: war ? Math.ceil((CITY_STATE.calmTicks - w.sides.calm[side * RELATION_WIDTH + player]!) / TICK_RATE) : 0,
    tie,
    friends: Array.from({ length: w.playerCount }, (_, p) => p).filter((p) => p !== player && stateTie(w, p, side) === 'friend'),
    amount: tieAmount(tie, CITY_STATES[kind]?.power.amount ?? 0),
    giftPrice: giftPrice(w, side),
    giftCode: found ? checkGift(w, player, side) : 'gift.notFree',
    giftWait: Math.ceil(w.sides.giftWait[player * RELATION_WIDTH + side]! / TICK_RATE),
    warCode: found ? checkDeclareWar(w, player, side) : 'diplomacy.invalid',
  };
}

/** Every Great Work, the closest to winning first (decision 0092). */
function greatWorks(w: World, player: number): GreatWorkInfo[] {
  const c = w.cols;
  const out: GreatWorkInfo[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isBuilding(w, s) || c.greatWork[s] === 0) continue;
    const done = (c.mask[s]! & C_COMPLETE) !== 0;
    const x = tileOfFx(c.posX[s]!);
    const y = tileOfFx(c.posY[s]!);
    const known = done || c.owner[s] === player || isExplored(w, player, x, y);
    out.push({
      handle: handleOf(w.entities, s), owner: c.owner[s]!, choice: c.greatWork[s]! - 1,
      builtMilli: done ? 1000 : Math.min(999, Math.floor((c.progress[s]! * 1000) / kindOf(w, s).buildTicks)),
      seconds: Math.floor(c.holdTicks[s]! / TICK_RATE), tileX: known ? x : -1, tileY: known ? y : -1,
    });
  }
  return out.sort((a, b) => b.seconds - a.seconds || b.builtMilli - a.builtMilli || a.handle - b.handle);
}

function matchInfo(w: World, player: number): MatchInfo {
  const winner = matchWinner(w);
  const c = w.cols;
  const conquest = w.victories.includes('conquest');
  const capitals: CapturedCapital[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!conquest || !isBuilding(w, s) || (c.mask[s]! & C_CAPITAL) === 0 || !isConquest(w, s)) continue;
    const x = tileOfFx(c.posX[s]!);
    const y = tileOfFx(c.posY[s]!);
    const known = isExplored(w, player, x, y);
    capitals.push({ holder: c.owner[s]!, founder: c.origOwner[s]!, seconds: Math.floor(c.holdTicks[s]! / TICK_RATE), tileX: known ? x : -1, tileY: known ? y : -1 });
  }
  capitals.sort((a, b) => b.seconds - a.seconds || a.founder - b.founder);
  return {
    timeLimitTicks: VICTORY.timeLimitTicks,
    victories: w.victories,
    winner,
    winners: Array.from({ length: w.playerCount }, (_, p) => p).filter((p) => hasWon(w, p)),
    reason: winner >= 0 ? victoryReason(w, winner) : 'none',
    landTiles: landTileCount(w),
    capitals,
    capitalNeedSeconds: Math.floor(VICTORY.capitalHoldTicks / TICK_RATE),
    greatWorks: greatWorks(w, player),
    greatWorkNeedSeconds: Math.floor(VICTORY.greatWorkHoldTicks / TICK_RATE),
  };
}

/** Every queued production of a side, buildings in slot order, each queue front first. */
export function productionEntries(w: World, player: number): ProductionEntry[] {
  const c = w.cols;
  const out: ProductionEntry[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isBuilding(w, s) || c.owner[s] !== player || c.q0[s] === 0) continue;
    const kinds = queueKinds(w, s);
    const batches = queueBatches(w, s);
    const building = handleOf(w.entities, s);
    const front = Math.floor((c.qProgress[s]! * 1000) / frontTicks(w, s));
    kinds.forEach((unit, i) => out.push({ unit, batch: batches[i] ?? 1, progressMilli: i === 0 ? front : 0, building }));
  }
  return out;
}

/** The side's hero, its strength and how many soldiers it steadies now (decision 0076). */
function heroInfo(w: World, player: number): HeroInfo | null {
  const c = w.cols;
  let hero = -1;
  let steadied = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.owner[s] !== player || (c.mask[s]! & (C_UNIT | C_CARRIED)) === 0) continue;
    if (c.kind[s] === HERO_KIND) hero = s;
    else if ((c.mask[s]! & C_UNIT) !== 0 && inHeroAura(w, s)) steadied++;
  }
  if (hero < 0) return null;
  return {
    handle: handleOf(w.entities, hero),
    hp: Math.max(0, c.hp[hero]!),
    maxHp: unitMaxHp(w, player, HERO_KIND),
    attack: unitAttack(w, player, HERO_KIND),
    armor: unitArmor(w, player, HERO_KIND),
    steadied,
    aboard: (c.mask[hero]! & C_CARRIED) !== 0,
    tileX: floorDiv(c.posX[hero]!, FX_ONE),
    tileY: floorDiv(c.posY[hero]!, FX_ONE),
  };
}

/** Why a kind cannot be built anywhere now: its age, or for a building of the capital alone, no capital or one standing already. */
function buildCode(w: World, player: number, kind: number): string {
  if (w.sides.age[player]! < buildingAge(kind)) return 'place.age';
  const k = BUILDING_KINDS[kind]!;
  if (k.onePerSide) return countBuildings(w, player, kind) > 0 ? 'place.perCityLimit' : 'ok';
  if (!k.capitalOnly) return 'ok';
  if (capitalSlot(w, player) < 0) return 'place.notCapital';
  return countBuildings(w, player, kind) > 0 ? 'place.perCityLimit' : 'ok';
}

export function buildDigest(w: World, player: number, inspected: number): DigestMessage {
  const raw = rawRates(w);
  const gathering = gatherCounts(w);
  const r = Array.from({ length: RESOURCE_COUNT }, (_, i) => i);
  return {
    type: 'digest',
    tick: w.tick,
    player,
    stock: r.map((i) => stockOf(w.sides, player, i)),
    rates: r.map((i) => cappedRate(w, raw, player, i)),
    commerce: r.map((i) => commerceLimit(w, player, i)),
    jobs: jobCounts(w, player, gathering),
    hungerSeconds: hungerSecondsLeft(w, player),
    pop: popUsed(w, player),
    popCap: popCap(w, player),
    idle: idleCitizens(w, player),
    idleSoldiers: idleSoldiers(w, player),
    smartCitizens: w.sides.smartCitizens[player] === 1,
    cities: limitedCities(w, player),
    cityLimit: w.sides.cityLimit[player]!,
    placed: BUILDING_KINDS.map((_, kind) => countBuildings(w, player, kind)),
    built: BUILDING_KINDS.map((_, kind) => finishedBuildings(w, player, kind)),
    citizens: citizenHandles(w, player),
    cityStatus: citySlots(w, player).filter((s) => (w.cols.mask[s]! & C_COMPLETE) !== 0).map((s) => cityStatus(w, s)),
    // A building that opens in a later age is listed, locked (decision 0072).
    // The building of a victory type this match is played without is not listed at all (decision 0092).
    build: BUILDING_KINDS.map((_, building) => building).filter((building) => !BUILDING_KINDS[building]!.victory || w.victories.includes(BUILDING_KINDS[building]!.victory!)).map((building) => ({
      building,
      price: buildingPrice(w, player, building),
      code: buildCode(w, player, building),
      age: buildingAge(building),
    })),
    production: productionEntries(w, player),
    workPlaces: workPlaces(w, player, gathering),
    inspected: inspected === 0 ? null : inspect(w, player, inspected),
    ageInfo: ageInfo(w, player),
    research: researchInfo(w, player),
    sides: sideInfos(w, player),
    match: matchInfo(w, player),
    hero: heroInfo(w, player),
    faith: faithInfo(w, player),
    expedition: expeditionNews(w, player),
    clergy: { count: unitCount(w, player, CLERGY_KIND), limit: clergyLimit(w, player), level: bestTempleLevel(w, player) },
    loot: w.sides.loot[player]!,
    cityStates: Array.from({ length: w.stateCount }, (_, i) => cityStateInfo(w, player, firstStateSide(w) + i)),
  };
}
