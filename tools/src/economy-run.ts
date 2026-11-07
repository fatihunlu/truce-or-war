/**
 * Scripted economy run for pacing: every side follows the same simple build
 * order using only player commands (and the read-only placement check the UI
 * also uses). Reports per-minute stock, income, population and buildings.
 *
 * Usage: pnpm economy [-- --seed 1 --minutes 12]
 * Writes details to tools/out/economy-run.json.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { BUILDING_KINDS, RESOURCES, UNIT_KINDS } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import {
  buildDigest, buildingKindIndex, capitalSlot, checkPlacement, citySlots, countBuildings, createMatch, handleOf, idleCitizens,
  isCitizen, queueLength, step, submitCommand, type World,
} from '@truce-or-war/sim';
import { intArg } from './args.js';

const argv = process.argv.slice(2);
const seed = intArg(argv, 'seed', 1);
const minutes = intArg(argv, 'minutes', 12);
const TICKS_PER_MIN = TICK_RATE * 60;
const THINK_EVERY = 20;
const CITIZEN = UNIT_KINDS.findIndex((k) => k.id === 'citizen');
const B = (id: string) => buildingKindIndex(id);

/** Build order: [building id, how many in total]. Earlier entries come first. */
const ORDER: [string, number][] = [
  ['farm', 2], ['woodcutter_camp', 1], ['farm', 3], ['mine', 1], ['woodcutter_camp', 2], ['farm', 4],
  ['market', 1], ['farm', 6], ['mine', 2], ['university', 1], ['city_center', 2], ['woodcutter_camp', 3],
];

/** First valid footprint origin in rings around the capital, or null. */
function findSpot(w: World, p: number, kind: number): [number, number] | null {
  const s = w.terrain.starts[p]!;
  for (let r = 2; r <= 20; r++) {
    for (let y = s.y - r; y <= s.y + r; y++) {
      for (let x = s.x - r; x <= s.x + r; x++) {
        if (Math.max(Math.abs(x - s.x), Math.abs(y - s.y)) !== r) continue;
        if (checkPlacement(w, p, kind, x, y).code === 'ok') return [x, y];
      }
    }
  }
  return null;
}

/** Milestones: first minute (fractional) each was reached, per side. */
type Milestones = Record<string, number>;

function think(w: World, p: number, milestones: Milestones): void {
  const capital = capitalSlot(w, p);
  if (capital < 0) return;
  const capitalHandle = handleOf(w.entities, capital);
  // Keep two citizens in the capital queue.
  if (queueLength(w, capital) < 2) submitCommand(w, p, { kind: 'train', units: [], building: capitalHandle, unit: CITIZEN, count: 1 });
  // Next unmet build-order step; builders are idle citizens (smart citizens join in too).
  for (const [id, want] of ORDER) {
    const kind = B(id);
    const have = id === 'city_center' ? citySlots(w, p).length : countBuildings(w, p, kind);
    if (have >= want) continue;
    // Prefer idle citizens; otherwise pull workers off their jobs like a player would.
    const builders = idleCitizens(w, p);
    if (builders.length === 0) {
      for (let s = 0; s < w.entities.highWater && builders.length < 3; s++) if (isCitizen(w, s) && w.cols.owner[s] === p) builders.push(handleOf(w.entities, s));
    }
    if (builders.length === 0) return;
    const spot = findSpot(w, p, kind);
    if (!spot) continue; // e.g. no valid city spot yet; try later steps
    submitCommand(w, p, { kind: 'build', building: kind, tileX: spot[0], tileY: spot[1], units: builders.slice(0, id === 'city_center' ? 4 : 2) });
    const key = `${id}#${want}`;
    milestones[key] ??= w.tick / TICKS_PER_MIN;
    return;
  }
}

const { world } = createMatch({ seed, playerCount: 4, unitsPerSide: 0 });
const milestones: Milestones[] = [{}, {}, {}, {}];
const samples: unknown[] = [];
for (let minute = 1; minute <= minutes; minute++) {
  for (let t = 0; t < TICKS_PER_MIN; t++) {
    if (world.tick % THINK_EVERY === 0) for (let p = 0; p < 4; p++) think(world, p, milestones[p]!);
    step(world);
  }
  samples.push({
    minute,
    sides: [0, 1, 2, 3].map((p) => {
      const d = buildDigest(world, p, 0);
      return { pop: d.pop, stock: d.stock, rates: d.rates, cities: d.cities, buildings: BUILDING_KINDS.map((_, k) => countBuildings(world, p, k)) };
    }),
  });
}

mkdirSync(new URL('../out/', import.meta.url), { recursive: true });
writeFileSync(new URL('../out/economy-run.json', import.meta.url), `${JSON.stringify({ seed, minutes, milestones, samples }, null, 2)}\n`);

// Compact summary: side 0 per minute, and when each side placed key buildings.
const r = (i: number) => RESOURCES[i]!.slice(0, 4);
console.log(`economy run: seed ${seed}, ${minutes} min, 4 sides, scripted build order`);
console.log(`min  pop  ${[0, 1, 2, 4].map((i) => `${r(i)}/min`).join('  ')}  cities  (side 0)`);
for (const s of samples as { minute: number; sides: { pop: number; rates: number[]; cities: number }[] }[]) {
  const a = s.sides[0]!;
  console.log(`${String(s.minute).padStart(3)}  ${String(a.pop).padStart(3)}  ${[0, 1, 2, 4].map((i) => String(a.rates[i]).padStart(8)).join('  ')}  ${a.cities}`);
}
for (const key of ['farm#2', 'mine#1', 'market#1', 'university#1', 'city_center#2']) {
  console.log(`  ${key.padEnd(14)} placed at minute: ${milestones.map((m) => (m[key] === undefined ? '-' : m[key]!.toFixed(1))).join(' / ')}`);
}
console.log('details: tools/out/economy-run.json');
