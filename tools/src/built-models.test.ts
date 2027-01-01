import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { AGES, BUILDING_KINDS, BUILDING_UPGRADES, CITY_STATE, CITY_STATES, CITY_WORKS, GREAT_WORKS, NATIONS, RELIGIONS, UNIT_KINDS, cityStatePeople, unpackModels } from '@truce-or-war/content';
import { LOOK_KIND, UNIT_LOOKS, machineModel, soldierModel } from '../../packages/render/src/unit-looks.js';
import { GUARDHOUSE_DOOR } from '../../packages/render/src/watch-beat.js';
import { kindAge, levelsAt } from './army-gear.js';
import { SOLDIER_LOOKS } from './army-recipes.js';
import { BOMBARD_FLOOR } from './asset-recipes.js';
import { FOOT_PARTS, RIDER_PARTS } from './soldier-recipes.js';
import { GUARD_LOOKS } from './state-guard-recipes.js';
import { WORKER_PARTS, WORKER_TOOLS } from './worker-recipes.js';

/** Kinds with a dress per nation and age. */
const DRESSED = ['spearman', 'archer', 'swordsman', 'musketeer', 'light_cavalry', 'heavy_cavalry', 'scout'] as const;
const rides = (id: string): boolean => /cavalry|scout|horse_archer|gendarme/.test(id);
/** Heights where a horse's legs are cut (packages/render/src/soldiers.ts HORSE). */
const HORSE = { kneeY: 0.27 } as const;

/** How far inside a footprint the watch defences stand (packages/render/src/buildings.ts DEFENCE_INSET). */
const DEFENCE_INSET = 0.2;

/** The built model set (tools/src/build-assets.ts), read as the game reads it. */
interface Entry { height: number; body: [number, number]; team: [number, number]; pivot?: number[]; smoke?: number[][]; mount?: number[]; spots?: number[][] }
const root = new URL('../../assets/game/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('models.json', root), 'utf8')) as Record<string, Entry>;
const bin = readFileSync(new URL('models.bin', root));
const { positions } = unpackModels(new Uint8Array(gunzipSync(bin)).buffer);

/** Every vertex (x, y, z) of a model, body and team parts. */
function vertices(id: string): [number, number, number][] {
  const e = manifest[id]!;
  const out: [number, number, number][] = [];
  for (const [start, count] of [e.body, e.team]) for (let v = 0; v < count; v++) out.push([positions[(start + v) * 3]!, positions[(start + v) * 3 + 1]!, positions[(start + v) * 3 + 2]!]);
  return out;
}

/** What tells a rigged figure's dress from another's. */
const dressOf = (look: string): string => JSON.stringify(['torso', 'head'].map((part) => manifest[`unit:${look}:${part}`]!.body));

/** A building's looks, one per age: the plain id, then '@1', '@2'... */
const perAge = (id: string): string[] => AGES.map((_, age) => `building:${id}${age === 0 ? '' : `@${age}`}`);
const CITY_LOOKS = perAge('city_center');
const sizeOf = (id: string): number => BUILDING_KINDS.find((k) => k.id === id)!.size;
const CITY_HALF = sizeOf('city_center') / 2;
/** The nation's flag pole (packages/render/src/flags.ts): this far in from the south-east corner of a city centre. */
const FLAG = CITY_HALF - 0.42;
/** Where the works stand, and the edge of a lot (packages/render/src/city-lots.ts CITY_LOTS, LOT_SIZE). */
const CITY_LOTS = [[-1.66, 1.62], [-1.72, 0.3], [1.72, 0.3], [0.36, 1.62], [-0.65, 1.62], [1.32, 1.62], [-1.72, -0.66], [1.72, -0.66], [-1.72, -1.62], [1.72, -1.62]] as const;
const LOT_SIZE = 0.86;

describe('the built models', () => {
  it('are a file of few megabytes, gzipped for hosts that send it as it is (decisions 0086, 0093)', () => {
    expect([bin[0], bin[1]]).toEqual([0x1f, 0x8b]);
    expect(bin.length).toBeLessThan(5 * 1024 * 1024);
  });

  it('give the city centre a look per age that leaves room for the watch defences and the flag', () => {
    const rim = CITY_HALF - DEFENCE_INSET - 0.11;
    for (const id of CITY_LOOKS) {
      expect(manifest[id], id).toBeDefined();
      expect(manifest[id]!.smoke?.length, `${id} has a hearth`).toBeGreaterThan(0);
      for (const [x, y, z] of vertices(id)) {
        // The paving may run under the defences; what stands on it keeps inside them, and clear of the flag pole.
        if (y <= 0.1) continue;
        expect(Math.abs(x), id).toBeLessThanOrEqual(rim);
        expect(Math.abs(z), id).toBeLessThanOrEqual(rim);
        expect(Math.hypot(x - FLAG, z - FLAG), id).toBeGreaterThan(0.2);
      }
    }
    // Each age a little grander than the last.
    const heights = CITY_LOOKS.map((id) => manifest[id]!.height);
    for (let i = 1; i < heights.length; i++) expect(heights[i]!).toBeGreaterThan(heights[i - 1]!);
  });

  it('give every city work, yard and building site a model that keeps to its lot, clear of the town', () => {
    // A work grows with its second level (decision 0086).
    for (const k of CITY_WORKS) expect(k.levels.length, k.id).toBe(2);
    const models = [...CITY_WORKS.flatMap((k) => [`work:${k.id}`, `work:${k.id}@2`]), 'lot:0', 'lot:1', 'lot:2', 'lot:site'];
    expect(new Set(models.map((id) => JSON.stringify(manifest[id]!.body))).size).toBe(models.length);
    for (const id of models) {
      expect(manifest[id], id).toBeDefined();
      for (const [x, , z] of vertices(id)) {
        expect(Math.abs(x), id).toBeLessThanOrEqual(LOT_SIZE / 2 + 0.06);
        expect(Math.abs(z), id).toBeLessThanOrEqual(LOT_SIZE / 2 + 0.06);
      }
    }
    for (const id of CITY_LOOKS) {
      for (const [x, y, z] of vertices(id)) {
        if (y <= 0.1) continue;
        for (const [lx, lz] of CITY_LOTS) expect(Math.abs(x - lx) < LOT_SIZE / 2 - 0.06 && Math.abs(z - lz) < LOT_SIZE / 2 - 0.06, `${id} on the lot at ${lx}, ${lz}`).toBe(false);
      }
    }
  });

  it('give every city-state a city of its own that leaves room for the lots, the watch defences and the flag (decision 0093)', () => {
    const rim = CITY_HALF - DEFENCE_INSET - 0.11;
    const ids = CITY_STATES.map((c) => `city_state:${c.id}`);
    expect(new Set(ids.map((id) => JSON.stringify(manifest[id]?.body))).size).toBe(ids.length);
    for (const id of ids) {
      expect(manifest[id]!.smoke?.length, `${id} has a hearth`).toBeGreaterThan(0);
      expect(manifest[id]!.team[1], `${id} shows its holder`).toBeGreaterThan(60);
      const all = vertices(id);
      expect(all.length, id).toBeLessThan(40000);
      expect(manifest[id]!.height, id).toBeGreaterThan(1);
      for (const [x, y, z] of all) {
        if (y <= 0.12) continue;
        if (Math.max(Math.abs(x), Math.abs(z)) > rim || Math.hypot(x - FLAG, z - FLAG) < 0.2) throw new Error(`${id} stands on the rim or the flag at ${x}, ${z}`);
        for (const [lx, lz] of CITY_LOTS) if (Math.abs(x - lx) < LOT_SIZE / 2 - 0.06 && Math.abs(z - lz) < LOT_SIZE / 2 - 0.06) throw new Error(`${id} stands on the lot at ${lx}, ${lz}`);
      }
    }
  });

  it('dress the guards of every city-state in every age, no two cities alike (decision 0093)', () => {
    const dressOfGuard = (id: string): string => JSON.stringify(['torso', 'torso+', 'head+', 'head++', 'arm-left', 'held-right', 'held-left'].map((part) => manifest[`unit:${id}:${part}`]?.body));
    for (const { id, city, kind, age } of GUARD_LOOKS) {
      for (const part of FOOT_PARTS.slice(0, 6)) expect(manifest[`unit:${id}:${part}`], `${id} ${part}`).toBeDefined();
      expect(manifest[`unit:${id}:torso+`]!.team[1], id).toBeGreaterThan(0);
      const people = cityStatePeople(CITY_STATES.findIndex((c) => c.id === city));
      expect(soldierModel(kind, people, age, 0, (m) => manifest[`unit:${m}:torso`] !== undefined)).toBe(id);
    }
    expect(new Set(GUARD_LOOKS.map((l) => dressOfGuard(l.id))).size).toBe(GUARD_LOOKS.length);
    for (const { id: city } of CITY_STATES) CITY_STATE.guardKinds.forEach((kinds, age) => kinds.forEach((kind) => expect(GUARD_LOOKS.some((l) => l.city === city && l.kind === kind && l.age === age), `${city} ${kind} ${age}`).toBe(true)));
  });

  it('give the Academy, the Library and the Culture Center a look per age inside their footprint, each with a place for smoke', () => {
    for (const building of ['university', 'library', 'culture_center'] as const) {
      const half = sizeOf(building) / 2;
      for (const id of perAge(building)) {
        expect(manifest[id], id).toBeDefined();
        // Smoke is what shows that somebody is inside.
        expect(manifest[id]!.smoke, id).toBeDefined();
        for (const [x, , z] of vertices(id)) {
          expect(Math.abs(x), id).toBeLessThanOrEqual(half);
          expect(Math.abs(z), id).toBeLessThanOrEqual(half);
        }
      }
    }
  });

  it('give every nation its three Great Works, each a look of its own that fills its ground and keeps to it (decision 0092)', () => {
    const half = sizeOf('great_work') / 2;
    const ids = NATIONS.flatMap((n) => GREAT_WORKS[n.id]!.map((g) => `great_work:${g.id}`));
    expect(ids.length).toBe(NATIONS.length * 3);
    expect(new Set(ids.map((id) => JSON.stringify(manifest[id]!.body))).size).toBe(ids.length);
    for (const id of ids) {
      const all = vertices(id);
      const reach = Math.max(...all.map(([x, , z]) => Math.max(Math.abs(x), Math.abs(z))));
      expect(reach, `${id} keeps to its ground`).toBeLessThanOrEqual(half + 0.06);
      expect(reach, `${id} fills it`).toBeGreaterThan(half - 0.15);
      // The side's colour is on it, it stands above the houses of the town, and it is not too heavy to draw.
      expect(manifest[id]!.team[1], id).toBeGreaterThan(0);
      expect(manifest[id]!.height, id).toBeGreaterThan(1.5);
      expect(all.length, id).toBeLessThan(55000);
    }
  });

  it('dress the buildings that looked the same in every age for the Age of Discovery, and give the Explorers\' Guild a house of its own (decision 0086)', () => {
    for (const id of ['farm', 'woodcutter_camp', 'mine', 'market', 'fort', 'barracks', 'stable'].map((k) => `building:${k}@4`).concat('building:explorers_guild')) {
      const half = sizeOf(/:(\w+)/.exec(id)![1]!) / 2;
      expect(manifest[id], id).toBeDefined();
      expect(manifest[id]!.team[1], id).toBeGreaterThan(0);
      for (const [x, , z] of vertices(id)) {
        expect(Math.abs(x), id).toBeLessThanOrEqual(half + 0.03);
        expect(Math.abs(z), id).toBeLessThanOrEqual(half + 0.03);
      }
    }
  });

  it('keep the furrows of every field clear for its farmer (packages/render/src/units.ts FURROWS)', () => {
    for (const id of ['building:farm', 'building:farm@4']) {
      const inTheWay = vertices(id).filter(([x, y, z]) => y > 0.12 && Math.abs(Math.abs(x) - 0.46) < 0.13 && Math.abs(z) < 0.72);
      expect(inTheWay, id).toEqual([]);
    }
  });

  it('give the Guardhouse a look per age, and keep the way to its door open for the guards (packages/render/src/watch-beat.ts GUARDHOUSE_DOOR)', () => {
    const half = sizeOf('police_station') / 2;
    perAge('police_station').forEach((id, age) => {
      const door = GUARDHOUSE_DOOR[age]!;
      expect(manifest[id], id).toBeDefined();
      for (const [x, y, z] of vertices(id)) {
        expect(Math.abs(x), id).toBeLessThanOrEqual(half + 0.05);
        expect(Math.abs(z), id).toBeLessThanOrEqual(half + 0.05);
        if (age === AGES.length - 1 && y > 0.2 && y < 0.6 && z > 0.45) expect(Math.abs(x - door.x), id).toBeGreaterThan(0.15);
      }
    });
    expect(GUARDHOUSE_DOOR.length).toBe(AGES.length);
  });

  it('dress the officers of the city watch for every age, in their side\'s colour (decision 0053)', () => {
    const dress = AGES.map((_, age) => ['torso', 'head'].map((part) => {
      const id = `guard@${age}:${part}`;
      expect(manifest[id], id).toBeDefined();
      return JSON.stringify([manifest[id]!.body, manifest[id]!.team]);
    }));
    AGES.forEach((_, age) => expect(['torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'].some((part) => manifest[`guard@${age}:${part}`]!.team[1] > 0), `age ${age}`).toBe(true));
    for (const part of [0, 1]) expect(new Set(dress.map((d) => d[part])).size).toBe(AGES.length);
  });

  it('give the Harbor and the Siege Workshop a look for every level they can be raised to, the last inside its footprint', () => {
    for (const [building, path] of [['harbor', 'harbor_works'], ['siege_workshop', 'siege_works']] as const) {
      const levels = BUILDING_UPGRADES[building]!.find((p) => p.id === path)!.levels.length;
      const looks = [`building:${building}`, ...Array.from({ length: levels }, (_, i) => `building:${building}:${path}@${i + 1}`)];
      for (const id of looks) {
        expect(manifest[id], id).toBeDefined();
      }
      const top = looks.at(-1)!;
      for (const [x, , z] of vertices(top)) {
        expect(Math.abs(x), top).toBeLessThanOrEqual(sizeOf(building) / 2 + 0.03);
        expect(Math.abs(z), top).toBeLessThanOrEqual(sizeOf(building) / 2 + 0.03);
      }
      expect(new Set(looks.map((id) => JSON.stringify(manifest[id]!.body))).size, building).toBe(looks.length);
    }
  });

  it('give a tower a look for every level of each path, inside its footprint, and a bombard a gun mount', () => {
    for (const path of BUILDING_UPGRADES.tower!) {
      path.levels.forEach((_, i) => {
        const id = `building:tower:${path.id}@${i + 1}`;
        expect(manifest[id], id).toBeDefined();
        for (const [x, , z] of vertices(id)) {
          expect(Math.abs(x), id).toBeLessThanOrEqual(1);
          expect(Math.abs(z), id).toBeLessThanOrEqual(1);
        }
        if (path.id === 'bombard') expect(manifest[id]!.mount?.[1], id).toBeCloseTo(BOMBARD_FLOOR + 0.02, 2);
      });
    }
  });

  it('give every nation a hero of its own in every age, dressed and in its side\'s colour (decision 0076)', () => {
    const dress = new Set<string>();
    for (const nation of NATIONS) {
      for (let age = 0; age < AGES.length; age++) {
        const id = `unit:hero_${nation.id}@${age}`;
        const rides = manifest[`${id}:mount`] !== undefined;
        expect(rides, id).toBe(nation.id === 'mongolia');
        for (const part of [...(rides ? RIDER_PARTS : FOOT_PARTS), 'torso+', 'head+', 'held-right']) expect(manifest[`${id}:${part}`]?.body[1], `${id}:${part}`).toBeGreaterThan(0);
        expect(manifest[`${id}:torso+`]!.team[1], `${id} wears the side's colour`).toBeGreaterThan(0);
        dress.add(JSON.stringify(manifest[`${id}:head+`]!.body));
      }
    }
    expect(dress.size).toBe(NATIONS.length * AGES.length);
  });

  /** What a side of this nation draws for an engine or a ship at each age and level it can have there, as the renderer picks it. */
  const machines = (kind: string, nation: number): { age: number; level: number; id: string }[] =>
    AGES.flatMap((_, age) => Array.from({ length: Math.max(0, levelsAt(kind, age) + 1) }, (_, level) => ({ age, level })))
      .filter(({ age }) => age >= kindAge(kind))
      .map((m) => ({ ...m, id: `unit:${machineModel(kind, nation, m.age, m.level, (look) => manifest[`unit:${look}:body`] !== undefined)}` }));
  /** A part with what the levels add to it. */
  const layers = (id: string): Entry[] => ['', '+1', '+2', '+3', '+4', '+5'].flatMap((l) => (manifest[`${id}${l}`] ? [manifest[`${id}${l}`]!] : []));
  const lookOf = (id: string, parts: readonly string[]): string => JSON.stringify(parts.map((part) => layers(`${id}:${part}`).map((e) => [e.body, e.team])));
  const MACHINE_PARTS = ['base', 'body', 'hull', 'own', 'yard', 'wheel-front', 'wheel-rear', 'arm', 'stone', 'barrel', 'beam', 'weight', 'sling', 'sail', 'sail-2', 'sail-3', 'oars', 'net', 'wake'] as const;
  const weight = (id: string): number => MACHINE_PARTS.reduce((n, part) => n + layers(`${id}:${part}`).reduce((m, e) => m + (e.body[1] + e.team[1]) / 3, 0), 0);

  it('give every siege engine a look per bought level, with its wheels on the ground and the side\'s colour on it (decisions 0085, 0086)', () => {
    const moving: Readonly<Record<string, readonly string[]>> = { ram: ['beam', 'wheel-rear'], catapult: ['arm', 'stone', 'wheel-rear'], trebuchet: ['arm', 'weight', 'sling', 'stone', 'wheel-rear'], siege_cannon: ['barrel'], field_gun: ['barrel'] };
    expect(Object.keys(moving).sort()).toEqual(UNIT_KINDS.filter((k) => k.unitClass === 'siege').map((k) => k.id).sort());
    for (const [kind, parts] of Object.entries(moving)) {
      for (let nation = 0; nation < NATIONS.length; nation++) {
        const met = machines(kind, nation);
        for (const { age, level, id } of met) {
          const where = `${id} at age ${age}`;
          expect(id.endsWith(`@${level}`), where).toBe(true);
          for (const part of ['base', 'body', 'wheel-front', ...parts]) expect(manifest[`${id}:${part}`]?.body[1], `${where} ${part}`).toBeGreaterThan(0);
          // What moves turns about a joint of its own, and what a level adds to it about the same one.
          for (const part of ['wheel-front', ...parts]) for (const e of layers(`${id}:${part}`)) expect(e.pivot, `${where} ${part}`).toEqual(manifest[`${id}:${part}`]!.pivot ?? 'a pivot');
          const wheel = manifest[`${id}:wheel-front`]!;
          expect(Math.min(...vertices(`${id}:wheel-front`).map(([, y]) => y)) + wheel.pivot![1]!, where).toBeCloseTo(0, 1);
          expect(manifest[`${id}:body`]!.team[1], where).toBeGreaterThan(0);
          expect(weight(id), where).toBeLessThan(2800);
        }
        // In one age no two levels look the same.
        for (let age = kindAge(kind); age < AGES.length; age++) expect(new Set(met.filter((m) => m.age === age).map(({ id }) => lookOf(id, MACHINE_PARTS))).size, `${kind} at age ${age}`).toBe(levelsAt(kind, age) + 1);
      }
    }
  });

  it('give each nation guns of its own in the Age of Discovery (decision 0086)', () => {
    const last = AGES.length - 1;
    for (const kind of ['siege_cannon', 'field_gun']) {
      const guns = NATIONS.map((_, nation) => machines(kind, nation).find((m) => m.age === last && m.level === 0)!.id);
      expect(new Set(guns.map((id) => lookOf(id, ['barrel', 'body', 'wheel-front']))).size, kind).toBe(NATIONS.length);
    }
  });

  it('dress the men of engines, guns and ships by nation and age: gunners from the Gunpowder Age on (decisions 0085, 0086)', () => {
    const from = { crew: 0, gunner: AGES.findIndex((a) => a.id === 'gunpowder') } as const;
    for (const [crew, first] of Object.entries(from)) {
      const dress = new Set<string>();
      for (const n of NATIONS) {
        for (let age = first; age < AGES.length; age++) {
          const id = `${crew}_${n.id}@${age}`;
          for (const part of FOOT_PARTS.slice(1)) expect(manifest[`unit:${id}:${part}`]?.body[1], `${id}:${part}`).toBeGreaterThan(0);
          dress.add(JSON.stringify(['torso', 'head'].flatMap((part) => ['', '+'].map((layer) => manifest[`unit:${id}:${part}${layer}`]?.body))));
        }
      }
      expect(dress.size, crew).toBe(NATIONS.length * (AGES.length - first));
    }
  });

  it('give every ship a look per nation and level, with sails, oars and room for her crew, in the side\'s colour (decisions 0085, 0086)', () => {
    const last = AGES.length - 1;
    /** What moves on her: a warship of the Age of Discovery is another ship. */
    const moving: Readonly<Record<string, (nation: string, age: number) => readonly string[]>> = {
      fishing_boat: () => ['sail', 'net'], transport_ship: () => ['sail'],
      archer_ship: (nation, age) => (age < last ? ['sail', 'oars'] : ['turkiye', 'japan'].includes(nation) ? ['sail', 'oars'] : ['sail', 'sail-2']),
      bombard_ship: () => ['sail', 'sail-2'],
    };
    for (const [kind, partsOf] of Object.entries(moving)) {
      NATIONS.forEach((n, nation) => {
        const met = machines(kind, nation);
        for (const { age, level, id } of met) {
          const where = `${id} at age ${age}`;
          expect(id.endsWith(`_${n.id}@${level}`), where).toBe(true);
          const parts = partsOf(n.id, age);
          for (const part of ['hull', 'body', 'wake', ...parts]) expect(manifest[`${id}:${part}`]?.body[1], `${where} ${part}`).toBeGreaterThan(0);
          for (const part of parts) if (part !== 'net') expect(manifest[`${id}:${part}`]!.pivot, `${where} ${part}`).toBeDefined();
          // What only a level adds must hold more than the side's colour, or it would not be drawn.
          for (const e of layers(`${id}:body`)) expect(e.body[1], where).toBeGreaterThan(0);
          // Where her crew stands.
          expect(manifest[`${id}:body`]!.spots?.length, where).toBeGreaterThan(0);
          expect(['hull', 'body', 'own', 'sail'].some((part) => (manifest[`${id}:${part}`]?.team[1] ?? 0) > 0), where).toBe(true);
          expect(weight(id), where).toBeLessThan(5400);
        }
        for (let age = kindAge(kind); age < AGES.length; age++) expect(new Set(met.filter((m) => m.age === age).map(({ id }) => lookOf(id, MACHINE_PARTS))).size, `${kind} ${n.id} at age ${age}`).toBe(levelsAt(kind, age) + 1);
      });
      // No two nations' warships look the same from the start, and the new age builds new ones.
      if (kind !== 'archer_ship' && kind !== 'bombard_ship') continue;
      const first = (age: number): string[] => NATIONS.map((_, nation) => lookOf(machines(kind, nation).find((m) => m.age === age && m.level === 0)!.id, MACHINE_PARTS));
      expect(new Set([...first(kindAge(kind)), ...first(last)]).size, kind).toBe(NATIONS.length * 2);
    }
  });

  it('give every nation a Hall of Heroes in every age, inside its footprint, in its side\'s colour', () => {
    const half = sizeOf('hero_hall') / 2;
    const looks = NATIONS.flatMap((n) => Array.from({ length: AGES.length }, (_, age) => `hero_hall:${n.id}@${age}`));
    for (const id of ['building:hero_hall', ...looks]) {
      expect(manifest[id], id).toBeDefined();
      expect(manifest[id]!.team[1], id).toBeGreaterThan(0);
      for (const [x, , z] of vertices(id)) {
        expect(Math.abs(x), id).toBeLessThanOrEqual(half);
        expect(Math.abs(z), id).toBeLessThanOrEqual(half);
      }
    }
    expect(new Set(looks.map((id) => JSON.stringify(manifest[id]!.body))).size).toBe(looks.length);
  });

  it('give every religion a temple at every level, inside its footprint, in its side\'s colour, each grander than the last (decision 0084)', () => {
    const half = sizeOf('temple') / 2;
    for (const religion of RELIGIONS) {
      const looks: string[] = [];
      for (let level = 0; level < 5; level++) {
        const id = `temple:${religion}@${level}`;
        expect(manifest[id], id).toBeDefined();
        expect(manifest[id]!.team[1], id).toBeGreaterThan(0);
        for (const [x, , z] of vertices(id)) {
          expect(Math.abs(x), id).toBeLessThanOrEqual(half);
          expect(Math.abs(z), id).toBeLessThanOrEqual(half);
        }
        looks.push(id);
      }
      // Each level looks different, and the last stands taller and richer than the temple as built.
      expect(new Set(looks.map((id) => JSON.stringify(manifest[id]!.body))).size, religion).toBe(looks.length);
      const [first, last] = [manifest[looks[0]!]!, manifest[looks[4]!]!];
      expect(last.height, religion).toBeGreaterThan(first.height * 1.5);
      expect(last.body[1], religion).toBeGreaterThan(first.body[1] * 2);
    }
    expect(manifest['building:temple']).toBeDefined();
  });

  it('dress the clergy of every religion, each its own way, in their side\'s colour (decision 0084)', () => {
    expect(new Set(RELIGIONS.map((r) => dressOf(`clergy_${r}`))).size).toBe(RELIGIONS.length);
    for (const r of RELIGIONS) expect(manifest[`unit:clergy_${r}:torso`]!.team[1], r).toBeGreaterThan(0);
  });

  it('dress the missionaries of every religion for the road, each its own way, in their side\'s colour (decision 0084)', () => {
    expect(new Set(RELIGIONS.map((r) => dressOf(`missionary_${r}`))).size).toBe(RELIGIONS.length);
    for (const r of RELIGIONS) expect(manifest[`unit:missionary_${r}:torso`]!.team[1], r).toBeGreaterThan(0);
  });

  it('cut every soldier, scout, priest and missionary into the parts the renderer moves, on foot or on horseback (decision 0085)', () => {
    const plain = UNIT_KINDS.filter((k) => ((k.role === 'military' && !k.naval && !k.hero && k.unitClass !== 'siege') || k.role === 'scout') && !(DRESSED as readonly string[]).includes(k.id));
    const looks = [...plain.map((k) => k.id), ...SOLDIER_LOOKS.map((l) => l.id), 'clergy', 'missionary', ...RELIGIONS.flatMap((r) => [`clergy_${r}`, `missionary_${r}`])];
    for (const id of looks) {
      for (const part of rides(id) ? RIDER_PARTS : FOOT_PARTS) expect(manifest[`unit:${id}:${part}`]?.body[1], `unit:${id}:${part}`).toBeGreaterThan(0);
      expect(manifest[`unit:${id}:base`]!.team[1], id).toBeGreaterThan(0);
      // One rig for all: whatever fights holds its weapon as a part of its own.
      if (!/clergy/.test(id)) expect(manifest[`unit:${id}:held-right`] ?? manifest[`unit:${id}:held-left`], id).toBeDefined();
    }
  });

  it('dress every nation\'s soldiers and scouts anew in every age, in the side\'s colour, its special unit in place of the common one (decision 0086)', () => {
    const dress = (id: string): string => JSON.stringify(['torso', 'head', 'held-right', 'held-left', 'mount', 'mount-neck'].flatMap((part) => ['', '+', '++'].map((layer) => manifest[`unit:${id}:${part}${layer}`]?.body ?? null)));
    for (const { id } of SOLDIER_LOOKS) expect(manifest[`unit:${id}:torso+`]!.team[1], id).toBeGreaterThan(0);
    expect(new Set(SOLDIER_LOOKS.map((l) => dress(l.id))).size).toBe(SOLDIER_LOOKS.length);
    // What a side fields in an age, under the name the game asks for: from the age a kind is first trained in, a look of that age.
    const has = (model: string): boolean => manifest[`unit:${model}:torso`] !== undefined;
    for (const [nation, n] of NATIONS.entries()) {
      for (const kind of DRESSED) {
        const own = n.special?.replaces === kind ? AGES.findIndex((a) => a.id === n.special!.age) : AGES.length;
        for (let age = 0; age < AGES.length; age++) {
          const look = age >= own ? UNIT_LOOKS.findIndex((l) => l.id === n.special!.id) : UNIT_KINDS.findIndex((k) => k.id === kind);
          expect(UNIT_KINDS[LOOK_KIND[look]!]!.id).toBe(kind);
          const model = soldierModel(UNIT_LOOKS[look]!.id, nation, age, 0, has);
          // Before that age a missionary may still bring one over from another side: then the first look there is.
          expect(model, `${kind} ${n.id} ${age}`).toBe(`${age >= own ? n.special!.id : `${kind}_${n.id}`}@${Math.max(age, kindAge(kind))}`);
          expect(SOLDIER_LOOKS.some((l) => l.id === model && l.kind === kind && l.nation === n.id), model!).toBe(true);
        }
      }
    }
  });

  it('put a piece on a soldier for every level its side can have bought by its age, and draw no more than a crowd can bear (decision 0086)', () => {
    for (const { id, kind, age } of SOLDIER_LOOKS) {
      const levels = levelsAt(kind, age);
      const pieces = (level: number): [string, Entry][] => Object.entries(manifest).filter(([k]) => k.startsWith(level === 0 ? `unit:${id}:` : `unit:${id}.${level}:`));
      const all = Array.from({ length: levels + 1 }, (_, level) => pieces(level));
      all.forEach((set, level) => expect(set.length, `${id} level ${level}`).toBeGreaterThan(0));
      expect(pieces(levels + 1), id).toEqual([]);
      // The game's loader skips a part that is all side's colour, and a crowd of these is drawn every frame.
      for (const [k, e] of all.flat()) expect(e.body[1], k).toBeGreaterThan(0);
      expect(all.flat().reduce((t, [, e]) => t + (e.body[1] + e.team[1]) / 3, 0), id).toBeLessThan(rides(id) ? 3600 : 2400);
    }
    // One level for each age since a kind's own; a scout has none to buy.
    expect(['spearman', 'swordsman', 'musketeer', 'scout'].map((kind) => levelsAt(kind, AGES.length - 1))).toEqual([5, 4, 2, 0]);
  });

  it('cut the horse where the renderer folds its knees: nothing crosses them (packages/render/src/soldiers.ts HORSE)', () => {
    for (const leg of RIDER_PARTS.filter((p) => /front|hind/.test(p))) {
      const e = manifest[`unit:scout_japan@0:${leg}`]!;
      for (let v = 0; v < e.body[1]; v += 3) {
        const ys = [0, 1, 2].map((i) => positions[(e.body[0] + v + i) * 3 + 1]!);
        expect(ys.every((y) => y < HORSE.kneeY) || ys.every((y) => y >= HORSE.kneeY), leg).toBe(true);
      }
    }
  });

  it('keep the joints the soldiers\' shader turns about (packages/render/src/soldiers.ts JOINTS)', () => {
    const joints = { torso: [0, 0.2203, -0.0359], head: [0, 0.4291, -0.003], 'arm-left': [0.1249, 0.3597, -0.0216], 'leg-left': [0.1045, 0.2203, -0.0359] };
    for (const [part, at] of Object.entries(joints)) expect(manifest[`guard@0:${part}`]!.pivot, part).toEqual(at);
  });

  it('dress the citizens of every nation for every age, men and women, in their side\'s colour (decision 0078)', () => {
    const hats = new Set<string>();
    for (const nation of NATIONS) {
      for (let age = 0; age < AGES.length; age++) {
        const id = `worker:${nation.id}@${age}`;
        for (const part of WORKER_PARTS) {
          expect(manifest[`${id}:${part}`], `${id}:${part}`).toBeDefined();
          // One set of tools and one walk fit everybody: all turn about the same joints.
          expect(manifest[`${id}:${part}`]!.pivot, `${id}:${part}`).toEqual(manifest[`worker:england@0:${part}`]!.pivot);
        }
        for (const part of ['torso', 'head', 'head2']) expect(manifest[`${id}:${part}+`]?.pivot, `${id}:${part}+`).toEqual(manifest[`${id}:${part}`]!.pivot);
        expect(manifest[`${id}:torso+`]!.team[1], `${id} wears the side's colour`).toBeGreaterThan(0);
        for (const head of ['head', 'head2']) hats.add(JSON.stringify(manifest[`${id}:${head}+`]!.body));
      }
    }
    expect(hats.size).toBe(NATIONS.length * AGES.length * 2);
  });

  it('give the citizens a tool for each kind of work in every age, all on the right arm', () => {
    expect(manifest['worker:base']).toBeDefined();
    for (const tool of WORKER_TOOLS) {
      const made = Array.from({ length: AGES.length }, (_, age) => manifest[`worker:tool-${tool}@${age}`]);
      for (const e of made) expect(e?.pivot, tool).toEqual(manifest['worker:england@0:arm-right']!.pivot);
      expect(new Set(made.map((e) => e!.body[0])).size, `${tool} changes with the age`).toBe(AGES.length);
    }
  });
});
