/**
 * The Harbor and sea trade (decision 0069).
 *
 * A Harbor's levels are its one upgrade path (content BUILDING_UPGRADES):
 * each adds towers, room for fishing boats and trade income. Sea trade is
 * side state, learned once at any Harbor, one level per age; it raises the
 * trade income of every Harbor the side has and its Wealth commerce limit.
 */
import { BUILDING_KINDS, BUILDING_UPGRADES, HARBOR, RESOURCES, RESOURCE_COUNT, SEA_TRADE, upgradeAge } from '@truce-or-war/content';
import { C_BUILDING, C_COMPLETE } from '../ecs/columns.js';
import { buildingSlot, isBuilding } from '../buildings/buildings.js';
import { canAfford, pay, refund, terracedCost } from '../sides.js';
import type { World } from '../world.js';
import type { UpgradeCode } from './upgrades.js';

/** The Harbor's building kind index. */
export const HARBOR_KIND = BUILDING_KINDS.findIndex((b) => b.placement?.kind === 'coast');
const HARBOR_ID = BUILDING_KINDS[HARBOR_KIND]!.id;
const LEVELS = BUILDING_UPGRADES[HARBOR_ID]![0]!.levels;
const BASE_TRADE = BUILDING_KINDS[HARBOR_KIND]!.passiveIncome?.perMin ?? 0;
const SEA_TRADE_PRICES = SEA_TRADE.map((l) => terracedCost(l.cost, 0, 0));
const WEALTH = RESOURCES.indexOf('wealth');

export function isHarbor(w: World, slot: number): boolean {
  return isBuilding(w, slot) && w.cols.kind[slot] === HARBOR_KIND;
}

/** Levels the Harbor has (0 as built). */
export function harborLevel(w: World, slot: number): number {
  return w.cols.upTier[slot]!;
}

function sum(slot: number, w: World, field: 'towers' | 'boats' | 'trade'): number {
  let n = 0;
  for (let i = 0; i < harborLevel(w, slot); i++) n += LEVELS[i]?.[field] ?? 0;
  return n;
}

/** Towers on the Harbor's corners: each shoots once per volley. */
export function harborTowers(w: World, slot: number): number {
  return sum(slot, w, 'towers');
}

/** Fishing boats the Harbor keeps. */
export function harborBoats(w: World, slot: number): number {
  return HARBOR.boats + sum(slot, w, 'boats');
}

/** Sea trade's raise of every Harbor's trade, per mille. */
export function seaTradeMilli(w: World, player: number): number {
  let n = 0;
  for (let i = 0; i < w.sides.seaTrade[player]!; i++) n += SEA_TRADE[i]!.tradeMilli;
  return n;
}

/** Wealth per minute the Harbor's trade brings (before its city's output and the commerce limit). */
export function harborTrade(w: World, slot: number): number {
  const base = BASE_TRADE + sum(slot, w, 'trade');
  return base + Math.floor((base * seaTradeMilli(w, w.cols.owner[slot]!)) / 1000);
}

/** Catch raise of the Harbor's levels, per mille. */
export function harborCatchMilli(w: World, slot: number): number {
  return harborLevel(w, slot) * HARBOR.catchPerLevelMilli;
}

/* ----------------------------------------------------------------- sea trade */

export function seaTradeLevelCount(): number {
  return SEA_TRADE.length;
}

export function seaTradePrice(level: number): readonly number[] | undefined {
  return SEA_TRADE_PRICES[level - 1];
}

/** Why the side's next sea trade level cannot start at `building` now, or 'ok'. */
export function checkSeaTrade(w: World, player: number, building: number): UpgradeCode {
  const b = buildingSlot(w, building);
  if (b < 0 || w.cols.kind[b] !== HARBOR_KIND || w.cols.owner[b] !== player || (w.cols.mask[b]! & C_COMPLETE) === 0) return 'upgrade.notHere';
  const next = w.sides.seaTrade[player]! + 1;
  if (next > SEA_TRADE.length) return 'upgrade.max';
  if (w.sides.age[player]! < upgradeAge(0, next)) return 'upgrade.age';
  if (w.sides.seaTradeTimer[player]! > 0) return 'upgrade.busy';
  return canAfford(w.sides, player, SEA_TRADE_PRICES[next - 1]!) ? 'ok' : 'upgrade.cannotAfford';
}

export function startSeaTrade(w: World, player: number, building: number): boolean {
  if (checkSeaTrade(w, player, building) !== 'ok') return false;
  const next = w.sides.seaTrade[player]! + 1;
  pay(w.sides, player, SEA_TRADE_PRICES[next - 1]!);
  w.sides.seaTradeTimer[player] = SEA_TRADE[next - 1]!.ticks;
  w.sides.seaTradeAt[player] = building;
  return true;
}

export function cancelSeaTrade(w: World, player: number): void {
  if (player < 0 || player >= w.playerCount || w.sides.seaTradeTimer[player] === 0) return;
  refund(w.sides, player, SEA_TRADE_PRICES[w.sides.seaTrade[player]!]!);
  w.sides.seaTradeTimer[player] = 0;
  w.sides.seaTradeAt[player] = 0;
}

/** Works out sea trade; a level whose Harbor is lost or changes hands is cancelled and refunded. */
export function seaTradeSystem(w: World): void {
  const s = w.sides;
  const c = w.cols;
  for (let p = 0; p < w.playerCount; p++) {
    if (s.seaTradeTimer[p] === 0) continue;
    const b = buildingSlot(w, s.seaTradeAt[p]!);
    if (b < 0 || c.owner[b] !== p || (c.mask[b]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE)) {
      cancelSeaTrade(w, p);
      continue;
    }
    s.seaTradeTimer[p] = s.seaTradeTimer[p]! - 1;
    if (s.seaTradeTimer[p] !== 0) continue;
    const level = SEA_TRADE[s.seaTrade[p]!]!;
    s.seaTrade[p] = s.seaTrade[p]! + 1;
    s.seaTradeAt[p] = 0;
    const i = p * RESOURCE_COUNT + WEALTH;
    s.commerce[i] = s.commerce[i]! + level.commerce;
  }
}
