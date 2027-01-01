/**
 * Command scheduling and execution.
 *
 * Commands are scheduled INPUT_DELAY_TICKS ahead and processed at the start
 * of their tick in (tick, player, seq) order. Invalid parts of a command
 * (dead or foreign units) are ignored, so humans and the AI share one path
 * and neither can bypass the rules.
 */
import { ANSWER_REASONS, BUILDING_KINDS, GREAT_WORK_CHOICES, GREAT_WORK_KIND, PROPOSALS, UNIT_KINDS, marchesWithArmy } from '@truce-or-war/content';
import { INPUT_DELAY_TICKS, type Command, type ScheduledCommand } from '@truce-or-war/protocol';
import { C_COMPLETE, C_MOVING, C_UNIT } from './ecs/columns.js';
import { isAlive, slotOf } from './ecs/entities.js';
import { FX_ONE } from './math/fixed.js';
import { releaseNav } from './nav/orders.js';
import { ORDER_ATTACK, ORDER_ATTACK_MOVE, clearOrders, commandAttack, commandExplore, commandFormation, commandHold, commandMove, commandPatrol } from './systems/combat.js';
import { buildingPrice, buildingSlot, kindOf, removeBuilding, spawnBuilding } from './buildings/buildings.js';
import { clearForestAround } from './buildings/clearing.js';
import { checkPlacement } from './buildings/placement.js';
import { pay, refund, terracedCost } from './sides.js';
import { sendGift } from './systems/city-states.js';
import { breakAlliance, cancelTrade, declareWar, propose, respondProposal } from './systems/diplomacy.js';
import { assignWork, clearTask } from './systems/tasks.js';
import { cancelTrain, setRally, train } from './systems/production.js';
import { cancelAdvance, cancelResearch, startAdvance, startResearch } from './systems/research.js';
import { cancelBuildingUpgrade, cancelUnitUpgrade, startBuildingUpgrade, startUnitUpgrade } from './systems/upgrades.js';
import { upgradePolice } from './systems/police.js';
import { assignFishing } from './systems/fishing.js';
import { commandBoard, commandUnload } from './systems/transport.js';
import { cancelSeaTrade, startSeaTrade } from './systems/harbor.js';
import { cancelCityWork, startCityWork } from './systems/city-works.js';
import { sendExpedition } from './systems/expeditions.js';
import { gatherIntel, winOver } from './systems/missionary.js';
import type { World } from './world.js';

/** Sort key comparison: tick, then player, then seq. */
export function compareScheduled(a: ScheduledCommand, b: ScheduledCommand): number {
  return a.tick - b.tick || a.player - b.player || a.seq - b.seq;
}

/** Issues a command for a player, scheduled after the input delay. */
export function submitCommand(w: World, player: number, command: Command): ScheduledCommand {
  if (!Number.isInteger(player) || player < 0 || player >= w.playerCount) throw new RangeError(`invalid player ${player}`);
  const sc: ScheduledCommand = { tick: w.tick + INPUT_DELAY_TICKS, player, seq: w.nextSeq[player]!, command };
  w.nextSeq[player] = w.nextSeq[player]! + 1;
  insertScheduled(w, sc);
  return sc;
}

/**
 * Inserts an already-scheduled command (replays, and later lockstep peers).
 * Commands for past ticks are rejected; they could never be applied identically.
 */
export function scheduleCommand(w: World, sc: ScheduledCommand): boolean {
  if (sc.tick < w.tick || sc.player < 0 || sc.player >= w.playerCount) return false;
  if (sc.seq >= w.nextSeq[sc.player]!) w.nextSeq[sc.player] = sc.seq + 1;
  insertScheduled(w, sc);
  return true;
}

function insertScheduled(w: World, sc: ScheduledCommand): void {
  const q = w.commands;
  let lo = 0;
  let hi = q.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (compareScheduled(q[mid]!, sc) <= 0) lo = mid + 1;
    else hi = mid;
  }
  q.splice(lo, 0, sc);
}

/** Applies every command due this tick, in order. */
export function runDueCommands(w: World): void {
  const q = w.commands;
  let n = 0;
  while (n < q.length && q[n]!.tick <= w.tick) n++;
  if (n === 0) return;
  const due = q.splice(0, n);
  for (const sc of due) applyCommand(w, sc.player, sc.command);
}

/** Slots of the listed units that are alive, commandable and owned by `player`. Duplicates are dropped. */
function ownedUnitSlots(w: World, player: number, units: readonly number[]): number[] {
  const slots: number[] = [];
  for (const h of units) {
    if (!isAlive(w.entities, h)) continue;
    const slot = slotOf(h);
    if ((w.cols.mask[slot]! & C_UNIT) === 0 || w.cols.owner[slot] !== player) continue;
    // Police officers act on their own: no player can command them.
    if (UNIT_KINDS[w.cols.kind[slot]!]?.role === 'police') continue;
    if (!slots.includes(slot)) slots.push(slot);
  }
  return slots;
}

/** Clears combat orders of units sent to work. */
function idleOrders(w: World, slots: number[]): number[] {
  for (const s of slots) clearOrders(w, s);
  return slots;
}

function applyCommand(w: World, player: number, cmd: Command): void {
  const c = w.cols;
  switch (cmd.kind) {
    case 'move':
    case 'patrol':
    case 'attackMove': {
      if (!Number.isInteger(cmd.x) || !Number.isInteger(cmd.y)) return;
      // Clamp the target inside the map.
      const x = Math.min(Math.max(cmd.x, 0), w.map.width * FX_ONE - 1);
      const y = Math.min(Math.max(cmd.y, 0), w.map.height * FX_ONE - 1);
      const slots = ownedUnitSlots(w, player, cmd.units);
      for (const slot of slots) clearTask(w, slot);
      const formation = cmd.formation ?? 0;
      if (!Number.isInteger(formation) || formation < 0) return;
      if (cmd.kind === 'patrol') commandPatrol(w, slots, x, y, formation);
      else commandMove(w, slots, x, y, cmd.kind === 'attackMove', cmd.queue === true, formation);
      return;
    }
    case 'formation':
      if (Number.isInteger(cmd.formation)) commandFormation(w, ownedUnitSlots(w, player, cmd.units), cmd.formation);
      return;
    case 'attack': {
      const slots = ownedUnitSlots(w, player, cmd.units);
      if (!Number.isInteger(cmd.target)) return;
      if (commandAttack(w, player, slots, cmd.target)) for (const slot of slots) if (c.order[slot] === ORDER_ATTACK || (c.order[slot] === ORDER_ATTACK_MOVE && marchesWithArmy(c.kind[slot]!))) clearTask(w, slot);
      return;
    }
    case 'demolish': {
      const b = buildingSlot(w, cmd.target);
      if (b < 0 || c.owner[b] !== player) return;
      // A city centre cannot be demolished (it would bypass capture and victory).
      if (kindOf(w, b).category === 'city' && (c.mask[b]! & C_COMPLETE) !== 0) return;
      if ((c.mask[b]! & C_COMPLETE) === 0) refund(w.sides, player, terracedCost(kindOf(w, b).cost, 0, 0));
      removeBuilding(w, cmd.target);
      return;
    }
    case 'explore':
      for (const slot of ownedUnitSlots(w, player, cmd.units)) {
        clearTask(w, slot);
        commandExplore(w, slot);
      }
      return;
    case 'gatherIntel':
      gatherIntel(w, player, cmd.units, cmd.target);
      return;
    case 'winOver':
      winOver(w, player, cmd.units, cmd.target);
      return;
    case 'declareWar':
      declareWar(w, player, cmd.target);
      return;
    case 'sendGift':
      sendGift(w, player, cmd.target);
      return;
    case 'propose':
      propose(w, player, cmd.target, cmd.proposal);
      return;
    case 'respondProposal':
      respondProposal(w, player, cmd.target, cmd.accept, cmd.reason);
      return;
    case 'breakAlliance':
      breakAlliance(w, player, cmd.target);
      return;
    case 'cancelTrade':
      cancelTrade(w, player, cmd.target);
      return;
    case 'hold':
      for (const slot of ownedUnitSlots(w, player, cmd.units)) {
        clearTask(w, slot);
        commandHold(w, slot);
      }
      return;
    case 'stop':
      for (const slot of ownedUnitSlots(w, player, cmd.units)) {
        clearTask(w, slot);
        clearOrders(w, slot);
        releaseNav(w, slot);
        c.mask[slot] = c.mask[slot]! & ~C_MOVING;
        c.moveX[slot] = 0;
        c.moveY[slot] = 0;
      }
      return;
    case 'build': {
      // Invalid placements are ignored; the UI previews with checkPlacement first.
      const r = checkPlacement(w, player, cmd.building, cmd.tileX, cmd.tileY);
      if (r.code !== 'ok') return;
      if (!pay(w.sides, player, buildingPrice(w, player, cmd.building))) return;
      const h = spawnBuilding(w, player, cmd.building, cmd.tileX, cmd.tileY, { complete: false, city: r.city });
      // Laying a new city's foundation clears the forest around it (decision 0070).
      if (h !== 0 && BUILDING_KINDS[cmd.building]!.category === 'city') clearForestAround(w, cmd.building, cmd.tileX, cmd.tileY);
      if (h !== 0 && cmd.building === GREAT_WORK_KIND) {
        const choice = cmd.choice ?? 0;
        w.cols.greatWork[slotOf(h)] = (Number.isInteger(choice) && choice >= 0 && choice < GREAT_WORK_CHOICES ? choice : 0) + 1;
      }
      if (h !== 0) assignWork(w, idleOrders(w, ownedUnitSlots(w, player, cmd.units)), h);
      return;
    }
    case 'work': {
      const b = buildingSlot(w, cmd.target);
      if (b < 0 || c.owner[b] !== player) return;
      const slots = idleOrders(w, ownedUnitSlots(w, player, cmd.units));
      // Fishing boats sent to a Harbor fish from it (decision 0069); the rest work as before.
      assignFishing(w, slots, cmd.target);
      assignWork(w, slots, cmd.target);
      return;
    }
    case 'board':
      if (Number.isInteger(cmd.target)) commandBoard(w, player, ownedUnitSlots(w, player, cmd.units), cmd.target);
      return;
    case 'unload': {
      if (!Number.isInteger(cmd.x) || !Number.isInteger(cmd.y)) return;
      const x = Math.min(Math.max(cmd.x, 0), w.map.width * FX_ONE - 1);
      const y = Math.min(Math.max(cmd.y, 0), w.map.height * FX_ONE - 1);
      commandUnload(w, ownedUnitSlots(w, player, cmd.units), x, y);
      return;
    }
    case 'upgradeSeaTrade':
      startSeaTrade(w, player, cmd.building);
      return;
    case 'cancelSeaTrade':
      cancelSeaTrade(w, player);
      return;
    case 'upgradeCityWork':
      startCityWork(w, player, cmd.building, cmd.work);
      return;
    case 'cancelCityWork':
      if (Number.isInteger(cmd.work)) cancelCityWork(w, player, cmd.building, cmd.work);
      return;
    case 'sendExpedition':
      if (Number.isInteger(cmd.goal) && Number.isInteger(cmd.trip)) sendExpedition(w, player, cmd.building, cmd.goal, cmd.trip);
      return;
    case 'train':
      if (Number.isInteger(cmd.unit) && Number.isInteger(cmd.count) && cmd.count > 0) train(w, player, cmd.building, cmd.unit, cmd.count);
      return;
    case 'cancelTrain':
      cancelTrain(w, player, cmd.building, cmd.index);
      return;
    case 'setRally':
      setRally(w, player, cmd.building, cmd.x, cmd.y, cmd.target);
      return;
    case 'setSmartCitizens':
      w.sides.smartCitizens[player] = cmd.enabled ? 1 : 0;
      return;
    case 'research':
      startResearch(w, player, cmd.building, cmd.tech);
      return;
    case 'cancelResearch':
      cancelResearch(w, player, cmd.building);
      return;
    case 'advanceAge':
      startAdvance(w, player);
      return;
    case 'cancelAdvance':
      cancelAdvance(w, player);
      return;
    case 'upgradePolice':
      upgradePolice(w, player, cmd.building);
      return;
    case 'upgradeUnit':
      startUnitUpgrade(w, player, cmd.building, cmd.unit);
      return;
    case 'cancelUnitUpgrade':
      cancelUnitUpgrade(w, player, cmd.unit);
      return;
    case 'upgradeBuilding':
      startBuildingUpgrade(w, player, cmd.building, cmd.path);
      return;
    case 'cancelBuildingUpgrade':
      cancelBuildingUpgrade(w, player, cmd.building);
      return;
  }
}

/* Integer encoding shared by hashState() and snapshots. */

const KIND_CODES = { move: 1, stop: 2, build: 3, work: 4, train: 5, cancelTrain: 6, setSmartCitizens: 7, research: 8, cancelResearch: 9, advanceAge: 10, cancelAdvance: 11, attackMove: 12, attack: 13, declareWar: 14, demolish: 15, explore: 16, upgradePolice: 17, propose: 19, respondProposal: 20, breakAlliance: 21, cancelTrade: 22, setRally: 23, upgradeUnit: 24, cancelUnitUpgrade: 25, upgradeBuilding: 26, cancelBuildingUpgrade: 27, formation: 28, board: 29, unload: 30, upgradeSeaTrade: 31, cancelSeaTrade: 32, upgradeCityWork: 33, cancelCityWork: 34, gatherIntel: 35, winOver: 36, sendExpedition: 37, hold: 38, patrol: 39, sendGift: 40 } as const;

export function encodeCommand(cmd: Command, out: number[]): void {
  out.push(KIND_CODES[cmd.kind], cmd.units.length, ...cmd.units);
  // Queue flag in bit 0, formation above it (decision 0063), so default moves encode as before.
  if (cmd.kind === 'move' || cmd.kind === 'attackMove') out.push(cmd.x, cmd.y, (cmd.queue ? 1 : 0) | ((cmd.formation ?? 0) << 1));
  else if (cmd.kind === 'patrol') out.push(cmd.x, cmd.y, cmd.formation ?? 0);
  else if (cmd.kind === 'formation') out.push(cmd.formation);
  else if (cmd.kind === 'attack' || cmd.kind === 'declareWar' || cmd.kind === 'demolish' || cmd.kind === 'gatherIntel' || cmd.kind === 'winOver' || cmd.kind === 'sendGift') out.push(cmd.target);
  else if (cmd.kind === 'build') out.push(cmd.building, cmd.tileX, cmd.tileY, cmd.choice ?? 0);
  else if (cmd.kind === 'work') out.push(cmd.target);
  else if (cmd.kind === 'train') out.push(cmd.building, cmd.unit, cmd.count);
  else if (cmd.kind === 'cancelTrain') out.push(cmd.building, cmd.index);
  else if (cmd.kind === 'setRally') out.push(cmd.building, cmd.x, cmd.y, cmd.target);
  else if (cmd.kind === 'setSmartCitizens') out.push(cmd.enabled ? 1 : 0);
  else if (cmd.kind === 'research') out.push(cmd.building, cmd.tech);
  else if (cmd.kind === 'upgradePolice' || cmd.kind === 'cancelResearch' || cmd.kind === 'cancelBuildingUpgrade') out.push(cmd.building);
  else if (cmd.kind === 'upgradeCityWork' || cmd.kind === 'cancelCityWork') out.push(cmd.building, cmd.work);
  else if (cmd.kind === 'sendExpedition') out.push(cmd.building, cmd.goal, cmd.trip);
  else if (cmd.kind === 'upgradeUnit') out.push(cmd.building, cmd.unit);
  else if (cmd.kind === 'cancelUnitUpgrade') out.push(cmd.unit);
  else if (cmd.kind === 'upgradeBuilding') out.push(cmd.building, cmd.path);
  else if (cmd.kind === 'propose') out.push(cmd.target, PROPOSALS.indexOf(cmd.proposal));
  else if (cmd.kind === 'respondProposal') out.push(cmd.target, cmd.accept ? 1 : 0, cmd.reason ? ANSWER_REASONS.indexOf(cmd.reason) + 1 : 0);
  else if (cmd.kind === 'breakAlliance' || cmd.kind === 'cancelTrade' || cmd.kind === 'board') out.push(cmd.target);
  else if (cmd.kind === 'unload') out.push(cmd.x, cmd.y);
  else if (cmd.kind === 'upgradeSeaTrade') out.push(cmd.building);
}

/** Decodes one command starting at `at`; returns it and the next offset. */
export function decodeCommand(data: ArrayLike<number>, at: number): [Command, number] {
  const code = data[at]!;
  const n = data[at + 1]!;
  const units = Array.from({ length: n }, (_, i) => data[at + 2 + i]!);
  const p = at + 2 + n;
  if (code === KIND_CODES.move || code === KIND_CODES.attackMove) {
    const kind = code === KIND_CODES.move ? 'move' : 'attackMove';
    const bits = data[p + 2]!;
    const formation = bits >> 1;
    const cmd: Command = { kind, units, x: data[p]!, y: data[p + 1]!, ...((bits & 1) === 1 ? { queue: true } : {}), ...(formation !== 0 ? { formation } : {}) };
    return [cmd, p + 3];
  }
  if (code === KIND_CODES.formation) return [{ kind: 'formation', units, formation: data[p]! }, p + 1];
  if (code === KIND_CODES.attack) return [{ kind: 'attack', units, target: data[p]! }, p + 1];
  if (code === KIND_CODES.declareWar) return [{ kind: 'declareWar', units, target: data[p]! }, p + 1];
  if (code === KIND_CODES.sendGift) return [{ kind: 'sendGift', units, target: data[p]! }, p + 1];
  if (code === KIND_CODES.demolish) return [{ kind: 'demolish', units, target: data[p]! }, p + 1];
  if (code === KIND_CODES.gatherIntel) return [{ kind: 'gatherIntel', units, target: data[p]! }, p + 1];
  if (code === KIND_CODES.winOver) return [{ kind: 'winOver', units, target: data[p]! }, p + 1];
  if (code === KIND_CODES.explore) return [{ kind: 'explore', units }, p];
  if (code === KIND_CODES.stop) return [{ kind: 'stop', units }, p];
  if (code === KIND_CODES.hold) return [{ kind: 'hold', units }, p];
  if (code === KIND_CODES.patrol) return [{ kind: 'patrol', units, x: data[p]!, y: data[p + 1]!, ...(data[p + 2] !== 0 ? { formation: data[p + 2]! } : {}) }, p + 3];
  if (code === KIND_CODES.build) return [{ kind: 'build', units, building: data[p]!, tileX: data[p + 1]!, tileY: data[p + 2]!, ...(data[p + 3] ? { choice: data[p + 3]! } : {}) }, p + 4];
  if (code === KIND_CODES.work) return [{ kind: 'work', units, target: data[p]! }, p + 1];
  if (code === KIND_CODES.train) return [{ kind: 'train', units, building: data[p]!, unit: data[p + 1]!, count: data[p + 2]! }, p + 3];
  if (code === KIND_CODES.cancelTrain) return [{ kind: 'cancelTrain', units, building: data[p]!, index: data[p + 1]! }, p + 2];
  if (code === KIND_CODES.setRally) return [{ kind: 'setRally', units, building: data[p]!, x: data[p + 1]!, y: data[p + 2]!, target: data[p + 3]! }, p + 4];
  if (code === KIND_CODES.setSmartCitizens) return [{ kind: 'setSmartCitizens', units, enabled: data[p] === 1 }, p + 1];
  if (code === KIND_CODES.research) return [{ kind: 'research', units, building: data[p]!, tech: data[p + 1]! }, p + 2];
  if (code === KIND_CODES.propose) return [{ kind: 'propose', units, target: data[p]!, proposal: PROPOSALS[data[p + 1]!]! }, p + 2];
  if (code === KIND_CODES.respondProposal) {
    const reason = ANSWER_REASONS[data[p + 2]! - 1];
    return [{ kind: 'respondProposal', units, target: data[p]!, accept: data[p + 1] === 1, ...(reason ? { reason } : {}) }, p + 3];
  }
  if (code === KIND_CODES.breakAlliance) return [{ kind: 'breakAlliance', units, target: data[p]! }, p + 1];
  if (code === KIND_CODES.cancelTrade) return [{ kind: 'cancelTrade', units, target: data[p]! }, p + 1];
  if (code === KIND_CODES.upgradePolice) return [{ kind: 'upgradePolice', units, building: data[p]! }, p + 1];
  if (code === KIND_CODES.cancelResearch) return [{ kind: 'cancelResearch', units, building: data[p]! }, p + 1];
  if (code === KIND_CODES.upgradeUnit) return [{ kind: 'upgradeUnit', units, building: data[p]!, unit: data[p + 1]! }, p + 2];
  if (code === KIND_CODES.cancelUnitUpgrade) return [{ kind: 'cancelUnitUpgrade', units, unit: data[p]! }, p + 1];
  if (code === KIND_CODES.upgradeBuilding) return [{ kind: 'upgradeBuilding', units, building: data[p]!, path: data[p + 1]! }, p + 2];
  if (code === KIND_CODES.cancelBuildingUpgrade) return [{ kind: 'cancelBuildingUpgrade', units, building: data[p]! }, p + 1];
  if (code === KIND_CODES.board) return [{ kind: 'board', units, target: data[p]! }, p + 1];
  if (code === KIND_CODES.unload) return [{ kind: 'unload', units, x: data[p]!, y: data[p + 1]! }, p + 2];
  if (code === KIND_CODES.upgradeSeaTrade) return [{ kind: 'upgradeSeaTrade', units, building: data[p]! }, p + 1];
  if (code === KIND_CODES.cancelSeaTrade) return [{ kind: 'cancelSeaTrade', units }, p];
  if (code === KIND_CODES.upgradeCityWork) return [{ kind: 'upgradeCityWork', units, building: data[p]!, work: data[p + 1]! }, p + 2];
  if (code === KIND_CODES.cancelCityWork) return [{ kind: 'cancelCityWork', units, building: data[p]!, work: data[p + 1]! }, p + 2];
  if (code === KIND_CODES.sendExpedition) return [{ kind: 'sendExpedition', units, building: data[p]!, goal: data[p + 1]!, trip: data[p + 2]! }, p + 3];
  if (code === KIND_CODES.advanceAge) return [{ kind: 'advanceAge', units }, p];
  if (code === KIND_CODES.cancelAdvance) return [{ kind: 'cancelAdvance', units }, p];
  throw new RangeError(`unknown command code ${code}`);
}
