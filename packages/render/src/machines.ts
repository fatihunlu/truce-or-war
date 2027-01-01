/**
 * Siege engines and ships on screen (decision 0085). All parts of a look are one mesh,
 * as with soldiers: each vertex knows the joint it turns about, and that
 * joint's own when it hangs on another (a sling on its arm). The joints come
 * with the models, as their pivots (tools/src/engine-recipes.ts, ship-recipes.ts).
 * Sails are filled and oars pulled by moving their vertices in proportion.
 */
import { BufferAttribute, BufferGeometry, InterleavedBuffer, InterleavedBufferAttribute, MeshLambertNodeMaterial, type Color, type Group, type Node } from 'three/webgpu';
import { abs, attribute, cos, float, mix, positionGeometry, sin, vec3, vec4 } from 'three/tsl';
import { createCrowd, type Crowd } from './crowd.js';
import { LEVEL, followSlope, type Footing } from './footing.js';
import type { Models } from './models.js';
import type { RigPose } from './rig-pose.js';

/** Which of the row's four angles turns a part, and which it hangs on: the wheels', the arm's, the counterweight's, the sling's. */
const [WHEEL, ARM, WEIGHT, SLING] = [0, 1, 2, 3] as const;
/** What can be gone from sight: nothing, the stone, what lies about, the coloured ground. */
const [ALWAYS, STONE, YARD, BASE] = [0, 1, 2, 3] as const;
interface PartRig { readonly name: string; readonly angle?: number; readonly on?: number; readonly slides?: true; readonly shown?: number; readonly cloth?: true; readonly oars?: true }
const PARTS: readonly PartRig[] = [
  { name: 'base', shown: BASE }, { name: 'body' }, { name: 'hull' }, { name: 'own' }, { name: 'yard', shown: YARD }, { name: 'wheel-front', angle: WHEEL }, { name: 'wheel-rear', angle: WHEEL },
  { name: 'arm', angle: ARM }, { name: 'barrel', angle: ARM, slides: true }, { name: 'beam', slides: true }, { name: 'weight', angle: WEIGHT, on: ARM }, { name: 'sling', angle: SLING, on: ARM },
  { name: 'sail', cloth: true }, { name: 'sail-2', cloth: true }, { name: 'sail-3', cloth: true }, { name: 'oars', oars: true }, { name: 'net', shown: STONE }, { name: 'wake', shown: YARD },
];
/** What a bought level adds to a part is a model of its own, '<part>+<level>', turning with it (tools/src/discovery-gun-recipes.ts). */
const LAYERS = ['', '+1', '+2', '+3', '+4', '+5'] as const;
const ROWS = ['rowX', 'rowY', 'rowZ', 'angles', 'shown', 'team', 'flow'] as const;

interface Look {
  readonly crowd: Crowd;
  readonly height: number;
  /** Radius of the wheels. */
  readonly wheel: number;
}

export interface Machines {
  has(look: string): boolean;
  /** Height in tiles at scale 1, where the health bar sits. */
  height(look: string): number;
  /** Where its people stand, at scale 1. */
  spots(look: string): readonly (readonly [number, number, number])[];
  begin(): void;
  /** Draws one at (x, y, z) facing `yaw`, `way` tiles down its road; `dim` darkens a wreck, which has no coloured ground. */
  draw(look: string, x: number, y: number, z: number, yaw: number, scale: number, way: number, pose: Readonly<RigPose>, team: Color, dim?: number, ground?: Readonly<Footing>): void;
  commit(): void;
}

type Vec3 = Node<'vec3'>;
type Float = Node<'float'>;
const four = (n: string): Node<'vec4'> => attribute<'vec4'>(n, 'vec4');
const turnX = (v: Vec3, a: Float): Vec3 => vec3(v.x, v.y.mul(cos(a)).sub(v.z.mul(sin(a))), v.y.mul(sin(a)).add(v.z.mul(cos(a))));

function posed(): Vec3 {
  const pins = four('pins');
  const angles = four('angles');
  const shown = four('shown');
  const pin = vec3(0, pins.x, pins.y);
  const on = vec3(0, pins.z, pins.w);
  const paint = four('paint');
  const flow = four('flow');
  const slid = vec3(0, 0, paint.y.mul(shown.x));
  const p = positionGeometry as unknown as Vec3;
  // A sail deepens before its mast; an oar's blade goes by its distance from the rail, whose place its second pin holds.
  const out = abs(p.x).sub(pins.z).max(0).mul(paint.w);
  const bent = vec3(p.x, p.y.add(out.mul(flow.z)), p.z.mul(mix(float(1), flow.x, paint.z)).add(out.mul(flow.y))) as unknown as Vec3;
  const own = turnX(bent, four('turns').dot(angles)).add(pin).add(slid) as unknown as Vec3;
  const hung = turnX(own.sub(on) as unknown as Vec3, four('hangs').dot(angles)).add(on);
  const local = hung.mul(four('needs').dot(vec4(1, shown.y, shown.z, shown.w))) as unknown as Vec3;
  const row = (n: string): Float => {
    const r = four(n);
    return r.xyz.dot(local).add(r.w);
  };
  return vec3(row('rowX'), row('rowY'), row('rowZ'));
}

/** Per vertex: the angle that turns it, the one it hangs on, both joints' (y, z), when it is seen; whether the side's colour covers it, whether it slides, is a sail, or an oar. */
const RIG = [['turns', 4], ['hangs', 4], ['pins', 4], ['needs', 4], ['paint', 4]] as const;
const RIG_SIZE = RIG.reduce((n, [, size]) => n + size, 0);

function join(models: Models, look: string): BufferGeometry {
  const armPin = models.get(`unit:${look}:arm`)?.pivot ?? [0, 0, 0];
  // The stone lies in the sling when there is one, else in the arm's bowl.
  const stone: PartRig = models.has(`unit:${look}:sling`) ? { name: 'stone', angle: SLING, on: ARM, shown: STONE } : { name: 'stone', angle: ARM, shown: STONE };
  const found = [...PARTS, stone].flatMap((part) => LAYERS.flatMap((layer) => {
    const m = models.get(`unit:${look}:${part.name}${layer}`);
    return m ? [{ geo: m.body, part, m, pin: m.pivot, team: 0 }, ...(m.team ? [{ geo: m.team, part, m, pin: m.pivot, team: 1 }] : [])] : [];
  }));
  const total = found.reduce((n, f) => n + f.geo.getAttribute('position').count, 0);
  const position = new Float32Array(total * 3);
  const color = new Float32Array(total * 3);
  const rig = new Float32Array(total * RIG_SIZE);
  const oneHot = (i: number | undefined): number[] => [0, 1, 2, 3].map((k) => (k === i ? 1 : 0));
  let v = 0;
  for (const { geo, part, m, pin, team } of found) {
    position.set(geo.getAttribute('position').array as Float32Array, v * 3);
    color.set(geo.getAttribute('color').array as Float32Array, v * 3);
    const row = [...oneHot(part.angle), ...oneHot(part.on), pin?.[1] ?? 0, pin?.[2] ?? 0, part.oars ? (m.mount?.[0] ?? 0) : armPin[1], armPin[2], ...oneHot(part.shown ?? ALWAYS), team, part.slides ? 1 : 0, part.cloth ? 1 : 0, part.oars ? 1 : 0];
    for (let end = v + geo.getAttribute('position').count; v < end; v++) rig.set(row, v * RIG_SIZE);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  g.setAttribute('color', new BufferAttribute(color, 3));
  // In one buffer: a pipeline may read only eight.
  const buffer = new InterleavedBuffer(rig, RIG_SIZE);
  let at = 0;
  for (const [name, size] of RIG) {
    g.setAttribute(name, new InterleavedBufferAttribute(buffer, size, at));
    at += size;
  }
  return g;
}

/** The rigs, or null when the model set has none (units.ts then draws plain shapes). */
export function createMachines(parent: Group, models: Models | null): Machines | null {
  if (!models?.has('unit:ram@0:body')) return null;
  const material = new MeshLambertNodeMaterial({ flatShading: true });
  material.positionNode = posed();
  const team = four('team');
  material.colorNode = attribute<'vec3'>('color', 'vec3').mul(mix(vec3(team.w), team.xyz, four('paint').x));

  const looks = new Map<string, Look>();
  const lookFor = (id: string): Look => {
    let look = looks.get(id);
    if (look) return look;
    const crowd = createCrowd(parent, `machines:${id}`, join(models, id), ROWS, material);
    look = { crowd, height: models.get(`unit:${id}:body`)?.height ?? 1, wheel: models.get(`unit:${id}:wheel-front`)?.pivot?.[1] ?? 0.2 };
    looks.set(id, look);
    return look;
  };

  const m = new Float32Array(12);
  return {
    has: (look) => models.has(`unit:${look}:body`),
    height: (look) => lookFor(look).height,
    spots: (look) => models.get(`unit:${look}:body`)?.spots ?? [],
    begin() {
      for (const l of looks.values()) l.crowd.begin();
    },
    draw(id, x, y, z, yaw, scale, way, pose, color, dim = 1, ground = LEVEL) {
      const look = lookFor(id);
      const [sy, cy, sp, cp, sr, cr] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pose.pitch), Math.cos(pose.pitch), Math.sin(pose.roll), Math.cos(pose.roll)];
      // Columns of Ry(yaw) * Rx(pitch) * Rz(roll), scaled, then sheared along the slope.
      const [xx, xy, xz] = [cy, 0, -sy];
      const [yx, yy, yz] = [sy * sp, cp, cy * sp];
      m[0] = (xx * cr + yx * sr) * scale; m[1] = (xy * cr + yy * sr) * scale; m[2] = (xz * cr + yz * sr) * scale;
      m[4] = (yx * cr - xx * sr) * scale; m[5] = (yy * cr - xy * sr) * scale; m[6] = (yz * cr - xz * sr) * scale;
      m[8] = sy * cp * scale; m[9] = -sp * scale; m[10] = cy * cp * scale;
      followSlope(m, 0, ground);
      const o = look.crowd.add();
      const e = look.crowd.data();
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) e[o + r * 4 + c] = m[c * 4 + r]!;
      e[o + 3] = x; e[o + 7] = y; e[o + 11] = z;
      e[o + 12] = way / (look.wheel * scale) + pose.lunge / look.wheel; e[o + 13] = pose.arm; e[o + 14] = pose.weight; e[o + 15] = pose.sling;
      e[o + 16] = pose.slide; e[o + 17] = pose.stone; e[o + 18] = pose.yard; e[o + 19] = dim === 1 ? 1 : 0;
      e[o + 20] = color.r; e[o + 21] = color.g; e[o + 22] = color.b; e[o + 23] = dim;
      e[o + 24] = pose.fill; e[o + 25] = pose.sweep; e[o + 26] = pose.dip; e[o + 27] = 0;
    },
    commit() {
      for (const l of looks.values()) l.crowd.commit();
    },
  };
}
