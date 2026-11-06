/**
 * Rendering entry point. Reads snapshots; holds no gameplay authority.
 */
import { Color, DirectionalLight, Group, HemisphereLight, Scene, WebGPURenderer } from 'three/webgpu';
import { TEAM_COUNT } from '@truce-or-war/content';
import type { InitMessage } from '@truce-or-war/protocol';
import { CameraController } from './camera.js';
import { SKY_COLOR } from './palette.js';
import { createTerrain, stubTerritory } from './terrain.js';
import { createUnits } from './units.js';

export type Backend = 'webgpu' | 'webgl2';

export interface GameView {
  readonly backend: Backend;
  /** Draws a frame. `dt` in seconds; `alpha` blends prev to cur snapshot. */
  frame(dt: number, prev: Int32Array, cur: Int32Array, alpha: number): void;
  resize(): void;
  dispose(): void;
}

export interface ViewOptions {
  readonly forceWebGL: boolean;
  readonly terrainSeed: number;
  /** Start zoomed out over the whole map (used by the benchmark). */
  readonly overview: boolean;
}

export async function createGameView(canvas: HTMLCanvasElement, init: InitMessage, opts: ViewOptions): Promise<GameView> {
  const renderer = new WebGPURenderer({ canvas, antialias: true, forceWebGL: opts.forceWebGL });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  await renderer.init();
  const backend: Backend = 'isWebGPUBackend' in renderer.backend && renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';

  const scene = new Scene();
  scene.background = new Color(SKY_COLOR);
  scene.add(new HemisphereLight(0xeaf2ff, 0x5a5040, 1.6));
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.set(-0.6, 1, 0.4);
  scene.add(sun);

  const { width, height } = init.map;
  const terrain = createTerrain(width, height, opts.terrainSeed);
  terrain.setTerritory(stubTerritory(width, height, TEAM_COUNT, 44));
  scene.add(terrain.group);

  const unitGroup = new Group();
  scene.add(unitGroup);
  const units = createUnits(unitGroup, init.kinds, init.teams, terrain.heightfield);

  const cam = new CameraController(canvas, width, height, opts.overview);

  const resize = (): void => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    cam.resize(w, h);
  };
  resize();

  return {
    backend,
    frame(dt, prev, cur, alpha) {
      cam.update(dt);
      units.update(prev, cur, alpha);
      renderer.render(scene, cam.camera);
    },
    resize,
    dispose() {
      cam.dispose();
      renderer.dispose();
    },
  };
}
