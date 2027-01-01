/**
 * The sea (decision 0069): the Harbor, its trade and towers, fishing boats,
 * warships, transports and Sea Trade, on a small map of two lands with a
 * strait between them.
 */
import { describe, expect, it } from 'vitest';
import { BUILDING_KINDS, BUILDING_UPGRADES, HARBOR, NATIONS, RESOURCES, RESOURCE_COUNT, SEA_TRADE, TILE, TILE_FISH, UNIT_KINDS, nationPower, unitKindIndex } from '@truce-or-war/content';
import type { Command } from '@truce-or-war/protocol';
import { plainNations } from '../testing.js';
import { C_CARRIED, C_MOVING, C_UNIT } from '../ecs/columns.js';
import { isAlive, slotOf } from '../ecs/entities.js';
import { decodeCommand, encodeCommand, submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { regionAt } from '../nav/grid.js';
import { isShip } from '../nav/orders.js';
import { MILLI, RELATION_WAR, setRelation } from '../sides.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { stepN } from '../step.js';
import { buildingKindIndex, spawnBuilding } from '../buildings/buildings.js';
import { checkPlacement } from '../buildings/placement.js';
import { createWorld, despawn, spawnUnit, type World } from '../world.js';
import { unitSpeed } from '../units/stats.js';
import { recomputeTerritory } from './territory.js';
import { rawRates } from './economy.js';
import { checkTrain, popUsed } from './production.js';
import { HARBOR_KIND, harborBoats, harborTowers, harborTrade, seaTradeMilli } from './harbor.js';
import { fishersAt, isFishing } from './fishing.js';
import { cargoOf } from './transport.js';
import { TASK_FISH } from './tasks.js';

const W = 64;
const CITY = buildingKindIndex('city_center');
const FISHING_BOAT = unitKindIndex('fishing_boat');
const TRANSPORT = unitKindIndex('transport_ship');
const ARCHER_SHIP = unitKindIndex('archer_ship');
const BOMBARD_SHIP = unitKindIndex('bombard_ship');
const SPEAR = unitKindIndex('spearman');
const FOOD = RESOURCES.indexOf('food');
const WEALTH = RESOURCES.indexOf('wealth');
const LEVELS = BUILDING_UPGRADES['harbor']![0]!.levels;
/** The Harbor's spot on the west shore: its east edge touches the strait at x = 24. */
const HX = 21;
const HY = 29;

/** Two lands (x < 24 and x >= 48) with a strait between them and three shoals in it; `edit` changes tiles first. */
function seaWorld(edit?: (tiles: Uint8Array) => void): { w: World; capital: number; enemy: number } {
  const tiles = new Uint8Array(W * W);
  for (let y = 0; y < W; y++) for (let x = 24; x < 48; x++) tiles[y * W + x] = TILE.lake;
  for (const [x, y] of [[30, 22], [34, 40], [40, 14]] as const) tiles[y * W + x] = TILE.lake | TILE_FISH;
  edit?.(tiles);
  const w = createWorld({ seed: 3, map: { width: W, height: W }, playerCount: 2, terrain: { width: W, height: W, tiles, starts: [{ x: 13, y: 30 }, { x: 54, y: 30 }] } });
  plainNations(w);
  const capital = spawnBuilding(w, 0, CITY, 12, 29, { complete: true });
  const enemy = spawnBuilding(w, 1, CITY, 53, 29, { complete: true });
  recomputeTerritory(w);
  for (let p = 0; p < 2; p++) for (let r = 0; r < RESOURCE_COUNT; r++) w.sides.stock[p * RESOURCE_COUNT + r] = 100000 * MILLI;
  return { w, capital, enemy };
}

function withHarbor(): { w: World; capital: number; enemy: number; harbor: number } {
  const s = seaWorld();
  const harbor = spawnBuilding(s.w, 0, HARBOR_KIND, HX, HY, { complete: true, city: s.capital });
  recomputeTerritory(s.w);
  return { ...s, harbor };
}

const ship = (w: World, kind: number, owner: number, x: number, y: number): number => spawnUnit(w, { kind, owner, x: fxFromInt(x) + FX_ONE / 2, y: fxFromInt(y) + FX_ONE / 2, speed: unitSpeed(w, owner, kind) });
const onWater = (w: World, slot: number): boolean => (w.terrain.tiles[(w.cols.posY[slot]! >> 16) * W + (w.cols.posX[slot]! >> 16)]! & 7) === TILE.lake;
const unitsOf = (w: World, owner: number, kind: number): number[] => {
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === owner && w.cols.kind[s] === kind) out.push(s);
  return out;
};

describe('the Harbor (decision 0069)', () => {
  it('stands only on the shore of the open sea', () => {
    const { w } = seaWorld();
    expect(checkPlacement(w, 0, HARBOR_KIND, HX, HY).code).toBe('ok');
    expect(checkPlacement(w, 0, HARBOR_KIND, 15, 22).code).toBe('place.noCoast');
  });

  it('brings wealth by sea trade, more with each of its levels', () => {
    const { w, harbor } = withHarbor();
    const base = harborTrade(w, slotOf(harbor));
    expect(base).toBeGreaterThan(0);
    expect(rawRates(w)[WEALTH]).toBeGreaterThanOrEqual(base * 0.5);
    submitCommand(w, 0, { kind: 'upgradeBuilding', units: [], building: harbor, path: 0 });
    stepN(w, LEVELS[0]!.ticks + 5);
    expect(harborTrade(w, slotOf(harbor))).toBe(base + LEVELS[0]!.trade!);
  });

  it('earns a little trade on its own, so wealth from the sea grows with the number of Harbors', () => {
    const { w, harbor } = withHarbor();
    const wealth0 = rawRates(w)[WEALTH]!;
    const one = harborTrade(w, slotOf(harbor));
    // A second city on the same shore, with a Harbor of its own.
    const city2 = spawnBuilding(w, 0, CITY, 12, 49, { complete: true });
    recomputeTerritory(w);
    const before = rawRates(w)[WEALTH]!;
    const second = spawnBuilding(w, 0, HARBOR_KIND, HX, 48, { complete: true, city: city2 });
    expect(rawRates(w)[WEALTH]! - before).toBe(harborTrade(w, slotOf(second)));
    expect(wealth0).toBeGreaterThanOrEqual(one);
    // At its top level and with all of Sea Trade, one Harbor still earns less than a Market.
    w.cols.upTier[slotOf(harbor)] = LEVELS.length;
    w.cols.upPath[slotOf(harbor)] = 1;
    w.sides.seaTrade[0] = SEA_TRADE.length;
    expect(harborTrade(w, slotOf(harbor))).toBeLessThan(BUILDING_KINDS[buildingKindIndex('market')]!.passiveIncome!.perMin);
  });

  it('keeps more fishing boats and raises towers on its corners as it levels up', () => {
    const { w, harbor } = withHarbor();
    const b = slotOf(harbor);
    expect(harborTowers(w, b)).toBe(0);
    expect(harborBoats(w, b)).toBe(HARBOR.boats);
    submitCommand(w, 0, { kind: 'upgradeBuilding', units: [], building: harbor, path: 0 });
    stepN(w, LEVELS[0]!.ticks + 5);
    expect(harborTowers(w, b)).toBe(LEVELS[0]!.towers);
    expect(harborBoats(w, b)).toBe(HARBOR.boats + LEVELS[0]!.boats!);
  });

  it('does not shoot without towers, and shoots once it has them', () => {
    const { w, harbor } = withHarbor();
    setRelation(w.sides, 0, 1, RELATION_WAR);
    const foe = ship(w, ARCHER_SHIP, 1, 26, 30);
    // Keep the galley quiet: only the Harbor fights.
    w.cols.cooldown[slotOf(foe)] = 60000;
    // In enemy waters the galley also wears down by attrition: compare like with like.
    const hp = (): number => w.cols.hp[slotOf(foe)]!;
    let start = hp();
    stepN(w, 80);
    const unguarded = start - hp();
    submitCommand(w, 0, { kind: 'upgradeBuilding', units: [], building: harbor, path: 0 });
    stepN(w, LEVELS[0]!.ticks);
    w.cols.hp[slotOf(foe)] = 300;
    start = hp();
    stepN(w, 80);
    expect(start - hp()).toBeGreaterThan(unguarded + 20);
  });
});

describe('fishing boats (decision 0069)', () => {
  it('are launched on the water, sail to a shoal on their own and bring in food', () => {
    const { w, harbor } = withHarbor();
    const food0 = rawRates(w)[FOOD]!;
    submitCommand(w, 0, { kind: 'train', units: [], building: harbor, unit: FISHING_BOAT, count: 1 });
    stepN(w, UNIT_KINDS[FISHING_BOAT]!.trainTicks + 5);
    const [boat] = unitsOf(w, 0, FISHING_BOAT);
    expect(boat).toBeDefined();
    expect(isShip(w, boat!)).toBe(true);
    expect(onWater(w, boat!)).toBe(true);
    expect(w.cols.task[boat!]).toBe(TASK_FISH);
    for (let i = 0; i < 60 && !isFishing(w, boat!); i++) stepN(w, 20);
    expect(isFishing(w, boat!)).toBe(true);
    expect(rawRates(w)[FOOD]!).toBeGreaterThan(food0);
  });

  it('catch more for a nation of fishers (decision 0083)', () => {
    const catchOf = (nation?: number): number => {
      const { w, harbor } = withHarbor();
      if (nation !== undefined) w.sides.nation[0] = nation;
      const food0 = rawRates(w)[FOOD]!;
      submitCommand(w, 0, { kind: 'train', units: [], building: harbor, unit: FISHING_BOAT, count: 1 });
      stepN(w, UNIT_KINDS[FISHING_BOAT]!.trainTicks + 5);
      const [boat] = unitsOf(w, 0, FISHING_BOAT);
      for (let i = 0; i < 60 && !isFishing(w, boat!); i++) stepN(w, 20);
      return rawRates(w)[FOOD]! - food0;
    };
    const japan = NATIONS.findIndex((n) => n.id === 'japan');
    const plain = catchOf();
    expect(plain).toBeGreaterThan(0);
    expect(Math.abs(catchOf(japan) - Math.floor((plain * (1000 + nationPower(japan, 'fishing'))) / 1000))).toBeLessThanOrEqual(2);
  });

  it('are limited by what the Harbor keeps', () => {
    const { w, harbor } = withHarbor();
    for (let i = 0; i < HARBOR.boats; i++) submitCommand(w, 0, { kind: 'train', units: [], building: harbor, unit: FISHING_BOAT, count: 1 });
    stepN(w, 3);
    expect(checkTrain(w, 0, harbor, FISHING_BOAT)).toBe('train.fleetFull');
    stepN(w, UNIT_KINDS[FISHING_BOAT]!.trainTicks * HARBOR.boats + 20);
    expect(fishersAt(w, harbor)).toBe(HARBOR.boats);
    expect(checkTrain(w, 0, harbor, FISHING_BOAT)).toBe('train.fleetFull');
  });
});

describe('warships (decision 0069)', () => {
  it('keep to the sea, as land units keep to the land', () => {
    const { w } = withHarbor();
    const galley = ship(w, ARCHER_SHIP, 0, 30, 30);
    const spear = spawnUnit(w, { kind: SPEAR, owner: 0, x: fxFromInt(18), y: fxFromInt(30), speed: unitSpeed(w, 0, SPEAR) });
    submitCommand(w, 0, { kind: 'move', units: [galley], x: fxFromInt(10), y: fxFromInt(10) });
    submitCommand(w, 0, { kind: 'move', units: [spear], x: fxFromInt(36), y: fxFromInt(30) });
    for (let i = 0; i < 40; i++) {
      stepN(w, 10);
      expect(onWater(w, slotOf(galley))).toBe(true);
      expect(onWater(w, slotOf(spear))).toBe(false);
    }
  });

  it('a gunship bursts among the enemies around its target', () => {
    const { w } = withHarbor();
    setRelation(w.sides, 0, 1, RELATION_WAR);
    const gun = ship(w, BOMBARD_SHIP, 0, 42, 30);
    const a = spawnUnit(w, { kind: SPEAR, owner: 1, x: fxFromInt(49), y: fxFromInt(30), speed: unitSpeed(w, 1, SPEAR) });
    const b = spawnUnit(w, { kind: SPEAR, owner: 1, x: fxFromInt(49) + FX_ONE / 2, y: fxFromInt(30) + FX_ONE / 2, speed: unitSpeed(w, 1, SPEAR) });
    const full = w.cols.hp[slotOf(a)]!;
    submitCommand(w, 0, { kind: 'attack', units: [gun], target: a });
    stepN(w, 60);
    expect(w.cols.hp[slotOf(a)]!).toBeLessThan(full);
    expect(w.cols.hp[slotOf(b)]!).toBeLessThan(full);
  });
});

describe('transports (decision 0069)', () => {
  it('carry an army across the sea and put it ashore on the far land', () => {
    const { w } = withHarbor();
    const t = ship(w, TRANSPORT, 0, 26, 33);
    const army = [0, 1, 2].map((i) => spawnUnit(w, { kind: SPEAR, owner: 0, x: fxFromInt(20), y: fxFromInt(32 + i), speed: unitSpeed(w, 0, SPEAR) }));
    const pop = popUsed(w, 0);
    submitCommand(w, 0, { kind: 'board', units: army, target: t });
    for (let i = 0; i < 40 && cargoOf(w, t).length < 3; i++) stepN(w, 20);
    expect(cargoOf(w, t)).toHaveLength(3);
    for (const h of army) expect(w.cols.mask[slotOf(h)]! & C_CARRIED).toBe(C_CARRIED);
    // Aboard, they still count against the population.
    expect(popUsed(w, 0)).toBe(pop);
    submitCommand(w, 0, { kind: 'unload', units: [t], x: fxFromInt(52), y: fxFromInt(12) });
    for (let i = 0; i < 60 && cargoOf(w, t).length > 0; i++) stepN(w, 20);
    expect(cargoOf(w, t)).toHaveLength(0);
    const far = regionAt(w.nav.grid, 55, 12);
    for (const h of army) {
      const s = slotOf(h);
      expect(w.cols.mask[s]! & C_UNIT).toBe(C_UNIT);
      expect(regionAt(w.nav.grid, w.cols.posX[s]! >> 16, w.cols.posY[s]! >> 16)).toBe(far);
    }
  });

  it('board from their own shore when the land nearest the ship is a rock they cannot reach', () => {
    // An islet in the strait, with the transport beside it: the nearest land to the ship is out of reach on foot.
    const { w } = seaWorld((tiles) => {
      for (let y = 33; y <= 34; y++) for (let x = 34; x <= 35; x++) tiles[y * W + x] = TILE.open;
    });
    const t = ship(w, TRANSPORT, 0, 37, 34);
    // On the shore tile nearest the islet.
    const army = [spawnUnit(w, { kind: SPEAR, owner: 0, x: fxFromInt(23) + FX_ONE / 2, y: fxFromInt(34) + FX_ONE / 2, speed: unitSpeed(w, 0, SPEAR) })];
    const home = regionAt(w.nav.grid, 18, 32);
    expect(regionAt(w.nav.grid, 34, 33)).not.toBe(home);
    // The ship is under way when the order comes, so it does not come in at once.
    submitCommand(w, 0, { kind: 'move', units: [t], x: fxFromInt(40), y: fxFromInt(58) });
    submitCommand(w, 0, { kind: 'board', units: army, target: t });
    for (let i = 0; i < 90 && cargoOf(w, t).length < 1; i++) stepN(w, 20);
    expect(cargoOf(w, t)).toHaveLength(1);
  });

  it('a soldier sent onto a rock it cannot reach stops on the nearest shore instead of walking in place (regression)', () => {
    const { w } = seaWorld((tiles) => {
      for (let y = 33; y <= 34; y++) for (let x = 34; x <= 35; x++) tiles[y * W + x] = TILE.open;
    });
    const a = spawnUnit(w, { kind: SPEAR, owner: 0, x: fxFromInt(23) + FX_ONE / 2, y: fxFromInt(34) + FX_ONE / 2, speed: unitSpeed(w, 0, SPEAR) });
    submitCommand(w, 0, { kind: 'move', units: [a], x: fxFromInt(35) + FX_ONE / 2, y: fxFromInt(34) + FX_ONE / 2 });
    stepN(w, 20);
    expect(w.cols.mask[slotOf(a)]! & C_MOVING).toBe(0);
    expect(w.cols.posX[slotOf(a)]! >> 16).toBe(23);
  });

  it('go down with everyone aboard', () => {
    const { w } = withHarbor();
    const t = ship(w, TRANSPORT, 0, 25, 30);
    const army = [0, 1].map((i) => spawnUnit(w, { kind: SPEAR, owner: 0, x: fxFromInt(22), y: fxFromInt(33 + i), speed: unitSpeed(w, 0, SPEAR) }));
    submitCommand(w, 0, { kind: 'board', units: army, target: t });
    for (let i = 0; i < 40 && cargoOf(w, t).length < 2; i++) stepN(w, 20);
    expect(cargoOf(w, t)).toHaveLength(2);
    despawn(w, t);
    for (const h of army) expect(isAlive(w.entities, h)).toBe(false);
  });
});

describe('Sea Trade (decision 0069)', () => {
  it('is studied once at any Harbor and raises the trade of every Harbor, with the commerce limit', () => {
    const { w, harbor } = withHarbor();
    const second = spawnBuilding(w, 0, HARBOR_KIND, HX, HY + 6, { complete: true, city: w.cols.city[slotOf(harbor)]! });
    const before = [harborTrade(w, slotOf(harbor)), harborTrade(w, slotOf(second))];
    const commerce = w.sides.commerce[WEALTH]!;
    submitCommand(w, 0, { kind: 'upgradeSeaTrade', units: [], building: harbor });
    stepN(w, SEA_TRADE[0]!.ticks + 5);
    expect(w.sides.seaTrade[0]).toBe(1);
    expect(seaTradeMilli(w, 0)).toBe(SEA_TRADE[0]!.tradeMilli);
    expect(harborTrade(w, slotOf(second))).toBe(before[1]! + Math.floor((before[1]! * SEA_TRADE[0]!.tradeMilli) / 1000));
    expect(harborTrade(w, slotOf(harbor))).toBeGreaterThan(before[0]!);
    expect(w.sides.commerce[WEALTH]).toBe(commerce + SEA_TRADE[0]!.commerce);
  });

  it('is refunded when stopped, and when its Harbor is lost', () => {
    const { w, harbor } = withHarbor();
    const stock = Array.from(w.sides.stock.subarray(0, RESOURCE_COUNT));
    submitCommand(w, 0, { kind: 'upgradeSeaTrade', units: [], building: harbor });
    stepN(w, 10);
    expect(Array.from(w.sides.stock.subarray(0, RESOURCE_COUNT))).not.toEqual(stock);
    submitCommand(w, 0, { kind: 'cancelSeaTrade', units: [] });
    stepN(w, 5);
    expect(w.sides.seaTradeTimer[0]).toBe(0);
    submitCommand(w, 0, { kind: 'upgradeSeaTrade', units: [], building: harbor });
    stepN(w, 10);
    despawn(w, harbor);
    stepN(w, 2);
    expect(w.sides.seaTradeTimer[0]).toBe(0);
    expect(w.sides.seaTrade[0]).toBe(0);
  });
});

describe('the sea in commands and saves (decision 0069)', () => {
  it('round-trips the new commands through the integer encoding', () => {
    const cmds: Command[] = [
      { kind: 'board', units: [5, 9], target: 12 },
      { kind: 'unload', units: [12], x: 123456, y: 654321 },
      { kind: 'upgradeSeaTrade', units: [], building: 77 },
      { kind: 'cancelSeaTrade', units: [] },
    ];
    for (const cmd of cmds) {
      const out: number[] = [];
      encodeCommand(cmd, out);
      expect(decodeCommand(out, 0)).toEqual([cmd, out.length]);
    }
  });

  it('keeps boats at work, an army aboard and Sea Trade under way through a snapshot', () => {
    const { w, harbor } = withHarbor();
    submitCommand(w, 0, { kind: 'train', units: [], building: harbor, unit: FISHING_BOAT, count: 1 });
    const t = ship(w, TRANSPORT, 0, 25, 30);
    const army = [0, 1].map((i) => spawnUnit(w, { kind: SPEAR, owner: 0, x: fxFromInt(22), y: fxFromInt(33 + i), speed: unitSpeed(w, 0, SPEAR) }));
    submitCommand(w, 0, { kind: 'board', units: army, target: t });
    submitCommand(w, 0, { kind: 'upgradeSeaTrade', units: [], building: harbor });
    stepN(w, 400);
    const copy = restoreWorld(snapshotWorld(w));
    expect(hashState(copy)).toBe(hashState(w));
    stepN(w, 300);
    stepN(copy, 300);
    expect(hashState(copy)).toBe(hashState(w));
  });
});

describe('where trained units appear (decision 0069)', () => {
  // Regression: units spawned into a pocket walled in beside the building and never got out.
  it('a soldier steps out on the open side, not into a walled-in pocket', () => {
    const BARRACKS = buildingKindIndex('barracks');
    const size = BUILDING_KINDS[BARRACKS]!.size;
    const [bx, by] = [8, 38];
    const px = bx + (size >> 1);
    const py = by + size;
    const { w } = seaWorld((tiles) => {
      for (const [x, y] of [[px - 1, py], [px + 1, py], [px - 1, py + 1], [px, py + 1], [px + 1, py + 1]] as const) tiles[y * W + x] = TILE.mountain;
    });
    const b = spawnBuilding(w, 0, BARRACKS, bx, by, { complete: true, city: 0 });
    submitCommand(w, 0, { kind: 'train', units: [], building: b, unit: SPEAR, count: 1 });
    stepN(w, UNIT_KINDS[SPEAR]!.trainTicks + 5);
    const [spear] = unitsOf(w, 0, SPEAR);
    expect(spear).toBeDefined();
    const at = regionAt(w.nav.grid, w.cols.posX[spear!]! >> 16, w.cols.posY[spear!]! >> 16);
    expect(at).not.toBe(regionAt(w.nav.grid, px, py));
    expect(at).toBe(regionAt(w.nav.grid, 4, 4));
  });

  it('a ship is launched on the open sea, not on a pond beside the Harbor', () => {
    const { w, harbor } = (() => {
      const s = seaWorld((tiles) => (tiles[(HY - 1) * W + HX] = TILE.lake));
      const h = spawnBuilding(s.w, 0, HARBOR_KIND, HX, HY, { complete: true, city: s.capital });
      return { w: s.w, harbor: h };
    })();
    submitCommand(w, 0, { kind: 'train', units: [], building: harbor, unit: ARCHER_SHIP, count: 1 });
    stepN(w, UNIT_KINDS[ARCHER_SHIP]!.trainTicks + 5);
    const [galley] = unitsOf(w, 0, ARCHER_SHIP);
    expect(galley).toBeDefined();
    expect(w.cols.posX[galley!]! >> 16).toBeGreaterThanOrEqual(24);
  });
});

describe('warships with a standing order (decision 0091)', () => {
  /** Tiles past its reach: seen, but not to be hit from where it lies. */
  const PAST = 1;
  it('hold their place against a ship in sight, where an idle one closes in', () => {
    const moved = (hold: boolean): boolean => {
      const { w } = seaWorld();
      setRelation(w.sides, 0, 1, RELATION_WAR);
      const mine = ship(w, ARCHER_SHIP, 0, 30, 30);
      const range = UNIT_KINDS[ARCHER_SHIP]!.rangeMilli / MILLI;
      const foe = ship(w, FISHING_BOAT, 1, 30 + Math.ceil(range) + PAST, 30);
      if (hold) submitCommand(w, 0, { kind: 'hold', units: [mine] });
      const from = w.cols.posX[slotOf(mine)]!;
      stepN(w, 100);
      return isAlive(w.entities, foe) ? w.cols.posX[slotOf(mine)] !== from : true;
    };
    expect(moved(false)).toBe(true);
    expect(moved(true)).toBe(false);
  });

  it('patrol the strait from end to end, always on water', () => {
    const { w } = seaWorld();
    const mine = ship(w, ARCHER_SHIP, 0, 30, 10);
    submitCommand(w, 0, { kind: 'patrol', units: [mine], x: fxFromInt(42), y: fxFromInt(50) });
    const s = slotOf(mine);
    let turns = 0;
    let goingDown = true;
    for (let i = 0; i < 400 && turns < 3; i++) {
      stepN(w, 10);
      expect(onWater(w, s)).toBe(true);
      const y = w.cols.posY[s]! / FX_ONE;
      if (goingDown ? y > 47 : y < 13) {
        turns++;
        goingDown = !goingDown;
      }
    }
    expect(turns).toBe(3);
  });
});
