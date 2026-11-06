/**
 * Rendering entry point. Reads snapshots; holds no gameplay authority.
 */
import { Color, DirectionalLight, Group, HemisphereLight, Scene, WebGPURenderer } from 'three/webgpu';
import type { InitMessage } from '@truce-or-war/protocol';
import { CameraController } from './camera.js';
import { SKY_COLOR } from './palette.js';
import { createTerrain, stubTerritory } from './terrain.js';
import { createUnits } from './units.js';

export type Backend = 'webgpu' | 'webgl2';

export interface Snapshot {
  readonly ents: Int32Array;
  readonly count: number;
}

export interface GameView {
  readonly backend: Backend;
  /** Draws a frame and returns the number of units drawn. `alpha` blends prev to cur. */
  frame(dt: number, prev: Snapshot, cur: Snapshot, alpha: number): number;
  setFog(fog: Uint8Array): void;
  resize(): void;
  dispose(): void;
}

export interface ViewOptions {
  readonly forceWebGL: boolean;
  /** Seed for cosmetic variation only. */
  readonly cosmeticSeed: number;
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
  const terrain = createTerrain(width, height, init.tiles, opts.cosmeticSeed);
  terrain.setTerritory(stubTerritory(width, height, init.starts, 30));
  scene.add(terrain.group);

  const unitGroup = new Group();
  scene.add(unitGroup);
  const units = createUnits(unitGroup, init.capacity, terrain.heightfield);

  const cam = new CameraController(canvas, width, height, opts.overview);
  const home = init.starts[init.humanPlayer];
  if (home && !opts.overview) cam.focusOn(home.x, home.y);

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
      const drawn = units.update(prev.ents, prev.count, cur.ents, cur.count, alpha);
      renderer.render(scene, cam.camera);
      return drawn;
    },
    setFog: (fog) => terrain.setFog(fog),
    resize,
    dispose() {
      cam.dispose();
      renderer.dispose();
    },
  };
}
