/**
 * Sun and sky light, and the sun's shadow (decision 0055). Cosmetic only.
 *
 * The camera's pitch and yaw never change, so one shadow map fitted to the
 * ground the camera sees is enough: it covers a few tiles at the closest zoom
 * and the whole view at the farthest. Its box is snapped to whole texels so
 * shadows do not crawl while the view pans.
 */
import {
  DirectionalLight, HemisphereLight, type Material, type Mesh, type Object3D, PCFShadowMap, type PerspectiveCamera, type Scene, Vector3,
  type WebGPURenderer,
} from 'three/webgpu';
import type { QualityProfile } from './quality.js';

/** Toward the sun: a warm, fairly low sun from the upper left gives slopes and mountains their shape. */
export const SUN_DIRECTION = new Vector3(-0.72, 0.8, 0.4).normalize();
/** Tallest thing that can cast a shadow into view (mountain tops, tall trees), in tile units. */
const CASTER_HEIGHT = 9;
/** The shadow box grows in steps of this many tiles, so zooming does not resize it every frame. */
const BOX_STEP = 6;
/** Room left in front of the box toward the sun, for casters outside the view. */
const NEAR_MARGIN = 40;

/** Marks a mesh that must never cast or receive a shadow (selection rings, ghosts, bars, effects). */
export function noShadow<T extends Object3D>(obj: T): T {
  obj.userData.noShadow = true;
  return obj;
}

const shades = (m: Material | Material[]): boolean => {
  const one = Array.isArray(m) ? m[0] : m;
  if (!one || one.transparent) return false;
  return !(one as Material & { isMeshBasicMaterial?: boolean }).isMeshBasicMaterial;
};

/** Sets cast and receive flags on every lit, opaque mesh under `root`. */
export function applyShadowFlags(root: Object3D, on: boolean): void {
  root.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh) return;
    const ok = on && obj.userData.noShadow !== true && shades(mesh.material);
    // Small cover (grass, flowers, pebbles) takes shadows but casts none.
    mesh.castShadow = ok && obj.userData.receiveOnly !== true;
    mesh.receiveShadow = ok;
  });
}

/** Light-space axes: z toward the sun, x and y across it (as the shadow camera looks). */
function lightBasis(): { x: Vector3; y: Vector3; z: Vector3 } {
  const z = SUN_DIRECTION.clone();
  const x = new Vector3(0, 1, 0).cross(z).normalize();
  const y = z.clone().cross(x).normalize();
  return { x, y, z };
}

/**
 * The square shadow box (in light space) that holds the ground under the
 * camera's view up to CASTER_HEIGHT, snapped to texels. Pure, for tests.
 */
export function fitShadowBox(
  corners: readonly { x: number; y: number; z: number }[], mapSize: number,
): { cx: number; cy: number; size: number; zMin: number; zMax: number } {
  const { x, y, z } = lightBasis();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  const p = new Vector3();
  for (const c of corners) {
    p.set(c.x, c.y, c.z);
    const px = p.dot(x);
    const py = p.dot(y);
    const pz = p.dot(z);
    x0 = Math.min(x0, px); x1 = Math.max(x1, px);
    y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    z0 = Math.min(z0, pz); z1 = Math.max(z1, pz);
  }
  const size = Math.max(BOX_STEP, Math.ceil(Math.max(x1 - x0, y1 - y0) / BOX_STEP) * BOX_STEP);
  const texel = size / mapSize;
  return {
    cx: Math.round((x0 + x1) / 2 / texel) * texel,
    cy: Math.round((y0 + y1) / 2 / texel) * texel,
    size,
    zMin: z0,
    zMax: z1,
  };
}

export interface Lighting {
  setQuality(profile: QualityProfile): void;
  /** Fits the shadow to what the camera sees. Call once per frame after the camera moves. */
  update(camera: PerspectiveCamera): void;
}

export function createLighting(scene: Scene, renderer: WebGPURenderer, mapW: number, mapH: number): Lighting {
  scene.add(new HemisphereLight(0xe4eeff, 0x4f4636, 1.45));
  const basis = lightBasis();
  let mapSize = 0;
  let sun = new DirectionalLight(0xfff1dc, 2.5);
  scene.add(sun, sun.target);

  const corners: Vector3[] = Array.from({ length: 8 }, () => new Vector3());
  const ray = new Vector3();
  const origin = new Vector3();
  return {
    setQuality(profile) {
      // A new light rebuilds the shadow node, so the map size and filter both change cleanly.
      scene.remove(sun, sun.target);
      sun.dispose();
      sun = new DirectionalLight(0xfff1dc, 2.5);
      sun.position.copy(SUN_DIRECTION);
      scene.add(sun, sun.target);
      mapSize = profile.shadowMapSize;
      const on = mapSize > 0;
      renderer.shadowMap.enabled = on;
      renderer.shadowMap.type = PCFShadowMap;
      sun.castShadow = on;
      if (on) {
        sun.shadow.mapSize.set(mapSize, mapSize);
        sun.shadow.bias = -0.0006;
        sun.shadow.normalBias = 0.03;
        sun.shadow.radius = profile.shadowRadius;
        // The sky still lights shadowed ground; keep shadows readable, not black.
        sun.shadow.intensity = 0.8;
      }
      applyShadowFlags(scene, on);
    },
    update(camera) {
      if (mapSize === 0) return;
      camera.updateMatrixWorld();
      camera.getWorldPosition(origin);
      let k = 0;
      for (const [nx, ny] of [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const) {
        ray.set(nx * 1.05, ny * 1.05, 0.5).unproject(camera).sub(origin).normalize();
        for (const h of [0, CASTER_HEIGHT]) {
          const t = ray.y < -1e-3 ? (h - origin.y) / ray.y : 400;
          const c = corners[k++]!;
          c.set(
            Math.min(mapW + 2, Math.max(-2, origin.x + ray.x * t)),
            h,
            Math.min(mapH + 2, Math.max(-2, origin.z + ray.z * t)),
          );
        }
      }
      const box = fitShadowBox(corners, mapSize);
      const lift = box.zMax + NEAR_MARGIN;
      sun.position.copy(basis.x).multiplyScalar(box.cx).addScaledVector(basis.y, box.cy).addScaledVector(basis.z, lift);
      sun.target.position.copy(sun.position).sub(basis.z);
      sun.target.updateMatrixWorld();
      const cam = sun.shadow.camera;
      const half = box.size / 2;
      cam.left = -half;
      cam.right = half;
      cam.top = half;
      cam.bottom = -half;
      cam.near = 1;
      cam.far = lift - box.zMin + CASTER_HEIGHT;
      cam.updateProjectionMatrix();
    },
  };
}
