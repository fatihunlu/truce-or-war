/**
 * Heroes on screen (decision 0076): a rig like the city guards', one look per
 * nation and age ('hero:<nation>@<age>:<part>', the dress on it at '...+').
 * Around a living hero a ring in its side's colour shows how far it steadies
 * its soldiers, and each soldier it helps has a small gold mark at its feet.
 * Meshes are made when a look is first seen: a match shows only a few of them.
 */
import { HERO, NATIONS } from '@truce-or-war/content';
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshLambertNodeMaterial, RingGeometry, Vector3, type Group,
} from 'three/webgpu';
import { LEVEL, followSlope, type Footing } from './footing.js';
import { noShadow } from './lighting.js';
import { TEAM_COLORS } from './palette.js';
import type { Models } from './models.js';
import type { Heightfield } from './terrain.js';
import type { GuardPose } from './watch-beat.js';
import { WATER_LEVEL } from './water.js';

const PARTS = ['base', 'torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right', 'mount'] as const;
type PartName = (typeof PARTS)[number];
const AGES = 4;
/** Heroes of one look at once: a few sides of one nation, and their fallen. */
const PER_LOOK = 24;
/** Where the health bar sits, in tiles at scale 1: above the helmet, on foot and on horseback. */
const HEIGHT_ON_FOOT = 1.4;
const HEIGHT_MOUNTED = 1.9;
/** The aura's ring: dashes round the circle, their share of it, width in tiles, and how fast it turns (radians per second). */
const DASHES = 40;
const DASH_STEPS = 3;
const DASH_SHARE = 0.62;
const RING_WIDTH = 0.16;
const RING_TURN = 0.05;
const RING_OPACITY = 0.42;
const RING_OPACITY_SELECTED = 0.85;
const MAX_RINGS = 16;

interface Piece {
  readonly body: InstancedMesh;
  readonly team: InstancedMesh | null;
}
interface RigPart {
  readonly pivot: Vector3;
  /** What is under the dress, and the dress. */
  readonly pieces: readonly Piece[];
}
interface Look {
  readonly parts: Partial<Record<PartName, RigPart>>;
  readonly mounted: boolean;
  count: number;
}

export interface Heroes {
  /** Nation index per side, from the digest. */
  setNations(nations: readonly number[]): void;
  /** Starts a frame: nothing drawn yet. */
  begin(time: number): void;
  /** Draws a hero of `owner` standing at (x, y, z); `dim` darkens the fallen, `ground` is the slope it stands on. Returns the height its health bar sits at. */
  draw(owner: number, age: number, x: number, y: number, z: number, yaw: number, scale: number, pose: GuardPose, dim?: number, ground?: Readonly<Footing>): number;
  /** The ring of a living hero's aura. */
  aura(owner: number, x: number, z: number, selected: boolean): void;
  /** The mark at the feet of a soldier the hero helps, on the slope it stands on. */
  mark(x: number, y: number, z: number, ground?: Readonly<Footing>): void;
  /** Uploads what was drawn this frame. */
  commit(): void;
}

/** Id of a hero's look in the model set. */
export const heroLook = (nation: number, age: number): string => `hero:${NATIONS[nation]?.id ?? ''}@${Math.min(Math.max(0, age), AGES - 1)}`;

/** The rig, or null when the model set has no heroes (units.ts then draws a plain shape). */
export function createHeroes(parent: Group, hf: Heightfield, models: Models | null, marks: number): Heroes | null {
  if (!models?.has(`${heroLook(0, 0)}:torso`)) return null;
  const modelMaterial = new MeshLambertNodeMaterial({ flatShading: true, vertexColors: true });
  const colors = TEAM_COLORS.map((hex) => new Color(hex));
  const mesh = (geo: BufferGeometry, tinted: boolean): InstancedMesh => {
    const m = new InstancedMesh(geo, modelMaterial, PER_LOOK);
    m.count = 0;
    m.frustumCulled = false;
    m.visible = false;
    if (tinted) m.setColorAt(0, colors[0]!);
    parent.add(m);
    return m;
  };

  const looks = new Map<string, Look>();
  const lookFor = (nation: number, age: number): Look => {
    let id = heroLook(nation, age);
    if (!models.has(`${id}:torso`)) id = heroLook(0, age);
    let look = looks.get(id);
    if (look) return look;
    const parts: Partial<Record<PartName, RigPart>> = {};
    for (const name of PARTS) {
      const found = [models.get(`${id}:${name}`), models.get(`${id}:${name}+`)].filter((m) => m !== undefined);
      if (found.length === 0) continue;
      const p = found[0]!.pivot ?? [0, 0, 0];
      parts[name] = { pivot: new Vector3(p[0], p[1], p[2]), pieces: found.map((m): Piece => ({ body: mesh(m.body, false), team: m.team ? mesh(m.team, true) : null })) };
    }
    look = { parts, mounted: parts.mount !== undefined, count: 0 };
    looks.set(id, look);
    return look;
  };

  // Aura rings: dashes laid on the ground, rebuilt every frame as the hero walks.
  interface Ring { readonly mesh: Mesh; readonly material: MeshBasicNodeMaterial; readonly pos: BufferAttribute }
  const rings: Ring[] = [];
  const quads = DASHES * DASH_STEPS;
  const ring = (i: number): Ring => {
    let r = rings[i];
    if (r) return r;
    const pos = new BufferAttribute(new Float32Array(DASHES * (DASH_STEPS + 1) * 2 * 3), 3);
    const index: number[] = [];
    for (let d = 0; d < DASHES; d++) {
      for (let s = 0; s < DASH_STEPS; s++) {
        const a = (d * (DASH_STEPS + 1) + s) * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', pos);
    geo.setIndex(index);
    geo.setDrawRange(0, quads * 6);
    const material = new MeshBasicNodeMaterial({ transparent: true, opacity: RING_OPACITY, depthWrite: false, side: DoubleSide });
    const m = noShadow(new Mesh(geo, material));
    m.frustumCulled = false;
    m.renderOrder = 8;
    parent.add(m);
    r = { mesh: m, material, pos };
    rings[i] = r;
    return r;
  };
  let ringCount = 0;

  const markMesh = noShadow(new InstancedMesh(
    new RingGeometry(0.34, 0.42, 4).rotateX(-Math.PI / 2), new MeshBasicNodeMaterial({ color: 0xf0c04a, transparent: true, opacity: 0.75, depthWrite: false }), marks,
  ));
  markMesh.name = 'hero-marks';
  markMesh.count = 0;
  markMesh.frustumCulled = false;
  markMesh.renderOrder = 8;
  parent.add(markMesh);
  let markCount = 0;

  let nations: readonly number[] = [];
  let now = 0;
  const root = new Matrix4();
  const torso = new Matrix4();
  const m = new Matrix4();
  const t = new Matrix4();
  const rot = new Matrix4();
  const euler = new Euler();
  const sv = new Vector3();
  const zero = new Vector3();
  const tint = new Color();

  const put = (part: RigPart | undefined, slot: number, matrix: Matrix4): void => {
    if (!part) return;
    for (const { body, team } of part.pieces) {
      matrix.toArray(body.instanceMatrix.array as Float32Array, slot * 16);
      if (!team) continue;
      matrix.toArray(team.instanceMatrix.array as Float32Array, slot * 16);
      tint.toArray(team.instanceColor!.array as Float32Array, slot * 3);
    }
  };
  /** Child joint: parent * T(child pivot - parent pivot) * R. */
  const limb = (parentM: Matrix4, parentPivot: Vector3, part: RigPart | undefined, slot: number, lift = 0): void => {
    if (!part) return;
    m.copy(parentM).multiply(t.makeTranslation(part.pivot.x - parentPivot.x, part.pivot.y - parentPivot.y + lift, part.pivot.z - parentPivot.z)).multiply(rot);
    put(part, slot, m);
  };

  return {
    setNations(n) {
      nations = n;
    },
    begin(time) {
      now = time;
      ringCount = 0;
      markCount = 0;
      for (const l of looks.values()) l.count = 0;
    },
    draw(owner, age, x, y, z, yaw, scale, pose, dim = 1, ground = LEVEL) {
      const look = lookFor(nations[owner] ?? 0, age);
      const height = (look.mounted ? HEIGHT_MOUNTED : HEIGHT_ON_FOOT) * scale;
      if (look.count >= PER_LOOK) return height;
      const slot = look.count++;
      const p = look.parts;
      tint.copy(colors[owner % colors.length]!).multiplyScalar(dim);
      root.makeRotationY(yaw);
      if (pose.fall !== 0) root.multiply(t.makeRotationX(pose.fall));
      root.scale(sv.set(scale, scale, scale)).setPosition(x, y, z);
      followSlope(root.elements, 0, ground);
      put(p.base, slot, root);
      // A rider bobs with the horse and leans less than a man on foot.
      if (p.mount) put(p.mount, slot, m.copy(root).multiply(t.makeTranslation(0, pose.bob, 0)));
      const tp = p.torso!.pivot;
      const lean = look.mounted ? pose.lean * 0.5 : pose.lean;
      torso.copy(root).multiply(t.makeTranslation(tp.x, tp.y + pose.bob, tp.z)).multiply(rot.makeRotationFromEuler(euler.set(lean, 0, look.mounted ? 0 : pose.roll, 'XYZ')));
      put(p.torso, slot, torso);
      rot.makeRotationFromEuler(euler.set(0, pose.headYaw, pose.headRoll, 'YXZ'));
      limb(torso, tp, p.head, slot);
      // The reins hand keeps still on horseback.
      rot.makeRotationX(look.mounted ? pose.armL * 0.25 : pose.armL);
      limb(torso, tp, p['arm-left'], slot);
      rot.makeRotationX(pose.armR);
      limb(torso, tp, p['arm-right'], slot);
      rot.makeRotationX(pose.legL);
      limb(root, zero, p['leg-left'], slot, pose.bob * 0.5);
      rot.makeRotationX(pose.legR);
      limb(root, zero, p['leg-right'], slot, pose.bob * 0.5);
      return height;
    },
    aura(owner, x, z, selected) {
      if (ringCount >= MAX_RINGS) return;
      const r = ring(ringCount++);
      const arr = r.pos.array as Float32Array;
      let o = 0;
      for (let d = 0; d < DASHES; d++) {
        for (let s = 0; s <= DASH_STEPS; s++) {
          const a = ((d + (s / DASH_STEPS) * DASH_SHARE) / DASHES) * Math.PI * 2 + now * RING_TURN;
          for (const rad of [HERO.auraTiles - RING_WIDTH, HERO.auraTiles]) {
            const px = x + Math.sin(a) * rad;
            const pz = z + Math.cos(a) * rad;
            arr[o++] = px;
            arr[o++] = Math.max(hf.sample(px, pz), WATER_LEVEL) + 0.09;
            arr[o++] = pz;
          }
        }
      }
      r.pos.needsUpdate = true;
      r.material.color.copy(colors[owner % colors.length]!).lerp(tint.setHex(0xf6d884), 0.35);
      r.material.opacity = (selected ? RING_OPACITY_SELECTED : RING_OPACITY) * (0.9 + 0.1 * Math.sin(now * 2));
    },
    mark(x, y, z, ground = LEVEL) {
      if (markCount >= marks) return;
      t.makeTranslation(x, y + 0.05, z);
      followSlope(t.elements, 0, ground);
      t.toArray(markMesh.instanceMatrix.array as Float32Array, markCount++ * 16);
    },
    commit() {
      for (const l of looks.values()) {
        for (const part of Object.values(l.parts)) {
          for (const piece of part.pieces) {
            for (const im of [piece.body, piece.team]) {
              if (!im) continue;
              im.count = l.count;
              im.visible = l.count > 0;
              im.instanceMatrix.needsUpdate = true;
              if (im.instanceColor) im.instanceColor.needsUpdate = true;
            }
          }
        }
      }
      rings.forEach((r, i) => {
        r.mesh.visible = i < ringCount;
      });
      markMesh.count = markCount;
      markMesh.visible = markCount > 0;
      markMesh.instanceMatrix.needsUpdate = true;
    },
  };
}
