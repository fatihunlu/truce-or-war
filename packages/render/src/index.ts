/**
 * Rendering entry point. Reads snapshots; holds no gameplay authority.
 */
import { Color, DirectionalLight, Group, HemisphereLight, Raycaster, Scene, Vector2, Vector3, WebGPURenderer } from 'three/webgpu';
import type { InitMessage, RallyInfo } from '@truce-or-war/protocol';
import { createRally } from './rally.js';
import { createCapitalFlags } from './flags.js';
import { createCombatFx, type CombatEvent } from './combat.js';
import { CameraController, type CameraState } from './camera.js';
import { SKY_COLOR } from './palette.js';
import { createBuildings, type HoverTone } from './buildings.js';
export type { HoverTone } from './buildings.js';
export type { CameraState } from './camera.js';
export type { CombatEvent, CombatSound } from './combat.js';
import { createGhost } from './ghost.js';
import { createTerrain } from './terrain.js';
import { createUnits } from './units.js';
import { createWatch } from './watch.js';

export type Backend = 'webgpu' | 'webgl2';

export interface Snapshot {
  readonly ents: Int32Array;
  readonly count: number;
}

import type { Models } from './models.js';

export { loadModels, type Models } from './models.js';

export interface GameView {
  readonly backend: Backend;
  /** Draws a frame and returns the number of units drawn. `alpha` blends prev to cur. */
  frame(dt: number, prev: Snapshot, cur: Snapshot, alpha: number, selected: ReadonlySet<number>, selectedBuilding: number): number;
  /** Owner per tile (255 = none). */
  setTerritory(owners: Uint8Array): void;
  /** Placement ghost for building `kind` at a footprint origin; kind -1 hides it. */
  setGhost(kind: number, tileX: number, tileY: number, valid: boolean): void;
  /** The selected building's rally flag (from the digest), or null to hide it. */
  setRally(rally: RallyInfo | null): void;
  /** Highlights the building under the cursor that the selection can act on (0 = none). */
  setHover(handle: number, tone: HoverTone): void;
  /** Nation index per side (from the digest); capitals fly their owner's flag. */
  setNations(nations: readonly number[]): void;
  /** Ground point (tile units) under a client-space pixel, or null if the ray misses the map. */
  pickGround(clientX: number, clientY: number): { x: number; z: number } | null;
  /** Projects a ground point (tile units) to client-space pixels. */
  toScreen(x: number, z: number): { x: number; y: number; inFront: boolean };
  /** Ground points under the four canvas corners (for the minimap view outline). */
  viewCorners(): { x: number; z: number }[];
  focusOn(x: number, z: number): void;
  /** Sounds of the fighting drawn since the last call (strikes, shots, hits, falls), with where they happened. */
  combatEvents(): CombatEvent[];
  /** Camera focus (tile units) and distance. */
  cameraState(): CameraState;
  setCameraState(state: CameraState): void;
  setFog(fog: Uint8Array): void;
  resize(): void;
  setEdgePan(on: boolean): void;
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

  const scene = new Scene();
  scene.background = new Color(SKY_COLOR);
  scene.add(new HemisphereLight(0xe4eeff, 0x4f4636, 1.45));
  // A warm, low-ish sun from the upper left gives slopes and mountains their shape.
  const sun = new DirectionalLight(0xfff1dc, 2.5);
  sun.position.set(-0.7, 0.85, 0.35);
  scene.add(sun);

  const { width, height } = init.map;
  const terrain = createTerrain(width, height, init.tiles, opts.cosmeticSeed, opts.models ?? null, init.starts);
  scene.add(terrain.group);

  const unitGroup = new Group();
  scene.add(unitGroup);
  const combat = createCombatFx(unitGroup, terrain.heightfield);
  // The city watch: Guardhouse rounds and officers on duty, one rig (decision 0053).
  const watch = createWatch(unitGroup, terrain.heightfield, opts.models ?? null, { width, height, tiles: init.tiles });
  const units = createUnits(unitGroup, init.capacity, terrain.heightfield, opts.models ?? null, combat, watch);
  const buildings = createBuildings(unitGroup, terrain.heightfield, opts.models ?? null, (x, z, half) => terrain.flatten(x, z, half), watch);
  const ghost = createGhost(unitGroup, terrain.heightfield, opts.models ?? null);
  const rally = createRally(unitGroup, terrain.heightfield, opts.models ?? null, init.humanPlayer);
  const capitalFlags = createCapitalFlags(unitGroup, terrain.heightfield);

  const cam = new CameraController(canvas, width, height, opts.overview);
  const home = init.starts[init.humanPlayer];
  if (home && !opts.overview) cam.focusOn(home.x, home.y);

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

  return {
    backend,
    setEdgePan(on) {
      cam.edgePan = on;
    },
    setPaused(on) {
      paused = on;
    },
    frame(dt, prev, cur, alpha, selected, selectedBuilding) {
      cam.update(dt);
      // The animation clock stands still while paused; the camera keeps moving.
      if (!paused) time += dt;
      terrain.update(cam.camera, dt, time);
      combat.observe(cur.ents, cur.count, time);
      watch.begin();
      const drawn = units.update(prev.ents, prev.count, cur.ents, cur.count, alpha, selected, time);
      combat.update(time);
      buildings.update(cur.ents, cur.count, selectedBuilding, time);
      watch.commit();
      capitalFlags.update(cur.ents, cur.count, time);
      rally.update(time);
      renderer.render(scene, cam.camera);
      return drawn;
    },
    setFog: (fog) => terrain.setFog(fog),
    setTerritory: (owners) => terrain.setTerritory(owners),
    setGhost: (kind, tileX, tileY, valid) => ghost.set(kind, tileX, tileY, valid),
    setRally: (info) => rally.set(info),
    setHover: (handle, tone) => buildings.setHover(handle, tone),
    setNations: (nations) => capitalFlags.setNations(nations),
    pickGround(clientX, clientY) {
      const r = canvas.getBoundingClientRect();
      ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, cam.camera);
      const o = ray.ray.origin;
      const d = ray.ray.direction;
      if (d.y >= 0) return null;
      // Intersect the height-adjusted ground: refine the plane height a few times.
      let h = 0;
      let x = 0;
      let z = 0;
      for (let i = 0; i < 4; i++) {
        const t = (h - o.y) / d.y;
        x = o.x + d.x * t;
        z = o.z + d.z * t;
        h = terrain.heightfield.sample(x, z);
      }
      if (x < 0 || z < 0 || x >= width || z >= height) return null;
      return { x, z };
    },
    toScreen(x, z) {
      const r = canvas.getBoundingClientRect();
      tmp.set(x, terrain.heightfield.sample(x, z), z).project(cam.camera);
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
    combatEvents: () => combat.takeEvents(),
    cameraState: () => cam.state(),
    setCameraState: (state) => cam.setState(state),
    resize,
    dispose() {
      cam.dispose();
      renderer.dispose();
    },
  };
}
