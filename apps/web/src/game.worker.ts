/**
 * Game Worker: owns the simulation World, ticks it at a fixed 20 Hz, applies
 * the human's commands and posts transferable render snapshots and fog.
 * Wall-clock timing lives here, never in sim.
 */
import { FOG_INTERVAL_TICKS, validateContent } from '@truce-or-war/content';
import { ENT_STRIDE, TICK_MS, type MainToWorker, type MatchSetup, type SaveGame, type WorkerToMain } from '@truce-or-war/protocol';
import { DEFAULT_AI, createOpponents, createSave, loadSave, type AiPlayer } from '@truce-or-war/ai';
import {
  ReplayRecorder, buildDigest, checkPlacement, createMatch, fogBytes, step, submitCommand, writeRenderSnapshot, type World,
} from '@truce-or-war/sim';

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
let autosave = true;
let inspected = 0;
let territorySum = -1;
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
  const count = writeRenderSnapshot(w, reveal ? -1 : HUMAN, ents);
  scope.postMessage({ type: 'snapshot', tick: w.tick, tickMs, count, ents }, [ents.buffer]);
}

function postFog(w: World): void {
  const fog = takeFog(w);
  if (reveal) fog.fill(2);
  else fogBytes(w, HUMAN, fog);
  scope.postMessage({ type: 'fog', tick: w.tick, fog }, [fog.buffer]);
}

function territoryChecksum(w: World): number {
  let h = 0x811c9dc5;
  for (const b of w.territory) h = Math.imul(h ^ b, 0x01000193);
  return h >>> 0;
}

function postTerritory(w: World): void {
  const sum = territoryChecksum(w);
  if (sum === territorySum) return;
  territorySum = sum;
  // Borders of other sides are drawn under fog on the main thread, so no filtering is needed here.
  const owners = w.territory.slice();
  scope.postMessage({ type: 'territory', owners }, [owners.buffer]);
}

function postSave(auto: boolean): void {
  if (!world || !recorder || !matchSetup) return;
  const save = createSave(world, opponents, recorder, matchSetup);
  scope.postMessage({ type: 'saveData', auto, save }, [save.snapshot.buffer as ArrayBuffer]);
}

function postInit(w: World, setup: MatchSetup): void {
  const tiles = w.terrain.tiles.slice();
  scope.postMessage(
    { type: 'init', map: w.map, tiles, starts: w.terrain.starts, playerCount: w.playerCount, humanPlayer: HUMAN, seed: setup.seed, capacity: w.entities.capacity },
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

function resumeSave(save: SaveGame, revealMap: boolean): void {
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
  postInit(r.world, r.setup);
  postAll(r.world);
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
      };
      const w = createMatch(setup).world;
      const options = msg.warMinute === undefined ? DEFAULT_AI : { ...DEFAULT_AI, warAtTick: msg.warMinute * 60 * 20 };
      opponents = msg.opponents ? createOpponents(Array.from({ length: players - 1 }, (_, i) => i + 1).filter((p) => p !== HUMAN), players, options, msg.difficulty ?? 'normal', setup.teams) : [];
      recorder = new ReplayRecorder(setup);
      matchSetup = setup;
      autosave = msg.autosave;
      world = w;
      postInit(w, setup);
      // First tick computes fog, so the opening snapshot already respects it.
      recorder.checkpoint(w);
      step(w);
      postAll(w);
      break;
    }
    case 'load':
      resumeSave(msg.save, msg.revealMap);
      break;
    case 'requestSave':
      postSave(false);
      break;
    case 'command':
      if (world) recorder?.record(world.tick, submitCommand(world, HUMAN, msg.command));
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
      paused = msg.paused;
      break;
  }
};
