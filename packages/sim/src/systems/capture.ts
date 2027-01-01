/**
 * Attrition, city capture and assimilation. Runs once per second.
 *
 * - Attrition: a unit standing on territory owned by another side loses a
 *   share of its full hit points (allies are exempt). Unowned
 *   land is safe, and so is a city-state's (decision 0093).
 * - Capture: a city centre at zero hit points falls to the side at war with
 *   its owner that has the most military strength (sum of soldiers' hit
 *   points) within the capture radius, if that strength exceeds the
 *   owner's there. The city centre and every building of that city change
 *   hands; queues and city works in progress are cleared and the city
 *   assimilates. Finished city works stay (decision 0073); a Hall of Heroes
 *   falls (decision 0076), a Great Work too (decision 0092), and an Explorers' Guild loses the party it has away (decision 0086).
 * - Assimilation: for a while a captured city's buildings produce nothing.
 *   It also restarts with low stability, under conquest pressure.
 */
import { BUILDING_KINDS, COMBAT, STABILITY, UNIT_KINDS } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { C_BUILDING, C_COMPLETE, C_UNIT } from '../ecs/columns.js';
import { handleOf, isAlive, slotOf } from '../ecs/entities.js';
import { FX_ONE, floorDiv } from '../math/fixed.js';
import { tileOfFx } from '../nav/grid.js';
import { isCityCentre } from '../buildings/cities.js';
import { maxHp, removeBuilding } from '../buildings/buildings.js';
import { atWar } from '../sides.js';
import { powerOf, unitMaxHp } from '../units/stats.js';
import { NO_OWNER, despawn, isStateSide, sideCount, type World } from '../world.js';
import { QUEUE_COLUMNS } from './production.js';
import { clearOrders } from './combat.js';
import { allied } from './diplomacy.js';
import { dropCityWork } from './city-works.js';
import { dropParty } from './parties.js';
import { recomputeTerritory } from './territory.js';

function attrition(w: World): void {
  const c = w.cols;
  const width = w.map.width;
  const second = floorDiv(w.tick, TICK_RATE);
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & C_UNIT) === 0) continue;
    const land = w.territory[tileOfFx(c.posY[s]!) * width + tileOfFx(c.posX[s]!)]!;
    const owner = c.owner[s]!;
    // Rebels live off the land.
    if (land === NO_OWNER || land === owner || owner >= w.playerCount || isStateSide(w, land) || allied(w.sides, owner, land)) continue;
    const full = Math.max(1, floorDiv(unitMaxHp(w, owner, c.kind[s]!) * COMBAT.attritionPerSecMilli, 1000));
    // A loss is often a single point, so the share is kept over time, not by the second.
    // Hardy nations lose less; a land with a hard winter takes more (decision 0083).
    const part = full * (1000 - powerOf(w, owner, 'attrition') + (land < w.playerCount ? powerOf(w, land, 'winter') : 0));
    c.hp[s] = c.hp[s]! - (floorDiv(part * (second + 1), 1000) - floorDiv(part * second, 1000));
    if (c.hp[s]! <= 0) despawn(w, handleOf(w.entities, s));
  }
}

/** Military strength per side within the capture radius of a city centre. */
function strengthAround(w: World, city: number): Int32Array {
  const c = w.cols;
  const out = new Int32Array(sideCount(w));
  const r = COMBAT.captureRadiusTiles * FX_ONE;
  const r2 = r * r;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & C_UNIT) === 0) continue;
    // Ships cannot take a city, nor can siege engines: only soldiers on land count (decisions 0069, 0072).
    const k = UNIT_KINDS[c.kind[s]!];
    if (k?.role !== 'military' || k.naval || k.unitClass === 'siege') continue;
    const dx = c.posX[s]! - c.posX[city]!;
    const dy = c.posY[s]! - c.posY[city]!;
    if (dx * dx + dy * dy > r2) continue;
    out[c.owner[s]!] = out[c.owner[s]!]! + c.hp[s]!;
  }
  return out;
}

/** Transfers a fallen city and its buildings to `to`. */
export function captureCity(w: World, city: number, to: number): void {
  const c = w.cols;
  const handle = handleOf(w.entities, city);
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & C_BUILDING) === 0 || c.city[s] !== handle) continue;
    // The Hall of Heroes falls with its capital: the captor takes no hero from it (decision 0076). So does a Great Work with its city (decision 0092).
    const k = BUILDING_KINDS[c.kind[s]!]!;
    if (k.capitalOnly || k.onePerSide) {
      removeBuilding(w, handleOf(w.entities, s));
      continue;
    }
    c.owner[s] = to;
    // Its new owner may build less firmly than the one before.
    c.hp[s] = Math.min(c.hp[s]!, maxHp(w, s));
    for (const q of QUEUE_COLUMNS) c[q][s] = 0;
    c.qProgress[s] = 0;
    c.target[s] = 0;
    dropParty(w, s);
  }
  // Workers of other sides lose their task at the city's buildings.
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & C_UNIT) === 0 || c.owner[s] === to || c.taskTarget[s] === 0) continue;
    if (!isAlive(w.entities, c.taskTarget[s]!)) continue;
    const b = slotOf(c.taskTarget[s]!);
    if (c.city[b] === handle) {
      c.task[s] = 0;
      c.taskTarget[s] = 0;
      c.workSpot[s] = 0;
      clearOrders(w, s);
    }
  }
  dropCityWork(w, city);
  c.hp[city] = Math.max(1, floorDiv(maxHp(w, city) * COMBAT.capturedHpMilli, 1000));
  // Some nations settle a conquered city sooner (decision 0083).
  const settle = 1000 - powerOf(w, to, 'assimilation');
  c.assimilate[city] = floorDiv(COMBAT.assimilateTicks * settle, 1000);
  c.stability[city] = STABILITY.capturedStart;
  c.conquest[city] = floorDiv(STABILITY.conquestTicks * settle, 1000);
  c.revolt[city] = 0;
  c.holdTicks[city] = 0;
  recomputeTerritory(w);
}

function captures(w: World): void {
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isCityCentre(w, s) || (c.mask[s]! & C_COMPLETE) === 0 || c.hp[s]! > 0) continue;
    const owner = c.owner[s]!;
    const strength = strengthAround(w, s);
    let best = -1;
    for (let p = 0; p < w.playerCount; p++) {
      if (!atWar(w.sides, owner, p) || strength[p]! <= 0) continue;
      if (best < 0 || strength[p]! > strength[best]!) best = p;
    }
    if (best < 0) continue;
    if (strength[best]! * 1000 <= strength[owner]! * COMBAT.captureSuperiorityMilli) continue;
    captureCity(w, s, best);
  }
}

function assimilation(w: World): void {
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.assimilate[s] === 0) continue;
    c.assimilate[s] = Math.max(0, c.assimilate[s]! - TICK_RATE);
  }
}

export function captureSystem(w: World): void {
  if (w.tick % TICK_RATE !== 0) return;
  attrition(w);
  captures(w);
  assimilation(w);
}
