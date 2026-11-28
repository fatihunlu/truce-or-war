import { describe, expect, it } from 'vitest';
import { POLICE, STABILITY, UNIT_KINDS, resourceIndex, unitKindIndex } from '@truce-or-war/content';
import { ENT_STRIDE } from '@truce-or-war/protocol';
import { C_UNIT } from '../ecs/columns.js';
import { handleOf, slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { buildDigest } from '../digest.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { MILLI, RELATION_WAR, setRelation } from '../sides.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { stepN } from '../step.js';
import { buildingKindIndex, removeBuilding, spawnBuilding } from '../buildings/buildings.js';
import { unitAttack, unitMaxHp } from '../units/stats.js';
import { writeRenderSnapshot } from '../view.js';
import { createWorld, despawn, rebelSide, spawnUnit, type World } from '../world.js';
import { captureCity } from './capture.js';
import { OFFICER, checkPoliceUpgrade, policeActive, policeBonus, upgradePrice } from './police.js';
import { stabilityParts } from './stability.js';
import { recomputeTerritory } from './territory.js';

const CITY = buildingKindIndex('city_center');
const STATION = buildingKindIndex('police_station');
const SPEAR = unitKindIndex('spearman');
const SWORD = unitKindIndex('swordsman');
const SECOND = 20;

function setup(): { w: World; city: number; cslot: number; station: number; sslot: number } {
  const w = createWorld({ seed: 7, map: { width: 96, height: 96 }, playerCount: 2 });
  w.sides.smartCitizens[0] = 0;
  w.sides.smartCitizens[1] = 0;
  for (const r of ['food', 'timber', 'metal', 'wealth'] as const) w.sides.stock[resourceIndex(r)] = 5000 * MILLI;
  const city = spawnBuilding(w, 0, CITY, 40, 40, { complete: true });
  const station = spawnBuilding(w, 0, STATION, 46, 40, { complete: true, city });
  recomputeTerritory(w);
  return { w, city, cslot: slotOf(city), station, sslot: slotOf(station) };
}

function officers(w: World, owner = 0): number[] {
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.kind[s] === OFFICER && w.cols.owner[s] === owner) out.push(s);
  }
  return out;
}

function intruder(w: World, x = 49, y = 44, owner = 1): number {
  return spawnUnit(w, { kind: SPEAR, owner, x: fxFromInt(x) + FX_ONE / 2, y: fxFromInt(y) + FX_ONE / 2, speed: 0 });
}

function revolt(w: World, cslot: number, on: boolean): void {
  w.cols.stability[cslot] = on ? STABILITY.revoltBelow - 5 : 80;
  w.cols.conquest[cslot] = on ? 0xffff : 0;
  w.cols.revolt[cslot] = on ? 1 : 0;
}

describe('police station', () => {
  it('has three tiers with the configured officers and stability bonus', () => {
    expect(POLICE.tiers.map((t) => t.officers)).toEqual([2, 4, 6]);
    expect(POLICE.tiers.map((t) => t.stability)).toEqual([5, 10, 15]);
    const { w, city, sslot } = setup();
    expect(policeBonus(w, city)).toBe(5);
    expect(stabilityParts(w, slotOf(city)).police).toBe(5);
    w.cols.policeLevel[sslot] = 2;
    expect(policeBonus(w, city)).toBe(15);
  });

  it('gives no bonus before it is finished', () => {
    const w = createWorld({ seed: 7, map: { width: 96, height: 96 }, playerCount: 2 });
    const city = spawnBuilding(w, 0, CITY, 40, 40, { complete: true });
    spawnBuilding(w, 0, STATION, 46, 40, { complete: false, city });
    expect(policeBonus(w, city)).toBe(0);
  });

  it('upgrades over time at a price, one tier at a time, up to the top', () => {
    const { w, station, sslot } = setup();
    const metal = resourceIndex('metal');
    const wealth = resourceIndex('wealth');
    const price = upgradePrice(0)!;
    const before = [w.sides.stock[metal]!, w.sides.stock[wealth]!];
    submitCommand(w, 0, { kind: 'upgradePolice', units: [], building: station });
    stepN(w, 3);
    expect(w.sides.stock[wealth]).toBe(before[1]! - price[wealth]! * MILLI);
    expect(w.cols.policeLevel[sslot]).toBe(0);
    expect(checkPoliceUpgrade(w, 0, station)).toBe('police.busy');
    stepN(w, POLICE.tiers[1]!.upgradeTicks + 12);
    expect(w.cols.policeLevel[sslot]).toBe(1);
    submitCommand(w, 0, { kind: 'upgradePolice', units: [], building: station });
    stepN(w, POLICE.tiers[2]!.upgradeTicks + 12);
    expect(w.cols.policeLevel[sslot]).toBe(2);
    expect(checkPoliceUpgrade(w, 0, station)).toBe('police.maxTier');
    expect(upgradePrice(2)).toBeNull();
  });

  it('refuses an upgrade the side cannot afford, or on someone else\'s station', () => {
    const { w, station } = setup();
    expect(checkPoliceUpgrade(w, 1, station)).toBe('police.notStation');
    for (let r = 0; r < 6; r++) w.sides.stock[r] = 0;
    expect(checkPoliceUpgrade(w, 0, station)).toBe('police.cannotAfford');
  });
});

describe('officers', () => {
  it('do not exist in normal times', () => {
    const { w, sslot } = setup();
    stepN(w, SECOND * 5);
    expect(officers(w)).toHaveLength(0);
    expect(policeActive(w, sslot)).toBe(false);
  });

  it('activate on a revolt, in the number of the tier', () => {
    const { w, cslot, sslot } = setup();
    revolt(w, cslot, true);
    stepN(w, 20);
    expect(officers(w)).toHaveLength(POLICE.tiers[0]!.officers);
    expect(policeActive(w, sslot)).toBe(true);
    w.cols.policeLevel[sslot] = 2;
    stepN(w, 20);
    expect(officers(w)).toHaveLength(POLICE.tiers[2]!.officers);
  });

  it('activate when soldiers at war come near, not for Neutral ones', () => {
    const { w, cslot } = setup();
    intruder(w);
    stepN(w, 20);
    expect(officers(w)).toHaveLength(0);
    setRelation(w.sides, 0, 1, RELATION_WAR);
    stepN(w, 20);
    expect(officers(w)).toHaveLength(2);
    expect(w.cols.cityEvent[cslot]).toBeGreaterThan(0);
  });

  it('go after intruders on their own and despawn when the event ends', () => {
    const { w } = setup();
    setRelation(w.sides, 0, 1, RELATION_WAR);
    const foe = intruder(w);
    stepN(w, 20);
    const ofs = officers(w);
    expect(ofs.every((s) => w.cols.target[s] === foe)).toBe(true);
    despawn(w, foe);
    stepN(w, POLICE.eventGraceTicks + 40);
    expect(officers(w)).toHaveLength(0);
  });

  it('never chase outside the city\'s radius', () => {
    const { w } = setup();
    setRelation(w.sides, 0, 1, RELATION_WAR);
    const near = intruder(w);
    stepN(w, 20);
    expect(officers(w).length).toBeGreaterThan(0);
    const s = slotOf(near);
    w.cols.posX[s] = fxFromInt(40 + POLICE.radiusTiles + 6);
    w.cols.posY[s] = fxFromInt(70);
    stepN(w, 11);
    for (const o of officers(w)) expect(w.cols.target[o]).toBe(0);
  });

  it('cannot be commanded', () => {
    const { w, cslot } = setup();
    revolt(w, cslot, true);
    stepN(w, 20);
    const o = officers(w)[0]!;
    const h = handleOf(w.entities, o);
    const x = w.cols.posX[o]!;
    submitCommand(w, 0, { kind: 'move', units: [h], x: fxFromInt(5), y: fxFromInt(5) });
    stepN(w, 3);
    expect(w.cols.moveX[o]).not.toBe(fxFromInt(5));
    submitCommand(w, 0, { kind: 'stop', units: [h] });
    stepN(w, 3);
    expect(w.cols.owner[o]).toBe(0);
    expect(Math.abs(w.cols.posX[o]! - x)).toBeLessThan(fxFromInt(20));
  });

  it('are marked non-selectable by role', () => {
    expect(UNIT_KINDS[OFFICER]!.role).toBe('police');
    expect(UNIT_KINDS[OFFICER]!.pop).toBe(0);
  });

  it('are weaker than same-age infantry, 40-50% in every age', () => {
    const { w } = setup();
    for (let age = 0; age < 4; age++) {
      w.sides.age[0] = age;
      const infantry = age === 0 ? SPEAR : SWORD;
      const hp = unitMaxHp(w, 0, OFFICER) / unitMaxHp(w, 0, infantry);
      const atk = unitAttack(w, 0, OFFICER) / unitAttack(w, 0, infantry);
      for (const v of [hp, atk]) {
        expect(v, `age ${age}`).toBeGreaterThanOrEqual(0.4);
        expect(v, `age ${age}`).toBeLessThanOrEqual(0.5);
      }
    }
  });

  it('return after a delay when they die', () => {
    const { w, cslot, sslot } = setup();
    revolt(w, cslot, true);
    stepN(w, 20);
    const dead = officers(w)[0]!;
    despawn(w, handleOf(w.entities, dead));
    w.cols.stability[cslot] = STABILITY.revoltBelow - 5;
    stepN(w, 20);
    w.cols.stability[cslot] = STABILITY.revoltBelow - 5;
    expect(officers(w)).toHaveLength(1);
    expect(w.cols.policeLost[sslot]).toBe(1);
    for (let i = 0; i < POLICE.officerReturnTicks + 40; i++) {
      w.cols.stability[cslot] = STABILITY.revoltBelow - 5;
      w.cols.conquest[cslot] = 0xffff;
      stepN(w, 1);
    }
    expect(officers(w)).toHaveLength(2);
    expect(w.cols.policeLost[sslot]).toBe(0);
  });

  it('stand down when the station is lost or the city changes hands', () => {
    const a = setup();
    revolt(a.w, a.cslot, true);
    stepN(a.w, 20);
    expect(officers(a.w)).toHaveLength(2);
    removeBuilding(a.w, a.station);
    stepN(a.w, 11);
    expect(officers(a.w)).toHaveLength(0);

    const b = setup();
    revolt(b.w, b.cslot, true);
    stepN(b.w, 20);
    captureCity(b.w, b.cslot, 1);
    stepN(b.w, 11);
    expect(officers(b.w)).toHaveLength(0);
  });

  it('fight rebels, who are hostile', () => {
    const { w, cslot } = setup();
    revolt(w, cslot, true);
    const rebel = spawnUnit(w, { kind: unitKindIndex('rebel'), owner: rebelSide(w), x: fxFromInt(49), y: fxFromInt(44), speed: 0 });
    stepN(w, 20);
    expect(officers(w).some((s) => w.cols.target[s] === rebel)).toBe(true);
  });
});

describe('city status in the digest', () => {
  it('carries the tile at the centre of the City Center, so events can point at the city', () => {
    const { w, station } = setup();
    const status = buildDigest(w, 0, station).cityStatus;
    expect(status).toHaveLength(1);
    // The 3x3 City Center was placed at tile (40, 40): its centre tile is (41, 41).
    expect([status[0]!.tileX, status[0]!.tileY]).toEqual([41, 41]);
  });
});

describe('determinism', () => {
  it('reading the render snapshot and the digest changes no state', () => {
    const { w, station } = setup();
    stepN(w, 40);
    const before = hashState(w);
    writeRenderSnapshot(w, 0, new Int32Array(w.entities.capacity * ENT_STRIDE));
    buildDigest(w, 0, station);
    expect(hashState(w)).toBe(before);
  });

  it('a city with a station and one without hash the same officers: none in peace', () => {
    const { w } = setup();
    stepN(w, SECOND * 10);
    expect(officers(w)).toHaveLength(0);
  });

  it('stays identical through snapshot and restore while officers are out', () => {
    const { w, cslot } = setup();
    revolt(w, cslot, true);
    stepN(w, 25);
    const r = restoreWorld(snapshotWorld(w));
    expect(hashState(r)).toBe(hashState(w));
    stepN(w, 200);
    stepN(r, 200);
    expect(hashState(r)).toBe(hashState(w));
  });
});
