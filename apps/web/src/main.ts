/**
 * App composition: starts the game Worker, the renderer and the UI overlay.
 *
 * URL flags:
 *   ?webgl2        force the WebGL2 backend
 *   ?bench[=60]    run a benchmark for N seconds (default 60) and produce JSON; implies ?reveal
 *   ?units=125     extra stress-test units per side (default 0; ?bench uses 125)
 *   ?seed=1        match seed
 *   ?reveal        debug: no fog, show every unit
 */
import { NATIONS } from '@truce-or-war/content';
import { TICK_MS, type Command, type InitMessage, type MainToWorker, type SaveGame, type WorkerToMain } from '@truce-or-war/protocol';
import { createGameView, type Snapshot } from '@truce-or-war/render';
import { Minimap, debugActions, debugStore, gameStore, hudActions, initSettings, mountMenu, mountUi, type BenchResult } from '@truce-or-war/ui';
import { AUTOSAVE_ID, deleteSave, listSaves, readSave, writeSave } from './saves.js';
import { BenchRecorder } from './bench.js';
import { InputController } from './input.js';
import './main.css';

declare global {
  interface Window {
    /** Set when a benchmark run finishes; read by automation. */
    __towBench?: BenchResult;
  }
}

const params = new URLSearchParams(location.search);
const benchS = params.has('bench') ? Number(params.get('bench')) || 60 : 0;
const flags = {
  forceWebGL: params.has('webgl2'),
  benchS,
  // Extra mixed units per side for stress tests; normal games start with bases only.
  unitsPerSide: Math.min(1000, Math.max(0, Number(params.get('units')) || (benchS > 0 ? 125 : 0))),
  seed: Number(params.get('seed')) || 1,
  reveal: params.has('reveal') || benchS > 0,
  // Scripted opponents run unless benchmarking or turned off with ?noai.
  opponents: !params.has('noai') && benchS === 0,
  nation: Math.max(0, NATIONS.findIndex((n) => n.id === params.get('nation'))),
  warMinute: params.has('war') ? Math.max(0, Number(params.get('war')) || 0) : undefined,
  scenario: params.get('scenario') === 'unrest' ? ('unrest' as const) : undefined,
  difficulty: (['easy', 'normal', 'hard'] as const).find((d) => d === params.get('difficulty')),
};

/** Started from the menu; other URLs are tests, benchmarks and links with flags. */
const fromMenu = params.has('play');
/** With no game flags at all, the page is the main menu. */
const isMenu = [...params.keys()].every((k) => k === 'saveError');

const STATS_INTERVAL_MS = 250;
const MINIMAP_INTERVAL_MS = 200;
const BENCH_WARMUP_S = 3;

function refreshSaves(): void {
  listSaves().then((saves) => gameStore.setState({ saves }), () => gameStore.setState({ saveNotice: 'save.failed' }));
}

/** Save-list actions, shared by the main menu and the in-game menu. */
function wireSaves(): void {
  hudActions.refreshSaves = refreshSaves;
  hudActions.loadGame = (id) => location.assign(`${location.pathname}?load=${encodeURIComponent(id)}`);
  hudActions.deleteSave = (id) => void deleteSave(id).then(refreshSaves);
}

function showMenu(uiRoot: HTMLElement): void {
  document.getElementById('scene')!.style.display = 'none';
  const error = params.get('saveError');
  if (error && SAVE_ERRORS.includes(error)) gameStore.setState({ saveNotice: error });
  wireSaves();
  hudActions.startGame = (nation, difficulty) => {
    const seed = Math.floor(Math.random() * 1_000_000_000) + 1;
    location.assign(`${location.pathname}?play&nation=${encodeURIComponent(nation)}&difficulty=${encodeURIComponent(difficulty)}&seed=${seed}`);
  };
  mountMenu(uiRoot);
}

function returnToMenu(code: string): void {
  location.replace(`${location.pathname}?saveError=${encodeURIComponent(code)}`);
}

const SAVE_ERRORS = ['save.version', 'save.content', 'save.corrupt', 'save.missing'];

async function start(): Promise<void> {
  const canvas = document.getElementById('scene') as HTMLCanvasElement;
  const uiRoot = document.getElementById('ui')!;
  initSettings({ showStats: import.meta.env.DEV });
  if (isMenu) {
    showMenu(uiRoot);
    return;
  }
  gameStore.setState({ forceStats: !fromMenu });
  mountUi(uiRoot);

  const worker = new Worker(new URL('./game.worker.ts', import.meta.url), { type: 'module' });
  const send = (msg: MainToWorker, transfer: Transferable[] = []): void => worker.postMessage(msg, transfer);

  let init: InitMessage | null = null;
  let storeSave: ((auto: boolean, save: SaveGame) => void) | null = null;
  let prev: Snapshot | null = null;
  let cur: Snapshot | null = null;
  let pendingFog: Uint8Array | null = null;
  let lastFog: Uint8Array | null = null;
  let pendingTerritory: Uint8Array | null = null;
  let curAt = 0;
  // Set by the build-placement controller; a holder object so callbacks see later assignments.
  const placement: { listener: ((id: number, code: string) => void) | null } = { listener: null };
  let tick = 0;
  let tickMsSum = 0;
  let tickCount = 0;
  const bench = flags.benchS > 0 ? new BenchRecorder(flags.benchS, BENCH_WARMUP_S) : null;

  const ready = new Promise<void>((resolve) => {
    worker.onmessage = (e: MessageEvent<WorkerToMain>) => {
      const msg = e.data;
      switch (msg.type) {
        case 'init':
          init = msg;
          return;
        case 'saveData':
          storeSave?.(msg.auto, msg.save);
          return;
        case 'loadFailed':
          returnToMenu(msg.code);
          return;
        case 'replay': {
          const blob = new Blob([JSON.stringify(msg.replay)], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `replay-seed${msg.replay.setup.seed}-t${msg.replay.ticks}.json`;
          a.click();
          URL.revokeObjectURL(a.href);
          return;
        }
        case 'territory':
          pendingTerritory = msg.owners;
          return;
        case 'digest':
          gameStore.setState({ economy: msg });
          return;
        case 'placement':
          placement.listener?.(msg.id, msg.code);
          return;
        case 'fog':
          if (pendingFog) send({ type: 'returnBuffer', fog: pendingFog }, [pendingFog.buffer]);
          pendingFog = msg.fog;
          return;
        case 'snapshot': {
          if (prev && prev !== cur) send({ type: 'returnBuffer', ents: prev.ents }, [prev.ents.buffer]);
          const snap: Snapshot = { ents: msg.ents, count: msg.count };
          prev = cur ?? snap;
          cur = snap;
          curAt = performance.now();
          tick = msg.tick;
          if (msg.tick > 1) {
            tickMsSum += msg.tickMs;
            tickCount++;
            bench?.recordTick(msg.tickMs);
          }
          resolve();
        }
      }
    };
  });
  worker.onerror = (e) => debugStore.setState({ error: e.message });
  const loadId = params.get('load');
  if (loadId) {
    const save = await readSave(loadId);
    if (!save) {
      returnToMenu('save.missing');
      return;
    }
    send({ type: 'load', save, revealMap: flags.reveal });
  } else send({ type: 'start', autosave: flags.benchS === 0, seed: flags.seed, unitsPerSide: flags.unitsPerSide, revealMap: flags.reveal, opponents: flags.opponents, nation: flags.nation, ...(flags.warMinute === undefined ? {} : { warMinute: flags.warMinute }), ...(flags.scenario ? { scenario: flags.scenario } : {}), ...(flags.difficulty ? { difficulty: flags.difficulty } : {}) });
  await ready;

  const view = await createGameView(canvas, init!, { forceWebGL: flags.forceWebGL, cosmeticSeed: init!.seed, overview: flags.benchS > 0 });
  debugStore.setState({ backend: view.backend });

  const input = new InputController({
    canvas,
    view,
    owner: init!.humanPlayer,
    map: init!.map,
    capacity: init!.capacity,
    snapshot: () => cur!,
    send: (command) => send({ type: 'command', command }),
    inspect: (handle) => send({ type: 'inspect', handle }),
    queryPlacement: (id, building, tileX, tileY) => send({ type: 'queryPlacement', id, building, tileX, tileY }),
  });
  placement.listener = (id, code) => input.onPlacementResult(id, code);
  const command = (c: Command): void => send({ type: 'command', command: c });
  hudActions.selectIdle = (all) => input.selectIdle(gameStore.getState().economy?.idle ?? [], all);
  hudActions.startPlacing = (building) => input.startPlacing(building);
  hudActions.train = (unit) => {
    if (input.selectedBuilding !== 0) command({ kind: 'train', units: [], building: input.selectedBuilding, unit, count: 1 });
  };
  hudActions.cancelTrain = (index) => {
    if (input.selectedBuilding !== 0) command({ kind: 'cancelTrain', units: [], building: input.selectedBuilding, index });
  };
  hudActions.setSmartCitizens = (enabled) => command({ kind: 'setSmartCitizens', units: [], enabled });
  hudActions.research = (tech) => {
    const library = gameStore.getState().economy?.research.library ?? 0;
    if (library !== 0) command({ kind: 'research', units: [], building: library, tech });
  };
  hudActions.cancelResearch = () => command({ kind: 'cancelResearch', units: [] });
  hudActions.advanceAge = () => command({ kind: 'advanceAge', units: [] });
  hudActions.cancelAdvance = () => command({ kind: 'cancelAdvance', units: [] });
  hudActions.declareWar = (side) => command({ kind: 'declareWar', units: [], target: side });
  hudActions.propose = (side, proposal) => command({ kind: 'propose', units: [], target: side, proposal });
  hudActions.respond = (side, accept) => command({ kind: 'respondProposal', units: [], target: side, accept });
  hudActions.breakAlliance = (side) => command({ kind: 'breakAlliance', units: [], target: side });
  hudActions.cancelTrade = (side) => command({ kind: 'cancelTrade', units: [], target: side });
  hudActions.attackMoveMode = () => input.toggleAttackMove();
  hudActions.stop = () => input.stop();
  hudActions.explore = () => input.explore();
  hudActions.demolish = (handle) => command({ kind: 'demolish', units: [], target: handle });
  hudActions.selectUnits = (handles) => input.selectIdle(handles, true);
  hudActions.upgradePolice = () => {
    if (input.selectedBuilding !== 0) command({ kind: 'upgradePolice', units: [], building: input.selectedBuilding });
  };
  debugActions.downloadReplay = () => send({ type: 'requestReplay' });
  // Temporary testing aid: only under the dev server, never in a build.
  if (import.meta.env.DEV) debugActions.grantResources = () => command({ kind: 'grantResources', units: [] });
  hudActions.downloadReplay = () => send({ type: 'requestReplay' });
  hudActions.playAgain = () => location.assign(location.pathname);
  hudActions.mainMenu = () => location.assign(location.pathname);
  wireSaves();
  let manualPause = false;
  const applyPause = (): void => send({ type: 'pause', paused: manualPause || document.hidden });
  hudActions.togglePause = () => {
    manualPause = !manualPause;
    gameStore.setState({ paused: manualPause });
    applyPause();
  };
  const applySettings = (): void => view.setEdgePan(gameStore.getState().settings.edgePan);
  applySettings();
  gameStore.subscribe(applySettings);
  // A new match starts with smart citizens on; a loaded one has whatever it was saved with.
  if (loadId || !gameStore.getState().settings.smartCitizens) command({ kind: 'setSmartCitizens', units: [], enabled: gameStore.getState().settings.smartCitizens });
  storeSave = (auto, save) => {
    writeSave(auto ? AUTOSAVE_ID : `manual-${Date.now()}`, auto, save).then(
      () => {
        if (!auto) gameStore.setState({ saveNotice: 'save.saved' });
        refreshSaves();
      },
      () => gameStore.setState({ saveNotice: 'save.failed' }),
    );
  };
  hudActions.saveGame = () => send({ type: 'requestSave' });
  const minimap = new Minimap(init!.map.width, init!.map.height, init!.tiles);
  minimap.setHandlers({ look: (x, z) => view.focusOn(x, z), order: (x, z) => input.orderMove(x, z) });
  mountUi(uiRoot, minimap);
  let minimapAt = 0;
  window.addEventListener('resize', () => view.resize());
  document.addEventListener('visibilitychange', applyPause);

  let last = performance.now();
  const firstFrameAt = last;
  let statsAt = last;
  let statFrames = 0;
  let statFrameMs = 0;
  let drawn = 0;
  let benchDone = false;

  const frame = (now: number): void => {
    const dt = now - last;
    last = now;
    if (pendingTerritory) {
      view.setTerritory(pendingTerritory);
      pendingTerritory = null;
    }
    if (pendingFog) {
      view.setFog(pendingFog);
      lastFog ??= new Uint8Array(pendingFog.length);
      lastFog.set(pendingFog);
      send({ type: 'returnBuffer', fog: pendingFog }, [pendingFog.buffer]);
      pendingFog = null;
    }
    const alpha = Math.min(1, (now - curAt) / TICK_MS);
    drawn = view.frame(dt / 1000, prev!, cur!, alpha, input.selection, input.selectedBuilding);
    if (now - minimapAt >= MINIMAP_INTERVAL_MS) {
      minimapAt = now;
      minimap.draw(lastFog, cur!.ents, cur!.count, view.viewCorners());
    }

    statFrames++;
    statFrameMs += dt;
    let secondsLeft = -1;
    if (bench && !benchDone) {
      secondsLeft = bench.recordFrame(now, dt, firstFrameAt);
      if (secondsLeft === 0) {
        benchDone = true;
        const result = bench.result(view.backend, drawn, canvas);
        window.__towBench = result;
        console.info('[bench]', JSON.stringify(result));
        debugStore.setState({ bench: { status: 'done', result } });
      }
    }
    if (now - statsAt >= STATS_INTERVAL_MS) {
      input.refresh();
      debugStore.setState({
        fps: (statFrames * 1000) / (now - statsAt),
        frameMs: statFrameMs / statFrames,
        tickMs: tickCount > 0 ? tickMsSum / tickCount : 0,
        tick,
        entities: drawn,
        ...(secondsLeft > 0 ? { bench: { status: 'running', secondsLeft: Math.ceil(secondsLeft) } as const } : {}),
      });
      statsAt = now;
      statFrames = 0;
      statFrameMs = 0;
      tickMsSum = 0;
      tickCount = 0;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

start().catch((err: unknown) => {
  console.error(err);
  debugStore.setState({ error: err instanceof Error ? err.message : String(err) });
});
