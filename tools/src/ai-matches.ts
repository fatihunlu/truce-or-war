/**
 * Headless AI against AI matches, in parallel, with a metrics report.
 *
 * Usage:
 *   pnpm ai-matches -- --n 100 --seed 1 [--jobs 8]      four-side matches, all Normal
 *   pnpm ai-matches -- --n 50 --seed 1 --mirror [--levels expert,hard]   mirrored 1v1: two levels swap sides on each map (default hard,normal)
 *   pnpm ai-matches -- --n 8 --seed 1 --map wildwood [--players 2]   on one land (decision 0068), 2-4 Normal sides
 *   pnpm ai-matches -- --n 160 --seed 1 --nations   every nation plays equally often; win rate and income of each (decision 0083)
 *   pnpm ai-matches -- --n 40 --seed 1 --no-siege       the AI builds no siege engines (decision 0072), to compare
 *   pnpm ai-matches -- --n 40 --seed 1 --victory culture   played for these victory types alone (decision 0092); both when left out
 *   pnpm ai-matches -- --n 40 --seed 1 --level hard     all four sides on this level instead of Normal
 *   pnpm ai-matches -- --n 40 --seed 1 --citystates 1   with so many city-states per player (decision 0093); none when left out
 *
 * A crash or a match that runs past its time limit counts as a failure and
 * sets the exit code. Every tenth match is also recorded and re-verified.
 * Details go to tools/out/ai-matches.json.
 */
import { fork } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { AiPlayer, DEFAULT_AI, WAR_STAGGER_TICKS, withDifficulty } from '@truce-or-war/ai';
import { AGES, BUILDING_KINDS, CLERGY_KIND, DIFFICULTIES, EXPEDITION_GOALS, GREAT_WORK_KIND, GUILD_KIND, HERO_HALL_KIND, HERO_KIND, MISSIONARY_KIND, NATIONS, RESOURCES, RESOURCE_COUNT, UNIT_KINDS, VICTORY, type DifficultyId } from '@truce-or-war/content';
import { TICK_RATE, type Command, type MatchSetup } from '@truce-or-war/protocol';
import {
  MILLI, ReplayRecorder, TEMPLE_KIND, bestTempleLevel, buildingKindIndex, firstStateSide, handleOf, isBuilding, isFreeState, stateCitySlot, stateTie, citySlots, isCityCentre, countBuildings, createMatch, matchWinner, pendingProposal, step, submitCommand, verifyReplay, victoryReason,
} from '@truce-or-war/sim';
import { intArg, strArg } from './args.js';

const TICKS_PER_MIN = TICK_RATE * 60;
/** A match with no result this long after its limit is a lockup. */
const JOB_TIMEOUT_MS = 10 * 60 * 1000;

interface Job {
  readonly id: number;
  readonly seed: number;
  readonly difficulties: readonly DifficultyId[];
  readonly verify: boolean;
  /** Map type id (decision 0068); missing = the default land. */
  readonly map?: string;
  /** The AI builds no siege engines (decision 0072), for comparison. */
  readonly noSiege?: boolean;
  /** Nation index per side; missing = from the seed. */
  readonly nations?: readonly number[];
  /** Ids of the victory types it is played for (decision 0092); missing = all. */
  readonly victories?: readonly string[];
  /** City-states per player (decision 0093); missing = none. */
  readonly cityStates?: number;
}

interface MatchResult {
  readonly id: number;
  readonly seed: number;
  readonly difficulties: readonly DifficultyId[];
  readonly minutes: number;
  readonly winner: number;
  readonly reason: string;
  /** Minute each side entered each age after the first. */
  readonly ageAt: readonly (readonly number[])[];
  readonly revoltCitySeconds: number;
  readonly independentCities: number;
  readonly commands: Readonly<Record<string, number>>;
  readonly cultureCenters: number;
  readonly policeStations: number;
  readonly cultureEarned: number;
  /** Religion (decision 0084): temples standing at the end, the sides' best temple level (average), soldiers won over and missionaries caught. */
  readonly religion?: { readonly temples: number; readonly level: number; readonly wonOver: number; readonly caught: number };
  /** Great Works (decision 0092): begun, finished, and of the finished ones those brought down before their time was up. */
  readonly greatWorks?: { readonly begun: number; readonly finished: number; readonly stopped: number };
  /** City-states (decision 0093): how many, how many free at the end, the minute the first one was taken (-1 = never) and by whom, how often one was taken from its guards and how often one broke free, and the friendships at the end. */
  readonly cityStates?: { readonly count: number; readonly freeAtEnd: number; readonly firstTaken: number; readonly firstTaker: number; readonly taken: number; readonly freed: number; readonly friends: number };
  readonly citiesAtEnd: readonly number[];
  /** Nation index and whole resources gathered, per side. */
  readonly nations: readonly number[];
  readonly earned: readonly number[];
  /** Minute a city first changed hands between sides (-1 = never). */
  readonly firstCapture: number;
  /** Cities that changed hands between sides. */
  readonly captures: number;
  /** Average resources gathered per side by minute 5, 10, ..., per resource. */
  readonly earnedCurve: readonly (readonly number[])[];
  readonly msPerTick: number;
  readonly replayOk: boolean | null;
  readonly error?: string;
}

function commandLabel(world: ReturnType<typeof createMatch>['world'], player: number, cmd: Command): string | null {
  switch (cmd.kind) {
    case 'propose':
      return `offer:${cmd.proposal}`;
    case 'respondProposal': {
      const kind = pendingProposal(world.sides, cmd.target, player);
      return kind ? `${cmd.accept ? 'accepted' : `refused(${cmd.reason ?? 'refused'})`}:${kind}` : null;
    }
    case 'declareWar':
      return cmd.target > world.playerCount ? 'state:storm' : cmd.kind;
    case 'sendGift':
      return 'state:gift';
    case 'breakAlliance':
    case 'cancelTrade':
    case 'upgradePolice':
      return cmd.kind;
    // Siege (decision 0072): Workshops placed and engines ordered. Heroes (decision 0076): Halls placed and heroes ordered.
    case 'build':
      if (cmd.building === HERO_HALL_KIND) return 'hero:hall';
      if (cmd.building === GUILD_KIND) return 'guild:built';
      return BUILDING_KINDS[cmd.building]?.id === 'siege_workshop' ? 'siege:workshop' : null;
    // Religion (decision 0084): clergy and missionaries ordered, missions sent and soldiers set upon.
    // The Explorers' Guild (decision 0086): Guilds placed and parties sent, by what they go for.
    case 'sendExpedition':
      return `guild:${EXPEDITION_GOALS[cmd.goal]}`;
    case 'gatherIntel':
      return 'faith:intel';
    case 'winOver':
      return 'faith:winOver';
    case 'train':
      if (cmd.unit === HERO_KIND) return 'hero:trained';
      if (cmd.unit === CLERGY_KIND) return 'faith:clergy';
      if (cmd.unit === MISSIONARY_KIND) return 'faith:missionary';
      return UNIT_KINDS[cmd.unit]?.unitClass === 'siege' ? `siege:${UNIT_KINDS[cmd.unit]!.id}` : null;
    default:
      return null;
  }
}

function playMatch(job: Job): MatchResult {
  const started = process.hrtime.bigint();
  const players = job.difficulties.length;
  const setup: MatchSetup = { seed: job.seed, playerCount: players, unitsPerSide: 0, difficulties: job.difficulties, ...(job.map ? { map: job.map } : {}), ...(job.nations ? { nations: job.nations } : {}), ...(job.victories ? { victories: job.victories } : {}), ...(job.cityStates ? { cityStates: job.cityStates } : {}) };
  const { world } = createMatch(setup);
  // War times are staggered in an order that rotates with the seed, so no side always goes first.
  const order = Array.from({ length: players }, (_, k) => (k + job.seed) % players);
  const ais = order.map(
    (p, k) =>
      new AiPlayer(p, {
        ...withDifficulty(DEFAULT_AI, job.difficulties[p]!),
        ...(job.noSiege ? { siegeFromAge: AGES.length } : {}),
        warAtTick: DEFAULT_AI.warAtTick + k * WAR_STAGGER_TICKS,
        enemies: Array.from({ length: players }, (_, q) => q).filter((q) => q !== p),
      }),
  );
  const recorder = job.verify ? new ReplayRecorder(setup) : null;
  const ageAt: number[][] = Array.from({ length: players }, () => []);
  const commands: Record<string, number> = {};
  const owners = new Map<number, number>();
  const earnedCurve: number[][] = [];
  let revoltCitySeconds = 0;
  let independentCities = 0;
  let firstCapture = -1;
  let captures = 0;
  // Every Great Work seen, by handle: whether it was finished, and whether it still stands.
  const works = new Map<number, { finished: boolean; stands: boolean }>();
  // City-states by their side: who holds each.
  const states = Array.from({ length: world.stateCount }, (_, i) => firstStateSide(world) + i);
  const holders = new Map(states.map((s) => [s, s]));
  let firstTaken = -1;
  let firstTaker = -1;
  let taken = 0;
  let freed = 0;
  const limit = VICTORY.timeLimitTicks + TICKS_PER_MIN;
  while (world.tick < limit && matchWinner(world) < 0) {
    for (const ai of ais) {
      for (const cmd of ai.think(world)) {
        const label = commandLabel(world, ai.player, cmd);
        if (label) commands[label] = (commands[label] ?? 0) + 1;
        const sc = submitCommand(world, ai.player, cmd);
        recorder?.record(world.tick, sc);
      }
    }
    if (recorder && world.tick % 100 === 0) recorder.checkpoint(world);
    step(world);
    if (world.tick % TICK_RATE === 0) {
      for (const [s, before] of holders) {
        const now = world.cols.owner[stateCitySlot(world, s)] ?? s;
        if (now === before) continue;
        holders.set(s, now);
        if (now === s) freed++;
        else if (before === s) {
          taken++;
          if (firstTaken < 0) [firstTaken, firstTaker] = [world.tick / TICKS_PER_MIN, now];
        }
      }
      // Cities that changed hands since the last second, before the owners are noted again.
      for (const [s, before] of owners) {
        const now = world.cols.owner[s]!;
        if (now >= players && before < players) {
          independentCities++;
          owners.delete(s);
        } else if (now !== before && now < players && isCityCentre(world, s)) {
          captures++;
          if (firstCapture < 0) firstCapture = world.tick / TICKS_PER_MIN;
        }
      }
      for (const x of works.values()) x.stands = false;
      for (let s = 0; s < world.entities.highWater; s++) {
        if (isBuilding(world, s) && world.cols.kind[s] === GREAT_WORK_KIND) works.set(handleOf(world.entities, s), { finished: world.cols.holdTicks[s]! > 0, stands: true });
      }
      for (let p = 0; p < players; p++) {
        if (ageAt[p]!.length < world.sides.age[p]!) ageAt[p]!.push(world.tick / TICKS_PER_MIN);
        for (const s of citySlots(world, p)) {
          if (world.cols.revolt[s]! > 0) revoltCitySeconds++;
          owners.set(s, p);
        }
      }
    }
    if (world.tick % (5 * TICKS_PER_MIN) === 0) {
      earnedCurve.push(RESOURCES.map((_, r) => {
        let sum = 0;
        for (let p = 0; p < players; p++) sum += Math.floor(world.sides.earned[p * RESOURCE_COUNT + r]! / MILLI);
        return Math.floor(sum / players);
      }));
    }
  }
  const winner = matchWinner(world);
  const culture = RESOURCES.indexOf('culture');
  let cultureEarned = 0;
  let cultureCenters = 0;
  let policeStations = 0;
  for (let p = 0; p < players; p++) {
    cultureEarned += Math.floor(world.sides.earned[p * RESOURCE_COUNT + culture]! / MILLI);
    cultureCenters += countBuildings(world, p, buildingKindIndex('culture_center'));
    policeStations += countBuildings(world, p, buildingKindIndex('police_station'));
  }
  let temples = 0;
  let level = 0;
  let wonOver = 0;
  let caught = 0;
  for (let p = 0; p < players; p++) {
    temples += countBuildings(world, p, TEMPLE_KIND);
    level += bestTempleLevel(world, p);
    wonOver += world.sides.wonOver[p]!;
    caught += world.sides.lostSeq[p]!;
  }
  const replayOk = recorder ? verifyReplay(recorder.finish(world)).ok : null;
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  return {
    id: job.id, seed: job.seed, difficulties: job.difficulties, minutes: world.tick / TICKS_PER_MIN, winner, reason: winner >= 0 ? victoryReason(world, winner) : 'none',
    ageAt, revoltCitySeconds, independentCities, commands, cultureCenters, policeStations, cultureEarned, religion: { temples, level: level / players, wonOver, caught },
    greatWorks: { begun: works.size, finished: [...works.values()].filter((x) => x.finished).length, stopped: [...works.values()].filter((x) => x.finished && !x.stands).length },
    ...(states.length > 0 ? { cityStates: { count: states.length, freeAtEnd: states.filter((s) => isFreeState(world, s)).length, firstTaken, firstTaker, taken, freed, friends: states.reduce((n, s) => n + Array.from({ length: players }, (_, p) => stateTie(world, p, s)).filter((x) => x === 'friend').length, 0) } } : {}),
    citiesAtEnd: Array.from({ length: players }, (_, p) => citySlots(world, p).length), nations: Array.from({ length: players }, (_, p) => world.sides.nation[p]!),
    earned: Array.from({ length: players }, (_, p) => RESOURCES.reduce((sum, _r, r) => sum + Math.floor(world.sides.earned[p * RESOURCE_COUNT + r]! / MILLI), 0)), firstCapture, captures, earnedCurve, msPerTick: ms / world.tick, replayOk,
  };
}

/* ------------------------------ child process ----------------------------- */

if (process.argv.includes('--child')) {
  process.on('message', (job: Job) => {
    let result: MatchResult;
    try {
      result = playMatch(job);
    } catch (e) {
      result = failure(job, e instanceof Error ? (e.stack ?? e.message) : String(e));
    }
    process.send!(result);
  });
} else {
  void main();
}

function failure(job: Job, error: string): MatchResult {
  return {
    id: job.id, seed: job.seed, difficulties: job.difficulties, minutes: 0, winner: -1, reason: 'none', ageAt: [], revoltCitySeconds: 0, independentCities: 0, commands: {},
    cultureCenters: 0, policeStations: 0, cultureEarned: 0, citiesAtEnd: [], nations: [], earned: [], firstCapture: -1, captures: 0, earnedCurve: [], msPerTick: 0, replayOk: null, error,
  };
}

/* ------------------------------ parent process ---------------------------- */

function runAll(jobs: readonly Job[], parallel: number): Promise<MatchResult[]> {
  const results: MatchResult[] = [];
  let next = 0;
  return new Promise((resolve) => {
    let running = 0;
    const startWorker = (): void => {
      const child = fork(fileURLToPath(import.meta.url), ['--child'], { execArgv: process.execArgv });
      let current: Job | null = null;
      let timer: NodeJS.Timeout | null = null;
      const finish = (r: MatchResult): void => {
        if (timer) clearTimeout(timer);
        results.push(r);
        current = null;
        dispatch();
      };
      const dispatch = (): void => {
        const job = jobs[next];
        if (!job) {
          child.kill();
          return;
        }
        next++;
        current = job;
        timer = setTimeout(() => child.kill(), JOB_TIMEOUT_MS);
        child.send(job);
      };
      child.on('message', (r: MatchResult) => finish(r));
      child.on('exit', () => {
        if (timer) clearTimeout(timer);
        if (current) {
          results.push(failure(current, 'the match process died or timed out'));
          current = null;
          if (next < jobs.length) {
            running++;
            startWorker();
          }
        }
        running--;
        if (running === 0) resolve(results.sort((a, b) => a.id - b.id));
      });
      dispatch();
    };
    const n = Math.min(parallel, jobs.length);
    running = n;
    for (let i = 0; i < n; i++) startWorker();
  });
}

const avg = (v: readonly number[]): number => (v.length === 0 ? 0 : v.reduce((a, b) => a + b, 0) / v.length);
const fixed = (v: number, d = 1): string => v.toFixed(d);

function tally(list: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const s of list) counts.set(s, (counts.get(s) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k, n]) => `${k} ${n}`).join(', ');
}

/** Who sits where: all eight nations over each two matches of four, in an order that follows the pair's number, so each plays equally often. */
function nationSeats(match: number, players: number): number[] {
  const order = NATIONS.map((_, i) => i);
  let h = Math.imul(Math.floor((match * players) / NATIONS.length) + 1, 0x9e3779b1) >>> 0;
  for (let i = order.length - 1; i > 0; i--) {
    h = (Math.imul(h ^ (h >>> 15), 0x85ebca6b) + 0x6d2b79f5) >>> 0;
    const j = h % (i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return Array.from({ length: players }, (_, p) => order[(match * players + p) % NATIONS.length]!);
}

function reportNations(ok: readonly MatchResult[]): void {
  NATIONS.forEach((n, i) => {
    const sides = ok.flatMap((r) => r.nations.flatMap((x, p) => (x === i ? [{ won: r.winner === p, earned: r.earned[p]!, cities: r.citiesAtEnd[p]! }] : [])));
    if (sides.length === 0) return;
    const won = sides.filter((s) => s.won).length;
    console.log(`  ${n.id.padEnd(9)} won ${won} of ${sides.length} (${fixed((won * 100) / sides.length, 0)}%), gathered ${fixed(avg(sides.map((s) => s.earned)), 0)}, cities at the end ${fixed(avg(sides.map((s) => s.cities)))}`);
  });
}

function report(results: readonly MatchResult[], mirror: readonly [DifficultyId, DifficultyId] | null): boolean {
  const failed = results.filter((r) => r.error || r.winner < 0);
  const ok = results.filter((r) => !r.error && r.winner >= 0);
  const replays = results.filter((r) => r.replayOk !== null);
  const badReplays = replays.filter((r) => r.replayOk === false);
  console.log(`matches: ${results.length}  finished: ${ok.length}  crashed or unfinished: ${failed.length}`);
  console.log(`replays re-verified: ${replays.length}, mismatches: ${badReplays.length}`);
  console.log(`length: average ${fixed(avg(ok.map((r) => r.minutes)))} min, shortest ${fixed(Math.min(...ok.map((r) => r.minutes)))}, longest ${fixed(Math.max(...ok.map((r) => r.minutes)))}`);
  console.log(`wins by: ${tally(ok.map((r) => r.reason))}`);
  for (let a = 0; a < AGES.length - 1; a++) {
    const at = ok.flatMap((r) => r.ageAt.flatMap((x) => (x[a] === undefined ? [] : [x[a]!])));
    const sides = ok.flatMap((r) => r.ageAt).length;
    console.log(`  age ${a + 1}: entered at minute ${fixed(avg(at))} on average, by ${fixed((at.length * 100) / Math.max(1, sides), 0)}% of sides`);
  }
  console.log(`revolt: ${fixed(avg(ok.map((r) => r.revoltCitySeconds)) / 60)} city-minutes per match; matches with a revolt ${ok.filter((r) => r.revoltCitySeconds > 0).length}; cities gone independent ${ok.reduce((s, r) => s + r.independentCities, 0)}`);
  console.log(`culture: ${fixed(avg(ok.map((r) => r.cultureCenters)))} centers and ${fixed(avg(ok.map((r) => r.cultureEarned)), 0)} Culture per match`);
  console.log(`police: ${fixed(avg(ok.map((r) => r.policeStations)))} stations and ${fixed(avg(ok.map((r) => r.commands['upgradePolice'] ?? 0)))} upgrades per match`);
  const all = [...new Set(ok.flatMap((r) => Object.keys(r.commands)))].filter((k) => k !== 'upgradePolice').sort();
  const keys = all.filter((k) => !k.startsWith('siege:') && !k.startsWith('hero:') && !k.startsWith('faith:') && !k.startsWith('state:'));
  const siege = all.filter((k) => k.startsWith('siege:'));
  console.log(`diplomacy per match: ${keys.map((k) => `${k} ${fixed(avg(ok.map((r) => r.commands[k] ?? 0)))}`).join(', ')}`);
  console.log(`siege per match: ${siege.length === 0 ? 'none' : siege.map((k) => `${k.slice(6)} ${fixed(avg(ok.map((r) => r.commands[k] ?? 0)))}`).join(', ')}`);
  console.log(`heroes per match: ${fixed(avg(ok.map((r) => r.commands['hero:hall'] ?? 0)))} Halls, ${fixed(avg(ok.map((r) => r.commands['hero:trained'] ?? 0)))} heroes`);
  const rel = ok.flatMap((r) => (r.religion ? [r.religion] : []));
  const per = (k: string): string => fixed(avg(ok.map((r) => r.commands[k] ?? 0)));
  console.log(`religion per match: ${fixed(avg(rel.map((r) => r.temples)))} temples (best level ${fixed(avg(rel.map((r) => r.level)))}), clergy ${per('faith:clergy')}, missionaries ${per('faith:missionary')}, missions ${per('faith:intel')} (${fixed(avg(rel.map((r) => r.caught)))} caught), win-overs begun ${per('faith:winOver')} (${fixed(avg(rel.map((r) => r.wonOver)))} soldiers won)`);
  const great = ok.flatMap((r) => (r.greatWorks ? [r.greatWorks] : []));
  const sum = (of: (g: (typeof great)[number]) => number): number => great.reduce((n, g) => n + of(g), 0);
  console.log(`Great Works: ${sum((g) => g.begun)} begun, ${sum((g) => g.finished)} finished in ${great.filter((g) => g.finished > 0).length} matches, ${sum((g) => g.stopped)} of them brought down in time`);
  const cs = ok.flatMap((r) => (r.cityStates ? [{ ...r.cityStates, won: r.winner === r.cityStates.firstTaker }] : []));
  if (cs.length > 0) {
    const at = cs.map((x) => x.firstTaken).filter((m) => m >= 0).sort((x, y) => x - y);
    const all = cs.reduce((s, x) => s + x.count, 0);
    console.log(`city-states: ${fixed(all / cs.length)} per match, ${fixed((cs.reduce((s, x) => s + x.freeAtEnd, 0) * 100) / all, 0)}% free at the end; taken ${fixed(avg(cs.map((x) => x.taken)))} times per match, broken free ${fixed(avg(cs.map((x) => x.freed)))}`);
    console.log(`  first one taken at minute ${fixed(at[Math.floor(at.length / 2)] ?? 0)} (median of ${at.length}), earliest ${fixed(at[0] ?? 0)}; its taker won ${cs.filter((x) => x.firstTaker >= 0 && x.won).length} of ${at.length}; storms ${per('state:storm')}, gifts ${per('state:gift')} and ${fixed(avg(cs.map((x) => x.friends)))} friendships at the end`);
  }
  const firsts = ok.map((r) => r.firstCapture).filter((m) => m >= 0).sort((a, b) => a - b);
  const median = firsts.length === 0 ? 0 : firsts[Math.floor(firsts.length / 2)]!;
  console.log(`cities taken: ${fixed(avg(ok.map((r) => r.captures)))} per match; first one at minute ${fixed(median)} (median of ${firsts.length}), ${fixed(avg(firsts))} on average`);
  console.log(`average ms per tick: ${fixed(avg(ok.map((r) => r.msPerTick)), 3)}`);
  const maxCurve = Math.max(0, ...ok.map((r) => r.earnedCurve.length));
  for (let i = 0; i < maxCurve; i++) {
    const row = RESOURCES.map((res, x) => `${res} ${fixed(avg(ok.flatMap((r) => (r.earnedCurve[i] ? [r.earnedCurve[i]![x]!] : []))), 0)}`).join(', ');
    console.log(`  gathered per side by minute ${(i + 1) * 5}: ${row}`);
  }
  reportNations(ok);
  if (mirror) {
    const [a, b] = mirror;
    const wins = ok.filter((r) => r.difficulties[r.winner] === a).length;
    console.log(`${a} vs ${b}, mirrored: ${a} won ${wins} of ${ok.length} (${fixed((wins * 100) / Math.max(1, ok.length), 0)}%)`);
  }
  for (const f of failed.slice(0, 3)) console.log(`  failure, seed ${f.seed}: ${(f.error ?? 'no winner').split('\n')[0]}`);
  return failed.length === 0 && badReplays.length === 0;
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const n = intArg(argv, 'n', 8);
  const seed = intArg(argv, 'seed', 1);
  const parallel = intArg(argv, 'jobs', Math.max(1, availableParallelism() - 1));
  const levels = strArg(argv, 'levels', 'hard,normal').split(',');
  const [a, b] = levels as [DifficultyId, DifficultyId];
  if (levels.length !== 2 || !DIFFICULTIES[a] || !DIFFICULTIES[b]) throw new Error('--levels needs two difficulties, such as expert,hard');
  const mirror: readonly [DifficultyId, DifficultyId] | null = argv.includes('--mirror') ? [a, b] : null;
  const map = strArg(argv, 'map', '') || undefined;
  const players = Math.min(4, Math.max(2, intArg(argv, 'players', 4)));
  const noSiege = argv.includes('--no-siege');
  const nations = argv.includes('--nations');
  const victory = strArg(argv, 'victory', '');
  const level = strArg(argv, 'level', 'normal') as DifficultyId;
  if (!DIFFICULTIES[level]) throw new Error('--level needs a difficulty, such as hard');
  const cityStates = intArg(argv, 'citystates', 0);
  const setup = { ...(map ? { map } : {}), ...(cityStates > 0 ? { cityStates } : {}), ...(victory ? { victories: victory.split(',') } : {}) };
  const jobs: Job[] = [];
  for (let i = 0; i < n; i++) {
    const verify = i % 10 === 0;
    if (mirror) {
      jobs.push({ id: jobs.length, seed: seed + i, difficulties: [a, b], verify, ...setup });
      jobs.push({ id: jobs.length, seed: seed + i, difficulties: [b, a], verify: false, ...setup });
    } else jobs.push({ id: jobs.length, seed: seed + i, difficulties: Array.from({ length: players }, () => level), verify, ...setup, ...(noSiege ? { noSiege } : {}), ...(nations ? { nations: nationSeats(i, players) } : {}) });
  }
  const started = Date.now();
  const results = await runAll(jobs, parallel);
  const out = new URL('../out/', import.meta.url);
  mkdirSync(out, { recursive: true });
  writeFileSync(new URL(mirror ? 'ai-matches-mirror.json' : noSiege ? 'ai-matches-no-siege.json' : nations ? 'ai-matches-nations.json' : 'ai-matches.json', out), `${JSON.stringify(results, null, 1)}\n`);
  const allGood = report(results, mirror);
  console.log(`done in ${fixed((Date.now() - started) / 60000)} min on ${parallel} processes; details in tools/out/`);
  if (!allGood) process.exitCode = 1;
}
