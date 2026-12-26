/**
 * The hero's aura (decision 0076): a side's soldiers within HERO.auraTiles of
 * its hero (further for some nations, decision 0083) hit a little harder and take a little less. It comes from where
 * they stand when a blow falls, so nothing is kept in state: the list of
 * heroes is found once per tick and their place and life are read live.
 * Two auras never add up, and allies' soldiers are not helped.
 */
import { HERO, HERO_KIND, heroAuraMilli, takesAura } from '@truce-or-war/content';
import { C_UNIT } from '../ecs/columns.js';
import { handleOf, isAlive, slotOf, type Handle } from '../ecs/entities.js';
import { FX_ONE, floorDiv } from '../math/fixed.js';
import type { World } from '../world.js';


/** Heroes on the map, ascending by slot, as of the last findHeroes(). */
const found = new WeakMap<World, Handle[]>();

/** Lists the heroes out on the map (not those aboard a ship). Called once per tick, before the fighting. */
export function findHeroes(w: World): Handle[] {
  const out: Handle[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.kind[s] === HERO_KIND) out.push(handleOf(w.entities, s));
  }
  found.set(w, out);
  return out;
}

/** Whether the unit at slot `s` stands in its own side's hero's aura. */
export function inHeroAura(w: World, s: number): boolean {
  const c = w.cols;
  if (!takesAura(c.kind[s]!)) return false;
  for (const h of found.get(w) ?? findHeroes(w)) {
    if (!isAlive(w.entities, h)) continue;
    const at = slotOf(h);
    if (c.owner[at] !== c.owner[s] || (c.mask[at]! & C_UNIT) === 0) continue;
    const dx = c.posX[at]! - c.posX[s]!;
    const dy = c.posY[at]! - c.posY[s]!;
    // Some nations' heroes reach further (decision 0083).
    const radius = floorDiv(heroAuraMilli(w.sides.nation[c.owner[s]!]!) * FX_ONE, 1000);
    if (dx * dx + dy * dy <= radius * radius) return true;
  }
  return false;
}

/** A unit's damage per hit with the aura, if it stands in one. */
export function auraAttack(w: World, s: number, attack: number): number {
  return inHeroAura(w, s) ? floorDiv(attack * (1000 + HERO.auraAttackMilli) + 500, 1000) : attack;
}
