/**
 * Citizens drawn as a rig (owner's review 2026-11-30): body parts posed every
 * frame, like the city guards (watch.ts), and the tool their work needs in
 * the right hand. units.ts poses them (work-motion.ts) and calls draw.
 *
 * They wear what their nation wore in their side's age (decision 0078):
 * 'worker:<nation>@<age>:<part>' with the clothes at '...+'. Each dress has a
 * man's and a woman's head. Meshes are made when a look is first seen, with
 * the clothes joined to the limb under them, so a look costs as many draws as
 * the one citizen of old did.
 */
import { AGES, NATIONS } from '@truce-or-war/content';
import { BufferAttribute, BufferGeometry, Color, Euler, InstancedMesh, Matrix4, MeshLambertNodeMaterial, Vector3, type Group } from 'three/webgpu';
import { LEVEL, followSlope, type Footing } from './footing.js';
import type { Models } from './models.js';
import type { GuardPose } from './watch-beat.js';
import { NO_TOOL, TOOLS } from './work-motion.js';

const PARTS = ['torso', 'head', 'head2', 'arm-left', 'arm-right', 'leg-left', 'leg-right'] as const;
const [TORSO, HEAD, HEAD2, ARM_L, ARM_R, LEG_L, LEG_R] = [0, 1, 2, 3, 4, 5, 6] as const;
const LOOK_AGES = AGES.length;
/** Room a mesh starts with; it doubles when a crowd outgrows it. */
const FIRST_ROOM = 64;
/** A citizen's height in tiles at scale 1 (health bars sit above it). */
export const WORKER_HEIGHT = 0.95;

interface Part {
  body: InstancedMesh | null;
  team: InstancedMesh | null;
  readonly pivot: Vector3;
  room: number;
  count: number;
}

export interface Crew {
  /** Nation index per side, from the digest. */
  setNations(nations: readonly number[]): void;
  /** Starts a frame. */
  begin(): void;
  /**
   * Draws the citizen `handle` of `owner` standing at (x, y, z) facing `yaw`, in `pose`, holding `tool`
   * (TOOLS index or NO_TOOL), on the slope `ground`. `team` is its side's colour, darkened for the fallen.
   */
  draw(handle: number, owner: number, age: number, x: number, y: number, z: number, yaw: number, scale: number, team: Color, pose: GuardPose, tool: number, ground?: Readonly<Footing>): void;
  commit(): void;
}

/** Id of a citizen's look in the model set. */
export const workerLook = (nation: number, age: number): string => `worker:${NATIONS[nation]?.id ?? ''}@${Math.min(Math.max(0, age), LOOK_AGES - 1)}`;

/** Whether a citizen wears the look's second head. Told from its handle, so it never changes. */
export const secondHead = (handle: number): boolean => (Math.imul(handle, 0x9e3779b1) >>> 31) === 1;

/** Several geometries as one; null when there is none. */
export function joined(geos: readonly (BufferGeometry | null | undefined)[]): BufferGeometry | null {
  const all = geos.filter((g) => g !== null && g !== undefined);
  if (all.length <= 1) return all[0] ?? null;
  const out = new BufferGeometry();
  for (const name of ['position', 'color'] as const) {
    const arrays = all.map((g) => g.getAttribute(name).array as Float32Array);
    const data = new Float32Array(arrays.reduce((n, a) => n + a.length, 0));
    let at = 0;
    for (const a of arrays) {
      data.set(a, at);
      at += a.length;
    }
    out.setAttribute(name, new BufferAttribute(data, 3));
  }
  return out;
}

/** The citizens' rig, or null when the model set has none (units.ts then draws the whole model). */
export function createCrew(parent: Group, models: Models | null): Crew | null {
  if (!models?.has(`${workerLook(0, 0)}:torso`)) return null;
  const material = new MeshLambertNodeMaterial({ flatShading: true, vertexColors: true });
  const white = new Color(0xffffff);
  const mesh = (geo: BufferGeometry, tinted: boolean, room: number): InstancedMesh => {
    const m = new InstancedMesh(geo, material, room);
    m.count = 0;
    m.frustumCulled = false;
    m.visible = false;
    if (tinted) m.setColorAt(0, white);
    parent.add(m);
    return m;
  };
  const all: Part[] = [];
  const part = (id: string): Part => {
    const found = [models.get(id), models.get(`${id}+`)].filter((m) => m !== undefined);
    const body = joined(found.map((m) => m.body));
    const team = joined(found.map((m) => m.team));
    const pv = found[0]?.pivot ?? [0, 0, 0];
    const p: Part = { body: body && mesh(body, false, FIRST_ROOM), team: team && mesh(team, true, FIRST_ROOM), pivot: new Vector3(pv[0], pv[1], pv[2]), room: FIRST_ROOM, count: 0 };
    all.push(p);
    return p;
  };
  /** The same mesh with twice the room, keeping what is written so far this frame. */
  const grown = (old: InstancedMesh | null, tinted: boolean, room: number): InstancedMesh | null => {
    if (!old) return null;
    const m = mesh(old.geometry, tinted, room);
    (m.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array);
    if (tinted) (m.instanceColor!.array as Float32Array).set(old.instanceColor!.array);
    m.castShadow = old.castShadow;
    m.receiveShadow = old.receiveShadow;
    parent.remove(old);
    old.dispose();
    return m;
  };

  const looks = new Map<string, readonly Part[]>();
  const lookFor = (nation: number, age: number): readonly Part[] => {
    let id = workerLook(nation, age);
    if (!models.has(`${id}:torso`)) id = workerLook(0, 0);
    let look = looks.get(id);
    if (!look) {
      look = PARTS.map((p) => part(`${id}:${p}`));
      looks.set(id, look);
    }
    return look;
  };
  const base = part('worker:base');
  const tools = new Map<number, Part>();
  const toolOf = (tool: number, age: number): Part => {
    const key = tool * LOOK_AGES + Math.min(Math.max(0, age), LOOK_AGES - 1);
    let t = tools.get(key);
    if (!t) {
      t = part(`worker:tool-${TOOLS[tool]}@${key % LOOK_AGES}`);
      tools.set(key, t);
    }
    return t;
  };

  let nations: readonly number[] = [];
  const root = new Matrix4();
  const torso = new Matrix4();
  const arm = new Matrix4();
  const m = new Matrix4();
  const r = new Matrix4();
  const rot = new Matrix4();
  const euler = new Euler();
  const sv = new Vector3();
  const zero = new Vector3();

  const put = (p: Part, matrix: Matrix4, team: Color): void => {
    if (p.count >= p.room) {
      p.room *= 2;
      p.body = grown(p.body, false, p.room);
      p.team = grown(p.team, true, p.room);
    }
    const slot = p.count++;
    if (p.body) matrix.toArray(p.body.instanceMatrix.array as Float32Array, slot * 16);
    if (p.team) {
      matrix.toArray(p.team.instanceMatrix.array as Float32Array, slot * 16);
      team.toArray(p.team.instanceColor!.array as Float32Array, slot * 3);
    }
  };
  /** Child joint: parent * T(child pivot - parent pivot) * R, into `out`. */
  const joint = (parentM: Matrix4, parentPivot: Vector3, p: Part, turn: Matrix4, out: Matrix4, lift = 0): Matrix4 =>
    out.copy(parentM).multiply(r.makeTranslation(p.pivot.x - parentPivot.x, p.pivot.y - parentPivot.y + lift, p.pivot.z - parentPivot.z)).multiply(turn);

  return {
    setNations(n) {
      nations = n;
    },
    begin() {
      for (const p of all) p.count = 0;
    },
    draw(handle, owner, age, x, y, z, yaw, scale, team, pose, tool, ground = LEVEL) {
      const rig = lookFor(nations[owner] ?? 0, age);
      root.makeRotationY(yaw);
      if (pose.fall !== 0) root.multiply(r.makeRotationX(pose.fall));
      root.scale(sv.set(scale, scale, scale)).setPosition(x, y, z);
      followSlope(root.elements, 0, ground);
      put(base, root, team);
      const tp = rig[TORSO]!.pivot;
      torso.copy(root).multiply(r.makeTranslation(tp.x, tp.y + pose.bob, tp.z)).multiply(rot.makeRotationFromEuler(euler.set(pose.lean, 0, pose.roll, 'XYZ')));
      put(rig[TORSO]!, torso, team);
      const head = rig[secondHead(handle) ? HEAD2 : HEAD]!;
      put(head, joint(torso, tp, head, rot.makeRotationFromEuler(euler.set(0, pose.headYaw, pose.headRoll, 'YXZ')), m), team);
      put(rig[ARM_L]!, joint(torso, tp, rig[ARM_L]!, rot.makeRotationX(pose.armL), m), team);
      joint(torso, tp, rig[ARM_R]!, rot.makeRotationX(pose.armR), arm);
      put(rig[ARM_R]!, arm, team);
      // The tool moves with the right arm: it was built around the same joint.
      if (tool !== NO_TOOL && TOOLS[tool]) put(toolOf(tool, age), arm, team);
      put(rig[LEG_L]!, joint(root, zero, rig[LEG_L]!, rot.makeRotationX(pose.legL), m, pose.bob * 0.5), team);
      put(rig[LEG_R]!, joint(root, zero, rig[LEG_R]!, rot.makeRotationX(pose.legR), m, pose.bob * 0.5), team);
    },
    commit() {
      for (const p of all) {
        for (const im of [p.body, p.team]) {
          if (!im) continue;
          im.count = p.count;
          im.visible = p.count > 0;
          if (p.count === 0) continue;
          im.instanceMatrix.needsUpdate = true;
          if (im.instanceColor) im.instanceColor.needsUpdate = true;
        }
      }
    },
  };
}
