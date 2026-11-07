/**
 * UI digest: a read-only summary of one side's economy and an inspected
 * building, built in the Worker for the HUD. Never mutates the world.
 */
import { BUILDING_KINDS, RESOURCE_COUNT, UNIT_KINDS } from '@truce-or-war/content';
import type { BuildingInfo, DigestMessage, TrainOption } from '@truce-or-war/protocol';
import { C_CAPITAL, C_COMPLETE } from './ecs/columns.js';
import { buildingPrice, buildingSlot, isBuilding, kindOf, maxHp } from './buildings/buildings.js';
import { citySlots } from './buildings/cities.js';
import { stockOf } from './sides.js';
import { cappedRate, idleCitizens, rawRates } from './systems/economy.js';
import { checkTrain, popCap, popUsed, queueKinds, unitPrice } from './systems/production.js';
import { assignedWorkers } from './systems/tasks.js';
import type { World } from './world.js';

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
        return { unit, price: unitPrice(w, player, unit), code: checkTrain(w, player, handle, unit) };
      })
    : [];
  const cityBuildings = new Map<number, number>();
  if (k.category === 'city') {
    for (let s = 0; s < w.entities.highWater; s++) {
      if (s !== b && isBuilding(w, s) && c.city[s] === handle) cityBuildings.set(c.kind[s]!, (cityBuildings.get(c.kind[s]!) ?? 0) + 1);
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
    queue,
    queueMilli: front === undefined ? 0 : Math.floor((c.qProgress[b]! * 1000) / UNIT_KINDS[front]!.trainTicks),
    trains,
    cityBuildings: [...cityBuildings.entries()].sort((a, z) => a[0] - z[0]),
  };
}

export function buildDigest(w: World, player: number, inspected: number): DigestMessage {
  const raw = rawRates(w);
  const r = Array.from({ length: RESOURCE_COUNT }, (_, i) => i);
  return {
    type: 'digest',
    tick: w.tick,
    player,
    stock: r.map((i) => stockOf(w.sides, player, i)),
    rates: r.map((i) => cappedRate(w, raw, player, i)),
    commerce: r.map((i) => w.sides.commerce[player * RESOURCE_COUNT + i]!),
    pop: popUsed(w, player),
    popCap: popCap(w, player),
    idle: idleCitizens(w, player),
    smartCitizens: w.sides.smartCitizens[player] === 1,
    cities: citySlots(w, player).length,
    cityLimit: w.sides.cityLimit[player]!,
    build: BUILDING_KINDS.map((_, building) => ({ building, price: buildingPrice(w, player, building) })),
    inspected: inspected === 0 ? null : inspect(w, player, inspected),
  };
}
