/**
 * App composition: starts the game Worker, the renderer and the UI overlay.
 *
 * URL flags:
 *   ?webgl2        force the WebGL2 backend
 *   ?bench[=60]    run a benchmark for N seconds (default 60) and produce JSON; implies ?reveal
 *   ?units=125     extra stress-test units per side (default 0; ?bench uses 125)
 *   ?seed=1        match seed
 *   ?reveal        debug: no fog, show every unit
 *   ?quality=low|medium|high   graphics level for this run, over the setting (decision 0055)
 */
import { MAP_TYPES, NATIONS, mapType, matchFormat, sideColors, victoryTypes } from '@truce-or-war/content';
import { TICK_MS, type Command, type DigestMessage, type InitMessage, type MainToWorker, type ResumeView, type SaveGame, type WorkerToMain } from '@truce-or-war/protocol';
import { createGameView, loadModels, type Snapshot } from '@truce-or-war/render';
import { AttackWatch, CityLabels, SiegeWatch, siegeItems, Minimap, RANDOM_MAP, RANDOM_NATION, attackItems, pushFeed, debugActions, debugStore, gameStore, hudActions, initSettings, keysOf, readKeyboard, mountMenu, mountUi, showLanguage, t, type BenchResult } from '@truce-or-war/ui';
import { SoundBoard } from './audio.js';
import { AUTOSAVE_ID, deleteResume, deleteSave, latestResume, listSaves, readResume, readSave, writeSave, type ResumeEntry } from './saves.js';
import { bootPlan, keepsResume, playsAsFromMenu, resumeUrl } from './boot.js';
import { BenchRecorder } from './bench.js';
import { InputController } from './input.js';
import { isHostile } from './hostile.js';
import { version } from '../package.json';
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
  scenario: params.has('tutorial') ? ('tutorial' as const) : params.get('scenario') === 'unrest' ? ('unrest' as const) : params.get('scenario') === 'watch' ? ('watch' as const) : params.get('scenario') === 'harbor' ? ('harbor' as const) : params.get('scenario') === 'siege' ? ('siege' as const) : params.get('scenario') === 'works' ? ('works' as const) : params.get('scenario') === 'heroes' ? ('heroes' as const) : params.get('scenario') === 'nations' ? ('nations' as const) : params.get('scenario') === 'religion' ? ('religion' as const) : params.get('scenario') === 'army' ? ('army' as const) : params.get('scenario') === 'march' ? ('march' as const) : params.get('scenario') === 'discovery' ? ('discovery' as const) : params.get('scenario') === 'greatwork' ? ('greatwork' as const) : params.get('scenario') === 'citystates' ? ('citystates' as const) : params.get('scenario') === 'victory' ? ('victory' as const) : params.get('scenario') === 'defeat' ? ('defeat' as const) : undefined,
  tutorial: params.has('tutorial'),
  /** Play only this song of the list (docs/music.md). */
  song: Number(params.get('song')) || 0,
  difficulty: (['easy', 'normal', 'hard', 'expert'] as const).find((d) => d === params.get('difficulty')),
  /** Sides and teams; an unknown or missing id means the default four-side free-for-all. */
  format: matchFormat(params.get('format')),
  /** The land; an unknown or missing id means the default (decision 0068). */
  map: mapType(params.get('map')).id,
  /** The ways to win in play (`?victory=conquest,culture`); missing or unknown means all of them (decision 0092). The guided match teaches one. */
  victories: params.has('tutorial') ? (['conquest'] as const) : victoryTypes(params.get('victory')?.split(',')),
  /** City-states per player (`?citystates=1`; decision 0093), up to what the land holds; the guided match has none. */
  cityStates: params.has('tutorial') ? 0 : Math.max(0, Math.trunc(Number(params.get('citystates'))) || 0),
  /** Graphics level for this run (tests, benchmarks, screenshots); overrides the setting. */
  quality: (['low', 'medium', 'high'] as const).find((q) => q === params.get('quality')),
};

/** Menu, new match, saved game, or the match running before a reload (decision 0043). */
const plan = bootPlan(params);
/** Started from the menu (or a save); other URLs are tests, benchmarks and links with flags. */
const fromMenu = playsAsFromMenu(plan, params);
/** How often the camera and guide step are sent to the Worker for the resume save. */
const RESUME_VIEW_MS = 2000;

/** Watches the player's units and buildings for attacks (event feed and minimap pings). */
const attackWatch = new AttackWatch();
/** Watches for enemy siege engines near the player's buildings (decision 0072). */
const siegeWatch = new SiegeWatch();

/** Feeds one render snapshot to the attack watch; hostile means at war, or a side outside the match list (rebels). */
function watchAttacks(snap: Snapshot, sounds: SoundBoard): void {
  const digest = gameStore.getState().economy;
  if (!digest) return;
  const hostile = (owner: number): boolean => isHostile(digest, owner);
  const now = performance.now();
  const alerts = attackWatch.update(snap.ents, snap.count, digest.player, hostile, now);
  const engines = siegeWatch.update(snap.ents, snap.count, digest.player, hostile, now);
  if (alerts.length === 0 && engines.length === 0) return;
  sounds.play('alarm');
  if (alerts.length > 0) sounds.fighting();
  pushFeed([...siegeItems(engines), ...attackItems(alerts)], now);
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
/** The game itself is going to another page, so leaving needs no question. */
let leaving = false;
function go(url: string): void {
  leaving = true;
  location.assign(url);
}

function wireSaves(): void {
  hudActions.refreshSaves = refreshSaves;
  hudActions.loadGame = (id) => go(`${location.pathname}?load=${encodeURIComponent(id)}`);
  hudActions.deleteSave = (id) => void deleteSave(id).then(refreshSaves);
}

function showMenu(uiRoot: HTMLElement): void {
  document.getElementById('scene')!.style.display = 'none';
  const error = params.get('saveError');
  if (error && SAVE_ERRORS.includes(error)) gameStore.setState({ saveNotice: error });
  wireSaves();
  hudActions.startGame = (nation, difficulty, format, opponents, map, victories, cityStates) => {
    const seed = Math.floor(Math.random() * 1_000_000_000) + 1;
    // "Random nation" for the player is settled here from the seed, so the match URL names a nation.
    const own = nation === RANDOM_NATION ? NATIONS[seed % NATIONS.length]!.id : nation;
    // "Random land" too, from the high bits of a seed mix (the low bits would tie the land to the nation).
    const land = map === RANDOM_MAP ? MAP_TYPES[(Math.imul(seed ^ 0x2545f491, 0x9e3779b1) >>> 16) % MAP_TYPES.length]!.id : map;
    const ai = opponents.some((id) => id !== RANDOM_NATION) ? `&ai=${opponents.map(encodeURIComponent).join(',')}` : '';
    location.assign(`${location.pathname}?play&nation=${encodeURIComponent(own)}&difficulty=${encodeURIComponent(difficulty)}&format=${encodeURIComponent(format)}&map=${encodeURIComponent(land)}&victory=${victories.map(encodeURIComponent).join(',')}&citystates=${cityStates}${ai}&seed=${seed}`);
  };
  hudActions.startTutorial = () => location.assign(`${location.pathname}?play&tutorial&difficulty=easy&seed=3`);
  // The match left by a reload or by going back to the menu; storage may be unavailable (private windows).
  latestResume().then(
    (resume) => {
      if (!resume) return;
      gameStore.setState({ resume: { id: resume.id, savedAt: resume.savedAt, tick: resume.tick, nation: resume.nation, tutorial: resume.tutorial } });
      hudActions.continueGame = () => location.assign(resumeUrl(location.pathname, resume.id));
    },
    (err: unknown) => console.warn('resume', err),
  );
  mountMenu(uiRoot, version);
}

function returnToMenu(code: string): void {
  location.replace(`${location.pathname}?saveError=${encodeURIComponent(code)}`);
}

const SAVE_ERRORS = ['save.version', 'save.content', 'save.corrupt', 'save.missing'];

async function start(): Promise<void> {
  const canvas = document.getElementById('scene') as HTMLCanvasElement;
  const uiRoot = document.getElementById('ui')!;
  initSettings({ showStats: import.meta.env.DEV });
  void readKeyboard();
  // Before anything is drawn. If the catalog does not arrive, this visit is in English and the choice is kept.
  await showLanguage(gameStore.getState().settings.language);
  const sounds = new SoundBoard(import.meta.env.BASE_URL, flags.song);
  hudActions.sound = (id) => sounds.play(id);
  hudActions.playSong = (id) => sounds.playSong(id);
  document.addEventListener('click', (e) => {
    if ((e.target as HTMLElement | null)?.closest('button')) sounds.play('click', 0.5);
  });
  if (plan.kind === 'menu') {
    showMenu(uiRoot);
    return;
  }
  gameStore.setState({ forceStats: !fromMenu, tutorial: flags.tutorial, loading: true });
  mountUi(uiRoot);

  const worker = new Worker(new URL('./game.worker.ts', import.meta.url), { type: 'module' });
  const send = (msg: MainToWorker, transfer: Transferable[] = []): void => worker.postMessage(msg, transfer);

  let init: InitMessage | null = null;
  let storeSave: ((auto: boolean, save: SaveGame) => void) | null = null;
  /** This match's resume save (decision 0043): the same id across reloads, a new one for a new match or a loaded save. */
  const resumeId = plan.kind === 'resume' ? plan.id : keepsResume(plan) ? crypto.randomUUID() : null;
  let prev: Snapshot | null = null;
  let cur: Snapshot | null = null;
  let pendingFog: Uint8Array | null = null;
  let lastFog: Uint8Array | null = null;
  let pendingTerritory: Uint8Array | null = null;
  let pendingTiles: Uint8Array | null = null;
  /** Borders as the player knows them, for the minimap. */
  let knownTerritory: Uint8Array | null = null;
  let nationsKey = '';
  /** Nation per side from the latest digest, applied to the view on the next frame (the view may not exist yet). */
  let pendingNations: number[] | null = null;
  /** Where the Great Work stands that won the match, once it is won by one. */
  let feast: { readonly x: number; readonly z: number } | null = null;
  let feasting = false;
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
          gameStore.setState({ mapType: msg.mapType ?? null });
          return;
        case 'saveData':
          storeSave?.(msg.auto, msg.save);
          return;
        case 'loadFailed':
          // A resume save that no longer loads (a newer version of the game) is not offered again.
          if (plan.kind === 'resume') void deleteResume(plan.id).finally(() => returnToMenu(msg.code));
          else returnToMenu(msg.code);
          return;
        case 'resumeSaved':
          // From now on a reload continues this match instead of starting it again.
          if (resumeId && new URLSearchParams(location.search).get('resume') !== resumeId) history.replaceState(null, '', resumeUrl(location.pathname, resumeId));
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
        case 'tiles':
          pendingTiles = msg.tiles;
          return;
        case 'digest': {
          gameStore.setState({ economy: msg });
          // Won by a Great Work: the eye goes to it, and rockets go up over it behind the result (decision 0092).
          if (!feast && msg.match.winner >= 0 && msg.match.reason === 'culture') {
            const work = msg.match.greatWorks.find((g) => g.owner === msg.match.winner);
            if (work && work.tileX >= 0) feast = { x: work.tileX, z: work.tileY };
          }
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
          watchAttacks(snap, sounds);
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
  let resumed: ResumeEntry | null = null;
  if (plan.kind === 'resume') {
    const r = await readResume(plan.id);
    if (!r) {
      // Finished, or dropped for newer matches: nothing to continue.
      location.replace(location.pathname);
      return;
    }
    resumed = r.entry;
    if (r.entry.tutorial && r.entry.view && r.entry.view.tutorialStep >= 0) gameStore.setState({ tutorial: true, tutorialStep: r.entry.view.tutorialStep });
    send({ type: 'load', save: r.save, revealMap: flags.reveal, resumeId: plan.id, ...(r.entry.view ? { view: r.entry.view } : {}) });
  } else if (plan.kind === 'load') {
    const save = await readSave(plan.id);
    if (!save) {
      returnToMenu('save.missing');
      return;
    }
    send({ type: 'load', save, revealMap: flags.reveal, ...(resumeId ? { resumeId } : {}) });
  } else send({ type: 'start', ...(resumeId ? { resumeId } : {}), autosave: flags.benchS === 0 && !flags.tutorial, seed: flags.seed, unitsPerSide: flags.unitsPerSide, revealMap: flags.reveal, opponents: flags.opponents, nation: flags.nation, players: flags.format.players, map: flags.map, victories: flags.victories, ...(flags.cityStates > 0 ? { cityStates: flags.cityStates } : {}), ...(flags.opponentNations ? { nations: [flags.nation, ...flags.opponentNations] } : {}), ...(flags.format.teams ? { teams: flags.format.teams } : {}), ...(flags.warMinute === undefined ? {} : { warMinute: flags.warMinute }), ...(flags.scenario ? { scenario: flags.scenario } : {}), ...(flags.difficulty ? { difficulty: flags.difficulty } : {}) });
  await ready;

  // A missing model file falls back to plain shapes rather than stopping the game.
  const models = await loadModels(import.meta.env.BASE_URL).catch((err: unknown) => {
    console.warn('models', err);
    return null;
  });
  const view = await createGameView(canvas, init!, { models, forceWebGL: flags.forceWebGL, cosmeticSeed: init!.seed, overview: flags.benchS > 0 });
  debugStore.setState({ backend: view.backend });
  if (resumed?.view) view.setCameraState(resumed.view.camera);
  gameStore.setState({ loading: false });
  canvas.addEventListener('webglcontextlost', () => fail(t('app.graphicsLost')));

  const input = new InputController({
    canvas,
    view,
    owner: init!.humanPlayer,
    map: init!.map,
    tiles: init!.tiles,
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
  hudActions.selectHero = () => {
    const hero = gameStore.getState().economy?.hero;
    if (hero && !hero.aboard) input.selectIdle([hero.handle], false);
  };
  hudActions.startPlacing = (building, choice) => input.startPlacing(building, choice);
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
  hudActions.cancelResearch = (library) => command({ kind: 'cancelResearch', units: [], building: library });
  hudActions.advanceAge = () => command({ kind: 'advanceAge', units: [] });
  hudActions.cancelAdvance = () => command({ kind: 'cancelAdvance', units: [] });
  hudActions.declareWar = (side) => command({ kind: 'declareWar', units: [], target: side });
  hudActions.sendGift = (side) => command({ kind: 'sendGift', units: [], target: side });
  hudActions.propose = (side, proposal) => command({ kind: 'propose', units: [], target: side, proposal });
  hudActions.respond = (side, accept) => command({ kind: 'respondProposal', units: [], target: side, accept });
  hudActions.breakAlliance = (side) => command({ kind: 'breakAlliance', units: [], target: side });
  hudActions.cancelTrade = (side) => command({ kind: 'cancelTrade', units: [], target: side });
  hudActions.attackMoveMode = () => input.toggleOrderMode('attackMove');
  hudActions.patrolMode = () => input.toggleOrderMode('patrol');
  hudActions.hold = () => input.hold();
  hudActions.selectIdleSoldier = () => input.selectIdle(gameStore.getState().economy?.idleSoldiers ?? [], false, 'soldier');
  hudActions.selectArmy = (all) => input.selectArmy(all);
  hudActions.setFormation = (f) => input.setFormation(f);
  hudActions.stop = () => input.stop();
  hudActions.explore = () => input.explore();
  hudActions.gatherIntel = (target) => input.gatherIntel(target);
  hudActions.unload = () => input.unload();
  hudActions.upgradeSeaTrade = () => {
    if (input.selectedBuilding !== 0) command({ kind: 'upgradeSeaTrade', units: [], building: input.selectedBuilding });
  };
  hudActions.cancelSeaTrade = () => command({ kind: 'cancelSeaTrade', units: [] });
  hudActions.demolish = (handle) => command({ kind: 'demolish', units: [], target: handle });
  hudActions.selectUnits = (handles) => input.selectIdle(handles, true);
  hudActions.upgradeUnit = (unit) => {
    if (input.selectedBuilding !== 0) command({ kind: 'upgradeUnit', units: [], building: input.selectedBuilding, unit });
  };
  hudActions.cancelUnitUpgrade = (unit) => command({ kind: 'cancelUnitUpgrade', units: [], unit });
  hudActions.upgradeBuilding = (path) => {
    if (input.selectedBuilding !== 0) command({ kind: 'upgradeBuilding', units: [], building: input.selectedBuilding, path });
  };
  hudActions.upgradeCityWork = (work) => {
    if (input.selectedBuilding !== 0) command({ kind: 'upgradeCityWork', units: [], building: input.selectedBuilding, work });
  };
  hudActions.cancelCityWork = (work) => {
    if (input.selectedBuilding !== 0) command({ kind: 'cancelCityWork', units: [], building: input.selectedBuilding, work });
  };
  hudActions.cancelBuildingUpgrade = () => {
    if (input.selectedBuilding !== 0) command({ kind: 'cancelBuildingUpgrade', units: [], building: input.selectedBuilding });
  };
  hudActions.sendExpedition = (goal, trip) => {
    if (input.selectedBuilding !== 0) command({ kind: 'sendExpedition', units: [], building: input.selectedBuilding, goal, trip });
  };
  hudActions.upgradePolice = () => {
    if (input.selectedBuilding !== 0) command({ kind: 'upgradePolice', units: [], building: input.selectedBuilding });
  };
  debugActions.downloadReplay = () => send({ type: 'requestReplay' });
  hudActions.downloadReplay = () => send({ type: 'requestReplay' });
  hudActions.mainMenu = () => go(location.pathname);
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
  let graphics: string | null = null;
  const applySettings = (): void => {
    const settings = gameStore.getState().settings;
    view.setEdgePan(settings.edgePan);
    view.setCameraKeys({ up: keysOf(settings, 'cameraUp'), left: keysOf(settings, 'cameraLeft'), down: keysOf(settings, 'cameraDown'), right: keysOf(settings, 'cameraRight') });
    const choice = flags.quality ?? settings.graphics;
    if (choice !== graphics) {
      graphics = choice;
      view.setQuality(choice);
      gameStore.setState({ graphicsLevel: view.quality() });
    }
  };
  applySettings();
  gameStore.subscribe(applySettings);
  // The simulation starts every side with smart citizens on: send the player's setting (off by default) as a command.
  if (plan.kind !== 'start' || !gameStore.getState().settings.smartCitizens) command({ kind: 'setSmartCitizens', units: [], enabled: gameStore.getState().settings.smartCitizens });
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
  const minimap = new Minimap(init!.map.width, init!.map.height, init!.tiles, sideColors(init!.playerCount, init!.cityStates));
  minimap.setHandlers({ look: (x, z) => view.focusOn(x, z), order: (x, z) => input.orderMove(x, z) });
  hudActions.focus = (x, z) => view.focusOn(x, z);
  const labels = init!.cityStates.length > 0 ? new CityLabels(uiRoot) : null;
  mountUi(uiRoot, minimap);
  let minimapAt = 0;
  window.addEventListener('resize', () => view.resize());
  let sentView = '';
  const sendResumeView = (flush: boolean): void => {
    if (!resumeId) return;
    const ui = gameStore.getState();
    const current: ResumeView = { camera: view.cameraState(), tutorialStep: ui.tutorial ? ui.tutorialStep : -1 };
    const key = JSON.stringify(current);
    if (!flush && key === sentView) return;
    sentView = key;
    send({ type: 'resumeView', view: current, flush });
  };
  // Before the pause below, so the save taken as the page hides carries the latest view.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sendResumeView(true);
  });
  // Best effort as the page closes or reloads; the regular resume saves are the guarantee.
  window.addEventListener('pagehide', () => sendResumeView(true));
  // With orders on Ctrl and a click, and the camera on W, Ctrl+W is one slip away; no page can stop that key, only ask.
  window.addEventListener('beforeunload', (ev) => {
    const match = gameStore.getState().economy?.match;
    if (!leaving && !bench && match && match.winner < 0) ev.preventDefault();
  });
  document.addEventListener('visibilitychange', applyPause);
  let resumeViewAt = 0;

  let last = performance.now();
  const firstFrameAt = last;
  let statsAt = last;
  let statFrames = 0;
  let statFrameMs = 0;
  let drawn = 0;
  let named: DigestMessage | null = null;
  let benchDone = false;

  const frame = (now: number): void => {
    const dt = now - last;
    last = now;
    if (pendingTiles) {
      // The view writes them into init.tiles, which input and the minimap read too.
      view.setTiles(pendingTiles);
      minimap.setTiles(init!.tiles);
      pendingTiles = null;
    }
    if (pendingTerritory) {
      view.setTerritory(pendingTerritory);
      knownTerritory = pendingTerritory;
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
    if (feast && !feasting) {
      feasting = true;
      view.focusOn(feast.x, feast.z);
      view.celebrate(feast.x, feast.z);
    }
    const alpha = Math.min(1, (now - curAt) / TICK_MS);
    drawn = view.frame(dt / 1000, prev!, cur!, alpha, input.selection, input.selectedBuilding);
    // "Auto" may step the graphics level down while frames stay slow.
    if (view.quality() !== gameStore.getState().graphicsLevel) gameStore.setState({ graphicsLevel: view.quality() });
    if (labels) {
      const digest = gameStore.getState().economy;
      if (digest && digest !== named) labels.set((named = digest).cityStates, digest.player);
      labels.place(view.toScreen, innerWidth, innerHeight);
    }
    const fighting = view.combatEvents();
    sounds.battleFrame(manualPause ? [] : fighting, view.viewCorners(), view.cameraState().dist);
    if (now - resumeViewAt >= RESUME_VIEW_MS) {
      resumeViewAt = now;
      sendResumeView(false);
    }
    if (now - minimapAt >= MINIMAP_INTERVAL_MS) {
      minimapAt = now;
      minimap.draw(lastFog, cur!.ents, cur!.count, view.viewCorners(), knownTerritory);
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
