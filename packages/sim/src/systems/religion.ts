/**
 * Religion (decision 0084): the temple. Its worshippers bring Faith, more with
 * each of its levels, and settle their city a little. The side's best temple
 * sets how strong its clergy are: they heal the soldiers around them in
 * pulses, and steady them so that every hit takes a little less. The rules are the same for every
 * religion; only looks and names differ.
 */
import { BUILDING_KINDS, BUILDING_UPGRADES, CLERGY, CLERGY_KIND, takesCare } from '@truce-or-war/content';
import { C_BUILDING, C_COMPLETE, C_UNIT } from '../ecs/columns.js';
import { handleOf, isAlive, slotOf, type Handle } from '../ecs/entities.js';
import { FX_ONE } from '../math/fixed.js';
import { atWar } from '../sides.js';
import { unitMaxHp } from '../units/stats.js';
import type { World } from '../world.js';
import { assignedWorkers, isSheltered } from './tasks.js';

export const TEMPLE_KIND = BUILDING_KINDS.findIndex((b) => b.id === 'temple');
const TEMPLE_PATH = BUILDING_UPGRADES['temple']![0]!;

/** Levels done of a finished temple at `slot` (0 for anything else). */
export function templeLevel(w: World, slot: number): number {
  const c = w.cols;
  if (c.kind[slot] !== TEMPLE_KIND || (c.mask[slot]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE)) return 0;
  return c.upTier[slot]!;
}

/** Faith the temple's worshippers bring on top of their own, per mille, from its levels. */
export function templeFaithMilli(w: World, slot: number): number {
  let sum = 0;
  const done = templeLevel(w, slot);
  for (let i = 0; i < done; i++) sum += TEMPLE_PATH.levels[i]!.faithMilli ?? 0;
  return sum;
}

/** The highest level among the side's finished temples (0 without one). */
export function bestTempleLevel(w: World, player: number): number {
  const c = w.cols;
  let best = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.owner[s] !== player || c.kind[s] !== TEMPLE_KIND) continue;
    best = Math.max(best, templeLevel(w, s));
  }
  return best;
}

/** Worshippers in the finished temple of the city whose centre is at `city` (0 without one). */
export function worshippers(w: World, city: number): number {
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.kind[s] !== TEMPLE_KIND || c.city[s] !== c.city[city]) continue;
    if ((c.mask[s]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE)) continue;
    return assignedWorkers(w, handleOf(w.entities, s));
  }
  return 0;
}

/** Clergy the side may have, those in training included: one per finished temple, two for a grand one. */
export function clergyLimit(w: World, player: number): number {
  const c = w.cols;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.owner[s] !== player || c.kind[s] !== TEMPLE_KIND) continue;
    if ((c.mask[s]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE)) continue;
    n += templeLevel(w, s) >= CLERGY.perGrandTemple.level ? CLERGY.perGrandTemple.count : CLERGY.perTemple;
  }
  return n;
}

interface Found { readonly clergy: Handle[]; readonly level: Map<number, number> }
/** Clergy on the map, ascending by slot, and their sides' best temple levels, as of the last findClergy(). */
const found = new WeakMap<World, Found>();

/** Lists the clergy out on the map (not those aboard a ship). Called once per tick, before the fighting. */
export function findClergy(w: World): Found {
  const clergy: Handle[] = [];
  const level = new Map<number, number>();
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (w.cols.mask[s]! & C_UNIT) === 0 || w.cols.kind[s] !== CLERGY_KIND) continue;
    clergy.push(handleOf(w.entities, s));
    const owner = w.cols.owner[s]!;
    if (!level.has(owner)) level.set(owner, bestTempleLevel(w, owner));
  }
  const out = { clergy, level };
  found.set(w, out);
  return out;
}

const near = (w: World, a: number, b: number, tiles: number): boolean => {
  const dx = w.cols.posX[a]! - w.cols.posX[b]!;
  const dy = w.cols.posY[a]! - w.cols.posY[b]!;
  const r = tiles * FX_ONE;
  return dx * dx + dy * dy <= r * r;
};

/** How much lighter every hit on the unit at slot `s` is for its side's clergy nearby (0 when none is). */
export function clergyArmor(w: World, s: number): number {
  const c = w.cols;
  if (!takesCare(c.kind[s]!)) return 0;
  const f = found.get(w) ?? findClergy(w);
  for (const h of f.clergy) {
    if (!isAlive(w.entities, h)) continue;
    const at = slotOf(h);
    if (c.owner[at] === c.owner[s] && (c.mask[at]! & C_UNIT) !== 0 && near(w, at, s, CLERGY.reachTiles)) return CLERGY.auraArmor[f.level.get(c.owner[s]!) ?? 0]!;
  }
  return 0;
}

/** Whether an enemy unit stands close to the clergy at slot `at`. */
function inBattle(w: World, at: number): boolean {
  const c = w.cols;
  const owner = c.owner[at]!;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & C_UNIT) === 0 || !atWar(w.sides, owner, c.owner[s]!) || isSheltered(w, s)) continue;
    if (near(w, at, s, CLERGY.battleTiles)) return true;
  }
  return false;
}

/**
 * Every CLERGY.pulseTicks, each wounded soldier near its side's clergy is
 * healed once, by the best of them: the full amount when no enemy is close to
 * that one, less in battle. Never above its full health.
 */
export function clergySystem(w: World): void {
  if (w.tick % CLERGY.pulseTicks !== 0) return;
  const c = w.cols;
  const f = findClergy(w);
  if (f.clergy.length === 0) return;
  const heal = f.clergy.map((h) => {
    const at = slotOf(h);
    const level = f.level.get(c.owner[at]!) ?? 0;
    return (inBattle(w, at) ? CLERGY.healInBattle : CLERGY.heal)[level]!;
  });
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & C_UNIT) === 0 || !takesCare(c.kind[s]!)) continue;
    const full = unitMaxHp(w, c.owner[s]!, c.kind[s]!);
    if (c.hp[s]! >= full) continue;
    let best = 0;
    f.clergy.forEach((h, i) => {
      const at = slotOf(h);
      if (c.owner[at] === c.owner[s] && near(w, at, s, CLERGY.reachTiles) && heal[i]! > best) best = heal[i]!;
    });
    if (best > 0) c.hp[s] = Math.min(full, c.hp[s]! + best);
  }
}
