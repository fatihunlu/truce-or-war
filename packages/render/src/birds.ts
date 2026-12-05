/**
 * Birds (terrain look plan, phase 7). Cosmetic only.
 *
 * Small flocks visit the larger woods, gulls the larger lakes, and now and
 * then a flock passes high across the map on a wide arc. A flock comes in
 * from afar, wheels over its wood or lake for a minute or so on a wandering
 * centre and flies off again, then stays away for a few minutes, so no circle
 * goes round all match. Every bird flies a loose circle of its own around the
 * flock's centre, flapping and now and then gliding. The motion runs in the
 * shader from the animation clock: the CPU sets the flocks up once and never
 * touches them again.
 *
 * Birds fly under the cloud layer (clouds.ts), so the clouds hide them over
 * unexplored land. They are hidden when zoomed far out, where they would be
 * specks.
 */
import { TILE, TILE_TYPE_MASK } from '@truce-or-war/content';
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, MeshLambertNodeMaterial, type Node, type Object3D,
} from 'three/webgpu';
import { noShadow } from './lighting.js';
import {
  attribute, color, cos, float, fract, instancedBufferAttribute, mix, normalize, positionGeometry, sin, smoothstep, uniform, vec3,
} from 'three/tsl';

/** One flock site per square of this many tiles at most. */
export const FLOCK_CELL = 40;
/** Flocks of a kind keep at least this far apart. */
export const FLOCK_SPACING = 32;
/** Seconds a flock takes to fly in (and out), and from how far away, in tiles. */
export const ARRIVE = 14;
const ARRIVE_FROM = 36;
/** Period and stay of a flock that never leaves. */
const ALWAYS = 1e5;
/** Birds stay this far under the cloud layer's height (clouds.ts, 11). */
export const BIRD_CEILING = 9.6;
/** Birds are drawn while the camera is nearer than this (its distance from the ground it looks at). */
const SHOW_DIST = 150;
const HIDE_DIST = 175;

export interface Flock {
  readonly kind: 'woods' | 'lake' | 'passing';
  /** The flock is here for `stay` seconds out of every `period`, `offset` seconds into its cycle at time 0. */
  readonly period: number;
  readonly stay: number;
  readonly offset: number;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly height: number;
  readonly birds: number;
}

/** Depth of each tile of `type` into its area: 1 on its edge, 2 next in, and so on; 0 elsewhere. */
export function areaDepth(tiles: Uint8Array, width: number, height: number, type: number): Uint8Array {
  const depth = new Uint8Array(width * height);
  const is = (i: number): boolean => (tiles[i]! & TILE_TYPE_MASK) === type;
  const queue: number[] = [];
  for (let i = 0; i < tiles.length; i++) {
    if (!is(i)) continue;
    const x = i % width;
    const z = Math.floor(i / width);
    let edge = x === 0 || z === 0 || x === width - 1 || z === height - 1;
    for (let dz = -1; dz <= 1 && !edge; dz++) for (let dx = -1; dx <= 1; dx++) if (!is((z + dz) * width + x + dx)) edge = true;
    if (edge) {
      depth[i] = 1;
      queue.push(i);
    }
  }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]!;
    const x = i % width;
    const z = Math.floor(i / width);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= width || nz >= height) continue;
      const n = nz * width + nx;
      if (!is(n) || depth[n] !== 0) continue;
      depth[n] = Math.min(255, depth[i]! + 1);
      queue.push(n);
    }
  }
  return depth;
}

/**
 * How far a flock is from its circle at `time`: 0 wheeling over its place,
 * 1 far away, coming or going; -1 while it is away. The shader does the same.
 */
export function flockAway(f: Pick<Flock, 'period' | 'stay' | 'offset'>, time: number): number {
  const into = (((time + f.offset) % f.period) + f.period) % f.period;
  if (into >= f.stay) return -1;
  const smooth = (e0: number, e1: number, x: number): number => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  return 1 - smooth(0, ARRIVE, into) + smooth(f.stay - ARRIVE, f.stay, into);
}

/** Small seeded generator for placing flocks (cosmetic only). */
function rng(seed: number): () => number {
  let s = (seed ^ 0x6d2b79f5) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 0x100000000;
  };
}

/**
 * Where flocks fly: over the deepest wood and the deepest lake in each
 * FLOCK_CELL square (woods at least 3 tiles deep, lakes 2), and a few
 * passing flocks on wide arcs whose centres lie far outside the map.
 * `groundAt` gives the ground height, so a flock clears the hills and
 * mountains under its circle.
 */
export function placeFlocks(tiles: Uint8Array, width: number, height: number, seed: number, groundAt: (x: number, z: number) => number): Flock[] {
  const rnd = rng(seed);
  const woods = areaDepth(tiles, width, height, TILE.forest);
  const lakes = areaDepth(tiles, width, height, TILE.lake);
  const flocks: Flock[] = [];
  const clear = (x: number, z: number, r: number): number => {
    let top = groundAt(x, z);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      top = Math.max(top, groundAt(Math.min(width, Math.max(0, x + Math.cos(a) * r)), Math.min(height, Math.max(0, z + Math.sin(a) * r))));
    }
    return top;
  };
  for (let cz = 0; cz < height; cz += FLOCK_CELL) {
    for (let cx = 0; cx < width; cx += FLOCK_CELL) {
      for (const [kind, depth, least] of [['woods', woods, 3], ['lake', lakes, 2]] as const) {
        let best = -1;
        let bestDepth = least - 1;
        for (let z = cz; z < Math.min(height, cz + FLOCK_CELL); z++) {
          for (let x = cx; x < Math.min(width, cx + FLOCK_CELL); x++) {
            const d = depth[z * width + x]!;
            if (d > bestDepth) {
              bestDepth = d;
              best = z * width + x;
            }
          }
        }
        // Not every wood or lake has birds over it at once.
        if (best < 0 || rnd() < (kind === 'woods' ? 0.45 : 0.4)) continue;
        const x = (best % width) + 0.5;
        const z = Math.floor(best / width) + 0.5;
        if (flocks.some((f) => f.kind === kind && Math.hypot(f.x - x, f.z - z) < FLOCK_SPACING)) continue;
        const radius = kind === 'woods' ? 3 + rnd() * 4 : 2.5 + rnd() * 3;
        const lift = kind === 'woods' ? 3.6 + rnd() * 1.6 : 2.2 + rnd() * 1.4;
        // Here for 40 to 75 seconds out of every 2.5 to 5 minutes.
        const period = 150 + rnd() * 150;
        flocks.push({
          kind, x, z, radius, height: Math.min(BIRD_CEILING, clear(x, z, radius + 1.5) + lift), birds: kind === 'woods' ? 5 + Math.floor(rnd() * 5) : 2 + Math.floor(rnd() * 3),
          period, stay: 40 + rnd() * 35, offset: rnd() * period,
        });
      }
    }
  }
  // Passing flocks: arcs so wide they cross the map almost straight.
  const passing = Math.max(1, Math.round((width * height) / (128 * 128)));
  for (let i = 0; i < passing; i++) {
    const a = rnd() * Math.PI * 2;
    const radius = Math.max(width, height) * 1.6 + rnd() * 120;
    // The centre lies outside the map, so the arc passes through it at about `inset` from that side.
    const inset = (0.25 + rnd() * 0.5) * Math.max(width, height) * 0.5;
    const reach = radius + Math.max(width, height) * 0.5 - inset;
    // Their arc keeps them over the map only now and then, so they never leave it.
    flocks.push({
      kind: 'passing', x: width / 2 + Math.cos(a) * reach, z: height / 2 + Math.sin(a) * reach, radius, height: BIRD_CEILING - 0.3, birds: 5 + Math.floor(rnd() * 4),
      period: ALWAYS, stay: ALWAYS, offset: ARRIVE * 2 + rnd() * 1000,
    });
  }
  return flocks;
}

/**
 * One bird, beak toward +x, wings along z: a small body and two swept wings
 * that fold up and down about the body. `wing` is 1 on the wings, 0 on the
 * body, for the flap in the shader. Drawn from both sides.
 */
export function birdGeometry(): BufferGeometry {
  const pos: number[] = [];
  const wing: number[] = [];
  const tri = (a: number[], b: number[], c: number[], w: number): void => {
    pos.push(...a, ...b, ...c);
    wing.push(w, w, w);
  };
  // Body: a thin ridge from nose to tail.
  const nose = [0.16, 0, 0];
  const tail = [-0.16, 0.005, 0];
  const top = [0, 0.035, 0];
  tri(nose, top, [0, 0, 0.03], 0);
  tri(nose, [0, 0, -0.03], top, 0);
  tri(tail, [0, 0, 0.03], top, 0);
  tri(tail, top, [0, 0, -0.03], 0);
  for (const side of [1, -1]) tri([0.06, 0.01, side * 0.03], [-0.05, 0.01, side * 0.03], [-0.07, 0.01, side * 0.27], 1);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('wing', new BufferAttribute(new Float32Array(wing), 1));
  return g;
}

export interface Birds {
  readonly mesh: InstancedMesh | null;
  readonly flocks: readonly Flock[];
  /** Animation clock in seconds, and the camera's distance (birds hide when far out). */
  update(time: number, cameraDistance: number): void;
  /** Medium and High draw birds; Low does not. */
  setEnabled(on: boolean): void;
}

/** Pale birds read best over the dark woods; gulls are whiter still. */
const PALE = 0xd9d3c7;
const GULL = 0xf3f3ef;
/** Wingspan in tiles is about 0.54 times this. */
const BIRD_SCALE = 1.9;

export function createBirds(parent: Object3D, tiles: Uint8Array, width: number, height: number, seed: number, groundAt: (x: number, z: number) => number): Birds {
  const flocks = placeFlocks(tiles, width, height, seed, groundAt);
  const total = flocks.reduce((n, f) => n + f.birds, 0);
  const time = uniform(0);
  const show = uniform(1);
  if (total === 0) return { mesh: null, flocks, update() {}, setEnabled() {} };
  const rnd = rng(seed + 77);
  // Per bird: its circle's centre (x, z), radius and height; its angular speed, phase, flap beat and colour;
  // its flock's visits (period, stay, offset) and the flock's own beat (where it comes from and goes, how its centre wanders).
  const circle = new Float32Array(total * 4);
  const motion = new Float32Array(total * 4);
  const visit = new Float32Array(total * 4);
  let n = 0;
  for (const f of flocks) {
    const dir = rnd() < 0.5 ? -1 : 1;
    // Woods birds fly about 2.6 tiles a second, gulls slower, passing flocks steadily.
    const speed = f.kind === 'lake' ? 1.8 : f.kind === 'woods' ? 2.6 : 3;
    const phase0 = rnd() * Math.PI * 2;
    const flockBeat = rnd();
    for (let b = 0; b < f.birds; b++, n++) {
      visit.set([f.period, f.stay, f.offset, flockBeat], n * 4);
      // A loose flock: each bird a little off the others in radius, height and place along the circle.
      const spread = f.kind === 'passing' ? 1.6 : 1;
      const r = f.radius + (rnd() - 0.5) * 1.6 * spread;
      circle.set([f.x, f.z, r, f.height + (rnd() - 0.5) * 0.7], n * 4);
      const along = (rnd() - 0.5) * 2.4 * spread;
      motion.set([(dir * speed) / r, phase0 + along / r, rnd() * 100, f.kind === 'lake' ? 1 : 0], n * 4);
    }
  }
  const circleAttr = new InstancedBufferAttribute(circle, 4);
  const motionAttr = new InstancedBufferAttribute(motion, 4);
  const visitAttr = new InstancedBufferAttribute(visit, 4);
  const c = instancedBufferAttribute<'vec4'>(circleAttr, 'vec4');
  const m = instancedBufferAttribute<'vec4'>(motionAttr, 'vec4');
  const v = instancedBufferAttribute<'vec4'>(visitAttr, 'vec4');
  const omega = m.x;
  const beat = m.z;
  const flockBeat = v.w.mul(6.2831853);
  /** Seconds into the flock's cycle at time `t`. */
  const cycle = (t: Node<'float'>): Node<'float'> => fract(t.add(v.z).div(v.x)).mul(v.x);

  /** Where the bird is at time `t` (as flockAway, then its circle). */
  const at = (t: Node<'float'>): Node<'vec3'> => {
    const into = cycle(t);
    const arriving = float(1).sub(smoothstep(0, ARRIVE, into));
    const leaving = smoothstep(v.y.sub(ARRIVE), v.y, into);
    // In from one side and off to another, easing in and out.
    const from = vec3(cos(flockBeat), 0, sin(flockBeat)).mul(arriving.mul(arriving).mul(ARRIVE_FROM));
    const to = vec3(cos(flockBeat.add(2.1)), 0, sin(flockBeat.add(2.1))).mul(leaving.mul(leaving).mul(ARRIVE_FROM));
    // The flock's centre wanders and each circle breathes, so the paths never close on themselves.
    const cx = c.x.add(sin(t.mul(0.023).add(flockBeat)).mul(2.5));
    const cz = c.y.add(cos(t.mul(0.019).add(flockBeat.mul(1.3))).mul(2.5));
    const angle = m.y.add(omega.mul(t));
    const radius = c.z.mul(sin(t.mul(0.07).add(beat)).mul(0.12).add(1));
    return vec3(cx.add(cos(angle).mul(radius)), c.w.add(sin(t.mul(0.5).add(beat)).mul(0.25)), cz.add(sin(angle).mul(radius))).add(from).add(to);
  };
  const centre = at(time);
  // Heading: the way the bird is going, from where it will be a moment later.
  const ahead = at(time.add(0.1)).sub(centre);
  const forward = normalize(vec3(ahead.x, 0, ahead.z));
  const side = vec3(forward.z.negate(), 0, forward.x);
  const sign = omega.sign();
  // Drawn only during its flock's visit, appearing and vanishing far away.
  const into = cycle(time);
  const here = smoothstep(0, 1.5, into).mul(float(1).sub(smoothstep(v.y.sub(1.5), v.y, into)));
  // Flap, with spells of gliding on slightly raised wings.
  const gliding = smoothstep(0.3, 0.7, sin(time.mul(0.33).add(beat.mul(1.7))));
  const flap = sin(time.mul(mix(float(11), float(7), m.w)).add(beat.mul(5))).mul(0.75).mul(float(1).sub(gliding)).add(gliding.mul(0.12));
  const wing = attribute<'float'>('wing', 'float');
  const p = positionGeometry;
  // Wings fold about the body: the tip rises and comes in as the wing lifts. A slight bank into the turn.
  const out = p.z.abs().mul(wing);
  const local = vec3(p.x, p.y.add(out.mul(sin(flap))).sub(p.z.mul(sign).mul(0.25)), mix(p.z, p.z.mul(cos(flap)), wing));
  const size = show.mul(BIRD_SCALE).mul(here);
  const world = forward.mul(local.x).add(vec3(0, local.y, 0)).add(side.mul(local.z)).mul(size).add(centre);

  const material = new MeshLambertNodeMaterial({ flatShading: true, side: DoubleSide });
  material.positionNode = world;
  material.colorNode = mix(color(new Color(PALE)), color(new Color(GULL)), m.w);

  // No shadows: from this height a bird's shadow lands tiles away from it and reads as a stray speck.
  const mesh = noShadow(new InstancedMesh(birdGeometry(), material, total));
  mesh.name = 'birds';
  mesh.frustumCulled = false;
  mesh.count = total;
  parent.add(mesh);
  let enabled = true;
  return {
    mesh,
    flocks,
    update(t, dist) {
      time.value = t;
      // Fade out by shrinking between the two distances.
      show.value = 1 - Math.min(1, Math.max(0, (dist - SHOW_DIST) / (HIDE_DIST - SHOW_DIST)));
      mesh.visible = enabled && show.value > 0;
    },
    setEnabled(on) {
      enabled = on;
      mesh.visible = on && show.value > 0;
    },
  };
}
