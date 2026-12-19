/**
 * Citizens drawn as a rig (owner's review 2026-11-30): body parts posed every
 * frame, like the city guards (watch.ts), and the tool their work needs in
 * the right hand. units.ts poses them (work-motion.ts) and calls draw.
 */
import { LEVEL, followSlope, type Footing } from './footing.js';
import { Color, Euler, InstancedMesh, Matrix4, MeshLambertNodeMaterial, Vector3, type BufferGeometry, type Group } from 'three/webgpu';
import type { Models } from './models.js';
import type { GuardPose } from './watch-beat.js';
import { NO_TOOL, TOOLS } from './work-motion.js';

const PARTS = ['base', 'torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'] as const;
const [BASE, TORSO, HEAD, ARM_L, ARM_R, LEG_L, LEG_R] = [0, 1, 2, 3, 4, 5, 6] as const;
/** A citizen's height in tiles at scale 1 (health bars sit above it). */
export const WORKER_HEIGHT = 0.95;

interface Part {
  readonly body: InstancedMesh | null;
  readonly team: InstancedMesh | null;
  readonly pivot: Vector3;
  count: number;
}

export interface Crew {
  /** Starts a frame. */
  begin(): void;
  /** Draws a citizen standing at (x, y, z) facing `yaw`, in `pose`, holding `tool` (TOOLS index or NO_TOOL), on the slope `ground`. */
  draw(x: number, y: number, z: number, yaw: number, scale: number, team: Color, pose: GuardPose, tool: number, ground?: Readonly<Footing>): void;
  commit(): void;
}

/** The citizens' rig, or null when the model set has none (units.ts then draws the whole model). */
export function createCrew(parent: Group, models: Models | null, capacity: number): Crew | null {
  if (!models?.get('worker:torso')) return null;
  const material = new MeshLambertNodeMaterial({ flatShading: true, vertexColors: true });
  const white = new Color(0xffffff);
  const mesh = (geo: BufferGeometry, tinted: boolean): InstancedMesh => {
    const m = new InstancedMesh(geo, material, capacity);
    m.count = 0;
    m.frustumCulled = false;
    m.visible = false;
    if (tinted) m.setColorAt(0, white);
    parent.add(m);
    return m;
  };
  const part = (id: string): Part => {
    const m = models.get(id);
    const pv = m?.pivot ?? [0, 0, 0];
    return { body: m ? mesh(m.body, false) : null, team: m?.team ? mesh(m.team, true) : null, pivot: new Vector3(pv[0], pv[1], pv[2]), count: 0 };
  };
  const rig = PARTS.map((p) => part(`worker:${p}`));
  const tools = TOOLS.map((t) => part(`worker:tool-${t}`));
  const all = [...rig, ...tools];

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
    if (p.count >= capacity) return;
    const slot = p.count++;
    if (p.body) matrix.toArray(p.body.instanceMatrix.array as Float32Array, slot * 16);
    if (p.team) {
      matrix.toArray(p.team.instanceMatrix.array as Float32Array, slot * 16);
      (p.team.instanceColor!.array as Float32Array).set([team.r, team.g, team.b], slot * 3);
    }
  };
  /** Child joint: parent * T(child pivot - parent pivot) * R, into `out`. */
  const joint = (parentM: Matrix4, parentPivot: Vector3, p: Part, turn: Matrix4, out: Matrix4, lift = 0): Matrix4 =>
    out.copy(parentM).multiply(r.makeTranslation(p.pivot.x - parentPivot.x, p.pivot.y - parentPivot.y + lift, p.pivot.z - parentPivot.z)).multiply(turn);

  return {
    begin() {
      for (const p of all) p.count = 0;
    },
    draw(x, y, z, yaw, scale, team, pose, tool, ground = LEVEL) {
      root.makeRotationY(yaw);
      if (pose.fall !== 0) root.multiply(r.makeRotationX(pose.fall));
      root.scale(sv.set(scale, scale, scale)).setPosition(x, y, z);
      followSlope(root.elements, 0, ground);
      put(rig[BASE]!, root, team);
      const tp = rig[TORSO]!.pivot;
      torso.copy(root).multiply(r.makeTranslation(tp.x, tp.y + pose.bob, tp.z)).multiply(rot.makeRotationFromEuler(euler.set(pose.lean, 0, pose.roll, 'XYZ')));
      put(rig[TORSO]!, torso, team);
      put(rig[HEAD]!, joint(torso, tp, rig[HEAD]!, rot.makeRotationFromEuler(euler.set(0, pose.headYaw, pose.headRoll, 'YXZ')), m), team);
      put(rig[ARM_L]!, joint(torso, tp, rig[ARM_L]!, rot.makeRotationX(pose.armL), m), team);
      joint(torso, tp, rig[ARM_R]!, rot.makeRotationX(pose.armR), arm);
      put(rig[ARM_R]!, arm, team);
      // The tool moves with the right arm: it was built around the same joint.
      if (tool !== NO_TOOL && tools[tool]) put(tools[tool], arm, team);
      put(rig[LEG_L]!, joint(root, zero, rig[LEG_L]!, rot.makeRotationX(pose.legL), m, pose.bob * 0.5), team);
      put(rig[LEG_R]!, joint(root, zero, rig[LEG_R]!, rot.makeRotationX(pose.legR), m, pose.bob * 0.5), team);
    },
    commit() {
      for (const p of all) {
        for (const im of [p.body, p.team]) {
          if (!im) continue;
          im.count = p.count;
          im.visible = p.count > 0;
          im.instanceMatrix.needsUpdate = true;
          if (im.instanceColor) im.instanceColor.needsUpdate = true;
        }
      }
    },
  };
}
