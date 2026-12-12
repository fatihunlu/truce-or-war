/**
 * Falling leaves (terrain look plan, phase 7). Cosmetic only, on High, at
 * close zoom.
 *
 * Now and then a leaf comes loose from a leafy tree near the point the
 * camera looks at and flutters down to the ground, drifting with the wind.
 * The trees that drop leaves are picked again when the view moves a couple
 * of tiles; the fall itself runs in the shader from the animation clock.
 */
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, MeshLambertNodeMaterial, type Object3D,
} from 'three/webgpu';
import { color, cos, float, fract, instancedBufferAttribute, mix, positionGeometry, sin, smoothstep, uniform, vec3 } from 'three/tsl';
import { noShadow } from './lighting.js';
import { hash2 } from './noise.js';
import { WIND } from './smoke.js';

/** Trees within this many tiles of the view's centre drop leaves. */
export const LEAF_RADIUS = 14;
/** Share of those trees with a leaf falling at any time. */
export const LEAF_SHARE = 0.3;
export const MAX_LEAVES = 400;
/** Seconds from a leaf coming loose to it lying on the ground and fading. */
const LEAF_LIFE = 7;
/** Leaves show while the camera is nearer than this, and are gone beyond FAR. */
const NEAR = 30;
const FAR = 42;
/** Refill when the view's centre has moved this many tiles. */
const REFILL_STEP = 2;
const CELL = 8;

/** A leafy tree: where it stands and how high its crown is above the ground. */
export interface LeafyTree {
  readonly x: number;
  readonly z: number;
  readonly crown: number;
  /** Felled with its tile's forest (a city's clearing, decision 0070): drops no more leaves. */
  felled?: boolean;
}

/**
 * The trees near (cx, cz) that drop a leaf, by a fixed draw per tree, so the
 * same trees drop leaves whenever the view comes back. At most MAX_LEAVES.
 */
export function leafTrees(trees: readonly LeafyTree[], cells: ReadonlyMap<number, readonly number[]>, cx: number, cz: number, seed: number): number[] {
  const out: number[] = [];
  const r2 = LEAF_RADIUS * LEAF_RADIUS;
  for (let gz = Math.floor((cz - LEAF_RADIUS) / CELL); gz <= Math.floor((cz + LEAF_RADIUS) / CELL); gz++) {
    for (let gx = Math.floor((cx - LEAF_RADIUS) / CELL); gx <= Math.floor((cx + LEAF_RADIUS) / CELL); gx++) {
      for (const i of cells.get(gz * 4096 + gx) ?? []) {
        const t = trees[i]!;
        if (t.felled || (t.x - cx) ** 2 + (t.z - cz) ** 2 > r2) continue;
        if (hash2(Math.floor(t.x * 16), Math.floor(t.z * 16), seed + 4243) >= LEAF_SHARE) continue;
        out.push(i);
        if (out.length >= MAX_LEAVES) return out;
      }
    }
  }
  return out;
}

/** A small leaf: a diamond along x, bent a little along its middle. */
function leafGeometry(): BufferGeometry {
  const tip = [0.07, 0, 0];
  const stem = [-0.07, 0, 0];
  const l = [0, 0.008, 0.035];
  const r = [0, 0.008, -0.035];
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([...tip, ...l, ...stem, ...tip, ...stem, ...r]), 3));
  return g;
}

export interface Leaves {
  readonly mesh: InstancedMesh | null;
  /** Animation clock, the view's centre (tiles) and the camera's distance. */
  update(time: number, cx: number, cz: number, dist: number): void;
  setEnabled(on: boolean): void;
}

export function createLeaves(parent: Object3D, trees: readonly LeafyTree[], groundAt: (x: number, z: number) => number, seed: number): Leaves {
  if (trees.length === 0) return { mesh: null, update() {}, setEnabled() {} };
  const cells = new Map<number, number[]>();
  trees.forEach((t, i) => {
    const key = Math.floor(t.z / CELL) * 4096 + Math.floor(t.x / CELL);
    let list = cells.get(key);
    if (!list) cells.set(key, (list = []));
    list.push(i);
  });

  const time = uniform(0);
  const show = uniform(0);
  // Per leaf: the tree (x, z), the crown's height and the ground's height under it; then its phase.
  const fall = new Float32Array(MAX_LEAVES * 4);
  const beat = new Float32Array(MAX_LEAVES);
  const fallAttr = new InstancedBufferAttribute(fall, 4);
  const beatAttr = new InstancedBufferAttribute(beat, 1);
  const f = instancedBufferAttribute<'vec4'>(fallAttr, 'vec4');
  const phase = instancedBufferAttribute<'float'>(beatAttr, 'float');

  const age = fract(time.div(LEAF_LIFE).add(phase));
  // Most of the life falling, then a moment lying on the ground before it fades.
  const drop = smoothstep(0, 0.8, age);
  const wander = phase.mul(37.7);
  const flutter = vec3(sin(age.mul(11).add(wander)).mul(0.35), 0, cos(age.mul(8).add(wander)).mul(0.3)).mul(drop.mul(float(1).sub(drop)).mul(2.2));
  const drift = drop.mul(1.4);
  // Leaves come loose around the crown, not all from its middle.
  const start = vec3(sin(wander).mul(0.35), 0, cos(wander.mul(1.3)).mul(0.35));
  const centre = vec3(f.x, mix(f.z, f.w.add(0.02), drop), f.y).add(start).add(flutter).add(vec3(drift.mul(WIND[0]), 0, drift.mul(WIND[1])));
  const spin = age.mul(14).add(wander);
  const rock = sin(age.mul(9).add(wander)).mul(0.9).mul(float(1).sub(smoothstep(0.78, 0.82, age)));
  const p = positionGeometry;
  // Turn about y as it spins, rock about x as it flutters (flat once it lands).
  const rocked = vec3(p.x, p.y.mul(cos(rock)).sub(p.z.mul(sin(rock))), p.y.mul(sin(rock)).add(p.z.mul(cos(rock))));
  const turned = vec3(rocked.x.mul(cos(spin)).sub(rocked.z.mul(sin(spin))), rocked.y, rocked.x.mul(sin(spin)).add(rocked.z.mul(cos(spin))));
  const size = show.mul(smoothstep(0, 0.04, age)).mul(float(1).sub(smoothstep(0.9, 1, age))).mul(2);

  const material = new MeshLambertNodeMaterial({ flatShading: true, side: DoubleSide });
  material.positionNode = turned.mul(size).add(centre);
  // Yellow and rust leaves, a few still green.
  const hue = fract(phase.mul(13.1));
  material.colorNode = mix(mix(color(new Color(0x8fae3c)), color(new Color(0xe0b23a)), smoothstep(0, 0.4, hue)), color(new Color(0xc7652c)), smoothstep(0.55, 1, hue));

  const mesh = noShadow(new InstancedMesh(leafGeometry(), material, MAX_LEAVES));
  mesh.name = 'leaves';
  mesh.userData.fall = fallAttr;
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  parent.add(mesh);
  let enabled = false;
  let lastX = Infinity;
  let lastZ = Infinity;

  return {
    mesh,
    update(t, cx, cz, dist) {
      time.value = t;
      show.value = 1 - Math.min(1, Math.max(0, (dist - NEAR) / (FAR - NEAR)));
      mesh.visible = enabled && show.value > 0;
      if (!mesh.visible || Math.hypot(cx - lastX, cz - lastZ) < REFILL_STEP) return;
      lastX = cx;
      lastZ = cz;
      const picked = leafTrees(trees, cells, cx, cz, seed);
      picked.forEach((i, n) => {
        const tr = trees[i]!;
        const ground = groundAt(tr.x, tr.z);
        fall.set([tr.x, tr.z, ground + tr.crown, ground], n * 4);
        beat[n] = hash2(Math.floor(tr.x * 16), Math.floor(tr.z * 16), seed + 4919);
      });
      mesh.count = picked.length;
      fallAttr.needsUpdate = true;
      beatAttr.needsUpdate = true;
    },
    setEnabled(on) {
      enabled = on;
      if (!on) mesh.visible = false;
    },
  };
}
