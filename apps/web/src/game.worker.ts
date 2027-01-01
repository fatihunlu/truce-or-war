/**
 * Game Worker: owns the simulation World, ticks it at a fixed 20 Hz, applies
 * the human's commands and posts transferable render snapshots and fog.
 * Wall-clock timing lives here, never in sim.
 */
import { FOG_INTERVAL_TICKS, validateContent } from '@truce-or-war/content';
import { ENT_STRIDE, TICK_MS, type MainToWorker, type MatchSetup, type ResumeView, type SaveGame, type WorkerToMain } from '@truce-or-war/protocol';
import { DEFAULT_AI, createOpponents, createSave, loadSave, type AiPlayer } from '@truce-or-war/ai';
import {
  ReplayRecorder, buildDigest, checkPlacement, createMatch, firstStateSide, fogBytes, matchWinner, step, submitCommand, writeRenderSnapshot, type World,
} from '@truce-or-war/sim';
import { deleteResume, writeResume } from './saves.js';
import { revealOrder } from './reveal-orders.js';
import { Sight, seeTiles } from './sight.js';

interface WorkerScope {
  postMessage(message: WorkerToMain, transfer?: Transferable[]): void;
  onmessage: ((e: MessageEvent<MainToWorker>) => void) | null;
}
const scope = self as unknown as WorkerScope;

validateContent();

const DEFAULT_PLAYERS = 4;
const HUMAN = 0;
const MAX_CATCH_UP_STEPS = 4;
/** Replay checkpoint interval: a state hash every 5 seconds of game time. */
const CHECKPOINT_TICKS = 100;
/** HUD digest every 5 ticks (4 Hz); territory change check every 10 ticks. */
const DIGEST_TICKS = 5;
const TERRITORY_TICKS = 10;
/** An autosave every two minutes of game time. */
const AUTOSAVE_TICKS = 2400;

let world: World | null = null;
let opponents: AiPlayer[] = [];
let recorder: ReplayRecorder | null = null;
let matchSetup: MatchSetup | null = null;
/** What the human player last saw under fog (decision 0047); null in reveal mode. */
let sight: Sight | null = null;
let autosave = true;
/** Wall-clock time between resume saves (decision 0043): at most this much play is lost to a reload. */
const RESUME_MS = 10_000;
/** The match's resume save id; null when the match keeps none (tests, benchmarks) or has ended. */
let resumeId: string | null = null;
let resumeView: ResumeView | null = null;
let resumeAt = 0;
/** Tick of the last stored resume save, so a paused match is not stored again and again. */
let resumeTick = -1;
/** A resume save is waiting in the queue; it takes its snapshot when it runs. */
let resumeQueued = false;
/** IndexedDB work for the resume save runs in order, so a late write never follows the delete at the match's end. */
let resumeQueue: Promise<void> = Promise.resolve();
let inspected = 0;
let territorySum = -1;
/** Tile bytes as the player knows them: forest cleared out of sight stands until it is seen (decision 0070). */
let knownTiles: Uint8Array | null = null;
let reveal = false;
let paused = false;
let nextTickAt = 0;
const entPool: Int32Array[] = [];
const fogPool: Uint8Array[] = [];

function takeEnts(w: World): Int32Array {
  const size = w.entities.capacity * ENT_STRIDE;
  const b = entPool.pop();
  return b && b.length === size ? b : new Int32Array(size);
}

function takeFog(w: World): Uint8Array {
  const size = w.map.width * w.map.height;
  const b = fogPool.pop();
  return b && b.length === size ? b : new Uint8Array(size);
}

function postSnapshot(w: World, tickMs: number): void {
  const ents = takeEnts(w);
  // Viewer -1 sees everything (reveal mode).
  let count = writeRenderSnapshot(w, reveal ? -1 : HUMAN, ents);
  if (sight) count = sight.applyToSnapshot(ents, count);
  scope.postMessage({ type: 'snapshot', tick: w.tick, tickMs, count, ents }, [ents.buffer]);
}

function postFog(w: World): void {
  const fog = takeFog(w);
  if (reveal) fog.fill(2);
  else fogBytes(w, HUMAN, fog);
  postTiles(w, fog);
  sight?.updateTiles(fog, w.territory);
  scope.postMessage({ type: 'fog', tick: w.tick, fog }, [fog.buffer]);
  // What the player knows of the borders changes with what they see.
  if (sight) postTerritory(w);
}

/** Sends the land as the player knows it when a tile in sight has changed (a city's clearing). */
function postTiles(w: World, fog: Uint8Array): void {
  if (!knownTiles || !seeTiles(knownTiles, w.terrain.tiles, fog)) return;
  const copy = knownTiles.slice();
  scope.postMessage({ type: 'tiles', tiles: copy }, [copy.buffer]);
}

function territoryChecksum(owners: Uint8Array): number {
  let h = 0x811c9dc5;
  for (const b of owners) h = Math.imul(h ^ b, 0x01000193);
  return h >>> 0;
}

/** Borders as the player knows them: other sides' land only where it was seen, as it was last seen. */
function postTerritory(w: World): void {
  const owners = sight ? sight.knownTerritory(w.territory, new Uint8Array(w.territory.length)) : w.territory.slice();
  const sum = territoryChecksum(owners);
  if (sum === territorySum) return;
  territorySum = sum;
  scope.postMessage({ type: 'territory', owners }, [owners.buffer]);
}

/** A save of the match now, with the player's fog memory. */
function saveNow(w: World, ais: readonly AiPlayer[], rec: ReplayRecorder, setup: MatchSetup): SaveGame {
  const save = createSave(w, ais, rec, setup);
  return sight ? { ...save, sight: sight.save() } : save;
}

function postSave(auto: boolean): void {
  if (!world || !recorder || !matchSetup) return;
  const save = saveNow(world, opponents, recorder, matchSetup);
  scope.postMessage({ type: 'saveData', auto, save }, [save.snapshot.buffer as ArrayBuffer]);
}

function queueResume(op: () => Promise<void>): void {
  resumeQueue = resumeQueue.then(op).catch((err: unknown) => console.warn('resume', err));
}

/** Queues a resume save of the match; `force` stores one even if the tick has not moved (a new view, or the page is closing). */
function storeResume(force: boolean): void {
  if (!resumeId || resumeQueued || (!force && world?.tick === resumeTick)) return;
  resumeQueued = true;
  resumeAt = performance.now() + RESUME_MS;
  queueResume(async () => {
    resumeQueued = false;
    const w = world;
    const id = resumeId;
    if (!w || !id || !recorder || !matchSetup) return;
    // Taken between ticks, like every save (decision 0034).
    const save = saveNow(w, opponents, recorder, matchSetup);
    const tick = w.tick;
    const entry = { id, savedAt: Date.now(), tick, nation: matchSetup.playerNation ?? 0, tutorial: matchSetup.scenario === 'tutorial', view: resumeView };
    await writeResume(entry, save);
    resumeTick = tick;
    scope.postMessage({ type: 'resumeSaved', tick });
  });
}

/** A finished match has nothing to resume: a reload goes back to the menu. */
function endResume(): void {
  const id = resumeId;
  if (!id) return;
  resumeId = null;
  queueResume(() => deleteResume(id));
}

function postInit(w: World, setup: MatchSetup): void {
  const tiles = w.terrain.tiles.slice();
  knownTiles = w.terrain.tiles.slice();
  scope.postMessage(
    { type: 'init', map: w.map, tiles, starts: w.terrain.starts, playerCount: w.playerCount, humanPlayer: HUMAN, seed: setup.seed, capacity: w.entities.capacity, ...(setup.map ? { mapType: setup.map } : {}), cityStates: Array.from({ length: w.stateCount }, (_, i) => w.sides.cityState[firstStateSide(w) + i]! - 1) },
    [tiles.buffer],
  );
}

function postAll(w: World): void {
  postSnapshot(w, 0);
  postFog(w);
  postTerritory(w);
  scope.postMessage(buildDigest(w, HUMAN, inspected));
  nextTickAt = performance.now() + TICK_MS;
  loop();
}

function resumeSave(save: SaveGame, revealMap: boolean, id: string | undefined, view: ResumeView | undefined): void {
  const r = loadSave(save);
  if (!r.ok) {
    scope.postMessage({ type: 'loadFailed', code: r.code });
    return;
  }
  reveal = revealMap;
  world = r.world;
  opponents = r.ais;
  recorder = r.recorder;
  matchSetup = r.setup;
  resumeId = id ?? null;
  resumeView = view ?? null;
  sight = revealMap ? null : new Sight(r.world.map.width, r.world.map.height, HUMAN);
  sight?.load(save.sight);
  territorySum = -1;
  postInit(r.world, r.setup);
  postAll(r.world);
  storeResume(true);
}

function loop(): void {
  const w = world;
  if (!w) return;
  const now = performance.now();
  if (paused) {
    nextTickAt = now + TICK_MS;
  } else {
    let steps = 0;
    while (now >= nextTickAt && steps < MAX_CATCH_UP_STEPS) {
      // Opponents issue their commands for this tick like a player would; the replay records them.
      for (const ai of opponents) for (const cmd of ai.think(w)) recorder?.record(w.tick, submitCommand(w, ai.player, cmd));
      // Checkpoints are taken just before a step, after that tick's commands arrived.
      if (w.tick % CHECKPOINT_TICKS === 0) recorder?.checkpoint(w);
      const t0 = performance.now();
      step(w);
      const tickMs = performance.now() - t0;
      postSnapshot(w, tickMs);
      // Fog is recomputed on ticks divisible by the interval; w.tick is now one past it.
      if ((w.tick - 1) % FOG_INTERVAL_TICKS === 0) postFog(w);
      if (w.tick % DIGEST_TICKS === 0) scope.postMessage(buildDigest(w, HUMAN, inspected));
      if (w.tick % TERRITORY_TICKS === 0) postTerritory(w);
      if (autosave && w.tick % AUTOSAVE_TICKS === 0) postSave(true);
      nextTickAt += TICK_MS;
      steps++;
    }
    if (resumeId && matchWinner(w) >= 0) endResume();
    else if (resumeId && now >= resumeAt) storeResume(false);
    // Drop backlog after a long stall (tab in background) instead of fast-forwarding.
    if (now - nextTickAt > 250) nextTickAt = now + TICK_MS;
  }
  setTimeout(loop, Math.max(0, nextTickAt - performance.now()));
}

scope.onmessage = (e) => {
  const msg = e.data;
  switch (msg.type) {
    case 'start': {
      reveal = msg.revealMap;
      const players = Math.min(DEFAULT_PLAYERS, Math.max(2, msg.players ?? DEFAULT_PLAYERS));
      const setup = {
        seed: msg.seed, playerCount: players, unitsPerSide: msg.unitsPerSide, playerNation: msg.nation,
        ...(msg.scenario ? { scenario: msg.scenario } : {}),
        ...(msg.difficulty ? { difficulties: Array.from({ length: players }, (_, p) => (p === HUMAN ? 'normal' as const : msg.difficulty!)) } : {}),
        ...(msg.teams && msg.teams.length === players ? { teams: msg.teams } : {}),
        ...(msg.nations ? { nations: msg.nations.slice(0, players) } : {}),
        ...(msg.map ? { map: msg.map } : {}),
        ...(msg.victories ? { victories: msg.victories } : {}),
        ...(msg.cityStates ? { cityStates: msg.cityStates } : {}),
      };
      const w = createMatch(setup).world;
      const options = msg.warMinute === undefined ? DEFAULT_AI : { ...DEFAULT_AI, warAtTick: msg.warMinute * 60 * 20 };
      opponents = msg.opponents ? createOpponents(Array.from({ length: players - 1 }, (_, i) => i + 1).filter((p) => p !== HUMAN), players, options, msg.difficulty ?? 'normal', setup.teams) : [];
      recorder = new ReplayRecorder(setup);
      matchSetup = setup;
      autosave = msg.autosave;
      resumeId = msg.resumeId ?? null;
      sight = msg.revealMap ? null : new Sight(w.map.width, w.map.height, HUMAN);
      world = w;
      postInit(w, setup);
      // First tick computes fog, so the opening snapshot already respects it.
      recorder.checkpoint(w);
      step(w);
      postAll(w);
      storeResume(true);
      break;
    }
    case 'load':
      resumeSave(msg.save, msg.revealMap, msg.resumeId, msg.view);
      break;
    case 'requestSave':
      postSave(false);
      break;
    case 'command':
      if (world) recorder?.record(world.tick, submitCommand(world, HUMAN, reveal ? revealOrder(world, HUMAN, msg.command) : msg.command));
      break;
    case 'inspect':
      inspected = msg.handle;
      if (world) scope.postMessage(buildDigest(world, HUMAN, inspected));
      break;
    case 'queryPlacement':
      if (world) scope.postMessage({ type: 'placement', id: msg.id, code: checkPlacement(world, HUMAN, msg.building, msg.tileX, msg.tileY).code });
      break;
    case 'requestReplay':
      if (world && recorder) scope.postMessage({ type: 'replay', replay: recorder.finish(world) });
      break;
    case 'returnBuffer':
      if (msg.ents) entPool.push(msg.ents);
      if (msg.fog) fogPool.push(msg.fog);
      break;
    case 'pause':
      // Store the moment of pausing; nothing changes after it until play goes on.
      if (msg.paused && !paused) storeResume(false);
      paused = msg.paused;
      break;
    case 'resumeView':
      resumeView = msg.view;
      if (msg.flush) storeResume(true);
      break;
  }
};
