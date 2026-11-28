/**
 * UI digest: a read-only summary of one side's economy and an inspected
 * building, built in the Worker for the HUD. Never mutates the world.
 */
import { AGES, BUILDING_KINDS, POLICE, RESEARCH, RESOURCES, RESOURCE_COUNT, REVOLT, TECHS, UNIT_KINDS, VICTORY, stabilityState } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { handleOf, isAlive, slotOf } from './ecs/entities.js';
import { atWar } from './sides.js';
import { allied, checkBreakAlliance, checkCancelTrade, checkDeclareWar, checkProposal, lastAnswer, pendingProposal, relationScore, sameTeam, trading } from './systems/diplomacy.js';
import { batchSize } from './units/stats.js';
import { checkAdvance, techStatus, techTally } from './systems/research.js';
import { territoryCounts } from './systems/territory.js';
import { landTileCount, matchWinner, scoreOf, victoryReason } from './systems/victory.js';
import type { AgeInfo, BuildingInfo, CityStatus, DigestMessage, JobCount, MatchInfo, PoliceInfo, ProductionEntry, ResearchInfo, SideInfo, TrainOption, WorkPlace } from '@truce-or-war/protocol';
import { C_CAPITAL, C_COMPLETE } from './ecs/columns.js';
import { buildingPrice, buildingSlot, countBuildings, isBuilding, kindOf, maxHp } from './buildings/buildings.js';
import { citySlots } from './buildings/cities.js';
import { stockOf } from './sides.js';
import { cappedRate, idleCitizens, rawRates } from './systems/economy.js';
import { checkTrain, frontTicks, hasRally, popCap, popUsed, queueBatches, queueKinds, unitPrice } from './systems/production.js';
import { FX_ONE } from './math/fixed.js';
import { POLICE_STATION, checkPoliceUpgrade, policeActive, stationOf, upgradePrice } from './systems/police.js';
import { rebelsOf } from './systems/revolt.js';
import { stabilityParts } from './systems/stability.js';
import { TASK_GATHER, assignedWorkers, isCitizen } from './systems/tasks.js';
import type { World } from './world.js';

function cityStatus(w: World, city: number, raw: Int32Array): CityStatus {
  const c = w.cols;
  const handle = c.city[city]!;
  const { target, ...parts } = stabilityParts(w, city, raw);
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

/** Per resource: workers assigned and work places, over the side's finished buildings. */
function jobCounts(w: World, player: number, gathering: ReadonlyMap<number, number>): JobCount[] {
  const c = w.cols;
  const workers = new Array<number>(RESOURCE_COUNT).fill(0);
  const slots = new Array<number>(RESOURCE_COUNT).fill(0);
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isBuilding(w, s) || c.owner[s] !== player || (c.mask[s]! & C_COMPLETE) === 0) continue;
    const jobs = kindOf(w, s).workers;
    if (!jobs) continue;
    const r = RESOURCES.indexOf(jobs.resource);
    workers[r] = workers[r]! + (gathering.get(handleOf(w.entities, s)) ?? 0);
    slots[r] = slots[r]! + jobs.max;
  }
  return workers.map((n, r) => ({ workers: n, slots: slots[r]! }));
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
function ownCityStatus(w: World, player: number, b: number, raw: Int32Array): CityStatus | null {
  const c = w.cols;
  const city = c.city[b]!;
  if (city === 0 || !isAlive(w.entities, city)) return null;
  const s = slotOf(city);
  if (c.owner[s] !== player || (c.mask[s]! & C_COMPLETE) === 0) return null;
  return cityStatus(w, s, raw);
}

function inspect(w: World, player: number, handle: number, raw: Int32Array): BuildingInfo | null {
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
        return { unit, price: unitPrice(w, player, unit), code: checkTrain(w, player, handle, unit), batch: batchSize(w, player, unit) };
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
    city: ownCityStatus(w, player, b, raw),
    police: own && c.kind[b] === POLICE_STATION && (c.mask[b]! & C_COMPLETE) !== 0 ? policeInfo(w, player, handle, b) : null,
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

const LIBRARY = BUILDING_KINDS.findIndex((k) => k.id === RESEARCH.building);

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
  const s = w.sides;
  const current = s.research[player]! - 1;
  let library = 0;
  const c = w.cols;
  for (let b = 0; b < w.entities.highWater && library === 0; b++) {
    if (isBuilding(w, b) && c.owner[b] === player && c.kind[b] === LIBRARY && (c.mask[b]! & C_COMPLETE) !== 0) library = handleOf(w.entities, b);
  }
  return {
    current,
    progressMilli: current >= 0 ? Math.floor((s.researchProgress[player]! * 1000) / TECHS[current]!.ticks) : 0,
    library,
    status: TECHS.map((_, t) => (library === 0 && techStatus(w, player, t) === 'ok' ? 'research.notLibrary' : techStatus(w, player, t))),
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
  }));
}

function matchInfo(w: World, player: number): MatchInfo {
  const winner = matchWinner(w);
  const c = w.cols;
  let held = 0;
  let lost = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isBuilding(w, s) || (c.mask[s]! & C_CAPITAL) === 0) continue;
    if (c.owner[s] === player && c.origOwner[s] !== player) held = Math.max(held, c.holdTicks[s]!);
    if (c.origOwner[s] === player && c.owner[s] !== player) lost = Math.max(lost, c.holdTicks[s]!);
  }
  return {
    timeLimitTicks: VICTORY.timeLimitTicks,
    winner,
    reason: winner >= 0 ? victoryReason(w, winner) : 'none',
    landTiles: landTileCount(w),
    territoryShareMilli: VICTORY.territoryShareMilli,
    territoryHeldSeconds: Math.floor(w.sides.territoryHold[player]! / TICK_RATE),
    territoryNeedSeconds: Math.floor(VICTORY.territoryHoldTicks / TICK_RATE),
    capitalHeldSeconds: Math.floor(held / TICK_RATE),
    capitalLostSeconds: Math.floor(lost / TICK_RATE),
    capitalNeedSeconds: Math.floor(VICTORY.capitalHoldTicks / TICK_RATE),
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
    commerce: r.map((i) => w.sides.commerce[player * RESOURCE_COUNT + i]!),
    jobs: jobCounts(w, player, gathering),
    pop: popUsed(w, player),
    popCap: popCap(w, player),
    idle: idleCitizens(w, player),
    smartCitizens: w.sides.smartCitizens[player] === 1,
    cities: citySlots(w, player).length,
    cityLimit: w.sides.cityLimit[player]!,
    placed: BUILDING_KINDS.map((_, kind) => countBuildings(w, player, kind)),
    built: BUILDING_KINDS.map((_, kind) => finishedBuildings(w, player, kind)),
    citizens: citizenHandles(w, player),
    cityStatus: citySlots(w, player).filter((s) => (w.cols.mask[s]! & C_COMPLETE) !== 0).map((s) => cityStatus(w, s, raw)),
    build: BUILDING_KINDS.map((_, building) => ({ building, price: buildingPrice(w, player, building) })),
    production: productionEntries(w, player),
    workPlaces: workPlaces(w, player, gathering),
    inspected: inspected === 0 ? null : inspect(w, player, inspected, raw),
    ageInfo: ageInfo(w, player),
    research: researchInfo(w, player),
    sides: sideInfos(w, player),
    match: matchInfo(w, player),
  };
}
