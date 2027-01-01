import { describe, expect, it } from 'vitest';
import { UNIT_KINDS, unitKindIndex } from '@truce-or-war/content';
import type { Command } from '@truce-or-war/protocol';
import { C_UNIT } from '../ecs/columns.js';
import { handleOf, isAlive, slotOf } from '../ecs/entities.js';
import { decodeCommand, encodeCommand, submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { atWar } from '../sides.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { stepN } from '../step.js';
import { buildingKindIndex, spawnBuilding } from '../buildings/buildings.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { unitSpeed } from '../units/stats.js';
import { isExplored, recomputeFog } from './fog.js';
import { ORDER_ATTACK_MOVE, ORDER_EXPLORE, ORDER_IDLE, dealDamage } from './combat.js';

const SPEAR = unitKindIndex('spearman');
const ARCHER = unitKindIndex('archer');
const LIGHT = unitKindIndex('light_cavalry');
const CITIZEN = unitKindIndex('citizen');
const TOWER = buildingKindIndex('tower');
const FARM = buildingKindIndex('farm');
const CITY = buildingKindIndex('city_center');

function world(): World {
  const w = createWorld({ seed: 3, map: { width: 64, height: 64 }, playerCount: 3 });
  for (let p = 0; p < 3; p++) w.sides.smartCitizens[p] = 0;
  return w;
}

function unit(w: World, kind: number, owner: number, x: number, y: number): number {
  return spawnUnit(w, { kind, owner, x: fxFromInt(x) + FX_ONE / 2, y: fxFromInt(y) + FX_ONE / 2, speed: unitSpeed(w, owner, kind) });
}

function war(w: World, a: number, b: number): void {
  submitCommand(w, a, { kind: 'declareWar', units: [], target: b });
  stepN(w, 3);
}

function alive(w: World, h: number): boolean {
  return isAlive(w.entities, h);
}

function hp(w: World, h: number): number {
  return w.cols.hp[slotOf(h)]!;
}

/** Runs until one of two units dies; returns the survivor. */
function duel(kindA: number, kindB: number): 'a' | 'b' {
  const w = world();
  const a = unit(w, kindA, 0, 20, 30);
  const b = unit(w, kindB, 1, 24, 30);
  war(w, 0, 1);
  for (let i = 0; i < 4000 && alive(w, a) && alive(w, b); i++) stepN(w, 1);
  expect(alive(w, a) !== alive(w, b)).toBe(true);
  return alive(w, a) ? 'a' : 'b';
}

describe('war state', () => {
  it('starts Neutral and becomes War for both sides on a declaration', () => {
    const w = world();
    expect(atWar(w.sides, 0, 1)).toBe(false);
    war(w, 0, 1);
    expect(atWar(w.sides, 0, 1)).toBe(true);
    expect(atWar(w.sides, 1, 0)).toBe(true);
    expect(atWar(w.sides, 0, 2)).toBe(false);
  });

  it('lets no one fight a Neutral side, by order or on their own', () => {
    const w = world();
    const a = unit(w, SPEAR, 0, 20, 30);
    const b = unit(w, SPEAR, 1, 21, 30);
    recomputeFog(w);
    submitCommand(w, 0, { kind: 'attack', units: [a], target: b });
    stepN(w, 200);
    expect(hp(w, b)).toBe(UNIT_KINDS[SPEAR]!.hp);
    expect(hp(w, a)).toBe(UNIT_KINDS[SPEAR]!.hp);
  });

  it('ignores declarations on oneself or on unknown sides', () => {
    const w = world();
    submitCommand(w, 0, { kind: 'declareWar', units: [], target: 0 });
    submitCommand(w, 0, { kind: 'declareWar', units: [], target: 7 });
    stepN(w, 3);
    for (let p = 0; p < 3; p++) expect(atWar(w.sides, 0, p)).toBe(false);
  });
});

describe('combat', () => {
  it('lets idle soldiers engage enemies in sight once at war', () => {
    const w = world();
    const a = unit(w, SPEAR, 0, 20, 30);
    const b = unit(w, SPEAR, 1, 24, 30);
    war(w, 0, 1);
    stepN(w, 600);
    expect(alive(w, a) && alive(w, b)).toBe(false);
  });

  it('follows the counter cycle in duels', () => {
    expect(duel(SPEAR, LIGHT)).toBe('a');
    expect(duel(LIGHT, ARCHER)).toBe('a');
    expect(duel(ARCHER, SPEAR)).toBe('a');
  });

  it('scales damage by the bonus against the target class', () => {
    const w = world();
    const cav = unit(w, LIGHT, 1, 30, 30);
    const archer = unit(w, ARCHER, 1, 32, 30);
    const spear = UNIT_KINDS[SPEAR]!;
    dealDamage(w, -1, 10, spear.bonus, slotOf(cav));
    dealDamage(w, -1, 10, spear.bonus, slotOf(archer));
    expect(UNIT_KINDS[LIGHT]!.hp - hp(w, cav)).toBe(Math.floor((10 * spear.bonus.cavalry!) / 1000));
    expect(UNIT_KINDS[ARCHER]!.hp - hp(w, archer)).toBe(10);
  });

  it('keeps a plain move from fighting, but attack-move fights and then arrives', () => {
    const w = world();
    const enemy = unit(w, CITIZEN, 1, 30, 30);
    const mover = unit(w, SPEAR, 0, 20, 30);
    war(w, 0, 1);
    // Plain move straight past the enemy: no damage dealt.
    submitCommand(w, 0, { kind: 'move', units: [mover], x: fxFromInt(40), y: fxFromInt(30) });
    stepN(w, 300); // walks right past the enemy and arrives out of its sight
    expect(Math.abs(w.cols.posX[slotOf(mover)]! - fxFromInt(40))).toBeLessThan(2 * FX_ONE);
    expect(hp(w, enemy)).toBe(UNIT_KINDS[CITIZEN]!.hp);

    const w2 = world();
    const e2 = unit(w2, CITIZEN, 1, 30, 30);
    const m2 = unit(w2, SPEAR, 0, 20, 30);
    war(w2, 0, 1);
    submitCommand(w2, 0, { kind: 'attackMove', units: [m2], x: fxFromInt(40), y: fxFromInt(30) });
    stepN(w2, 4);
    expect(w2.cols.order[slotOf(m2)]).toBe(ORDER_ATTACK_MOVE);
    stepN(w2, 900);
    expect(alive(w2, e2)).toBe(false);
    expect(w2.cols.order[slotOf(m2)]).toBe(ORDER_IDLE);
    expect(Math.abs(w2.cols.posX[slotOf(m2)]! - fxFromInt(40))).toBeLessThan(2 * FX_ONE);
  });

  it('visits queued waypoints in order', () => {
    const w = world();
    const u = unit(w, SPEAR, 0, 10, 10);
    submitCommand(w, 0, { kind: 'move', units: [u], x: fxFromInt(20), y: fxFromInt(10) });
    submitCommand(w, 0, { kind: 'move', units: [u], x: fxFromInt(20), y: fxFromInt(20), queue: true });
    submitCommand(w, 0, { kind: 'move', units: [u], x: fxFromInt(10), y: fxFromInt(20), queue: true });
    stepN(w, 3);
    expect(w.cols.wpCount[slotOf(u)]).toBe(2);
    const seen: string[] = [];
    for (let i = 0; i < 1200; i++) {
      stepN(w, 1);
      const s = slotOf(u);
      const tx = Math.floor(w.cols.posX[s]! / FX_ONE);
      const ty = Math.floor(w.cols.posY[s]! / FX_ONE);
      const key = `${tx},${ty}`;
      if (['20,10', '20,20', '10,20'].includes(key) && seen[seen.length - 1] !== key) seen.push(key);
    }
    expect(seen).toEqual(['20,10', '20,20', '10,20']);
    expect(w.cols.wpCount[slotOf(u)]).toBe(0);
  });

  it('chases and kills an ordered target, and stop cancels everything', () => {
    const w = world();
    const a = unit(w, LIGHT, 0, 10, 30);
    const b = unit(w, CITIZEN, 1, 16, 30);
    war(w, 0, 1);
    recomputeFog(w);
    submitCommand(w, 1, { kind: 'move', units: [b], x: fxFromInt(5), y: fxFromInt(5) });
    submitCommand(w, 0, { kind: 'attack', units: [a], target: b });
    stepN(w, 400);
    expect(alive(w, b)).toBe(false);

    const c = unit(w, CITIZEN, 1, 12, 30);
    recomputeFog(w);
    submitCommand(w, 0, { kind: 'attack', units: [a], target: c });
    submitCommand(w, 0, { kind: 'stop', units: [a] });
    stepN(w, 3);
    expect(w.cols.target[slotOf(a)]).toBe(0);
    expect(w.cols.order[slotOf(a)]).toBe(ORDER_IDLE);
  });

  it('turns from a building or a citizen to the soldiers who come for it, unless it was told to attack (decision 0092)', () => {
    const targetOf = (w: World, h: number): number => w.cols.target[slotOf(h)]!;
    for (const first of ['farm', 'citizen'] as const) {
      const w = world();
      const a = unit(w, SPEAR, 0, 20, 30);
      const prey = first === 'farm' ? spawnBuilding(w, 1, FARM, 24, 29, { complete: true }) : unit(w, CITIZEN, 1, 23, 30);
      war(w, 0, 1);
      submitCommand(w, 0, { kind: 'attackMove', units: [a], x: fxFromInt(50), y: fxFromInt(30) });
      stepN(w, 20);
      expect(targetOf(w, a), first).toBe(prey);
      const foe = unit(w, SPEAR, 1, 24, 32);
      stepN(w, 12);
      expect(targetOf(w, a), first).toBe(foe);
    }
    // Told to attack the farm, it goes on with it.
    const w = world();
    const a = unit(w, SPEAR, 0, 20, 30);
    const farm = spawnBuilding(w, 1, FARM, 24, 29, { complete: true });
    war(w, 0, 1);
    submitCommand(w, 0, { kind: 'attack', units: [a], target: farm });
    stepN(w, 20);
    unit(w, SPEAR, 1, 24, 32);
    stepN(w, 12);
    expect(targetOf(w, a)).toBe(farm);
  });

  it('picks those who fight back before nearer citizens, and citizens before buildings', () => {
    const w = world();
    const a = unit(w, SPEAR, 0, 20, 30);
    const farm = spawnBuilding(w, 1, FARM, 21, 31, { complete: true });
    const citizen = unit(w, CITIZEN, 1, 22, 29);
    const foe = unit(w, SPEAR, 1, 25, 30);
    war(w, 0, 1);
    submitCommand(w, 0, { kind: 'attackMove', units: [a], x: fxFromInt(50), y: fxFromInt(30) });
    for (const next of [foe, citizen, farm]) {
      stepN(w, 12);
      expect(w.cols.target[slotOf(a)]).toBe(next);
      while (alive(w, next)) dealDamage(w, 0, 500, {}, slotOf(next));
    }
  });

  it('wins a raid on a town only as well as its army: equal forces trade blows among the buildings', () => {
    // Twelve march through farms at twelve who wait beyond them. Before, the marchers stood hacking at the farms and died without a blow.
    const w = world();
    const mine = Array.from({ length: 12 }, (_, i) => unit(w, SPEAR, 0, 10 + (i % 3), 24 + Math.floor(i / 3) * 2));
    const theirs = Array.from({ length: 12 }, (_, i) => unit(w, SPEAR, 1, 34 + (i % 3), 24 + Math.floor(i / 3) * 2));
    for (const y of [22, 27, 32]) spawnBuilding(w, 1, FARM, 26, y, { complete: true });
    war(w, 0, 1);
    submitCommand(w, 0, { kind: 'attackMove', units: mine, x: fxFromInt(36), y: fxFromInt(27) });
    for (let i = 0; i < 3000 && mine.some((h) => alive(w, h)) && theirs.some((h) => alive(w, h)); i++) stepN(w, 1);
    const fallen = theirs.filter((h) => !alive(w, h)).length;
    expect(fallen).toBeGreaterThanOrEqual(7);
  });

  it('keeps civilians out of fights unless ordered', () => {
    const w = world();
    const cit = unit(w, CITIZEN, 0, 20, 30);
    const enemy = unit(w, CITIZEN, 1, 21, 30);
    war(w, 0, 1);
    stepN(w, 200);
    expect(hp(w, enemy)).toBe(UNIT_KINDS[CITIZEN]!.hp);
    recomputeFog(w);
    submitCommand(w, 0, { kind: 'attack', units: [cit], target: enemy });
    stepN(w, 100);
    expect(hp(w, enemy)).toBeLessThan(UNIT_KINDS[CITIZEN]!.hp);
  });

  it('has towers shoot enemies in range, never Neutral sides', () => {
    const w = world();
    spawnBuilding(w, 0, TOWER, 20, 20, { complete: true });
    const neutral = unit(w, SPEAR, 2, 24, 21);
    const enemy = unit(w, SPEAR, 1, 25, 22);
    war(w, 0, 1);
    stepN(w, 2000);
    expect(alive(w, enemy)).toBe(false);
    expect(hp(w, neutral)).toBe(UNIT_KINDS[SPEAR]!.hp);
  });

  it('destroys buildings at zero hit points, but a city centre falls and stands', () => {
    const w = world();
    const farm = spawnBuilding(w, 1, FARM, 30, 30, { complete: true });
    const city = spawnBuilding(w, 1, CITY, 40, 40, { complete: true });
    w.cols.hp[slotOf(farm)] = 5;
    w.cols.hp[slotOf(city)] = 5;
    dealDamage(w, -1, 10, {}, slotOf(farm));
    dealDamage(w, -1, 10, {}, slotOf(city));
    expect(alive(w, farm)).toBe(false);
    expect(alive(w, city)).toBe(true);
    expect(hp(w, city)).toBe(0);
  });

  it('frees population when soldiers die', () => {
    const w = world();
    const a = unit(w, SPEAR, 0, 20, 30);
    dealDamage(w, -1, 100000, {}, slotOf(a));
    expect(alive(w, a)).toBe(false);
    let count = 0;
    for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0) count++;
    expect(count).toBe(0);
  });

  it('stays deterministic through snapshot and restore mid-battle', () => {
    const w = world();
    for (let i = 0; i < 8; i++) {
      unit(w, i % 2 ? ARCHER : SPEAR, 0, 18, 24 + i);
      unit(w, i % 2 ? LIGHT : SPEAR, 1, 28, 24 + i);
    }
    war(w, 0, 1);
    stepN(w, 120);
    const copy = restoreWorld(snapshotWorld(w));
    expect(hashState(copy)).toBe(hashState(w));
    stepN(w, 400);
    stepN(copy, 400);
    expect(hashState(copy)).toBe(hashState(w));
  });

  it('encodes the new commands losslessly', () => {
    const cmds: Command[] = [
      { kind: 'attackMove', units: [1, 2], x: 100, y: 200 },
      { kind: 'move', units: [3], x: 5, y: 6, queue: true },
      { kind: 'attack', units: [4], target: handleOf(world().entities, 0) },
      { kind: 'declareWar', units: [], target: 2 },
    ];
    for (const c of cmds) {
      const buf: number[] = [];
      encodeCommand(c, buf);
      const [back, end] = decodeCommand(buf, 0);
      expect(back).toEqual(c);
      expect(end).toBe(buf.length);
    }
  });

  it('lets scouts explore on their own until ordered otherwise', () => {
    const explored = (w: World): number => {
      let n = 0;
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (isExplored(w, 0, x, y)) n++;
      return n;
    };
    const w = world();
    const scout = unit(w, unitKindIndex('scout'), 0, 5, 5);
    submitCommand(w, 0, { kind: 'explore', units: [scout] });
    stepN(w, 3);
    expect(w.cols.order[slotOf(scout)]).toBe(ORDER_EXPLORE);
    stepN(w, 1200);
    const idle = world();
    unit(idle, unitKindIndex('scout'), 0, 5, 5);
    stepN(idle, 1203);
    expect(explored(w)).toBeGreaterThan(explored(idle) * 4);
    submitCommand(w, 0, { kind: 'move', units: [scout], x: fxFromInt(5), y: fxFromInt(5) });
    stepN(w, 3);
    expect(w.cols.order[slotOf(scout)]).not.toBe(ORDER_EXPLORE);
  });
});
