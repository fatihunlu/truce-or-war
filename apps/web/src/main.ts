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
import { NATIONS, matchFormat } from '@truce-or-war/content';
import { ENT_EXTRA, ENT_HANDLE, ENT_STRIDE, ENT_X, ENT_Y, FX_ONE, TICK_MS, extraAttacking, type Command, type InitMessage, type MainToWorker, type SaveGame, type WorkerToMain } from '@truce-or-war/protocol';
import { createGameView, loadModels, type Snapshot } from '@truce-or-war/render';
import { AttackWatch, Minimap, RANDOM_NATION, attackItems, pushFeed, debugActions, debugStore, gameStore, hudActions, initSettings, mountMenu, mountUi, t, type BenchResult } from '@truce-or-war/ui';
import { SoundBoard } from './audio.js';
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

const TUTORIAL_NO_WAR_MINUTE = 9999;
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
  /** Opponents' nations by side (1..); an unknown id, 'random' or a missing entry leaves that side to the seed. */
  opponentNations: params.get('ai')?.split(',').map((id) => NATIONS.findIndex((n) => n.id === id)),
  // In the guided match nobody may choose war.
  warMinute: params.has('tutorial') ? TUTORIAL_NO_WAR_MINUTE : params.has('war') ? Math.max(0, Number(params.get('war')) || 0) : undefined,
  scenario: params.has('tutorial') ? ('tutorial' as const) : params.get('scenario') === 'unrest' ? ('unrest' as const) : undefined,
  tutorial: params.has('tutorial'),
  difficulty: (['easy', 'normal', 'hard'] as const).find((d) => d === params.get('difficulty')),
  /** Sides and teams; an unknown or missing id means the default four-side free-for-all. */
  format: matchFormat(params.get('format')),
};

/** Started from the menu; other URLs are tests, benchmarks and links with flags. */
const fromMenu = params.has('play');
/** With no game flags at all, the page is the main menu. */
const isMenu = [...params.keys()].every((k) => k === 'saveError');

const COMBAT_SOUND_MS = 180;

/** Units and buildings striking inside the part of the map on screen. */
function strikesInView(snap: Snapshot, corners: readonly { x: number; z: number }[]): number {
  const xs = corners.map((c) => c.x * FX_ONE);
  const zs = corners.map((c) => c.z * FX_ONE);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  let n = 0;
  for (let i = 0; i < snap.count; i++) {
    const o = i * ENT_STRIDE;
    if (snap.ents[o + ENT_HANDLE] === 0 || !extraAttacking(snap.ents[o + ENT_EXTRA]!)) continue;
    const x = snap.ents[o + ENT_X]!;
    const z = snap.ents[o + ENT_Y]!;
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1) n++;
  }
  return n;
}

/** Watches the player's units and buildings for attacks (event feed and minimap pings). */
const attackWatch = new AttackWatch();

/** Feeds one render snapshot to the attack watch; hostile means at war, or a side outside the match list (rebels). */
function watchAttacks(snap: Snapshot): void {
  const digest = gameStore.getState().economy;
  if (!digest) return;
  const hostile = (owner: number): boolean => {
    const side = digest.sides.find((x) => x.player === owner);
    return !side || side.relation === 'war';
  };
  const alerts = attackWatch.update(snap.ents, snap.count, digest.player, hostile, performance.now());
  if (alerts.length === 0) return;
  hudActions.sound?.('alarm');
  pushFeed(attackItems(alerts), performance.now());
}

const STATS_INTERVAL_MS = 250;
const MINIMAP_INTERVAL_MS = 200;
const BENCH_WARMUP_S = 3;

/** Stops the game with a message the player can act on. */
function fail(message: string): void {
  gameStore.setState({ loading: false, fatal: message });
  debugStore.setState({ error: message });
}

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
  hudActions.startGame = (nation, difficulty, format, opponents) => {
    const seed = Math.floor(Math.random() * 1_000_000_000) + 1;
    const ai = opponents.some((id) => id !== RANDOM_NATION) ? `&ai=${opponents.map(encodeURIComponent).join(',')}` : '';
    location.assign(`${location.pathname}?play&nation=${encodeURIComponent(nation)}&difficulty=${encodeURIComponent(difficulty)}&format=${encodeURIComponent(format)}${ai}&seed=${seed}`);
  };
  hudActions.startTutorial = () => location.assign(`${location.pathname}?play&tutorial&difficulty=easy&seed=3`);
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
  const sounds = new SoundBoard(import.meta.env.BASE_URL);
  hudActions.sound = (id) => sounds.play(id);
  document.addEventListener('click', (e) => {
    if ((e.target as HTMLElement | null)?.closest('button')) sounds.play('click', 0.5);
  });
  if (isMenu) {
    showMenu(uiRoot);
    return;
  }
  gameStore.setState({ forceStats: !fromMenu, tutorial: flags.tutorial, loading: true });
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
  let nationsKey = '';
  /** Nation per side from the latest digest, applied to the view on the next frame (the view may not exist yet). */
  let pendingNations: number[] | null = null;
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
        case 'digest': {
          gameStore.setState({ economy: msg });
          const key = msg.sides.map((x) => x.nation).join(',');
          if (key !== nationsKey) {
            nationsKey = key;
            pendingNations = msg.sides.map((x) => x.nation);
          }
          return;
        }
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
          watchAttacks(snap);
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
  worker.onerror = (e) => fail(e.message);
  const loadId = params.get('load');
  if (loadId) {
    const save = await readSave(loadId);
    if (!save) {
      returnToMenu('save.missing');
      return;
    }
    send({ type: 'load', save, revealMap: flags.reveal });
  } else send({ type: 'start', autosave: flags.benchS === 0 && !flags.tutorial, seed: flags.seed, unitsPerSide: flags.unitsPerSide, revealMap: flags.reveal, opponents: flags.opponents, nation: flags.nation, players: flags.format.players, ...(flags.opponentNations ? { nations: [flags.nation, ...flags.opponentNations] } : {}), ...(flags.format.teams ? { teams: flags.format.teams } : {}), ...(flags.warMinute === undefined ? {} : { warMinute: flags.warMinute }), ...(flags.scenario ? { scenario: flags.scenario } : {}), ...(flags.difficulty ? { difficulty: flags.difficulty } : {}) });
  await ready;

  // A missing model file falls back to plain shapes rather than stopping the game.
  const models = await loadModels(import.meta.env.BASE_URL).catch((err: unknown) => {
    console.warn('models', err);
    return null;
  });
  const view = await createGameView(canvas, init!, { models, forceWebGL: flags.forceWebGL, cosmeticSeed: init!.seed, overview: flags.benchS > 0 });
  debugStore.setState({ backend: view.backend });
  gameStore.setState({ loading: false });
  canvas.addEventListener('webglcontextlost', () => fail(t('app.graphicsLost')));

  const input = new InputController({
    canvas,
    view,
    owner: init!.humanPlayer,
    map: init!.map,
    capacity: init!.capacity,
    snapshot: () => cur!,
    send: (command) => {
      if (command.kind === 'build') sounds.play('build');
      else sounds.play('order', 0.6);
      send({ type: 'command', command });
    },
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
  hudActions.clearRally = () => {
    if (input.selectedBuilding !== 0) command({ kind: 'setRally', units: [], building: input.selectedBuilding, x: 0, y: 0, target: 0 });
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
  hudActions.downloadReplay = () => send({ type: 'requestReplay' });
  hudActions.playAgain = () => location.assign(location.pathname);
  hudActions.mainMenu = () => location.assign(location.pathname);
  wireSaves();
  let manualPause = false;
  const applyPause = (): void => {
    send({ type: 'pause', paused: manualPause || document.hidden });
    view.setPaused(manualPause);
  };
  hudActions.togglePause = () => {
    manualPause = !manualPause;
    gameStore.setState({ paused: manualPause });
    applyPause();
  };
  const applySettings = (): void => view.setEdgePan(gameStore.getState().settings.edgePan);
  applySettings();
  gameStore.subscribe(applySettings);
  // The simulation starts every side with smart citizens on: send the player's setting (off by default) as a command.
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
  hudActions.focus = (x, z) => view.focusOn(x, z);
  mountUi(uiRoot, minimap);
  let minimapAt = 0;
  let combatSoundAt = 0;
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
    if (pendingNations) {
      view.setNations(pendingNations);
      pendingNations = null;
    }
    // The selected building's rally flag, from the latest digest.
    const inspected = gameStore.getState().economy?.inspected;
    view.setRally(inspected && inspected.handle === input.selectedBuilding ? inspected.rally : null);
    const alpha = Math.min(1, (now - curAt) / TICK_MS);
    drawn = view.frame(dt / 1000, prev!, cur!, alpha, input.selection, input.selectedBuilding);
    if (!manualPause && now - combatSoundAt >= COMBAT_SOUND_MS) {
      combatSoundAt = now;
      const hits = strikesInView(cur!, view.viewCorners());
      if (hits > 0) sounds.play((['hit1', 'hit2', 'hit3'] as const)[Math.floor(now) % 3]!, Math.min(0.7, 0.2 + hits * 0.05));
    }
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
  fail(err instanceof Error ? err.message : String(err));
});
