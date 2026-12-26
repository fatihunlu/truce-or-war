import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AGES, BUILDING_KINDS, BUILDING_UPGRADES, CITY_WORKS, NATIONS, RELIGIONS, UNIT_KINDS, UNIT_UPGRADES, unpackModels } from '@truce-or-war/content';
import { BOMBARD_FLOOR } from './asset-recipes.js';
import { topLevel } from './infantry-recipes.js';
import { FOOT_PARTS, RIDER_PARTS } from './soldier-recipes.js';
import { WORKER_PARTS, WORKER_TOOLS } from './worker-recipes.js';

/** Kinds with a dress per nation and level. */
const SPECIAL_LOOKS = NATIONS.flatMap(({ special: s }) => (s ? Array.from({ length: UNIT_UPGRADES[s.replaces]!.length + 1 }, (_, l) => `${s.id}@${l}`) : []));
const DRESSED = ['spearman', 'archer', 'swordsman', 'musketeer', 'light_cavalry', 'heavy_cavalry', 'scout'] as const;
/** Heights where a horse's legs are cut (packages/render/src/soldiers.ts HORSE). */
const HORSE = { kneeY: 0.27 } as const;

/** How far inside a footprint the watch defences stand (packages/render/src/buildings.ts DEFENCE_INSET). */
const DEFENCE_INSET = 0.2;

/** The built model set (tools/src/build-assets.ts), read as the game reads it. */
interface Entry { height: number; body: [number, number]; team: [number, number]; pivot?: number[]; smoke?: number[][]; mount?: number[]; spots?: number[][] }
const root = new URL('../../assets/game/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('models.json', root), 'utf8')) as Record<string, Entry>;
const bin = readFileSync(new URL('models.bin', root));
const { positions } = unpackModels(new Uint8Array(bin).buffer);

/** Every vertex (x, y, z) of a model, body and team parts. */
function vertices(id: string): [number, number, number][] {
  const e = manifest[id]!;
  const out: [number, number, number][] = [];
  for (const [start, count] of [e.body, e.team]) for (let v = 0; v < count; v++) out.push([positions[(start + v) * 3]!, positions[(start + v) * 3 + 1]!, positions[(start + v) * 3 + 2]!]);
  return out;
}

/** What tells a rigged figure's dress from another's. */
const dressOf = (look: string): string => JSON.stringify(['torso', 'head'].map((part) => manifest[`unit:${look}:${part}`]!.body));

const CITY_LOOKS = ['building:city_center', 'building:city_center@1', 'building:city_center@2', 'building:city_center@3'];
const sizeOf = (id: string): number => BUILDING_KINDS.find((k) => k.id === id)!.size;
const CITY_HALF = sizeOf('city_center') / 2;
/** The nation's flag pole (packages/render/src/flags.ts): this far in from the south-east corner of a city centre. */
const FLAG = CITY_HALF - 0.42;
/** Where the works stand, and the edge of a lot (packages/render/src/city-lots.ts CITY_LOTS, LOT_SIZE). */
const CITY_LOTS = [[-1.66, 1.62], [-1.72, 0.3], [1.72, 0.3], [0.36, 1.62], [-0.65, 1.62], [1.32, 1.62], [-1.72, -0.66], [1.72, -0.66], [-1.72, -1.62], [1.72, -1.62]] as const;
const LOT_SIZE = 0.86;

describe('the built models', () => {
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
    const models = [...CITY_WORKS.map((k) => `work:${k.id}`), 'lot:0', 'lot:1', 'lot:2', 'lot:site'];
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

  it('give the Academy, the Library and the Culture Center a look per age inside their footprint, each with a place for smoke', () => {
    for (const building of ['university', 'library', 'culture_center'] as const) {
      const half = sizeOf(building) / 2;
      for (const id of ['', '@1', '@2', '@3'].map((look) => `building:${building}${look}`)) {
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

  it('give every siege engine a look per bought level, with its wheels on the ground and the side\'s colour on it (decision 0085)', () => {
    const moving: Readonly<Record<string, readonly string[]>> = { ram: ['beam', 'wheel-rear'], catapult: ['arm', 'stone', 'wheel-rear'], trebuchet: ['arm', 'weight', 'sling', 'stone', 'wheel-rear'], siege_cannon: ['barrel'] };
    for (const [kind, parts] of Object.entries(moving)) {
      const bodies = new Set<string>();
      for (let level = 0; level <= (UNIT_UPGRADES[kind]?.length ?? 0); level++) {
        const id = `unit:${kind}@${level}`;
        for (const part of ['base', 'body', 'wheel-front', ...parts]) expect(manifest[`${id}:${part}`]?.body[1], `${id}:${part}`).toBeGreaterThan(0);
        // What moves turns about a joint of its own.
        for (const part of ['wheel-front', ...parts]) expect(manifest[`${id}:${part}`]!.pivot, `${id}:${part}`).toBeDefined();
        const wheel = manifest[`${id}:wheel-front`]!;
        expect(Math.min(...vertices(`${id}:wheel-front`).map(([, y]) => y)) + wheel.pivot![1]!, id).toBeCloseTo(0, 1);
        expect(manifest[`${id}:body`]!.team[1], id).toBeGreaterThan(0);
        bodies.add(JSON.stringify(manifest[`${id}:body`]!.body));
        // Its men, in every nation's dress.
        for (const n of NATIONS) for (const part of FOOT_PARTS.slice(1)) expect(manifest[`unit:${kind === 'siege_cannon' ? 'gunner' : 'crew'}_${n.id}@${level}:${part}`], `${id} ${n.id} ${part}`).toBeDefined();
      }
      expect(bodies.size).toBe((UNIT_UPGRADES[kind]?.length ?? 0) + 1);
    }
  });

  it('give every ship a look per nation and level, with sails, oars and room for her crew, in the side\'s colour (decision 0085)', () => {
    const moving: Readonly<Record<string, readonly string[]>> = { fishing_boat: ['sail', 'net'], transport_ship: ['sail'], archer_ship: ['sail', 'oars'], bombard_ship: ['sail', 'sail-2'] };
    for (const [kind, parts] of Object.entries(moving)) {
      for (const n of NATIONS) {
        const top = topLevel(kind, n.id);
        const levels = new Set<string>();
        for (let level = 0; level <= top; level++) {
          const id = `unit:${kind}_${n.id}@${level}`;
          for (const part of ['hull', 'body', 'wake', ...parts]) expect(manifest[`${id}:${part}`]?.body[1], `${id}:${part}`).toBeGreaterThan(0);
          for (const part of parts) if (part !== 'net') expect(manifest[`${id}:${part}`]!.pivot, `${id}:${part}`).toBeDefined();
          // Where her crew stands.
          expect(manifest[`${id}:body`]!.spots?.length, id).toBeGreaterThan(0);
          expect(['hull', 'body', 'own', 'sail'].some((part) => (manifest[`${id}:${part}`]?.team[1] ?? 0) > 0), id).toBe(true);
          levels.add(JSON.stringify(['hull', 'body', 'own', 'sail'].map((part) => manifest[`${id}:${part}`]?.body)));
        }
        expect(levels.size, `${kind} ${n.id}`).toBe(top + 1);
      }
      // No two nations' warships look the same from the start.
      if (kind === 'archer_ship' || kind === 'bombard_ship') expect(new Set(NATIONS.map((n) => JSON.stringify(['own', 'sail'].map((part) => manifest[`unit:${kind}_${n.id}@0:${part}`]?.body)))).size, kind).toBe(NATIONS.length);
    }
  });

  it('give every nation a Hall of Heroes in every age, inside its footprint, in its side\'s colour', () => {
    const half = sizeOf('hero_hall') / 2;
    const looks = NATIONS.flatMap((n) => AGES.map((_, age) => `hero_hall:${n.id}@${age}`));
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
    const common = UNIT_KINDS.filter((k) => ((k.role === 'military' && !k.naval && !k.hero && k.unitClass !== 'siege') || k.role === 'scout'));
    const rides = (id: string): boolean => /cavalry|scout|horse_archer|gendarme/.test(id);
    const dressed = new Set<string>(DRESSED);
    const looks = [...common.flatMap((k) => (dressed.has(k.id) ? NATIONS.flatMap((n) => Array.from({ length: topLevel(k.id, n.id) + 1 }, (_, l) => `${k.id}_${n.id}@${l}`)) : [k.id])), ...SPECIAL_LOOKS, 'clergy', 'missionary', ...RELIGIONS.flatMap((r) => [`clergy_${r}`, `missionary_${r}`])];
    for (const id of looks) {
      for (const part of rides(id) ? RIDER_PARTS : FOOT_PARTS) expect(manifest[`unit:${id}:${part}`]?.body[1], `unit:${id}:${part}`).toBeGreaterThan(0);
      expect(manifest[`unit:${id}:base`]!.team[1], id).toBeGreaterThan(0);
      // One rig for all: whatever fights holds its weapon as a part of its own.
      if (!/clergy/.test(id)) expect(manifest[`unit:${id}:held-right`] ?? manifest[`unit:${id}:held-left`], id).toBeDefined();
    }
  });

  it('dress soldiers and scouts by nation and arm them by bought level, in the side\'s colour (decision 0085)', () => {
    const gear = (id: string): string => JSON.stringify(['torso', 'head', 'held-right', 'held-left', 'mount', 'mount-neck'].flatMap((part) => ['', '+', '++'].map((layer) => manifest[`unit:${id}:${part}${layer}`]?.body ?? null)));
    const seen = new Set<string>();
    let looks = 0;
    const check = (id: string, limit: number): void => {
      looks++;
      seen.add(gear(id));
      expect(manifest[`unit:${id}:torso+`]!.team[1], id).toBeGreaterThan(0);
      const parts = Object.entries(manifest).filter(([k]) => k.startsWith(`unit:${id}:`));
      // The game's loader skips a part that is all side's colour, and a crowd of these is drawn every frame.
      for (const [k, e] of parts) expect(e.body[1], k).toBeGreaterThan(0);
      expect(parts.reduce((t, [, e]) => t + (e.body[1] + e.team[1]) / 3, 0), id).toBeLessThan(limit);
    };
    // The special units too, a look per level of the kind each replaces.
    for (const id of SPECIAL_LOOKS) check(id, /horse_archer|gendarme/.test(id) ? 3000 : 2000);
    for (const kind of DRESSED) {
      for (const n of NATIONS) {
        for (let level = 0; level <= topLevel(kind, n.id); level++) check(`${kind}_${n.id}@${level}`, kind === 'scout' || kind.endsWith('cavalry') ? 3000 : 2000);
      }
    }
    expect(seen.size).toBe(looks);
    // A nation's special unit takes its kind's place from its age on, so the levels stop short of it.
    expect([topLevel('spearman', 'england'), topLevel('archer', 'england'), topLevel('archer', 'china'), topLevel('swordsman', 'germany'), topLevel('musketeer', 'russia'), topLevel('heavy_cavalry', 'france'), topLevel('light_cavalry', 'japan'), topLevel('scout', 'japan')]).toEqual([4, 2, 1, 2, 0, 0, 3, 0]);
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
      const made = AGES.map((_, age) => manifest[`worker:tool-${tool}@${age}`]);
      for (const e of made) expect(e?.pivot, tool).toEqual(manifest['worker:england@0:arm-right']!.pivot);
      expect(new Set(made.map((e) => e!.body[0])).size, `${tool} changes with the age`).toBe(AGES.length);
    }
  });
});
