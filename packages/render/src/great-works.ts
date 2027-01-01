/**
 * The show of a Great Work (decision 0092). Cosmetic only.
 *
 * - While it is built, the work rises from its foundations: the model is cut
 *   at the height the builders have reached, scaffolding stands round it and
 *   a crane swings stones across. The cut runs in the vertex shader: points
 *   above it are pressed down to it, and what lies wholly above is not drawn.
 * - Finished, the scaffolding comes down, rockets go up over it and the
 *   townspeople dance before its gate.
 * - When it falls it sinks away in its own dust and leaves clean ground: no
 *   ruin of a real place is shown.
 * - A match won by one ends with rockets over it for as long as one looks.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, IcosahedronGeometry, Matrix4, Mesh, MeshBasicNodeMaterial, MeshLambertNodeMaterial, Quaternion, Vector3, Euler, type Group } from 'three/webgpu';
import { min, normalLocal, positionLocal, uniform, vec3 } from 'three/tsl';
import { copiesOf, showCopies } from './copies.js';
import type { CombatEvent } from './combat.js';
import type { Model } from './models.js';
import type { Heightfield } from './terrain.js';

/** Half the footprint of a Great Work, in tiles. */
const HALF = 2.5;
/** The scaffolding stands this far from the middle. */
const RING = 2.36;
/** What shows from the start: the paving and the first courses. */
const FOUNDATION = 0.14;
/** The scaffolding reaches this far over the walls. */
const OVER = 0.45;
const LEVEL = 0.62;
/** Seconds the scaffolding takes to come down, the rockets go on, and the people dance. */
export const STRIKE_S = 1.6;
export const SHOW_S = 16;
export const DANCE_S = 34;
/** Seconds a work takes to sink away. */
export const FALL_S = 3.6;
const MAX_BOXES = 3000;
const MAX_PARTICLES = 2600;
const DANCERS = 18;

/** How high the walls stand at `built` (0 to 1) of a model `height` tall. */
export function wallsAt(built: number, height: number): number {
  const b = Math.min(1, Math.max(0, built));
  return FOUNDATION + (height + 0.02 - FOUNDATION) * b;
}

/** A model's triangles in the order of their lowest point, and those heights: the first n are what a cut has reached. */
export interface Rising {
  readonly geometry: BufferGeometry;
  readonly lows: Float32Array;
}

export function risingGeometry(source: BufferGeometry): Rising {
  const flat = source.index ? source.toNonIndexed() : source;
  const position = flat.getAttribute('position').array as Float32Array;
  const count = Math.floor(position.length / 9);
  const low = new Float32Array(count);
  for (let i = 0; i < count; i++) low[i] = Math.min(position[i * 9 + 1]!, position[i * 9 + 4]!, position[i * 9 + 7]!);
  const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => low[a]! - low[b]!);
  const geometry = new BufferGeometry();
  for (const name of ['position', 'color']) {
    const from = flat.getAttribute(name)?.array as Float32Array | undefined;
    if (!from) continue;
    const to = new Float32Array(count * 9);
    order.forEach((t, i) => to.set(from.subarray(t * 9, t * 9 + 9), i * 9));
    geometry.setAttribute(name, new BufferAttribute(to, 3));
  }
  return { geometry, lows: Float32Array.from(order, (t) => low[t]!) };
}

/** How many triangles begin below the cut. */
export function reached(lows: Float32Array, cut: number): number {
  let a = 0;
  let b = lows.length;
  while (a < b) {
    const mid = (a + b) >> 1;
    if (lows[mid]! < cut) a = mid + 1;
    else b = mid;
  }
  return a;
}

/** A Great Work as buildings.ts sees it this frame. */
export interface SeenWork {
  readonly handle: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly team: Color;
  readonly model: Model;
  readonly constructing: boolean;
  /** Share built, 0 to 1. */
  readonly built: number;
  /** Drawn as last seen, under fog. */
  readonly remembered: boolean;
}

export interface GreatWorksScene {
  /** Starts this frame's list of works. */
  begin(): void;
  /** One seen this frame. A work under construction is drawn here; returns how high it stands, or -1 for a finished one. */
  show(work: SeenWork): number;
  /** Draws what `show` listed, and the rockets, the people and the dust. */
  commit(time: number): void;
  /** The match is won: rockets over the work at (x, z), without end. */
  celebrate(x: number, z: number): void;
  /** Sounds since the last call. */
  takeEvents(): CombatEvent[];
}

interface Track extends Omit<SeenWork, 'built'> {
  built: number;
  seen: number;
  /** When it was finished in sight, or -1. */
  doneAt: number;
}

interface Fall {
  readonly track: Track;
  readonly at: number;
}

interface Particle {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  gravity: number;
  drag: number;
  size0: number;
  size1: number;
  at: number;
  life: number;
  color: Color;
}

interface Rocket {
  x: number; y: number; z: number;
  vx: number; vz: number;
  /** Where it bursts. */
  top: number;
  at: number;
  life: number;
  color: Color;
}

const TIMBER = new Color(0xa9814f);
const TIMBER_DARK = new Color(0x7d5c38);
const PLANK = new Color(0xc9a56c);
const ROPE = new Color(0xe6d8b4);
const STONE = new Color(0xb9b3a6);
const IRON = new Color(0x4a4d52);
const DUST = [new Color(0xc9bda6), new Color(0xb5a78d), new Color(0xd8cfbd)] as const;
const RUBBLE = new Color(0x8f8576);
const FLASH = new Color(0xfff4cf);
const FIREWORKS = [new Color(0xffc93c), new Color(0xff6b4a), new Color(0x63e08b), new Color(0xf6f2ff), new Color(0xff8ad0)] as const;
const SKIN = [new Color(0xe6b98f), new Color(0xc98f62), new Color(0xf0cba6)] as const;
const CLOTHES = [new Color(0xc9553c), new Color(0x4a7fae), new Color(0xe3c06a), new Color(0x6f9a58), new Color(0xe9e1cf), new Color(0x8f5f8a)] as const;

const SCAFFOLD_TINT = new Color(0xf1e6cf);
const MEMORY = new Color(0x9aa1aa);
const WHITE = new Color(0xffffff);

export function createGreatWorks(parent: Group, hf: Heightfield): GreatWorksScene {
  const tracks = new Map<number, Track>();
  const falls: Fall[] = [];
  const particles: Particle[] = [];
  const rockets: Rocket[] = [];
  let events: CombatEvent[] = [];
  let frame = 0;
  let last = 0;
  let endless: { x: number; z: number; since: number } | null = null;
  // Cosmetic randomness only.
  let seed = 0x1f83d9ab;
  const rnd = (): number => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 0xffffffff;
  };

  // One material for every work that rises or falls: the cut and the tint are each mesh's own.
  const cut = uniform(0).onObjectUpdate(({ object }) => (object?.userData['cut'] as number | undefined) ?? 1e3);
  const tint = uniform(new Color()).onObjectUpdate(({ object }) => (object?.userData['tint'] as Color | undefined) ?? WHITE);
  const material = new MeshLambertNodeMaterial({ flatShading: true, vertexColors: true });
  material.positionNode = vec3(positionLocal.x, min(positionLocal.y, cut), positionLocal.z);
  material.colorNode = tint;
  interface Shown {
    readonly model: Model;
    readonly body: Mesh;
    readonly team: Mesh | null;
    readonly parts: readonly { readonly mesh: Mesh; readonly lows: Float32Array }[];
  }
  const shown = new Map<number, Shown>();
  const meshOf = (rising: Rising): Mesh => {
    const m = new Mesh(rising.geometry, material);
    m.frustumCulled = false;
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData['tint'] = new Color();
    parent.add(m);
    return m;
  };
  // A speck far under the ground, so the renderer prepares the shader while the match opens and not when the first work is begun.
  const speck = meshOf(risingGeometry(new BoxGeometry(0.01, 0.01, 0.01).toNonIndexed().setAttribute('color', new BufferAttribute(new Float32Array(108), 3))));
  speck.position.y = -60;

  const open = (handle: number, model: Model): Shown => {
    const old = shown.get(handle);
    if (old?.model === model) return old;
    if (old) close(handle);
    const body = risingGeometry(model.body);
    const team = model.team ? risingGeometry(model.team) : null;
    const s: Shown = { model, body: meshOf(body), team: team ? meshOf(team) : null, parts: [] };
    const parts = [{ mesh: s.body, lows: body.lows }, ...(s.team && team ? [{ mesh: s.team, lows: team.lows }] : [])];
    const full = { ...s, parts };
    shown.set(handle, full);
    return full;
  };
  const close = (handle: number): void => {
    const s = shown.get(handle);
    if (!s) return;
    for (const { mesh } of s.parts) {
      parent.remove(mesh);
      mesh.geometry.dispose();
    }
    shown.delete(handle);
  };
  /** Draws a work up to `height`, its base at `y`. */
  const draw = (handle: number, w: Track, height: number, y: number, dress: Color, lean = 0): void => {
    const s = open(handle, w.model);
    for (const { mesh, lows } of s.parts) {
      mesh.position.set(w.x, y, w.z);
      mesh.rotation.set(lean, 0, lean * 0.7);
      mesh.userData['cut'] = height;
      const c = mesh.userData['tint'] as Color;
      c.copy(mesh === s.team ? w.team : WHITE).multiply(dress);
      if (w.remembered) c.lerp(MEMORY, mesh === s.team ? 0.15 : 0.45);
      mesh.geometry.setDrawRange(0, reached(lows, height) * 3);
    }
  };

  // Everything square: scaffolding, the crane, the people's clothes. And two rounder shapes: heads, and puffs and sparks.
  const boxMat = new MeshLambertNodeMaterial({ flatShading: true });
  const boxes = copiesOf(new BoxGeometry(1, 1, 1), boxMat, MAX_BOXES);
  const cones = copiesOf(new ConeGeometry(0.5, 1, 6), new MeshLambertNodeMaterial({ flatShading: true }), DANCERS * 8);
  const puffShape = new IcosahedronGeometry(1, 1);
  puffShape.computeVertexNormals();
  const puffMat = new MeshBasicNodeMaterial();
  puffMat.colorNode = vec3(normalLocal.y.mul(0.2).add(normalLocal.x.mul(0.08)).add(0.86));
  const puffs = copiesOf(puffShape, puffMat, MAX_PARTICLES + 200);
  for (const m of [boxes, cones, puffs]) {
    m.count = 0;
    m.frustumCulled = false;
    m.setColorAt(0, WHITE);
    parent.add(m);
  }
  boxes.castShadow = true;
  cones.castShadow = true;
  let boxCount = 0;
  let coneCount = 0;
  let puffCount = 0;
  const matrix = new Matrix4();
  const place = new Vector3();
  const size = new Vector3();
  const turn = new Quaternion();
  const euler = new Euler();
  const put = (into: 'box' | 'cone' | 'puff', color: Color, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0): void => {
    const m = into === 'box' ? boxes : into === 'cone' ? cones : puffs;
    const n = into === 'box' ? boxCount : into === 'cone' ? coneCount : puffCount;
    if (n >= m.instanceMatrix.count) return;
    if (rx === 0 && ry === 0 && rz === 0) turn.identity();
    else turn.setFromEuler(euler.set(rx, ry, rz, 'YXZ'));
    m.setMatrixAt(n, matrix.compose(place.set(x, y, z), turn, size.set(sx, sy, sz)));
    m.setColorAt(n, color);
    if (into === 'box') boxCount++;
    else if (into === 'cone') coneCount++;
    else puffCount++;
  };

  /** The scaffolding round a work whose walls stand `walls` high, and the crane; `stands` is 1 while up, down to 0 as it is taken away. */
  const scaffold = (w: Track, walls: number, stands: number, time: number): void => {
    const full = Math.min(w.model.height + 0.25, walls + OVER);
    const top = Math.max(0.2, full * stands);
    const beat = (w.handle % 17) * 0.4;
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      const [ax, az, nx, nz] = [Math.cos(a), -Math.sin(a), Math.sin(a), Math.cos(a)];
      const at = (along: number, out: number): [number, number] => [w.x + ax * along + nx * out, w.z + az * along + nz * out];
      // The gate's side keeps its middle open for the way in.
      for (const t of side === 0 ? [-1, -0.62, -0.28, 0.28, 0.62] : [-1, -0.6, -0.2, 0.2, 0.6]) {
        const h = top + 0.12 * Math.sin(t * 9 + side * 2 + beat);
        const [px, pz] = at(t * RING, RING);
        put('box', TIMBER, px, w.y + h / 2, pz, 0.06, Math.max(0.05, h), 0.06);
      }
      for (let k = 1; k * LEVEL < top; k++) {
        const y = w.y + k * LEVEL;
        const [px, pz] = at(0, RING);
        if (side !== 0 || k > 1) put('box', TIMBER_DARK, px, y, pz, RING * 2 + 0.16, 0.045, 0.045, 0, a, 0);
        // Planks to stand on at the two highest levels.
        if ((k + 2) * LEVEL >= top) {
          for (const half of [-1, 1]) {
            const [qx, qz] = at(half * RING * 0.53, RING - 0.17);
            put('box', PLANK, qx, y + 0.035, qz, RING * 0.9, 0.03, 0.27, 0, a, 0);
          }
          const [bx, bz] = at((((w.handle * 7 + k * 5 + side * 3) % 11) / 11 - 0.5) * RING * 1.5, RING - 0.17);
          put('box', STONE, bx, y + 0.11, bz, 0.16, 0.12, 0.13, 0, a + 0.3, 0);
        }
      }
      // A brace across each end of a side, and a ladder up the right of the gate.
      for (const e of [-1, 1]) {
        const reach = Math.min(top, 1.5);
        const [px, pz] = at(e * RING * 0.8, RING + 0.03);
        put('box', TIMBER_DARK, px, w.y + reach / 2, pz, 0.035, Math.hypot(reach, RING * 0.4), 0.035, 0, a, e * Math.atan2(RING * 0.4, reach));
      }
      if (side === 0 && top > 0.5) {
        const [px, pz] = at(RING * 0.46, RING + 0.1);
        for (const e of [-0.07, 0.07]) put('box', TIMBER, px + e, w.y + top / 2, pz, 0.025, top, 0.025, -0.05, 0, 0);
        for (let r = 1; r * 0.14 < top; r++) put('box', TIMBER_DARK, px, w.y + r * 0.14, pz, 0.14, 0.02, 0.02);
      }
    }
    // The crane at the back corner: its arm swings over the work and lets a stone down and up.
    const mast = top + 0.85 * stands;
    const swing = -Math.PI / 4 + Math.sin(time * 0.35 + beat) * 0.75;
    const [cx, cz] = [w.x + RING * 0.92, w.z - RING * 0.92];
    const arm = 2.1 * stands;
    // The arm's direction: toward the middle of the work, give or take the swing.
    const yaw = Math.PI + Math.PI / 4 + swing + Math.PI / 4;
    const [dx, dz] = [Math.sin(yaw), -Math.cos(yaw)];
    const lift = 0.5 + 0.5 * Math.sin(time * 0.6 + beat);
    put('box', TIMBER_DARK, cx, w.y + mast / 2, cz, 0.12, mast, 0.12, 0, Math.PI / 4, 0);
    if (arm > 0.3) {
      put('box', TIMBER, cx + dx * arm * 0.36, w.y + mast + 0.1, cz + dz * arm * 0.36, 0.08, 0.08, arm * 1.25, 0, Math.atan2(dx, dz), 0);
      put('box', STONE, cx - dx * arm * 0.24, w.y + mast + 0.06, cz - dz * arm * 0.24, 0.22, 0.2, 0.22, 0, Math.atan2(dx, dz), 0);
      const rope = 0.25 + lift * 0.55;
      put('box', ROPE, cx + dx * arm * 0.95, w.y + mast + 0.08 - rope / 2, cz + dz * arm * 0.95, 0.018, rope, 0.018);
      put('box', STONE, cx + dx * arm * 0.95, w.y + mast + 0.02 - rope, cz + dz * arm * 0.95, 0.2, 0.15, 0.16, 0, time * 0.4, 0);
      put('box', IRON, cx, w.y + mast + 0.1, cz, 0.14, 0.14, 0.14, 0, Math.PI / 4, 0);
    }
  };

  const emit = (p: Omit<Particle, 'at'>, time: number): void => {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push({ ...p, at: time });
  };
  /** A cloud rolling out over the ground from the foot of a work. */
  const dust = (w: Track, n: number, big: number, time: number): void => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const r = HALF * (0.55 + rnd() * 0.55);
      const s = 0.5 + rnd() * 1.1;
      emit({ x: w.x + Math.cos(a) * r, y: w.y + 0.15 + rnd() * 0.5, z: w.z + Math.sin(a) * r, vx: Math.cos(a) * s, vy: 0.35 + rnd() * 0.7, vz: Math.sin(a) * s, gravity: -0.05, drag: 0.9, size0: big * 0.35, size1: big * (0.8 + rnd() * 0.7), life: 1.7 + rnd() * 1.6, color: DUST[Math.floor(rnd() * DUST.length)]! }, time);
    }
  };
  const launch = (x: number, z: number, height: number, team: Color, time: number): void => {
    const a = rnd() * Math.PI * 2;
    const [px, pz] = [x + Math.cos(a) * (HALF + 0.4), z + Math.sin(a) * (HALF + 0.4)];
    const y = hf.sample(px, pz) + 0.2;
    const pick = Math.floor(rnd() * (FIREWORKS.length + 2));
    rockets.push({ x: px, y, z: pz, vx: Math.cos(a) * 0.35, vz: Math.sin(a) * 0.35, top: y + height + 1.4 + rnd() * 2.2, at: time, life: 0.85 + rnd() * 0.3, color: FIREWORKS[pick] ?? team });
    events.push({ sound: 'rocket', x: px, z: pz });
  };
  const burst = (r: Rocket, x: number, z: number, time: number): void => {
    emit({ x, y: r.top, z, vx: 0, vy: 0, vz: 0, gravity: 0, drag: 0, size0: 0.24, size1: 0.05, life: 0.12, color: FLASH }, time);
    // Half of them are a ball, half a willow whose gold hangs.
    const willow = rnd() < 0.4;
    const n = willow ? 34 : 46;
    const speed = willow ? 2.1 : 2.9 + rnd() * 0.7;
    for (let i = 0; i < n; i++) {
      const up = 1 - (2 * (i + 0.5)) / n;
      const ring = Math.sqrt(1 - up * up);
      const a = i * 2.39996;
      const s = speed * (0.86 + rnd() * 0.2);
      emit({ x, y: r.top, z, vx: Math.cos(a) * ring * s, vy: up * s + (willow ? 0.8 : 0.3), vz: Math.sin(a) * ring * s, gravity: willow ? 1.5 : 1.9, drag: willow ? 1.1 : 1.5, size0: 0.125, size1: 0.014, life: (willow ? 1.7 : 1.1) + rnd() * 0.5, color: willow ? FIREWORKS[0] : i % 5 === 0 ? FLASH : r.color }, time);
    }
    events.push({ sound: 'firework', x, z });
  };

  /** The townspeople before the gate: they hop, wave and turn, some with the side's pennant. */
  const dance = (w: Track, time: number, out: number): void => {
    for (let i = 0; i < DANCERS; i++) {
      const row = i % 2;
      const a = ((i - (DANCERS - 1) / 2) / DANCERS) * Math.PI * 1.35;
      const r = HALF + 0.8 + row * 0.6 + 0.1 * Math.sin(i * 5.3);
      const x = w.x + Math.sin(a) * r * 1.12;
      const z = w.z + Math.cos(a) * r;
      const beat = time * (5.4 + (i % 4) * 0.5) + i * 1.7;
      const hop = Math.abs(Math.sin(beat)) * 0.2 * out;
      const y = hf.sample(x, z) + hop;
      const s = 1.6 * out * (0.92 + (i % 3) * 0.08);
      const yaw = a + Math.PI + Math.sin(beat * 0.5) * 0.6;
      const [fx, fz] = [Math.cos(yaw), -Math.sin(yaw)];
      put('cone', CLOTHES[i % CLOTHES.length]!, x, y + 0.2 * s, z, 0.24 * s, 0.4 * s, 0.24 * s, 0, yaw, 0);
      put('box', SKIN[i % SKIN.length]!, x, y + 0.43 * s, z, 0.1 * s, 0.11 * s, 0.1 * s, 0, yaw, 0);
      for (const e of [-1, 1]) {
        const wave = 0.5 + 0.35 * Math.sin(beat + e);
        put('box', CLOTHES[(i + 1) % CLOTHES.length]!, x + fx * e * 0.1 * s, y + 0.42 * s, z + fz * e * 0.1 * s, 0.035 * s, 0.2 * s, 0.035 * s, 0, yaw, -e * wave);
      }
      if (i % 3 === 0) {
        const lean = 0.25 * Math.sin(beat * 0.5);
        put('box', TIMBER, x + fx * 0.16 * s, y + 0.6 * s, z + fz * 0.16 * s, 0.018, 0.5 * s, 0.018, 0, yaw, lean);
        put('box', w.team, x + fx * 0.16 * s + fx * 0.1, y + 0.76 * s, z + fz * 0.16 * s + fz * 0.1, 0.2 * s, 0.13 * s, 0.014, 0, yaw + Math.sin(beat) * 0.3, lean);
      }
    }
  };

  return {
    begin() {
      frame++;
      boxCount = 0;
      coneCount = 0;
      puffCount = 0;
    },
    show(w) {
      const old = tracks.get(w.handle);
      const t: Track = { ...w, seen: frame, doneAt: old?.doneAt ?? -1 };
      if (old?.constructing && !w.constructing && !w.remembered) {
        t.doneAt = last;
        dust(t, 26, 0.34, last);
      }
      tracks.set(w.handle, t);
      return w.constructing ? wallsAt(w.built, w.model.height) : -1;
    },
    commit(time) {
      const dt = Math.min(0.1, Math.max(0, time - last));
      const flick = (every: number): boolean => dt > 0 && Math.floor(time / every) !== Math.floor((time - dt) / every);
      for (const [h, w] of tracks) {
        if (w.seen !== frame) {
          // Gone from a map that keeps what it remembers: it was brought down, or its city taken.
          tracks.delete(h);
          if (!w.remembered) {
            falls.push({ track: w, at: time });
            events.push({ sound: 'collapse', x: w.x, z: w.z });
            dust(w, 60, 0.75, time);
          } else close(h);
          continue;
        }
        if (w.constructing) {
          const walls = wallsAt(w.built, w.model.height);
          draw(h, w, walls, w.y, SCAFFOLD_TINT);
          scaffold(w, walls, 1, w.remembered ? 0 : time);
          if (!w.remembered && flick(0.7)) dust(w, 2, 0.16, time);
          continue;
        }
        close(h);
        if (w.doneAt < 0) continue;
        const since = time - w.doneAt;
        if (since < STRIKE_S) scaffold(w, w.model.height, 1 - since / STRIKE_S, time);
        if (since < SHOW_S && flick(0.42)) launch(w.x, w.z, w.model.height, w.team, time);
        if (since < DANCE_S) dance(w, time, Math.min(1, since / 0.8, (DANCE_S - since) / 0.8));
        else w.doneAt = -1;
      }
      for (let i = falls.length - 1; i >= 0; i--) {
        const { track: w, at } = falls[i]!;
        const u = (time - at) / FALL_S;
        if (u >= 1) {
          close(w.handle);
          falls.splice(i, 1);
          continue;
        }
        const height = w.constructing ? wallsAt(w.built, w.model.height) : w.model.height + 1;
        const shake = 0.02 * Math.sin(time * 37) * (1 - u);
        draw(w.handle, { ...w, x: w.x + shake, z: w.z - shake * 0.6 }, height, w.y - (Math.min(height, w.model.height) + 0.3) * u * u, WHITE, shake * 0.25);
        if (flick(0.09)) dust(w, 7, 0.85, time);
        if (flick(0.16)) {
          for (let k = 0; k < 4; k++) {
            const a = rnd() * Math.PI * 2;
            const s = 1 + rnd() * 1.6;
            emit({ x: w.x + Math.cos(a) * 1.6, y: w.y + 0.4 + rnd(), z: w.z + Math.sin(a) * 1.6, vx: Math.cos(a) * s, vy: 1.6 + rnd() * 1.6, vz: Math.sin(a) * s, gravity: 7, drag: 0.8, size0: 0.11, size1: 0.07, life: 0.8, color: RUBBLE }, time);
          }
        }
      }
      if (endless && flick(0.36)) {
        const near = [...tracks.values()].find((w) => Math.abs(w.x - endless!.x) < 1 && Math.abs(w.z - endless!.z) < 1);
        launch(endless.x, endless.z, near?.model.height ?? 2, near?.team ?? FIREWORKS[0], time);
        if (near && near.doneAt < 0) near.doneAt = time - SHOW_S;
      }
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i]!;
        const u = (time - r.at) / r.life;
        const [x, z] = [r.x + r.vx * r.life * u, r.z + r.vz * r.life * u];
        if (u >= 1) {
          burst(r, x, z, time);
          rockets.splice(i, 1);
          continue;
        }
        const y = r.y + (r.top - r.y) * (1 - (1 - u) * (1 - u));
        put('puff', FLASH, x, y, z, 0.06, 0.1, 0.06);
        if (dt > 0) emit({ x, y, z, vx: 0, vy: -0.4, vz: 0, gravity: 0, drag: 0, size0: 0.05, size1: 0.01, life: 0.35, color: FIREWORKS[0] }, time);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]!;
        const u = (time - p.at) / p.life;
        if (u >= 1 || u < 0) {
          particles[i] = particles.at(-1)!;
          particles.pop();
          continue;
        }
        p.vy -= p.gravity * dt;
        const slow = Math.max(0, 1 - p.drag * dt);
        p.vx *= slow;
        p.vy *= slow;
        p.vz *= slow;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        // Dust swells, then thins away; sparks only shrink.
        const s = (p.size0 + (p.size1 - p.size0) * u) * (p.size1 > p.size0 && u > 0.6 ? Math.max(0.02, (1 - u) / 0.4) : 1);
        put('puff', p.color, p.x, p.y, p.z, s, s, s);
      }
      showCopies(boxes, boxCount);
      showCopies(cones, coneCount);
      showCopies(puffs, puffCount);
      last = time;
    },
    celebrate(x, z) {
      endless = { x, z, since: last };
    },
    takeEvents() {
      const out = events;
      events = [];
      return out;
    },
  };
}
