/**
 * Match creation, replay recording and replay verification.
 *
 * A replay re-issues every command on the tick it was originally issued,
 * so the pending-command queue (which is hashed) matches the live run at
 * every checkpoint.
 */
import { AGES, BUILDING_KINDS, BUILDING_UPGRADES, CITY_STATE, CITY_STATES, CITY_STATE_SITES, CITY_WORKS, COMBAT, DIFFICULTIES, DIPLOMACY, ECONOMY, FORMATIONS, FORMATION_CLASS_ORDER, GREAT_WORKS, HERO, MAP_GEN, MAP_SIZE_BY_PLAYERS, MAP_TYPES, MOVEMENT, NATIONS, POLICE, REVOLT, SEA_TRADE, STABILITY, START_LAYOUTS, START_NEIGHBOURS, TECHS, TILE_TYPES, UNIT_KINDS, UNIT_UPGRADES, VICTORY, cityStatesPerPlayer, mapGenFor, mapType } from '@truce-or-war/content';
import {
  REPLAY_VERSION, type MatchSetup, type Replay, type ReplayCheckpoint, type ReplayCommand, type ScheduledCommand,
} from '@truce-or-war/protocol';
import { scheduleCommand } from './commands.js';
import { setupArmyScenario, setupBases, setupCityStatesScenario, setupEndingScenario, setupHarborScenario, setupGreatWorkScenario, setupHeroesScenario, setupMarchScenario, setupDiscoveryScenario, setupNationsScenario, setupReligionScenario, setupSiegeScenario, setupTutorial, setupUnrestScenario, setupWatchScenario, setupWorksScenario, spawnStartingUnits } from './scenario.js';
import { hashState } from './state.js';
import { step } from './step.js';
import { createWorld, type World } from './world.js';
import { formTeams } from './systems/diplomacy.js';
import { foundCityStates } from './systems/city-states.js';

/**
 * Creates the standard match world: generated map of the chosen type, a capital and starting
 * units per side, plus `unitsPerSide` extra mixed units (stress tests; 0 in
 * normal games). `sides` lists every starting unit per side.
 */
export function createMatch(setup: MatchSetup): { world: World; sides: number[][] } {
  // The land and its size follow the map type and the side count (decision 0068).
  const gen = mapGenFor(setup.map, setup.playerCount);
  // City-states (decision 0093): as many per player as asked for and as the land can hold.
  const perPlayer = cityStatesPerPlayer(setup.map, setup.scenario === 'citystates' ? Math.max(1, setup.cityStates ?? 1) : setup.cityStates);
  const world = createWorld({ seed: setup.seed, map: { width: gen.width, height: gen.height }, playerCount: setup.playerCount, mapGen: gen, cityStates: { perPlayer, second: mapType(setup.map).cityStates.second }, ...(setup.teams ? { teams: setup.teams } : {}), ...(setup.victories ? { victories: setup.victories } : {}) });
  formTeams(world);
  matchNations(setup).forEach((n, p) => (world.sides.nation[p] = n));
  setup.difficulties?.forEach((d, p) => (world.sides.incomeMilli[p] = DIFFICULTIES[d].incomeMilli));
  const bases = setupBases(world);
  foundCityStates(world, setup.seed);
  const extra = setup.unitsPerSide > 0 ? spawnStartingUnits(world, setup.unitsPerSide) : bases.map(() => []);
  if (setup.scenario === 'unrest') setupUnrestScenario(world);
  if (setup.scenario === 'tutorial') setupTutorial(world);
  if (setup.scenario === 'watch') setupWatchScenario(world);
  if (setup.scenario === 'harbor') setupHarborScenario(world);
  if (setup.scenario === 'siege') setupSiegeScenario(world);
  if (setup.scenario === 'works') setupWorksScenario(world);
  if (setup.scenario === 'heroes') setupHeroesScenario(world);
  if (setup.scenario === 'nations') setupNationsScenario(world);
  if (setup.scenario === 'religion') setupReligionScenario(world);
  if (setup.scenario === 'army') setupArmyScenario(world);
  if (setup.scenario === 'march') setupMarchScenario(world);
  if (setup.scenario === 'discovery') setupDiscoveryScenario(world);
  if (setup.scenario === 'greatwork') setupGreatWorkScenario(world);
  if (setup.scenario === 'citystates') setupCityStatesScenario(world);
  if (setup.scenario === 'victory') setupEndingScenario(world, 0, 1);
  if (setup.scenario === 'defeat') setupEndingScenario(world, 1, 0);
  return { world, sides: bases.map((b, p) => [...b, ...extra[p]!]) };
}

/** Nation per side: as chosen on the menu where given, side 0 else as `playerNation`, the rest derived from the seed. */
export function matchNations(setup: MatchSetup): number[] {
  return Array.from({ length: setup.playerCount }, (_, p) => {
    const chosen = setup.nations?.[p];
    if (chosen !== undefined && Number.isInteger(chosen) && chosen >= 0 && chosen < NATIONS.length) return chosen;
    if (p === 0) return Math.min(Math.max(setup.playerNation ?? 0, 0), NATIONS.length - 1);
    // Integer mix of seed and side (no RNG stream, so the map is unaffected).
    let h = Math.imul((setup.seed >>> 0) ^ Math.imul(p + 1, 0x9e3779b1), 0x85ebca6b);
    h ^= h >>> 13;
    return (h >>> 0) % NATIONS.length;
  });
}

/** FNV-1a fingerprint of the content tables that affect simulation. */
export function contentFingerprint(): string {
  const text = JSON.stringify([MAP_GEN, MAP_TYPES, MAP_SIZE_BY_PLAYERS, START_LAYOUTS, MOVEMENT, TILE_TYPES, UNIT_KINDS, BUILDING_KINDS, ECONOMY, AGES, TECHS, NATIONS, COMBAT, STABILITY, REVOLT, POLICE, DIPLOMACY, DIFFICULTIES, FORMATIONS, FORMATION_CLASS_ORDER, UNIT_UPGRADES, BUILDING_UPGRADES, SEA_TRADE, CITY_WORKS, HERO, VICTORY, GREAT_WORKS, CITY_STATES, CITY_STATE, CITY_STATE_SITES, START_NEIGHBOURS]);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}

export class ReplayRecorder {
  private readonly commands: ReplayCommand[] = [];
  private readonly checkpoints: ReplayCheckpoint[] = [];

  /** `earlier` continues the log of a saved match. */
  constructor(
    private readonly setup: MatchSetup,
    earlier?: { readonly commands: readonly ReplayCommand[]; readonly checkpoints: readonly ReplayCheckpoint[] },
  ) {
    if (earlier) {
      this.commands.push(...earlier.commands);
      this.checkpoints.push(...earlier.checkpoints);
    }
  }

  /** The log so far, for a saved game. */
  log(): { commands: ReplayCommand[]; checkpoints: ReplayCheckpoint[] } {
    return { commands: [...this.commands], checkpoints: [...this.checkpoints] };
  }

  /** Records a command returned by submitCommand(), issued on tick `issued`. */
  record(issued: number, sc: ScheduledCommand): void {
    this.commands.push({ issued, tick: sc.tick, player: sc.player, seq: sc.seq, command: sc.command });
  }

  checkpoint(w: World): void {
    this.checkpoints.push({ tick: w.tick, hash: hashState(w) });
  }

  finish(w: World): Replay {
    return {
      version: REPLAY_VERSION,
      content: contentFingerprint(),
      setup: this.setup,
      ticks: w.tick,
      commands: [...this.commands],
      checkpoints: [...this.checkpoints],
      finalHash: hashState(w),
    };
  }
}

export interface ReplayResult {
  readonly finalHash: string;
  readonly checkpoints: readonly ReplayCheckpoint[];
}

/**
 * Re-simulates a replay. Checkpoint hashes are taken at the same ticks as the
 * recorded ones. `beforeStep` runs before each tick (used by tests to snapshot
 * and restore mid-replay); it may return a replacement world.
 */
export function runReplay(replay: Replay, beforeStep?: (w: World) => World | void): ReplayResult {
  if (replay.version !== REPLAY_VERSION) throw new Error(`replay: unsupported version ${replay.version}`);
  let w = createMatch(replay.setup).world;
  const wanted = new Set(replay.checkpoints.map((c) => c.tick));
  const checkpoints: ReplayCheckpoint[] = [];
  let next = 0;
  const cmds = [...replay.commands].sort((a, b) => a.issued - b.issued || a.player - b.player || a.seq - b.seq);
  while (w.tick < replay.ticks) {
    while (next < cmds.length && cmds[next]!.issued <= w.tick) {
      const c = cmds[next++]!;
      scheduleCommand(w, { tick: c.tick, player: c.player, seq: c.seq, command: c.command });
    }
    if (wanted.has(w.tick)) checkpoints.push({ tick: w.tick, hash: hashState(w) });
    w = beforeStep?.(w) ?? w;
    step(w);
  }
  // Commands issued on the final tick are pending in the recorded final state too.
  while (next < cmds.length && cmds[next]!.issued <= w.tick) {
    const c = cmds[next++]!;
    scheduleCommand(w, { tick: c.tick, player: c.player, seq: c.seq, command: c.command });
  }
  if (wanted.has(w.tick)) checkpoints.push({ tick: w.tick, hash: hashState(w) });
  return { finalHash: hashState(w), checkpoints };
}

export interface ReplayVerification {
  readonly ok: boolean;
  readonly contentMatches: boolean;
  /** First checkpoint whose hash differs, if any. */
  readonly firstMismatch: ReplayCheckpoint | null;
  readonly finalHash: string;
}

export function verifyReplay(replay: Replay): ReplayVerification {
  const r = runReplay(replay);
  const byTick = new Map(r.checkpoints.map((c) => [c.tick, c.hash]));
  const firstMismatch = replay.checkpoints.find((c) => byTick.get(c.tick) !== c.hash) ?? null;
  const contentMatches = replay.content === contentFingerprint();
  return { ok: firstMismatch === null && r.finalHash === replay.finalHash, contentMatches, firstMismatch, finalHash: r.finalHash };
}
