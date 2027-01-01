/**
 * Soldiers on screen (decision 0085). A look's limbs, dress, weapons and horse
 * are joined into one mesh whose vertices know their joint, and the vertex
 * shader poses every figure from a row of numbers (soldier-motion.ts). So a
 * whole army of one look is one draw call, where the heroes' and citizens'
 * rigs need one per limb.
 */
import { BufferAttribute, BufferGeometry, MeshLambertNodeMaterial, type Color, type Group, type Node } from 'three/webgpu';
import { attribute, cos, float, mix, positionGeometry, select, sin, vec3 } from 'three/tsl';
import { createCrowd, type Crowd } from './crowd.js';
import { LEVEL, followSlope, type Footing } from './footing.js';
import type { Models } from './models.js';
import { BOB, FRONT_L as HOOVES, type SoldierPose } from './soldier-motion.js';

/** Parts of a look in the model set ('unit:<look>:<part>', tools/src/soldier-recipes.ts); the index is the joint a vertex turns about. */
export const SOLDIER_PARTS = ['base', 'torso', 'head', 'arm-left', 'arm-right', 'held-left', 'held-right', 'leg-left', 'leg-right', 'mount', 'mount-neck', 'mount-tail', 'mount-front-left', 'mount-front-right', 'mount-hind-left', 'mount-hind-right'] as const;
const [BASE, , HEAD, ARM_L, ARM_R, HELD_L, HELD_R, LEG_L, LEG_R, MOUNT, NECK, TAIL, FRONT_L, FRONT_R, HIND_L, HIND_R] = SOLDIER_PARTS.map((_, i) => i) as unknown as readonly [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

/** A part may come in layers: the limb and the dress over it (tools/src/infantry-recipes.ts). */
const LAYERS = ['', '+', '++'] as const;
/**
 * The models a part of a look is made of. A look is '<dress>' or '<dress>.<level>' (unit-looks.ts
 * soldierModel): the dress of an age, and what every level up to its own has added to it (decision 0086).
 */
export function layersOf(look: string, part: string): string[] {
  const [dress, level] = look.split('.') as [string, string | undefined];
  return [...LAYERS.map((l) => `unit:${dress}:${part}${l}`), ...Array.from({ length: Number(level ?? 0) }, (_, i) => `unit:${dress}.${i + 1}:${part}`)];
}
const dressOf = (look: string): string => look.split('.')[0]!;

/** Joints of the standing kit character at the figures' scale (tools: hero-recipes S). `built-models.test.ts` holds them to the kit. */
export const JOINTS = {
  torso: [0, 0.2203, -0.0359], head: [0, 0.4291, -0.003], armLeft: [0.1249, 0.3597, -0.0216], legLeft: [0.1045, 0.2203, -0.0359], handLeft: [0.37, 0.1, 0.06],
} as const;
/** How a rider sits: the whole figure this much smaller, and this high and far back. */
const SEAT = { s: 0.86, y: 0.63, z: -0.12 } as const;
/** Where a horse's legs swing (front and hind) and fold, and its neck and tail turn: tools/src/horse-recipes.ts builds to these. */
export const HORSE = { hipY: 0.58, kneeY: 0.27, front: 0.34, hind: -0.38, neck: [0.78, 0.38], tail: [0.78, -0.52] } as const;

/** A fallen horse lies on its flank: half its width. */
const HORSE_HALF = 0.2;

interface Look {
  readonly crowd: Crowd;
  /** Height of the head's top at scale 1 (health bars sit above it). */
  readonly height: number;
  readonly mounted: boolean;
}

export interface Soldiers {
  has(look: string): boolean;
  mounted(look: string): boolean;
  /** Height of the figure's head in tiles at scale 1. */
  height(look: string): number;
  begin(): void;
  /** Draws a figure standing at (x, y, z), facing `yaw`, toppled by `fall` radians (a rider and its horse to the side, others forward), on the slope `ground`. The fallen have no base, nor has one drawn `bare`: on a deck. */
  draw(look: string, x: number, y: number, z: number, yaw: number, scale: number, fall: number, team: Color, pose: SoldierPose, ground?: Readonly<Footing>, bare?: boolean): void;
  commit(): void;
}

type Vec3 = Node<'vec3'>;
type Float = Node<'float'>;

const at = ([x, y, z]: readonly [number, number, number], side = 1): Vec3 => vec3(x * side, y, z);
const turnX = (v: Vec3, a: Float): Vec3 => vec3(v.x, v.y.mul(cos(a)).sub(v.z.mul(sin(a))), v.y.mul(sin(a)).add(v.z.mul(cos(a))));
const turnY = (v: Vec3, a: Float): Vec3 => vec3(v.x.mul(cos(a)).add(v.z.mul(sin(a))), v.y, v.z.mul(cos(a)).sub(v.x.mul(sin(a))));
const turnZ = (v: Vec3, a: Float): Vec3 => vec3(v.x.mul(cos(a)).sub(v.y.mul(sin(a))), v.x.mul(sin(a)).add(v.y.mul(cos(a))), v.z);

/** The figure's vertices in the world, posed. */
function posed(): Vec3 {
  const rig = attribute<'vec3'>('rig', 'vec3');
  const joint = rig.x;
  const is = (...joints: number[]) => joints.map((j) => joint.greaterThan(j - 0.5).and(joint.lessThan(j + 0.5))).reduce((a, b) => a.or(b));
  const four = (n: string): Node<'vec4'> => attribute<'vec4'>(n, 'vec4');
  const [a, b, c, d] = [four('poseA'), four('poseB'), four('poseC'), four('poseD')];
  const [swings, folds] = [four('hooves'), four('knees')];
  const [bob, lean, roll, twist] = [a.x, a.y, a.z, a.w];
  const p = positionGeometry as unknown as Vec3;

  /** An arm, or what its hand holds: the hand goes with the arm, the weapon keeps its own tilt. */
  const reach = (side: 1 | -1, swing: Float, spread: Float, grip: Float, turn: Float | null): { arm: Vec3; held: Vec3 } => {
    const shoulder = at(JOINTS.armLeft, side);
    const hand = at(JOINTS.handLeft, side);
    const move = (v: Vec3): Vec3 => turnX(turnZ(v.sub(shoulder), spread.mul(-side)), swing).add(shoulder);
    const own = p.sub(hand);
    return { arm: move(p), held: turnX(turn ? turnY(own, turn) : own, grip).add(move(hand)) };
  };
  const left = reach(1, b.z, c.x, c.z, d.z);
  const right = reach(-1, b.w, c.y, c.w, null);
  const neck = at(JOINTS.head);
  const head = turnY(turnX(p.sub(neck), b.y), b.x).add(neck);
  const upper = select(is(HEAD), head, select(is(ARM_L), left.arm, select(is(ARM_R), right.arm, select(is(HELD_L), left.held, select(is(HELD_R), right.held, p))))) as unknown as Vec3;
  const waist = at(JOINTS.torso);
  const trunk = turnX(turnZ(turnY(upper.sub(waist), twist), roll), lean).add(waist).add(vec3(0, bob, 0));

  const legSide = select(is(LEG_L), float(1), float(-1));
  const hip = vec3(legSide.mul(JOINTS.legLeft[0]), JOINTS.legLeft[1], JOINTS.legLeft[2]);
  const leg = turnX(p.sub(hip), select(is(LEG_L), d.x, d.y)).add(hip).add(vec3(0, bob.mul(0.5), 0));

  // The rider in the saddle, and the horse: it rears about its hind feet.
  const seated = mix(trunk, trunk.mul(SEAT.s).add(vec3(0, SEAT.y, SEAT.z)).add(vec3(0, bob.mul(1 - SEAT.s), 0)), rig.z) as unknown as Vec3;
  const ofLeg = (v: Node<'vec4'>): Float => select(is(FRONT_L), v.x, select(is(FRONT_R), v.y, select(is(HIND_L), v.z, v.w))) as unknown as Float;
  const legZ = select(is(FRONT_L, FRONT_R), float(HORSE.front), float(HORSE.hind));
  const knee = vec3(0, HORSE.kneeY, legZ);
  const folded = select(p.y.lessThan(HORSE.kneeY), turnX(p.sub(knee), ofLeg(folds)).add(knee), p) as unknown as Vec3;
  const swingAt = vec3(0, HORSE.hipY, legZ);
  const hoof = turnX(folded.sub(swingAt), ofLeg(swings)).add(swingAt);
  const turnAt = ([y, z]: readonly [number, number], by: Float): Vec3 => turnX(p.sub(vec3(0, y, z)), by).add(vec3(0, y, z));
  const beast = select(is(MOUNT), p, select(is(NECK), turnAt(HORSE.neck, d.x), select(is(TAIL), turnAt(HORSE.tail, d.y), hoof))).add(vec3(0, bob, 0)) as unknown as Vec3;
  const standing = select(joint.greaterThan(MOUNT - 0.5), beast, seated) as unknown as Vec3;
  const croup = vec3(0, HORSE.hipY, HORSE.hind);
  const reared = select(is(HIND_L, HIND_R), standing, turnX(standing.sub(croup), d.w.mul(rig.z)).add(croup)) as unknown as Vec3;

  // The fallen leave their base.
  const ground = p.mul(four('team').w) as unknown as Vec3;
  const local = select(is(BASE), ground, select(is(LEG_L, LEG_R), leg, reared)) as unknown as Vec3;
  const row = (n: string): Float => {
    const r = attribute<'vec4'>(n, 'vec4');
    return r.xyz.dot(local).add(r.w);
  };
  return vec3(row('rowX'), row('rowY'), row('rowZ'));
}

/** One mesh of all a look's parts: position, colour, and per vertex its joint, whether the side's colour covers it, and whether it rides. */
function join(models: Models, look: string, mounted: boolean): BufferGeometry {
  const found = SOLDIER_PARTS.flatMap((part, joint) => {
    return layersOf(look, part).flatMap((id) => {
      const m = models.get(id);
      return m ? [{ geo: m.body, joint, team: 0 }, ...(m.team ? [{ geo: m.team, joint, team: 1 }] : [])] : [];
    });
  });
  const total = found.reduce((n, f) => n + f.geo.getAttribute('position').count, 0);
  const position = new Float32Array(total * 3);
  const color = new Float32Array(total * 3);
  const rig = new Float32Array(total * 3);
  let v = 0;
  for (const f of found) {
    position.set(f.geo.getAttribute('position').array as Float32Array, v * 3);
    color.set(f.geo.getAttribute('color').array as Float32Array, v * 3);
    for (let end = v + f.geo.getAttribute('position').count; v < end; v++) rig.set([f.joint, f.team, mounted ? 1 : 0], v * 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  g.setAttribute('color', new BufferAttribute(color, 3));
  g.setAttribute('rig', new BufferAttribute(rig, 3));
  return g;
}

/** A figure's row: its matrix, its pose, its side's colour and whether its base shows, its horse's legs. */
const ROWS = ['rowX', 'rowY', 'rowZ', 'poseA', 'poseB', 'poseC', 'poseD', 'team', 'hooves', 'knees'] as const;

/** The soldiers' rigs, or null when the model set has none (units.ts then draws plain shapes). */
export function createSoldiers(parent: Group, models: Models | null): Soldiers | null {
  if (!models?.has('unit:rebel:torso')) return null;
  const material = new MeshLambertNodeMaterial({ flatShading: true });
  material.positionNode = posed();
  const rig = attribute<'vec3'>('rig', 'vec3');
  material.colorNode = attribute<'vec3'>('color', 'vec3').mul(mix(vec3(1), attribute<'vec4'>('team', 'vec4').xyz, rig.y));

  // Meshes are made when a look is first seen: a match shows only some of them.
  const looks = new Map<string, Look>();
  const lookFor = (id: string): Look => {
    let look = looks.get(id);
    if (look) return look;
    const mounted = models.has(`unit:${dressOf(id)}:mount`);
    const crowd = createCrowd(parent, `soldiers:${id}`, join(models, id, mounted), ROWS, material);
    const head = Math.max(...layersOf(id, 'head').map((l) => models.get(l)?.height ?? 0)) || 0.9;
    look = { height: mounted ? head * SEAT.s + SEAT.y : head, mounted, crowd };
    looks.set(id, look);
    return look;
  };

  const m = new Float32Array(12);
  return {
    has: (look) => models.has(`unit:${dressOf(look)}:torso`),
    mounted: (look) => models.has(`unit:${dressOf(look)}:mount`),
    height: (look) => lookFor(look).height,
    begin() {
      for (const l of looks.values()) l.crowd.begin();
    },
    draw(id, x, y, z, yaw, scale, fall, team, pose, ground = LEVEL, bare = false) {
      const look = lookFor(id);
      const s = Math.sin(yaw) * scale;
      const c = Math.cos(yaw) * scale;
      const sf = Math.sin(fall);
      const cf = Math.cos(fall);
      // Columns of Ry(yaw) * Rx(fall), or Rz(fall) for a rider, scaled, then sheared along the slope.
      if (look.mounted) {
        m[0] = c * cf; m[1] = sf * scale; m[2] = -s * cf;
        m[4] = -c * sf; m[5] = cf * scale; m[6] = s * sf;
        m[8] = s; m[9] = 0; m[10] = c;
      } else {
        m[0] = c; m[1] = 0; m[2] = -s;
        m[4] = s * sf; m[5] = cf * scale; m[6] = c * sf;
        m[8] = s * cf; m[9] = -sf * scale; m[10] = c * cf;
      }
      followSlope(m, 0, ground);
      const o = look.crowd.add();
      const e = look.crowd.data();
      e[o] = m[0]; e[o + 1] = m[4]; e[o + 2] = m[8]; e[o + 3] = x;
      e[o + 4] = m[1]; e[o + 5] = m[5]; e[o + 6] = m[9]; e[o + 7] = look.mounted ? y + Math.abs(sf) * HORSE_HALF * scale : y;
      e[o + 8] = m[2]; e[o + 9] = m[6]; e[o + 10] = m[10]; e[o + 11] = z;
      for (let i = 0; i < 16; i++) e[o + 12 + i] = pose[BOB + i]!;
      for (let i = 0; i < 8; i++) e[o + 32 + i] = pose[HOOVES + i]!;
      e[o + 28] = team.r; e[o + 29] = team.g; e[o + 30] = team.b; e[o + 31] = fall === 0 && !bare ? 1 : 0;
    },
    commit() {
      for (const l of looks.values()) l.crowd.commit();
    },
  };
}
