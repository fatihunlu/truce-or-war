/**
 * Upgrades bought with resources and time (decisions 0050, 0051).
 *
 * - Soldiers: one level per unit kind and age (content UNIT_UPGRADES), side
 *   state. A level is worked out at an own finished building that trains the
 *   unit; training goes on meanwhile. It raises every unit of the kind,
 *   existing ones included. If the building is lost or stops being the
 *   side's, the upgrade is cancelled and refunded.
 * - Buildings: a building kind with upgrade paths (content
 *   BUILDING_UPGRADES) takes one path with its first level and keeps to it;
 *   one level per age. The work is on the building itself and dies with it.
 * The price is paid at the start; cancelling refunds it.
 */
import { BUILDING_KINDS, BUILDING_UPGRADES, UNIT_KINDS, UNIT_UPGRADES, buildingAge, upgradeAge, type BuildingAttack, type BuildingUpgradePath, type TargetClass, type UnitUpgradeLevel } from '@truce-or-war/content';
import { C_CARRIED, C_COMPLETE, C_UNIT } from '../ecs/columns.js';
import { buildingSlot, isComplete, maxHp } from '../buildings/buildings.js';
import { canAfford, pay, refund, terracedCost } from '../sides.js';
import { unitAge, unitMaxHp } from '../units/stats.js';
import type { World } from '../world.js';

const KINDS = UNIT_KINDS.length;
const UNIT_LEVELS: readonly (readonly UnitUpgradeLevel[])[] = UNIT_KINDS.map((k) => UNIT_UPGRADES[k.id] ?? []);
const UNIT_PRICES = UNIT_LEVELS.map((levels) => levels.map((l) => terracedCost(l.cost, 0, 0)));
const PATHS: readonly (readonly BuildingUpgradePath[])[] = BUILDING_KINDS.map((k) => BUILDING_UPGRADES[k.id] ?? []);
const PATH_PRICES = PATHS.map((paths) => paths.map((p) => p.levels.map((l) => terracedCost(l.cost, 0, 0))));

export const UPGRADE_CODES = ['ok', 'upgrade.notHere', 'upgrade.none', 'upgrade.max', 'upgrade.age', 'upgrade.busy', 'upgrade.otherPath', 'upgrade.cannotAfford', 'upgrade.assimilating'] as const;
export type UpgradeCode = (typeof UPGRADE_CODES)[number];

/* ------------------------------------------------------------------ soldiers */

/** Levels a unit kind can have. */
export function unitLevelCount(kind: number): number {
  return UNIT_LEVELS[kind]?.length ?? 0;
}

/** Levels the side has for a unit kind. */
export function unitLevel(w: World, player: number, kind: number): number {
  return w.sides.unitLevel[player * KINDS + kind]!;
}

/** Content data of a unit kind's level (1-based), or undefined. */
export function unitLevelData(kind: number, level: number): UnitUpgradeLevel | undefined {
  return UNIT_LEVELS[kind]?.[level - 1];
}

/** Price of a unit kind's level (1-based), whole units per resource. */
export function unitLevelPrice(kind: number, level: number): readonly number[] | undefined {
  return UNIT_PRICES[kind]?.[level - 1];
}

/** Hit points, attack and armor the side's levels add to a unit kind. */
export function unitLevelSum(w: World, player: number, kind: number): { hp: number; attack: number; armor: number } {
  const n = unitLevel(w, player, kind);
  let hp = 0;
  let attack = 0;
  let armor = 0;
  for (let i = 0; i < n; i++) {
    const l = UNIT_LEVELS[kind]![i]!;
    hp += l.hp;
    attack += l.attack;
    armor += l.armor;
  }
  return { hp, attack, armor };
}

/** What the side's levels add to a fishing boat's catch, per mille (decision 0069). */
export function unitCatchMilli(w: World, player: number, kind: number): number {
  const n = unitLevel(w, player, kind);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += UNIT_LEVELS[kind]![i]!.catchMilli ?? 0;
  return sum;
}

/** Ticks left on a unit kind's level in progress (0 = none), and where it is worked out. */
export function unitUpgradeInProgress(w: World, player: number, kind: number): { ticks: number; building: number } {
  const at = player * KINDS + kind;
  return { ticks: w.sides.unitUpTimer[at]!, building: w.sides.unitUpAt[at]! };
}

function trains(w: World, b: number, kind: number): boolean {
  return (BUILDING_KINDS[w.cols.kind[b]!]?.trains ?? []).includes(UNIT_KINDS[kind]!.id);
}

/** Why the next level of `unit` cannot be started at `building` now, or 'ok'. */
export function checkUnitUpgrade(w: World, player: number, building: number, unit: number): UpgradeCode {
  if (!Number.isInteger(unit) || unit < 0 || unit >= KINDS || unitLevelCount(unit) === 0) return 'upgrade.none';
  const b = buildingSlot(w, building);
  if (b < 0 || w.cols.owner[b] !== player || !isComplete(w, b) || !trains(w, b, unit)) return 'upgrade.notHere';
  const next = unitLevel(w, player, unit) + 1;
  if (next > unitLevelCount(unit)) return 'upgrade.max';
  if (w.sides.age[player]! < upgradeAge(unitAge(unit), next)) return 'upgrade.age';
  if (w.sides.unitUpTimer[player * KINDS + unit]! > 0) return 'upgrade.busy';
  return canAfford(w.sides, player, UNIT_PRICES[unit]![next - 1]!) ? 'ok' : 'upgrade.cannotAfford';
}

export function startUnitUpgrade(w: World, player: number, building: number, unit: number): boolean {
  if (checkUnitUpgrade(w, player, building, unit) !== 'ok') return false;
  const next = unitLevel(w, player, unit) + 1;
  pay(w.sides, player, UNIT_PRICES[unit]![next - 1]!);
  const at = player * KINDS + unit;
  w.sides.unitUpTimer[at] = UNIT_LEVELS[unit]![next - 1]!.ticks;
  w.sides.unitUpAt[at] = building;
  return true;
}

export function cancelUnitUpgrade(w: World, player: number, unit: number): void {
  if (!Number.isInteger(unit) || unit < 0 || unit >= KINDS) return;
  const at = player * KINDS + unit;
  if (w.sides.unitUpTimer[at] === 0) return;
  refund(w.sides, player, UNIT_PRICES[unit]![unitLevel(w, player, unit)]!);
  w.sides.unitUpTimer[at] = 0;
  w.sides.unitUpAt[at] = 0;
}

/** A level done: the kind's units gain the new maximum's difference, so full ones stay full. */
function finishUnitLevel(w: World, player: number, unit: number): void {
  const c = w.cols;
  const before = unitMaxHp(w, player, unit);
  w.sides.unitLevel[player * KINDS + unit] = w.sides.unitLevel[player * KINDS + unit]! + 1;
  const gain = unitMaxHp(w, player, unit) - before;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (c.mask[s]! & (C_UNIT | C_CARRIED)) !== 0 && c.owner[s] === player && c.kind[s] === unit) c.hp[s] = c.hp[s]! + gain;
  }
}

/* ----------------------------------------------------------------- buildings */

/** Upgrade paths of a building kind (empty when it has none). */
export function buildingPaths(kind: number): readonly BuildingUpgradePath[] {
  return PATHS[kind] ?? [];
}

/** The building's path index, or -1 before its first level. */
export function buildingPath(w: World, slot: number): number {
  return w.cols.upPath[slot]! - 1;
}

export function buildingLevel(w: World, slot: number): number {
  return w.cols.upTier[slot]!;
}

/** Price of a path's level (1-based) for a building kind. */
export function buildingLevelPrice(kind: number, path: number, level: number): readonly number[] | undefined {
  return PATH_PRICES[kind]?.[path]?.[level - 1];
}

/**
 * Why `path`'s next level cannot be started on `building` now, or 'ok'. A
 * building that has a path keeps to it.
 */
export function checkBuildingUpgrade(w: World, player: number, building: number, path: number): UpgradeCode {
  const b = buildingSlot(w, building);
  if (b < 0 || w.cols.owner[b] !== player || !isComplete(w, b)) return 'upgrade.notHere';
  const paths = buildingPaths(w.cols.kind[b]!);
  if (!Number.isInteger(path) || path < 0 || path >= paths.length) return 'upgrade.none';
  const current = buildingPath(w, b);
  if (current >= 0 && current !== path) return 'upgrade.otherPath';
  if (w.cols.upTimer[b]! > 0) return 'upgrade.busy';
  const next = buildingLevel(w, b) + 1;
  if (next > paths[path]!.levels.length) return 'upgrade.max';
  // Levels run one per age from the age the building opens in (decision 0072).
  if (w.sides.age[player]! < upgradeAge(buildingAge(w.cols.kind[b]!), next)) return 'upgrade.age';
  return canAfford(w.sides, player, PATH_PRICES[w.cols.kind[b]!]![path]![next - 1]!) ? 'ok' : 'upgrade.cannotAfford';
}

export function startBuildingUpgrade(w: World, player: number, building: number, path: number): boolean {
  if (checkBuildingUpgrade(w, player, building, path) !== 'ok') return false;
  const b = buildingSlot(w, building);
  const next = buildingLevel(w, b) + 1;
  pay(w.sides, player, PATH_PRICES[w.cols.kind[b]!]![path]![next - 1]!);
  // The first level commits the building to the path.
  w.cols.upPath[b] = path + 1;
  w.cols.upTimer[b] = buildingPaths(w.cols.kind[b]!)[path]!.levels[next - 1]!.ticks;
  return true;
}

export function cancelBuildingUpgrade(w: World, player: number, building: number): void {
  const b = buildingSlot(w, building);
  if (b < 0 || w.cols.owner[b] !== player || w.cols.upTimer[b] === 0) return;
  const level = buildingLevel(w, b);
  refund(w.sides, player, PATH_PRICES[w.cols.kind[b]!]![buildingPath(w, b)]![level]!);
  w.cols.upTimer[b] = 0;
  // Cancelled before the first level: the path is free again.
  if (level === 0) w.cols.upPath[b] = 0;
}

/** Effective attack of a building that can attack, with its path's levels. */
export interface EffectiveAttack extends BuildingAttack {
  /** Enemy units within this radius of the target (tenths of a tile) take `splashMilli` of the damage too. */
  readonly splashTenths: number;
  readonly splashMilli: number;
}

export function buildingAttack(w: World, slot: number): EffectiveAttack | null {
  const base = BUILDING_KINDS[w.cols.kind[slot]!]?.attack;
  if (!base) return null;
  const path = buildingPath(w, slot);
  const level = buildingLevel(w, slot);
  if (path < 0 || level === 0) return { ...base, splashTenths: 0, splashMilli: 0 };
  let damage = base.damage;
  let attackTicks = base.attackTicks;
  let rangeTiles = base.rangeTiles;
  let splashTenths = 0;
  let splashMilli = 0;
  let bonus: Partial<Record<TargetClass, number>> = base.bonus;
  for (const l of buildingPaths(w.cols.kind[slot]!)[path]!.levels.slice(0, level)) {
    damage += l.damage;
    attackTicks += l.attackTicks;
    rangeTiles += l.rangeTiles;
    splashTenths = Math.max(splashTenths, l.splashTenths);
    splashMilli = Math.max(splashMilli, l.splashMilli);
    if (l.bonus) bonus = { ...bonus, ...l.bonus };
  }
  return { damage, attackTicks: Math.max(1, attackTicks), rangeTiles: Math.max(1, rangeTiles), bonus, splashTenths, splashMilli };
}

function finishBuildingLevel(w: World, slot: number): void {
  const before = maxHp(w, slot);
  w.cols.upTier[slot] = w.cols.upTier[slot]! + 1;
  w.cols.hp[slot] = Math.max(1, w.cols.hp[slot]! + maxHp(w, slot) - before);
}

/* -------------------------------------------------------------------- system */

export function upgradeSystem(w: World): void {
  const s = w.sides;
  const c = w.cols;
  for (let p = 0; p < w.playerCount; p++) {
    for (let k = 0; k < KINDS; k++) {
      const at = p * KINDS + k;
      if (s.unitUpTimer[at] === 0) continue;
      const b = buildingSlot(w, s.unitUpAt[at]!);
      if (b < 0 || c.owner[b] !== p || (c.mask[b]! & C_COMPLETE) === 0 || !trains(w, b, k)) {
        cancelUnitUpgrade(w, p, k);
        continue;
      }
      s.unitUpTimer[at] = s.unitUpTimer[at]! - 1;
      if (s.unitUpTimer[at] === 0) {
        s.unitUpAt[at] = 0;
        finishUnitLevel(w, p, k);
      }
    }
  }
  for (let b = 0; b < w.entities.highWater; b++) {
    if (w.entities.alive[b] !== 1 || c.upTimer[b] === 0) continue;
    c.upTimer[b] = c.upTimer[b]! - 1;
    if (c.upTimer[b] === 0) finishBuildingLevel(w, b);
  }
}

/** For the digest: a level's progress, 0..1000. */
export function progressMilli(left: number, total: number): number {
  return total > 0 ? Math.floor(((total - left) * 1000) / total) : 0;
}

