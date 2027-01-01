/**
 * Rendering entry point. Reads snapshots; holds no gameplay authority.
 */
import { Color, Group, Raycaster, Scene, Vector2, Vector3, WebGPURenderer } from 'three/webgpu';
import { color, fog, max, positionWorld, rangeFogFactor, smoothstep, uniform, vec2 } from 'three/tsl';
import { outsideNode } from './clouds.js';
import { applyShadowFlags, createLighting } from './lighting.js';
import { createFinalImage } from './post.js';
import { FrameGovernor, QUALITY, autoQuality, isSoftwareRenderer, lowerQuality, type QualityLevel } from './quality.js';
export type { QualityLevel } from './quality.js';
import type { InitMessage, RallyInfo } from '@truce-or-war/protocol';
import { createRally } from './rally.js';
import { createCapitalFlags } from './flags.js';
import { createCombatFx, type CombatEvent } from './combat.js';
import { CameraController, type CameraKeys, type CameraState } from './camera.js';
import { SKY_COLOR } from './palette.js';
import { BUILDING_KINDS, GREAT_WORK_KIND, HERO_HALL_KIND, cityStatePeople, sideColors } from '@truce-or-war/content';
import { createBuildings, greatWorkLook, hallLook, templeLook, type HoverTone } from './buildings.js';
import { createHeroes } from './heroes.js';
import { createSmoke } from './smoke.js';
import { createBirds } from './birds.js';
import { createLeaves } from './leaves.js';
export type { HoverTone } from './buildings.js';
export type { CameraKeys, CameraState } from './camera.js';
export type { CombatEvent, CombatSound } from './combat.js';
import { createGreatWorks } from './great-works.js';
import { createGhost } from './ghost.js';
import { createTerrain } from './terrain.js';
import { createUnits } from './units.js';
import { createWatch } from './watch.js';
import { createSeaScenery } from './harbor.js';
import { WATER_LEVEL } from './water.js';

export type Backend = 'webgpu' | 'webgl2';
/** The player's graphics setting: a fixed level, or 'auto' (by device, stepping down while frames stay slow). */
export type QualityChoice = 'auto' | QualityLevel;

/** Distance haze: how much far ground fades toward the sky colour at most. */
const HAZE_MAX = 0.38;
/** Land past the map edge fades fully into the haze between these distances from the edge (tiles). */
const EDGE_HAZE_START = 10;
const EDGE_HAZE_END = 150;
/** How often (in frames) meshes made since the last pass get their shadow flags. */
const SHADOW_FLAG_FRAMES = 30;

export interface Snapshot {
  readonly ents: Int32Array;
  readonly count: number;
}

import type { Models } from './models.js';

export { loadModels, type Models } from './models.js';

export interface GameView {
  readonly backend: Backend;
  /** True when the GPU is a software rasteriser (CI, some VMs): "auto" quality starts at low. */
  readonly software: boolean;
  /** Applies the graphics setting (decision 0055). */
  setQuality(choice: QualityChoice): void;
  /** The level in use now ("auto" may have stepped down). */
  quality(): QualityLevel;
  /** Draws a frame and returns the number of units drawn. `alpha` blends prev to cur. */
  frame(dt: number, prev: Snapshot, cur: Snapshot, alpha: number, selected: ReadonlySet<number>, selectedBuilding: number): number;
  /** Owner per tile (255 = none). */
  setTerritory(owners: Uint8Array): void;
  /** New tile bytes as the player knows them (a city's clearing; decision 0070). Updates the array the view was created with. */
  setTiles(tiles: Uint8Array): void;
  /** Placement ghost for building `kind` at a footprint origin; kind -1 hides it. */
  setGhost(kind: number, tileX: number, tileY: number, valid: boolean, choice?: number): void;
  /** The selected building's rally flag (from the digest), or null to hide it. */
  setRally(rally: RallyInfo | null): void;
  /** Highlights the building under the cursor that the selection can act on (0 = none). */
  setHover(handle: number, tone: HoverTone): void;
  /** Nation index per side (from the digest); capitals fly their owner's flag, and heroes and their Halls wear their nation's look. */
  setNations(nations: readonly number[]): void;
  /** Ground point (tile units) under a client-space pixel, or null if the ray misses the map. */
  pickGround(clientX: number, clientY: number): { x: number; z: number } | null;
  /** Projects a ground point (tile units) to client-space pixels. */
  toScreen(x: number, z: number): { x: number; y: number; inFront: boolean };
  /** Ground points under the four canvas corners (for the minimap view outline). */
  viewCorners(): { x: number; z: number }[];
  focusOn(x: number, z: number): void;
  /** The match is won by the Great Work at (x, z): rockets over it, without end. */
  celebrate(x: number, z: number): void;
  /** Sounds of what was drawn since the last call (strikes, shots, hits, falls, rockets), with where they happened. */
  combatEvents(): CombatEvent[];
  /** Camera focus (tile units) and distance. */
  cameraState(): CameraState;
  setCameraState(state: CameraState): void;
  setFog(fog: Uint8Array): void;
  resize(): void;
  setEdgePan(on: boolean): void;
  /** The keys that pan the camera (decision 0090). */
  setCameraKeys(keys: CameraKeys): void;
  /** Stops (or restarts) the cosmetic animation clock: walking, work poses, flags, patrols and water. */
  setPaused(on: boolean): void;
  dispose(): void;
}

export interface ViewOptions {
  readonly forceWebGL: boolean;
  /** Seed for cosmetic variation only. */
  readonly cosmeticSeed: number;
  /** Start zoomed out over the whole map (used by the benchmark). */
  readonly overview: boolean;
  /** Built models; null falls back to plain shapes. */
  readonly models?: Models | null;
}

export async function createGameView(canvas: HTMLCanvasElement, init: InitMessage, opts: ViewOptions): Promise<GameView> {
  const renderer = new WebGPURenderer({ canvas, antialias: true, forceWebGL: opts.forceWebGL });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  await renderer.init();
  const backend: Backend = 'isWebGPUBackend' in renderer.backend && renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';
  const software = isSoftwareRenderer(gpuDescription(renderer));

  const scene = new Scene();
  // The sky and the haze are one colour (the land past the edge covers the whole view, so the sky itself seldom shows).
  scene.background = new Color(SKY_COLOR);
  const { width, height } = init.map;
  const lighting = createLighting(scene, renderer, width, height);
  // Aerial perspective: ground far from the camera fades a little toward the sky, more when zoomed out.
  // The land past the map edge fades all the way into it, so the world ends in haze of the sky's own colour.
  const hazeNear = uniform(90);
  const hazeFar = uniform(260);
  const pastEdge = smoothstep(EDGE_HAZE_START, EDGE_HAZE_END, outsideNode(positionWorld.xz, vec2(width, height)));
  scene.fogNode = fog(color(SKY_COLOR), max(rangeFogFactor(hazeNear, hazeFar).mul(HAZE_MAX), pastEdge));

  const colors = sideColors(init.playerCount, init.cityStates);
  const terrain = createTerrain(width, height, init.tiles, opts.cosmeticSeed, opts.models ?? null, init.starts, colors, init.playerCount);
  scene.add(terrain.group);
  const birds = createBirds(scene, init.tiles, width, height, opts.cosmeticSeed, (x, z) => terrain.heightfield.sample(x, z));
  const leaves = createLeaves(scene, terrain.leafyTrees, (x, z) => terrain.heightfield.sample(x, z), opts.cosmeticSeed);

  const unitGroup = new Group();
  scene.add(unitGroup);
  const combat = createCombatFx(unitGroup, terrain.heightfield);
  // The city watch: Guardhouse rounds and officers on duty, one rig (decision 0053).
  const watch = createWatch(unitGroup, terrain.heightfield, opts.models ?? null, { width, height, tiles: init.tiles }, colors);
  const heroes = createHeroes(unitGroup, terrain.heightfield, init.capacity, colors);
  const units = createUnits(unitGroup, init.capacity, terrain.heightfield, opts.models ?? null, combat, watch, heroes, colors);
  const smoke = createSmoke(unitGroup);
  // A Great Work rising, its feast and its fall (decision 0092).
  const greatWorks = createGreatWorks(unitGroup, terrain.heightfield);
  const buildings = createBuildings(unitGroup, terrain.heightfield, opts.models ?? null, (x, z, half) => terrain.flatten(x, z, half), watch, smoke, greatWorks, colors);
  let nations: readonly number[] = [];
  // The Hall of Heroes is shown in its nation's manner before it is placed, too.
  const ghost = createGhost(unitGroup, terrain.heightfield, opts.models ?? null, (kind, choice) =>
    kind === GREAT_WORK_KIND ? greatWorkLook(nations[init.humanPlayer] ?? 0, choice) : kind === HERO_HALL_KIND ? hallLook(nations[init.humanPlayer] ?? 0, 0) : BUILDING_KINDS[kind]!.id === 'temple' ? templeLook(nations[init.humanPlayer] ?? 0, 0) : `building:${BUILDING_KINDS[kind]!.id}`,
  );
  const rally = createRally(unitGroup, terrain.heightfield, opts.models ?? null, init.humanPlayer);
  const capitalFlags = createCapitalFlags(unitGroup, terrain.heightfield);
  const sea = createSeaScenery(unitGroup, init.tiles, width, height, opts.cosmeticSeed);

  const cam = new CameraController(canvas, width, height, opts.overview);
  const home = init.starts[init.humanPlayer];
  if (home && !opts.overview) cam.focusOn(home.x, home.y);

  let choice: QualityChoice = 'auto';
  let level: QualityLevel = autoQuality(backend, software);
  let finalImage = createFinalImage(renderer, scene, cam.camera, QUALITY[level]);
  const governor = new FrameGovernor();
  let frames = 0;
  const applyLevel = (next: QualityLevel): void => {
    level = next;
    const profile = QUALITY[next];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, profile.maxPixelRatio));
    resize();
    lighting.setQuality(profile);
    finalImage.dispose();
    finalImage = createFinalImage(renderer, scene, cam.camera, profile);
    // Slow frames may thin out scenery only once nothing else is left to give up.
    // Software rasterisers draw every wood as its far canopy: a fraction of the triangles of its trees.
    terrain.setDetail(software ? 0 : profile.sceneryDistance, next === 'low' && !software);
    terrain.setWaterDetail(profile.fullWater);
    // Software rasterisers cannot afford the fine ground and its cover at any level.
    terrain.setGroundDetail(profile.groundDetail && !software);
    birds.setEnabled(profile.birds && !software);
    leaves.setEnabled(profile.leaves && !software);
    governor.reset();
  };

  /** Animation clock in seconds (cosmetic). */
  let time = 0;
  let paused = false;
  const ray = new Raycaster();
  const ndc = new Vector2();
  const tmp = new Vector3();

  const resize = (): void => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    cam.resize(w, h);
  };
  resize();
  applyLevel(level);

  /** Height of what the eye sees at (x, z): the ground, or the water where the sea bed lies below it (ships ride there). */
  const surfaceAt = (x: number, z: number): number => Math.max(terrain.heightfield.sample(x, z), WATER_LEVEL);

  return {
    backend,
    software,
    setQuality(next) {
      choice = next;
      applyLevel(next === 'auto' ? autoQuality(backend, software) : next);
    },
    quality: () => level,
    setEdgePan(on) {
      cam.edgePan = on;
    },
    setCameraKeys(keys) {
      cam.panKeys = keys;
    },
    setPaused(on) {
      paused = on;
    },
    frame(dt, prev, cur, alpha, selected, selectedBuilding) {
      cam.update(dt);
      if (choice === 'auto' && governor.sample(dt)) {
        const lower = lowerQuality(level);
        if (lower) applyLevel(lower);
      }
      const dist = cam.state().dist;
      hazeNear.value = dist * 0.95;
      hazeFar.value = dist * 2;
      lighting.update(cam.camera);
      if (++frames % SHADOW_FLAG_FRAMES === 0 && QUALITY[level].shadowMapSize > 0) applyShadowFlags(unitGroup, true);
      // The animation clock stands still while paused; the camera keeps moving.
      if (!paused) time += dt;
      terrain.update(cam.camera, dt, time);
      combat.observe(cur.ents, cur.count, time);
      watch.begin();
      const drawn = units.update(prev.ents, prev.count, cur.ents, cur.count, alpha, selected, time);
      combat.update(time);
      smoke.setTime(time);
      birds.update(time, dist);
      const view = cam.state();
      leaves.update(time, view.x, view.z, dist);
      buildings.update(cur.ents, cur.count, selectedBuilding, time);
      sea.update(cur.ents, cur.count, time);
      watch.commit();
      capitalFlags.update(cur.ents, cur.count, time);
      rally.update(time);
      finalImage.render();
      return drawn;
    },
    setFog: (fog) => terrain.setFog(fog),
    setTerritory: (owners) => terrain.setTerritory(owners),
    setTiles: (tiles) => terrain.setTiles(tiles),
    setGhost: (kind, tileX, tileY, valid, choice) => ghost.set(kind, tileX, tileY, valid, choice),
    setRally: (info) => rally.set(info),
    setHover: (handle, tone) => buildings.setHover(handle, tone),
    setNations(own) {
      // The city-states come after the players and the rebels (decision 0093).
      const next = [...own];
      init.cityStates.forEach((kind, i) => { next[init.playerCount + 1 + i] = cityStatePeople(kind); });
      nations = next;
      capitalFlags.setNations(next);
      buildings.setNations(next);
      heroes.setNations(next);
      units.setNations(next);
      combat.setNations(next);
    },
    pickGround(clientX, clientY) {
      const r = canvas.getBoundingClientRect();
      ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, cam.camera);
      const o = ray.ray.origin;
      const d = ray.ray.direction;
      if (d.y >= 0) return null;
      // Intersect the surface the eye sees (the ground, or the water over the sea bed): refine the plane height a few times.
      let h = 0;
      let x = 0;
      let z = 0;
      for (let i = 0; i < 4; i++) {
        const t = (h - o.y) / d.y;
        x = o.x + d.x * t;
        z = o.z + d.z * t;
        h = surfaceAt(x, z);
      }
      if (x < 0 || z < 0 || x >= width || z >= height) return null;
      return { x, z };
    },
    toScreen(x, z) {
      const r = canvas.getBoundingClientRect();
      tmp.set(x, surfaceAt(x, z), z).project(cam.camera);
      return { x: r.left + ((tmp.x + 1) / 2) * r.width, y: r.top + ((1 - tmp.y) / 2) * r.height, inFront: tmp.z < 1 };
    },
    viewCorners() {
      const corners: { x: number; z: number }[] = [];
      for (const [nx, ny] of [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const) {
        ndc.set(nx, ny);
        ray.setFromCamera(ndc, cam.camera);
        const o = ray.ray.origin;
        const d = ray.ray.direction;
        const t = d.y < -1e-3 ? -o.y / d.y : 2000;
        corners.push({ x: o.x + d.x * t, z: o.z + d.z * t });
      }
      return corners;
    },
    focusOn: (x, z) => cam.focusOn(x, z),
    celebrate: (x, z) => greatWorks.celebrate(x, z),
    combatEvents: () => [...combat.takeEvents(), ...greatWorks.takeEvents()],
    cameraState: () => cam.state(),
    setCameraState: (state) => cam.setState(state),
    resize,
    dispose() {
      finalImage.dispose();
      cam.dispose();
      renderer.dispose();
    },
  };
}

/** What the GPU calls itself, to spot software rasterisers. Empty when the browser does not say. */
function gpuDescription(renderer: WebGPURenderer): string {
  const backend = renderer.backend as unknown as {
    gl?: WebGL2RenderingContext;
    device?: { adapterInfo?: { vendor?: string; architecture?: string; device?: string; description?: string; isFallbackAdapter?: boolean } };
  };
  if (backend.gl) {
    const gl = backend.gl;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
  }
  const info = backend.device?.adapterInfo;
  if (!info) return '';
  if (info.isFallbackAdapter) return 'software';
  return [info.vendor, info.architecture, info.device, info.description].filter(Boolean).join(' ');
}
