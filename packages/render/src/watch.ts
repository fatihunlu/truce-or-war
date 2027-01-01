/**
 * The city watch on screen (decision 0053): guards built from rigged parts
 * (one look per age), posed every frame, and the Guardhouse rounds from
 * watch-beat.ts. Officers on duty (real units) are drawn here too, by units.ts,
 * so they look the same as the guards on the round.
 */
import { AGES } from '@truce-or-war/content';
import { copiesOf, showCopies } from './copies.js';
import { LEVEL, followSlope, footing, newFooting, type Footing } from './footing.js';
import type { InstancedMesh} from 'three/webgpu';
import {
  Color, CylinderGeometry, Euler, Matrix4, MeshLambertNodeMaterial, Vector3, type BufferGeometry, type Group,
} from 'three/webgpu';
import { TEAM_COLORS } from './palette.js';
import type { Models } from './models.js';
import type { Heightfield } from './terrain.js';
import { Beat, GUARD_INSIDE, beatPose, newPose, type BeatMap, type GuardPose, type StationSeen } from './watch-beat.js';

/** Rig parts, as tools/src/asset-recipes.ts names them ('guard@<age>:<part>'). */
const PARTS = ['base', 'torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'] as const;
const BASE = 0;
const TORSO = 1;
const HEAD = 2;
const ARM_L = 3;
const ARM_R = 4;
const LEG_L = 5;
const LEG_R = 6;
const CAPACITY = 512;
/** Radius of a guard's base at scale 1. */
const GUARD_BASE = 0.5;
/** A guard's height in tiles at scale 1 (health bars sit above it). */
export const GUARD_HEIGHT = 0.95;

interface RigPart {
  readonly body: InstancedMesh | null;
  readonly team: InstancedMesh | null;
  /** Joint position in the whole model. */
  readonly pivot: Vector3;
  count: number;
}

export interface Watch {
  /** Starts a frame: no guards drawn yet. */
  begin(): void;
  /** Draws one guard of the given age look, standing at (x, y, z), facing `yaw`, in pose. */
  draw(age: number, x: number, y: number, z: number, yaw: number, scale: number, owner: number, pose: GuardPose, ground?: Readonly<Footing>): void;
  /** Steps and draws the rounds of the Guardhouses seen this frame. `fp` holds building footprints (x, z, half-edge). */
  patrol(stations: readonly StationSeen[], fp: Float32Array, fpCount: number, blockers: Float32Array, blockerCount: number, time: number, scale: number): void;
  /** Uploads what was drawn this frame. */
  commit(): void;
}

export function createWatch(parent: Group, hf: Heightfield, models: Models | null, map: BeatMap, sides: readonly number[] = TEAM_COLORS): Watch {
  const modelMaterial = new MeshLambertNodeMaterial({ flatShading: true, vertexColors: true });
  const plainMaterial = new MeshLambertNodeMaterial({ flatShading: true });
  const colors = sides.map((hex) => new Color(hex));
  const mesh = (geo: BufferGeometry, material: MeshLambertNodeMaterial, tinted: boolean): InstancedMesh => {
    const m = copiesOf(geo, material, CAPACITY);
    m.count = 0;
    m.frustumCulled = false;
    m.visible = false;
    if (tinted) m.setColorAt(0, colors[0]!);
    parent.add(m);
    return m;
  };

  // One rig per age; a missing age takes the look before it. Without models, a plain tinted post.
  const rigs: RigPart[][] = [];
  for (let age = 0; age < AGES.length; age++) {
    if (!models?.get(`guard@${age}:torso`)) {
      if (rigs.length > 0) rigs.push(rigs[rigs.length - 1]!);
      continue;
    }
    rigs.push(PARTS.map((p): RigPart => {
      const m = models.get(`guard@${age}:${p}`);
      const pv = m?.pivot ?? [0, 0, 0];
      return { body: m ? mesh(m.body, modelMaterial, false) : null, team: m?.team ? mesh(m.team, modelMaterial, true) : null, pivot: new Vector3(pv[0], pv[1], pv[2]), count: 0 };
    }));
  }
  const plain: RigPart | null = rigs.length > 0 ? null : {
    body: mesh(new CylinderGeometry(0.16, 0.2, 0.78, 6).translate(0, 0.39, 0), plainMaterial, true), team: null, pivot: new Vector3(), count: 0,
  };
  const allParts = new Set<RigPart>([...rigs.flat(), ...(plain ? [plain] : [])]);

  const root = new Matrix4();
  const torso = new Matrix4();
  const m = new Matrix4();
  const r = new Matrix4();
  const euler = new Euler();
  const sv = new Vector3();

  const put = (part: RigPart, matrix: Matrix4, team: Color): void => {
    if (part.count >= CAPACITY) return;
    const slot = part.count++;
    if (part.body) matrix.toArray(part.body.instanceMatrix.array as Float32Array, slot * 16);
    const tint = part.team ?? (part === plain ? part.body : null);
    if (part.team) matrix.toArray(part.team.instanceMatrix.array as Float32Array, slot * 16);
    if (tint) {
      const ca = tint.instanceColor!.array as Float32Array;
      ca[slot * 3] = team.r;
      ca[slot * 3 + 1] = team.g;
      ca[slot * 3 + 2] = team.b;
    }
  };

  /** Child joint: parent * T(child pivot - parent pivot) * R. */
  const limb = (parentM: Matrix4, parentPivot: Vector3, part: RigPart, rot: Matrix4, team: Color, lift = 0): void => {
    m.copy(parentM).multiply(r.makeTranslation(part.pivot.x - parentPivot.x, part.pivot.y - parentPivot.y + lift, part.pivot.z - parentPivot.z)).multiply(rot);
    put(part, m, team);
  };

  const rot = new Matrix4();
  const zero = new Vector3();
  const draw = (age: number, x: number, y: number, z: number, yaw: number, scale: number, owner: number, pose: GuardPose, ground: Readonly<Footing> = LEVEL): void => {
    const team = colors[owner % colors.length]!;
    root.makeRotationY(yaw);
    if (pose.fall !== 0) root.multiply(r.makeRotationX(pose.fall));
    root.scale(sv.set(scale, scale, scale)).setPosition(x, y, z);
    followSlope(root.elements, 0, ground);
    if (plain) {
      put(plain, root, team);
      return;
    }
    const rig = rigs[Math.min(Math.max(0, age), rigs.length - 1)]!;
    put(rig[BASE]!, root, team);
    const tp = rig[TORSO]!.pivot;
    torso.copy(root).multiply(r.makeTranslation(tp.x, tp.y + pose.bob, tp.z)).multiply(rot.makeRotationFromEuler(euler.set(pose.lean, 0, pose.roll, 'XYZ')));
    put(rig[TORSO]!, torso, team);
    limb(torso, tp, rig[HEAD]!, rot.makeRotationFromEuler(euler.set(0, pose.headYaw, pose.headRoll, 'YXZ')), team);
    limb(torso, tp, rig[ARM_L]!, rot.makeRotationX(pose.armL), team);
    limb(torso, tp, rig[ARM_R]!, rot.makeRotationX(pose.armR), team);
    // Legs hang from the hips, which rise a little with each step.
    limb(root, zero, rig[LEG_L]!, rot.makeRotationX(pose.legL), team, pose.bob * 0.5);
    limb(root, zero, rig[LEG_R]!, rot.makeRotationX(pose.legR), team, pose.bob * 0.5);
  };

  const beat = new Beat(map);
  const pose = newPose();
  const ground = newFooting();
  let lastTime = 0;

  return {
    begin() {
      for (const p of allParts) p.count = 0;
    },
    draw,
    patrol(stations, fp, fpCount, blockers, blockerCount, time, scale) {
      const dt = Math.min(0.1, Math.max(0, time - lastTime));
      lastTime = time;
      beat.update(stations, fp, fpCount, blockers, blockerCount, dt);
      for (const st of beat.stations.values()) {
        if (st.onDuty) continue;
        for (const g of st.guards) {
          if (g.state === GUARD_INSIDE) continue;
          footing(hf, g.x, g.z, GUARD_BASE * scale, ground);
          draw(st.age, g.x, ground.y, g.z, g.yaw, scale, st.owner, beatPose(g, time, pose), ground);
        }
      }
    },
    commit() {
      for (const p of allParts) {
        for (const im of [p.body, p.team]) {
          if (!im) continue;
          showCopies(im, p.count);
          im.visible = p.count > 0;
        }
      }
    },
  };
}
