import { describe, expect, it } from 'vitest';
import { AGES, BUILDING_KINDS, UNIT_KINDS, unitKindIndex } from '@truce-or-war/content';
import { buildingKindIndex, spawnBuilding } from '../buildings/buildings.js';
import { submitCommand } from '../commands.js';
import { slotOf } from '../ecs/entities.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { RELATION_WAR, setRelation } from '../sides.js';
import { step, stepN } from '../step.js';
import { PLAIN_NATION } from '../testing.js';
import { unitAttack, unitSpeed } from '../units/stats.js';
import { createWorld, spawnUnit, type World } from '../world.js';

const GUN = unitKindIndex('field_gun');
const CANNON = unitKindIndex('siege_cannon');
const MUSKET = unitKindIndex('musketeer');
const LIGHT = unitKindIndex('light_cavalry');
const LAST = AGES.length - 1;

/** Two plain sides at war on open ground, both in the last age. */
function field(): World {
  const w = createWorld({ seed: 3, map: { width: 96, height: 96 }, playerCount: 2 });
  w.sides.nation.fill(PLAIN_NATION);
  w.sides.age.fill(LAST);
  setRelation(w.sides, 0, 1, RELATION_WAR);
  return w;
}

function line(w: World, kind: number, owner: number, x: number, n: number): number[] {
  return Array.from({ length: n }, (_, i) => spawnUnit(w, { kind, owner, x: fxFromInt(x + (owner === 0 ? -1 : 1) * Math.floor(i / 8)) + FX_ONE / 2, y: fxFromInt(40 + (i % 8)) + FX_ONE / 2, speed: unitSpeed(w, owner, kind) }));
}
const alive = (w: World, owner: number): number => {
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && w.cols.owner[s] === owner) n++;
  return n;
};
const price = (kind: number): number => Object.values(UNIT_KINDS[kind]!.cost).reduce((n, v) => n + v, 0);

/** Both sides attack-move at each other until one is gone; what is left of each. */
function fight(w: World, a: readonly number[], b: readonly number[]): [number, number] {
  submitCommand(w, 0, { kind: 'attackMove', units: a, x: fxFromInt(48), y: fxFromInt(44) });
  submitCommand(w, 1, { kind: 'attackMove', units: b, x: fxFromInt(28), y: fxFromInt(44) });
  for (let i = 0; i < 2400 && alive(w, 0) > 0 && alive(w, 1) > 0; i++) step(w);
  return [alive(w, 0), alive(w, 1)];
}

describe('the Field Gun (decision 0086)', () => {
  it('is trained at the Siege Workshop from the Age of Discovery', () => {
    expect(UNIT_KINDS[GUN]!.age).toBe('discovery');
    expect(BUILDING_KINDS[buildingKindIndex('siege_workshop')]!.trains).toContain('field_gun');
  });

  it('keeps up with the infantry, which a Siege Cannon does not', () => {
    const w = field();
    expect(unitSpeed(w, 0, GUN)).toBeGreaterThan(unitSpeed(w, 0, MUSKET) * 0.9);
    expect(unitSpeed(w, 0, CANNON)).toBeLessThan(unitSpeed(w, 0, MUSKET) * 0.7);
  });

  it('beats massed musketeers of the same price, behind a line of its own', () => {
    const w = field();
    const guns = line(w, GUN, 0, 26, 5);
    const screen = line(w, MUSKET, 0, 30, 8);
    const enemies = line(w, MUSKET, 1, 44, 8 + Math.floor((5 * price(GUN)) / price(MUSKET)));
    const [own, left] = fight(w, [...guns, ...screen], enemies);
    expect(left).toBe(0);
    expect(own).toBeGreaterThan(5);
  });

  it('falls to light cavalry of the same price', () => {
    const w = field();
    const guns = line(w, GUN, 0, 30, 6);
    const riders = line(w, LIGHT, 1, 44, Math.floor((6 * price(GUN)) / price(LIGHT)));
    const [own, left] = fight(w, guns, riders);
    expect(own).toBe(0);
    expect(left).toBeGreaterThan(riders.length / 2);
  });

  it('picks troops before buildings on its own, the Siege Cannon buildings first', () => {
    for (const [kind, troops] of [[GUN, true], [CANNON, false]] as const) {
      const w = field();
      const [gun] = line(w, kind, 0, 30, 1);
      spawnBuilding(w, 1, buildingKindIndex('barracks'), 35, 39, { complete: true });
      const enemy = spawnUnit(w, { kind: MUSKET, owner: 1, x: fxFromInt(37), y: fxFromInt(37), speed: 0 });
      for (let i = 0; i < 40 && w.cols.target[slotOf(gun!)] === 0; i++) step(w);
      expect(w.cols.target[slotOf(gun!)] === enemy, UNIT_KINDS[kind]!.id).toBe(troops);
    }
  });

  it('is little use on walls: a fifth of a Siege Cannon, for its price in time', () => {
    const w = field();
    const perTick = (kind: number): number => {
      const k = UNIT_KINDS[kind]!;
      return (unitAttack(w, 0, kind) * (k.bonus.building ?? 1000)) / k.attackTicks;
    };
    expect(perTick(GUN) * 5).toBeLessThan(perTick(CANNON));
    stepN(w, 1);
  });
});
