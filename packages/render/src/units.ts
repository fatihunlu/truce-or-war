/**
 * Instanced low-poly entities: one InstancedMesh per kind, team colour per
 * instance. Instances are rebuilt every frame from the render snapshot;
 * slot i is interpolated between snapshots while its handle is unchanged.
 */
import type { InstancedMesh} from 'three/webgpu';
import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, IcosahedronGeometry, MeshLambertNodeMaterial,
  OctahedronGeometry, RingGeometry, type BufferGeometry, type Group,
} from 'three/webgpu';
import { copiesOf, showCopies } from './copies.js';
import { noShadow } from './lighting.js';
import {
  DEPLOY_SETTING_UP, DEPLOY_SET_UP, ENT_EXTRA, ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, ENT_Y, FX_ONE, META_FLAG_BUILDING, META_FLAG_MOVING, META_FLAG_SHIFT, META_FLAG_WORKING, WORK_BUILD,
  WORK_CHOP, WORK_FARM, WORK_MINE, WORK_STUDY, extraAge, extraAttacking, extraDeploy, extraDress, extraEngaged, extraHpMilli, metaFacing, metaInFormation, metaInside, metaKind, metaOwner, metaWork,
} from '@truce-or-war/protocol';
import { MAX_CORPSES, type CombatFx, type Motion } from './combat.js';
import { AGES, BUILDING_KINDS, HERO_KIND, NATIONS, UNIT_KINDS, heroAuraMilli, takesAura } from '@truce-or-war/content';
import { ENGINE_SCALE, LOOK_KIND, UNIT_LOOKS, UNIT_SCALE, crewLook, levelScale, machineModel, soldierModel, unitLook } from './unit-looks.js';
import { createHealthBars } from './healthbars.js';
import { createMachines } from './machines.js';
import { newRigPose } from './rig-pose.js';
import { SHIP_CREW, sailorPose, shipPose, type ShipKind, type ShipMoment } from './ship-motion.js';
import { CREW, crewPose, enginePose, isGun, wreckPose, type EngineKind, type EngineMoment, type Place } from './engine-motion.js';
import { createSoldiers } from './soldiers.js';
import { FOOT_GAIT, HORSE_GAIT, LUNGE, fallenPose, fightPose, flinch, marchPose, mixPose, newSoldierPose, standPose, heroWeapon, weaponOf, type Moment, type Weapon } from './soldier-motion.js';
import { LEVEL, followSlope, footing, newFooting, type Footing } from './footing.js';
import type { Heroes } from './heroes.js';
import { TEAM_COLORS } from './palette.js';
import type { Models } from './models.js';
import type { Heightfield } from './terrain.js';
import { GUARD_HEIGHT, type Watch } from './watch.js';
import { dutyPose, newPose, walkPose } from './watch-beat.js';
import { WORKER_HEIGHT, createCrew } from './workers.js';
import { NO_TOOL, blendPose, furrowHeading, idlePose, toolFor, workPose as actWork } from './work-motion.js';
import { WATER_LEVEL } from './water.js';

/** Geometry per content kind index (order matches UNIT_KINDS). Base sits at y = 0. */
function kindGeometries(): BufferGeometry[] {
  return [
    new CylinderGeometry(0.22, 0.28, 0.8, 6).translate(0, 0.4, 0),
    new ConeGeometry(0.34, 1.1, 5).translate(0, 0.55, 0),
    new OctahedronGeometry(0.42).translate(0, 0.45, 0),
    new BoxGeometry(0.5, 0.6, 1.1).translate(0, 0.3, 0),
    new IcosahedronGeometry(0.32, 0).translate(0, 0.32, 0),
    // swordsman, heavy cavalry, musketeer
    new ConeGeometry(0.4, 1.0, 4).translate(0, 0.5, 0),
    new BoxGeometry(0.62, 0.8, 1.3).translate(0, 0.4, 0),
    new CylinderGeometry(0.18, 0.3, 1.05, 5).translate(0, 0.52, 0),
    // rebel, police officer
    new IcosahedronGeometry(0.36, 0).translate(0, 0.36, 0),
    new CylinderGeometry(0.16, 0.2, 0.78, 6).translate(0, 0.39, 0),
    // fishing boat, transport, archer ship, bombard ship: plain hulls, waterline at y = 0
    new BoxGeometry(0.42, 0.3, 1.0).translate(0, 0, 0),
    new BoxGeometry(0.8, 0.4, 1.9).translate(0, 0, 0),
    new BoxGeometry(0.62, 0.4, 1.8).translate(0, 0, 0),
    new BoxGeometry(0.84, 0.46, 2.1).translate(0, 0, 0),
    // ram, catapult, trebuchet, siege cannon (decision 0072): low wagons, the trebuchet tall
    new BoxGeometry(0.7, 0.7, 1.4).translate(0, 0.35, 0),
    new BoxGeometry(0.8, 0.6, 1.3).translate(0, 0.3, 0),
    new BoxGeometry(0.9, 1.5, 1.5).translate(0, 0.75, 0),
    new BoxGeometry(0.6, 0.45, 1.2).translate(0, 0.22, 0),
    // hero (decision 0076): a tall cone
    new ConeGeometry(0.42, 1.5, 8).translate(0, 0.75, 0),
  ];
}

/**
 * A plain shape per unit look (kinds in content order, then special units), drawn when models are
 * missing. A kind without its own shape gets a small box, so no unit is ever
 * left undrawn (or uncounted) for want of one.
 */
export function unitShapes(): BufferGeometry[] {
  const shapes = kindGeometries();
  return LOOK_KIND.map((k) => shapes[k] ?? new BoxGeometry(0.5, 0.5, 0.5).translate(0, 0.25, 0));
}

interface KindMeshes {
  readonly body: InstancedMesh;
  readonly team: InstancedMesh | null;
  /** The mesh that takes the side's colour, if any. */
  readonly tint: InstancedMesh | null;
  readonly height: number;
}

function newMesh(g: BufferGeometry, material: MeshLambertNodeMaterial, capacity: number, parent: Group): InstancedMesh {
  const m = copiesOf(g, material, capacity);
  m.count = 0;
  m.frustumCulled = false; // Instances move; a static bounding sphere would cull wrongly.
  parent.add(m);
  return m;
}

export interface Units {
  /** Nation index per side, from the digest: citizens dress by it, and special units follow from it. */
  setNations(nations: readonly number[]): void;
  /** Rebuilds instances; returns the number drawn. `alpha` in [0, 1] blends prev to cur. */
  update(prev: Int32Array, prevCount: number, cur: Int32Array, curCount: number, alpha: number, selected: ReadonlySet<number>, time: number): number;
}

const TAU = Math.PI * 2;
/** Approximate unit height in tiles (health bars and crests sit above it). */
const UNIT_HEIGHT = 1.0;
const RING_SCALE = 0.85;
/** Farmers are drawn inside the field (the simulation keeps them on its edge): the furrows they walk, from the field's centre. */
const FARM = BUILDING_KINDS.findIndex((b) => b.id === 'farm');
const FURROWS = [-0.46, 0.46, 0];
/** How far along the furrow they walk each way, and how fast they step into the field (per second). */
const FURROW_REACH = 0.62;
const FARM_BLEND_RATE = 1.5;
/** A working farmer within this many tiles (each axis) of a field's centre works that field. */
const FARM_REACH = 1.9;
/** A hero stands taller than its soldiers. */
const HERO_SCALE = UNIT_SCALE * 1.3;
const HERO_RING = 1.6;
/** Radius of the selection ring's mesh, and of the bases units stand on (tiles at scale 1). */
const RING_RADIUS = 0.55;
const BASE_RADIUS = 0.5;
/** Soldiers a hero steadies, by kind. */
const AIDED = LOOK_KIND.map((k) => takesAura(k));
/** A citizen eases into and out of walking and working at these rates (per second), and turns at most this fast (radians per second). */
const WALK_BLEND_RATE = 5;
const WORK_BLEND_RATE = 3;
const TURN_RATE = 7;
/** Soldiers take up and leave the fight, and turn, faster. */
const FIGHT_BLEND_RATE = 6;
const SOLDIER_TURN_RATE = 11;
/** An engine's men take this long to change places (per second); it turns slowly, on ground this wide, in this ring; and they are smaller than soldiers beside it. */
const ENGINE_ROAD_RATE = 1.1;
/** A ship gets under way and turns slowly, and its people are this size to it. */
const SHIP_WAY_RATE = 0.9;
const SHIP_TURN_RATE = 1.7;
const SAILOR_SCALE = 0.5;
const ENGINE_TURN_RATE = 2.5;
const ENGINE_RADIUS = 0.8;
const ENGINE_RING = 1.5;
const CREW_SCALE = 0.95;
const FULL_TURN = 0.618034;
/** Ships (decision 0069): they ride the swell, and the ring under them is wider. */
const NAVAL = UNIT_LOOKS.map((k) => k.naval === true);
const SHIP_RING = 2.1;
/** A sunk ship settles this fast (tiles per second) after it heels over. */
const SHIP_SINK_RATE = 0.22;
/** Crest colour per age: none, bronze, iron, steel, gold. */
const AGE_CREST: readonly number[] = [0x000000, 0xb87333, 0x8a8f96, 0xdfe6ee, 0xf0c95a];

interface Pose {
  /** Forward lean in radians. */
  tilt: number;
  /** Vertical bob in tiles. */
  bob: number;
  /** Sideways offset in tiles, across the facing direction. */
  side: number;
  /** Extra turn in radians. */
  turn: number;
}

/**
 * Procedural work motion by work type. Cosmetic only; `phase` differs per unit
 * so a group of workers does not move in lockstep.
 */
function workPose(work: number, time: number, phase: number, out: Pose): Pose {
  out.tilt = 0;
  out.bob = 0;
  out.side = 0;
  out.turn = 0;
  const at = (hz: number): number => Math.sin(time * hz * TAU + phase);
  switch (work) {
    case WORK_BUILD: // quick hammering
      out.tilt = 0.35 * Math.max(0, at(2.2));
      out.bob = 0.04 * Math.abs(at(2.2));
      break;
    case WORK_FARM: // walking the field edge, bent over
      out.side = 0.38 * at(0.22);
      out.tilt = 0.18;
      out.bob = 0.03 * Math.abs(at(1.6));
      break;
    case WORK_CHOP: // slower, deeper swings
      out.tilt = 0.5 * Math.max(0, at(1.25));
      break;
    case WORK_MINE: // pick strokes
      out.tilt = 0.32 * Math.abs(at(1.7));
      out.bob = 0.05 * Math.max(0, -at(1.7));
      break;
    case WORK_STUDY: // reading, gently swaying
      out.turn = 0.18 * at(0.35);
      out.tilt = 0.08;
      break;
  }
  return out;
}

/** Moves `v` toward `target` by at most `step`. */
function approach(v: number, target: number, step: number): number {
  return v < target ? Math.min(target, v + step) : Math.max(target, v - step);
}

/** Turns angle `a` toward `b` the short way round by at most `step` radians. */
export function turnToward(a: number, b: number, step: number): number {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return Math.abs(d) <= step ? b : a + Math.sign(d) * step;
}

/** A fallen unit topples over this fast, rests, then sinks into the ground (seconds). */
const FALL_S = 0.45;
const SINK_AFTER_S = 3.4;
const SINK_RATE = 0.4;

export function createUnits(parent: Group, unitCapacity: number, hf: Heightfield, models: Models | null, fx: CombatFx, watch: Watch | null = null, heroes: Heroes | null = null, sides: readonly number[] = TEAM_COLORS): Units {
  // Room for the fallen as well as the living.
  const capacity = unitCapacity + MAX_CORPSES;
  const material = new MeshLambertNodeMaterial({ flatShading: true });
  const modelMaterial = new MeshLambertNodeMaterial({ flatShading: true, vertexColors: true });
  const meshes = unitShapes().map((g, k): KindMeshes => {
    const model = models?.get(`unit:${UNIT_LOOKS[k]?.id ?? ''}`);
    if (!model) {
      const body = newMesh(g, material, capacity, parent);
      return { body, team: null, tint: body, height: UNIT_HEIGHT };
    }
    const body = newMesh(model.body, modelMaterial, capacity, parent);
    const team = model.team ? newMesh(model.team, modelMaterial, capacity, parent) : null;
    return { body, team, tint: team, height: model.height };
  });
  const colors = sides.map((hex) => new Color(hex));
  // Ensure instanceColor exists before writing raw arrays.
  for (const m of meshes) m.tint?.setColorAt(0, colors[0]!);

  // Selection rings, flat on the ground under selected units.
  const ringMat = new MeshLambertNodeMaterial({ color: 0xf4f1d0, emissive: 0x403c20 });
  const rings = noShadow(copiesOf(new RingGeometry(0.42, RING_RADIUS, 20).rotateX(-Math.PI / 2), ringMat, capacity));
  rings.count = 0;
  rings.frustumCulled = false;
  parent.add(rings);

  // Age crests: a small cap on soldiers from the Classical age on, coloured per age.
  const crestMat = new MeshLambertNodeMaterial({ flatShading: true });
  const crests = copiesOf(new ConeGeometry(0.16, 0.22, 4).translate(0, 0.11, 0), crestMat, capacity);
  crests.count = 0;
  crests.frustumCulled = false;
  parent.add(crests);
  crests.setColorAt(0, new Color(AGE_CREST[0]));
  const crestColors = AGE_CREST.map((hex) => new Color(hex));
  const military = UNIT_LOOKS.map((k) => k.role === 'military');
  // Officers on duty are drawn by the city watch's rig, in their side's age look (decision 0053).
  const guard = UNIT_KINDS.map((k) => watch !== null && k.role === 'police');
  const guardPose = newPose();
  /** Heroes out on the map this frame: owner, x, z. */
  const heroAt: number[] = [];
  const collectHeroes = (cur: Int32Array, count: number): void => {
    heroAt.length = 0;
    for (let i = 0; i < count; i++) {
      const o = i * ENT_STRIDE;
      const meta = cur[o + ENT_META]!;
      if (cur[o + ENT_HANDLE] === 0 || metaKind(meta) !== HERO_KIND || ((meta >>> META_FLAG_SHIFT) & META_FLAG_BUILDING) !== 0) continue;
      heroAt.push(metaOwner(meta), cur[o + ENT_X]! / FX_ONE, cur[o + ENT_Y]! / FX_ONE);
    }
  };
  const aided = (owner: number, x: number, z: number): boolean => {
    for (let i = 0; i < heroAt.length; i += 3) {
      if (heroAt[i] === owner && Math.hypot(heroAt[i + 1]! - x, heroAt[i + 2]! - z) <= heroAuraMilli(nations[owner] ?? -1) / 1000) return true;
    }
    return false;
  };
  const bars = createHealthBars(parent, capacity);
  // Citizens as a rig with tools (workers.ts); null without models, when the whole model is drawn as before.
  const CITIZEN = UNIT_KINDS.findIndex((u) => u.id === 'citizen');
  const crew = createCrew(parent, models);
  // Soldiers, scouts, clergy and missionaries as rigs posed on the graphics card (decision 0085).
  const soldiers = createSoldiers(parent, models);
  // Siege engines and ships as rigs, each worked by a few figures (machines.ts).
  const machines = createMachines(parent, models);
  const isMachine = (l: (typeof UNIT_LOOKS)[number]): boolean => l.unitClass === 'siege' || l.naval === true;
  const rigOf = (k: number, nation: number | undefined, age: number, level: number): string | null => {
    const l = UNIT_LOOKS[k]!;
    if (isMachine(l)) return machineModel(l.id, nation, age, level, (m) => machines?.has(m) === true);
    return soldierModel(l.id, nation, age, l.hero ? 0 : level, (m) => soldiers?.has(m) === true);
  };
  const RIGGED = UNIT_LOOKS.map((_, k) => rigOf(k, undefined, 0, 0) !== null);
  const ENGINE = UNIT_LOOKS.map((l, k) => (machines && soldiers && l.unitClass === 'siege' && RIGGED[k] ? (l.id as EngineKind) : null));
  const SHIP = UNIT_LOOKS.map((l, k) => (machines && soldiers && l.naval && RIGGED[k] ? (l.id as ShipKind) : null));
  /** The model each look, side, age and level wears, found once; cleared when the nations are told. */
  const worn = new Map<number, string>();
  const rigFor = (k: number, owner: number, age: number, level: number): string => {
    const key = ((k * 256 + owner) * 8 + age) * 8 + level;
    let id = worn.get(key);
    if (id === undefined) worn.set(key, (id = rigOf(k, nations[owner], age, level)!));
    return id;
  };
  /** The people about an engine or aboard a ship, dressed for their nation and its age. */
  const crewOf = (k: number): 'crew' | 'archer' | 'gunner' => (SHIP[k] ? SHIP_CREW[SHIP[k]] : ENGINE[k] && isGun(ENGINE[k]) ? 'gunner' : 'crew');
  const crewWorn = new Map<number, string | null>();
  const crewFor = (k: number, owner: number, age: number): string | null => {
    const key = (k * 256 + owner) * 8 + age;
    let id = crewWorn.get(key);
    if (id === undefined) crewWorn.set(key, (id = soldierModel(crewLook(crewOf(k), nations[owner], age), nations[owner], age, 0, soldiers!.has)));
    return id;
  };
  /** What a unit fights with: a hero by its nation and age, anyone else by the look and age. */
  const WEAPON = UNIT_LOOKS.map((l) => AGES.map((_, age) => weaponOf(l.id, age)));
  const weaponFor = (k: number, owner: number, age: number): Weapon => (k === HERO_KIND ? heroWeapon(NATIONS[nations[owner] ?? 0]?.id ?? '', age) : (WEAPON[k]![age] ?? 'none'));
  /** A figure's size: soldiers grow a little with each level, a hero stands above them all. */
  const sizeOf = (k: number, level: number): number => (k === HERO_KIND ? HERO_SCALE : military[k] ? levelScale(level) * (ENGINE[k] ? ENGINE_SCALE : 1) : UNIT_SCALE);
  const fightW = new Float32Array(capacity);
  /** Strides walked so far, and where the unit was drawn last. */
  const gait = new Float32Array(capacity);
  const lastX = new Float32Array(capacity);
  const lastZ = new Float32Array(capacity);
  const soldierPose = newSoldierPose();
  const otherPose = newSoldierPose();
  const moment: Moment = { since: 99, interval: 1, blows: 0, hurt: 99, close: false };
  /** Engines: how far each has rolled, and how far it is set up to throw. */
  const rolled = new Float32Array(capacity);
  const setUp = new Float32Array(capacity);
  const rigPose = newRigPose();
  const engineMoment: EngineMoment = { since: 99, interval: 1, blows: 0, road: 0, fight: 0, setUp: 1, time: 0, seed: 0 };
  const spot: Place = { x: 0, z: 0, yaw: 0 };
  const crewGround = newFooting();
  const shipMoment: ShipMoment = { sail: 0, way: 0, fishing: false, time: 0, seed: 0, since: 99, side: 0 };
  const walkW = new Float32Array(capacity);
  const workW = new Float32Array(capacity);
  const shownYaw = new Float32Array(capacity);
  const lastWork = new Int8Array(capacity);
  const basePose = newPose();
  const actPose = newPose();
  const citizenPose = newPose();

  const heading = new Float32Array(capacity);
  const lastHandle = new Int32Array(capacity);
  const used = new Int32Array(meshes.length);
  const inv = 1 / FX_ONE;
  const pose: Pose = { tilt: 0, bob: 0, side: 0, turn: 0 };
  const motion: Motion = { tilt: 0, bob: 0, turn: 0, lunge: 0 };
  const fallen = new Color();

  const ground = newFooting();
  const ringGround = newFooting();
  /** Lays a selection ring of `size` on the ground at (x, z), or on the water. */
  const layRing = (slot: number, x: number, z: number, size: number, afloat = false, lift = 0): void => {
    const re = rings.instanceMatrix.array as Float32Array;
    const r = slot * 16;
    const g = afloat ? LEVEL : footing(hf, x, z, size * RING_RADIUS, ringGround);
    re.fill(0, r, r + 16);
    re[r] = size; re[r + 5] = 1; re[r + 10] = size;
    followSlope(re, r, g);
    re[r + 12] = x; re[r + 13] = (afloat ? WATER_LEVEL : g.y + lift) + 0.06; re[r + 14] = z; re[r + 15] = 1;
  };

  /** Writes one instance of kind `k`: Ry(yaw) * Rx(tilt), scaled, at (x, y, z) on the slope `on`. Returns its slot. */
  const place = (k: number, x: number, y: number, z: number, yaw: number, tilt: number, scale: number, col: Color, on: Readonly<Footing>): number => {
    const part = meshes[k]!;
    const s = Math.sin(yaw);
    const co = Math.cos(yaw);
    const st = Math.sin(tilt);
    const ct = Math.cos(tilt);
    const slot = used[k]!++;
    const e = part.body.instanceMatrix.array as Float32Array;
    const m = slot * 16;
    // Column-major: lean toward the facing direction.
    e[m] = co * scale; e[m + 1] = 0; e[m + 2] = -s * scale; e[m + 3] = 0;
    e[m + 4] = s * st * scale; e[m + 5] = ct * scale; e[m + 6] = co * st * scale; e[m + 7] = 0;
    e[m + 8] = s * ct * scale; e[m + 9] = -st * scale; e[m + 10] = co * ct * scale; e[m + 11] = 0;
    followSlope(e, m, on);
    e[m + 12] = x; e[m + 13] = y; e[m + 14] = z; e[m + 15] = 1;
    if (part.team) (part.team.instanceMatrix.array as Float32Array).set(e.subarray(m, m + 16), m);
    if (part.tint) {
      const ca = part.tint.instanceColor!.array as Float32Array;
      ca[slot * 3] = col.r;
      ca[slot * 3 + 1] = col.g;
      ca[slot * 3 + 2] = col.b;
    }
    return slot;
  };
  // Farms seen this frame (centres) and the farmers at each, sorted by handle so each keeps its furrow.
  const farmX: number[] = [];
  const farmZ: number[] = [];
  const farmers = new Map<number, number[]>();
  const farmOf = new Map<number, number>();
  /** Per farmer: 0 at its simulated spot on the field's edge, 1 inside the field. */
  const blend = new Map<number, number>();
  let lastTime = 0;
  /** Nation index per side. */
  let nations: readonly number[] = [];

  /** Finds the field each working farmer works, from the snapshot. */
  const collectFarms = (cur: Int32Array, count: number): void => {
    farmX.length = 0;
    farmZ.length = 0;
    farmers.clear();
    farmOf.clear();
    for (let i = 0; i < count; i++) {
      const o = i * ENT_STRIDE;
      if (cur[o + ENT_HANDLE] === 0) continue;
      const meta = cur[o + ENT_META]!;
      const flags = meta >>> META_FLAG_SHIFT;
      if ((flags & META_FLAG_BUILDING) !== 0 && metaKind(meta) === FARM) {
        farmX.push(cur[o + ENT_X]! * inv);
        farmZ.push(cur[o + ENT_Y]! * inv);
      }
    }
    if (farmX.length === 0) return;
    for (let i = 0; i < count; i++) {
      const o = i * ENT_STRIDE;
      const h = cur[o + ENT_HANDLE]!;
      const meta = cur[o + ENT_META]!;
      const flags = meta >>> META_FLAG_SHIFT;
      if (h === 0 || (flags & META_FLAG_BUILDING) !== 0 || (flags & META_FLAG_WORKING) === 0 || metaWork(meta) !== WORK_FARM || NAVAL[metaKind(meta)]) continue;
      const x = cur[o + ENT_X]! * inv;
      const z = cur[o + ENT_Y]! * inv;
      let best = -1;
      let bestD = Infinity;
      for (let f = 0; f < farmX.length; f++) {
        const d = Math.max(Math.abs(farmX[f]! - x), Math.abs(farmZ[f]! - z));
        if (d <= FARM_REACH && d < bestD) {
          best = f;
          bestD = d;
        }
      }
      if (best < 0) continue;
      farmOf.set(h, best);
      const list = farmers.get(best);
      if (list) list.push(h);
      else farmers.set(best, [h]);
    }
    for (const list of farmers.values()) list.sort((a, b) => a - b);
  };

  return {
    setNations(n) {
      if (n.some((v, i) => v !== nations[i])) {
        worn.clear();
        crewWorn.clear();
      }
      nations = n;
      crew?.setNations(n);
    },
    update(prev, prevCount, cur, curCount, alpha, selected, time) {
      used.fill(0);
      crew?.begin();
      soldiers?.begin();
      machines?.begin();
      heroes?.begin(time);
      if (heroes) collectHeroes(cur, curCount);
      const dt = Math.min(0.1, Math.max(0, time - lastTime));
      lastTime = time;
      collectFarms(cur, curCount);
      for (const h of blend.keys()) if (!farmOf.has(h)) blend.delete(h);
      let drawn = 0;
      let ringCount = 0;
      let crestCount = 0;
      bars.begin();
      for (let i = 0; i < curCount; i++) {
        const o = i * ENT_STRIDE;
        const h = cur[o + ENT_HANDLE]!;
        if (h === 0) continue;
        const meta = cur[o + ENT_META]!;
        if (((meta >>> META_FLAG_SHIFT) & META_FLAG_BUILDING) !== 0 || metaInside(meta)) continue; // buildings.ts draws buildings; workers inside are hidden
        // A nation's special unit has its own model and way of fighting (decision 0083).
        const extra = cur[o + ENT_EXTRA]!;
        const k = unitLook(metaKind(meta), extra, nations[metaOwner(meta)]);
        const part = meshes[k];
        if (!part) continue;
        const mesh = part.body;
        const cx = cur[o + ENT_X]!;
        const cz = cur[o + ENT_Y]!;
        let px = cx;
        let pz = cz;
        if (i < prevCount && prev[o + ENT_HANDLE] === h) {
          px = prev[o + ENT_X]!;
          pz = prev[o + ENT_Y]!;
        }
        if (lastHandle[i] !== h) {
          lastHandle[i] = h;
          heading[i] = 0;
          walkW[i] = 0;
          workW[i] = 0;
          lastWork[i] = 0;
          fightW[i] = 0;
          rolled[i] = 0;
          setUp[i] = Number.NaN;
          gait[i] = (h * FULL_TURN) % 1;
          lastX[i] = px * inv;
          lastZ[i] = pz * inv;
          shownYaw[i] = Number.NaN;
        }
        let x = (px + (cx - px) * alpha) * inv;
        let z = (pz + (cz - pz) * alpha) * inv;
        if (cx !== px || cz !== pz) heading[i] = Math.atan2(cx - px, cz - pz);
        let tilt = 0;
        let bob = 0;
        let turn = 0;
        let lift = 0;
        const field = farmOf.get(h);
        if (field !== undefined) {
          // Step into the field and walk a furrow, bent over the crop.
          const slot = farmers.get(field)!.indexOf(h);
          const phase = (h % 97) * 0.37;
          const fx = farmX[field]! + FURROWS[slot % FURROWS.length]!;
          const fz = farmZ[field]! + FURROW_REACH * Math.sin(time * 0.5 + phase);
          const b = Math.min(1, (blend.get(h) ?? 0) + dt * FARM_BLEND_RATE);
          blend.set(h, b);
          x += (fx - x) * b;
          z += (fz - z) * b;
          // Turns round smoothly at each end of the furrow.
          if (b > 0.5) heading[i] = furrowHeading(time * 0.5 + phase);
          tilt = 0.22;
          bob = 0.03 * Math.abs(Math.sin(time * 1.6 * TAU + phase));
          lift = 0.06 * b; // on the field's soil
        } else if (NAVAL[k]) {
          // A ship rides the swell; a fishing boat at work turns slowly about its nets.
          const phase = (h % 89) * 0.53;
          tilt = 0.035 * Math.sin(time * 1.1 + phase);
          bob = 0.035 * Math.sin(time * 1.7 + phase * 1.3);
          if (((meta >>> META_FLAG_SHIFT) & META_FLAG_WORKING) !== 0) heading[i] = heading[i]! + dt * 0.12;
        } else if (((meta >>> META_FLAG_SHIFT) & META_FLAG_WORKING) !== 0) {
          // Face the work: snapshot facing is 0 along +x; heading is measured from +z.
          heading[i] = Math.PI / 2 - metaFacing(meta);
          const p = workPose(metaWork(meta), time, (h % 97) * 0.37, pose);
          tilt = p.tilt;
          bob = p.bob;
          turn = p.turn;
          const hd = heading[i]!;
          x += Math.cos(hd) * p.side;
          z -= Math.sin(hd) * p.side;
        } else if (metaInFormation(meta)) {
          // Standing in formation (decision 0063): turn to the formation's facing.
          heading[i] = turnToward(heading[i]!, Math.PI / 2 - metaFacing(meta), dt * TURN_RATE);
        }
        // Fighting: face the target, and take the fighting pose (combat.ts) over any work pose.
        if (extraAttacking(extra) || extraEngaged(extra)) heading[i] = Math.PI / 2 - metaFacing(meta);
        const fighting = fx.motion(h, k, extra, time, motion);
        if (fighting) {
          tilt = motion.tilt;
          bob += motion.bob;
          turn = motion.turn;
          x += Math.sin(heading[i]!) * motion.lunge;
          z += Math.cos(heading[i]!) * motion.lunge;
        }
        // The age it is dressed for, and the level its kind was bought to (its side's age again for those who have none).
        const age = extraDress(extra);
        const level = extraAge(extra);
        const scale = sizeOf(k, level);
        if (crew && k === CITIZEN) {
          // A citizen acts out its work with arms and a tool, eases between walking, working and standing, and turns smoothly.
          const flags = meta >>> META_FLAG_SHIFT;
          const working = (flags & META_FLAG_WORKING) !== 0;
          const work = working ? metaWork(meta) : 0;
          if (work !== 0) lastWork[i] = work;
          const moving = (flags & META_FLAG_MOVING) !== 0 || (field !== undefined && (blend.get(h) ?? 0) < 1);
          walkW[i] = approach(walkW[i]!, moving && !working ? 1 : 0, dt * WALK_BLEND_RATE);
          workW[i] = approach(workW[i]!, working ? 1 : 0, dt * WORK_BLEND_RATE);
          const phase = ((h * 0.618034) % 1 + 1) % 1;
          walkPose(time * TAU * 2.2 + phase * TAU, walkW[i]!, basePose);
          if (walkW[i]! < 1) blendPose(idlePose(time, phase, actPose), basePose, walkW[i]!, basePose);
          const acted = lastWork[i]! !== 0 ? actWork(lastWork[i]!, time, phase, field !== undefined ? 0.55 : 0, actPose) : basePose;
          blendPose(basePose, acted, workW[i]!, citizenPose);
          if (fighting) {
            citizenPose.lean += motion.tilt;
            citizenPose.armR -= Math.min(1.3, Math.max(0, motion.lunge) * 6 + Math.max(0, motion.tilt) * 1.5);
          }
          const target = heading[i]! + turn;
          shownYaw[i] = Number.isNaN(shownYaw[i]!) ? target : turnToward(shownYaw[i]!, target, dt * TURN_RATE);
          const gy = footing(hf, x, z, BASE_RADIUS * scale, ground).y + lift;
          const col = colors[metaOwner(meta) % colors.length]!;
          crew.draw(h, metaOwner(meta), age, x, gy, z, shownYaw[i]!, scale, col, citizenPose, workW[i]! > 0.35 ? toolFor(lastWork[i]!) : NO_TOOL, ground);
          const cTop = gy + WORKER_HEIGHT * scale;
          const chp = extraHpMilli(extra);
          if (chp < 1000 || selected.has(h)) bars.add(x, cTop + 0.3, z, 0.8, chp);
          if (selected.has(h)) layRing(ringCount++, x, z, RING_SCALE, false, lift);
          drawn++;
          continue;
        }
        if (guard[k]) {
          // An officer on duty: walks while it moves, leans and thrusts as it fights.
          const moving = ((meta >>> META_FLAG_SHIFT) & META_FLAG_MOVING) !== 0;
          const gy = footing(hf, x, z, BASE_RADIUS * UNIT_SCALE, ground).y;
          const pose = dutyPose(moving, time, h, fighting ? motion.tilt : 0, fighting ? motion.lunge : 0, guardPose);
          watch!.draw(age, x, gy, z, heading[i]! + turn, UNIT_SCALE, metaOwner(meta), pose, ground);
          const gTop = gy + GUARD_HEIGHT * UNIT_SCALE;
          const ghp = extraHpMilli(extra);
          if (ghp < 1000 || selected.has(h)) bars.add(x, gTop + 0.3, z, 0.8, ghp);
          drawn++;
          continue;
        }
        const ship = SHIP[k];
        if (ship) {
          const sx = (px + (cx - px) * alpha) * inv;
          const sz = (pz + (cz - pz) * alpha) * inv;
          const owner = metaOwner(meta);
          const flags = meta >>> META_FLAG_SHIFT;
          const moving = (flags & META_FLAG_MOVING) !== 0;
          const inFight = fx.moment(h, k, extra, time, moment);
          walkW[i] = approach(walkW[i]!, moving ? 1 : 0, dt * SHIP_WAY_RATE);
          rolled[i] = rolled[i]! + Math.hypot(sx - lastX[i]!, sz - lastZ[i]!);
          lastX[i] = sx;
          lastZ[i] = sz;
          const facing = heading[i]!;
          let course = facing;
          let side = 0;
          if (Number.isNaN(shownYaw[i]!)) shownYaw[i] = facing;
          if (ship === 'bombard_ship' && inFight && !moving) {
            // Her guns are along her sides: she lies across the target, on whichever side is nearer.
            const off = Math.sin(facing - shownYaw[i]!) >= 0 ? 1 : -1;
            side = off;
            course = facing - (off * Math.PI) / 2;
          }
          shownYaw[i] = turnToward(shownYaw[i]!, course, dt * SHIP_TURN_RATE);
          const yaw = shownYaw[i]!;
          const m = shipMoment;
          m.sail = walkW[i]!; m.way = rolled[i]! / scale; m.fishing = !moving && (flags & META_FLAG_WORKING) !== 0; m.time = time;
          m.seed = ((h * FULL_TURN) % 1 + 1) % 1; m.since = moment.blows > 0 ? moment.since : 99; m.side = side;
          const p = shipPose(m, rigPose);
          const y = WATER_LEVEL + 0.03 * Math.sin(time * 1.7 + m.seed * TAU);
          const col = colors[owner % colors.length]!;
          const rig = rigFor(k, owner, age, level);
          machines!.draw(rig, sx, y, sz, yaw, scale, 0, p, col);
          const men = crewFor(k, owner, age);
          if (men) {
            const arms = weaponOf(crewLook(crewOf(k), nations[owner], age), age);
            const [s, c, sp, cp, sr, cr] = [Math.sin(yaw), Math.cos(yaw), Math.sin(p.pitch), Math.cos(p.pitch), Math.sin(p.roll), Math.cos(p.roll)];
            machines!.spots(rig).forEach(([ax, ay, az], j) => {
              // The deck carries them as it heaves.
              const lx = ax * cr - ay * sr;
              const up = ax * sr + ay * cr;
              const ly = up * cp - az * sp;
              const lz = up * sp + az * cp;
              const turned = sailorPose(ship, j, m, inFight && !moving ? moment : null, facing - yaw, arms, soldierPose);
              soldiers!.draw(men, sx + (c * lx + s * lz) * scale, y + ly * scale, sz + (c * lz - s * lx) * scale, yaw + turned, scale * SAILOR_SCALE, 0, col, soldierPose, LEVEL, true);
            });
          }
          const shp = extraHpMilli(extra);
          if (shp < 1000 || selected.has(h)) bars.add(sx, y + machines!.height(rig) * scale + 0.2, sz, 1, shp);
          if (selected.has(h)) layRing(ringCount++, sx, sz, RING_SCALE * SHIP_RING, true);
          drawn++;
          continue;
        }
        const engine = ENGINE[k];
        if (engine) {
          const sx = (px + (cx - px) * alpha) * inv;
          const sz = (pz + (cz - pz) * alpha) * inv;
          const owner = metaOwner(meta);
          const seed = ((h * FULL_TURN) % 1 + 1) % 1;
          const moving = ((meta >>> META_FLAG_SHIFT) & META_FLAG_MOVING) !== 0;
          const inFight = fx.moment(h, k, extra, time, moment) && !moving;
          walkW[i] = approach(walkW[i]!, moving ? 1 : 0, dt * ENGINE_ROAD_RATE);
          fightW[i] = approach(fightW[i]!, inFight ? 1 : 0, dt * FIGHT_BLEND_RATE);
          rolled[i] = rolled[i]! + Math.hypot(sx - lastX[i]!, sz - lastZ[i]!);
          lastX[i] = sx;
          lastZ[i] = sz;
          const deploy = extraDeploy(extra);
          const { deployTicks, packTicks } = UNIT_LOOKS[k]!;
          const up = !deployTicks || deploy === DEPLOY_SETTING_UP || deploy === DEPLOY_SET_UP ? 1 : 0;
          setUp[i] = Number.isNaN(setUp[i]!) ? (deploy === DEPLOY_SETTING_UP ? 0 : up) : approach(setUp[i]!, up, (dt * 20) / Math.max(1, (up ? deployTicks : packTicks) ?? 1));
          shownYaw[i] = Number.isNaN(shownYaw[i]!) ? heading[i]! : turnToward(shownYaw[i]!, heading[i]!, dt * ENGINE_TURN_RATE);
          const m = engineMoment;
          m.since = moment.since; m.interval = moment.interval; m.blows = moment.blows;
          m.road = walkW[i]!; m.fight = fightW[i]!; m.setUp = setUp[i]!; m.time = time; m.seed = seed;
          const p = enginePose(engine, m, rigPose);
          const yaw = shownYaw[i]!;
          const [s, c] = [Math.sin(yaw) * scale, Math.cos(yaw) * scale];
          const [ex, ez] = [sx + s * p.lunge, sz + c * p.lunge];
          const on = footing(hf, ex, ez, ENGINE_RADIUS * scale, ground);
          const col = colors[owner % colors.length]!;
          const rig = rigFor(k, owner, age, level);
          machines!.draw(rig, ex, on.y, ez, yaw, scale, rolled[i]!, p, col, 1, on);
          const men = crewFor(k, owner, age);
          if (men) {
            for (let j = 0; j < CREW[engine].length; j++) {
              const figure = crewPose(engine, j, m, p, (rolled[i]! * FOOT_GAIT * UNIT_SCALE) / (scale * CREW_SCALE), spot, soldierPose);
              const mx = sx + c * spot.x + s * spot.z;
              const mz = sz - s * spot.x + c * spot.z;
              soldiers!.draw(men, mx, footing(hf, mx, mz, 0.2, crewGround).y, mz, yaw + spot.yaw, scale * CREW_SCALE, 0, col, figure, crewGround);
            }
          }
          const ehp = extraHpMilli(extra);
          if (ehp < 1000 || selected.has(h)) bars.add(sx, on.y + machines!.height(rig) * scale + 0.3, sz, 1, ehp);
          if (selected.has(h)) layRing(ringCount++, sx, sz, ENGINE_RING);
          drawn++;
          continue;
        }
        if (soldiers && RIGGED[k]) {
          // `x` and `z` hold the old whole-body lunge while fighting: the rig has its own, so start from the plain spot.
          const sx = (px + (cx - px) * alpha) * inv;
          const sz = (pz + (cz - pz) * alpha) * inv;
          const seed = ((h * FULL_TURN) % 1 + 1) % 1;
          const moving = ((meta >>> META_FLAG_SHIFT) & META_FLAG_MOVING) !== 0;
          const rig = rigFor(k, metaOwner(meta), age, level);
          const mounted = soldiers.mounted(rig);
          const inFight = fx.moment(h, k, extra, time, moment) && !moving;
          walkW[i] = approach(walkW[i]!, moving ? 1 : 0, dt * WALK_BLEND_RATE);
          fightW[i] = approach(fightW[i]!, inFight ? 1 : 0, dt * FIGHT_BLEND_RATE);
          gait[i] = (gait[i]! + Math.hypot(sx - lastX[i]!, sz - lastZ[i]!) * (mounted ? HORSE_GAIT : FOOT_GAIT) * (UNIT_SCALE / scale)) % 1;
          lastX[i] = sx;
          lastZ[i] = sz;
          const w = weaponFor(k, metaOwner(meta), age);
          const p = soldierPose;
          if (walkW[i]! < 1) standPose(w, mounted, time, seed, p);
          if (walkW[i]! > 0) {
            marchPose(w, mounted, gait[i]!, otherPose);
            mixPose(p, otherPose, walkW[i]!, p);
          }
          if (fightW[i]! > 0) mixPose(p, fightPose(w, moment, time, seed, otherPose), fightW[i]!, p);
          flinch(moment.hurt, p);
          shownYaw[i] = Number.isNaN(shownYaw[i]!) ? heading[i]! : turnToward(shownYaw[i]!, heading[i]!, dt * SOLDIER_TURN_RATE);
          const yaw = shownYaw[i]!;
          const fxX = sx + Math.sin(yaw) * p[LUNGE]!;
          const fxZ = sz + Math.cos(yaw) * p[LUNGE]!;
          const on = footing(hf, fxX, fxZ, BASE_RADIUS * scale, ground);
          if (heroes && heroAt.length > 0 && AIDED[k] && aided(metaOwner(meta), cx * inv, cz * inv)) heroes.mark(fxX, on.y, fxZ, on);
          soldiers.draw(rig, fxX, on.y, fxZ, yaw, scale, 0, colors[metaOwner(meta) % colors.length]!, p, on);
          const sTop = on.y + soldiers.height(rig) * scale;
          const shp = extraHpMilli(extra);
          const isHero = k === HERO_KIND;
          // A hero's health always shows, and the ring of its aura (decision 0076).
          if (isHero) heroes?.aura(metaOwner(meta), sx, sz, selected.has(h));
          if (isHero || shp < 1000 || selected.has(h)) bars.add(fxX, sTop + 0.3, fxZ, isHero ? 1.1 : 0.8, shp);
          if (selected.has(h)) layRing(ringCount++, fxX, fxZ, isHero ? HERO_RING : RING_SCALE);
          drawn++;
          continue;
        }
        const on = NAVAL[k] ? LEVEL : footing(hf, x, z, BASE_RADIUS * scale, ground);
        const y = (NAVAL[k] ? WATER_LEVEL : on.y) + bob + lift;
        if (heroes && heroAt.length > 0 && AIDED[k] && aided(metaOwner(meta), cx * inv, cz * inv)) heroes.mark(x, y - bob, z, on);
        const col = colors[metaOwner(meta) % colors.length]!;
        const slot = place(k, x, y, z, heading[i]! + turn, tilt, scale, col, on);
        const e = mesh.instanceMatrix.array as Float32Array;
        const m = slot * 16;
        const top = y + part.height * scale;
        if (military[k] && age > 0) {
          const ce = crests.instanceMatrix.array as Float32Array;
          const q = crestCount * 16;
          ce.set(e.subarray(m, m + 12), q);
          ce[q + 12] = x; ce[q + 13] = top - 0.08; ce[q + 14] = z; ce[q + 15] = 1;
          const cc = crestColors[Math.min(age, crestColors.length - 1)]!;
          const ca2 = crests.instanceColor!.array as Float32Array;
          ca2[crestCount * 3] = cc.r;
          ca2[crestCount * 3 + 1] = cc.g;
          ca2[crestCount * 3 + 2] = cc.b;
          crestCount++;
        }
        const hp = extraHpMilli(extra);
        if (hp < 1000 || selected.has(h)) bars.add(x, top + 0.3, z, 0.8, hp);
        if (selected.has(h)) layRing(ringCount++, x, z, NAVAL[k] ? RING_SCALE * SHIP_RING : RING_SCALE, NAVAL[k], lift);
        drawn++;
      }
      // The fallen: topple, lie still, then sink away.
      for (const c of fx.corpses) {
        if (!meshes[c.kind] || used[c.kind]! >= capacity) continue;
        const since = time - c.at;
        const k = Math.min(1, since / FALL_S);
        const tilt = c.side * 1.42 * k * k;
        const sink = since > SINK_AFTER_S ? (since - SINK_AFTER_S) * SINK_RATE : 0;
        // Lying along the slope.
        const lieY = footing(hf, c.x, c.z, BASE_RADIUS * UNIT_SCALE, ground).y + 0.04 - sink;
        if (crew && c.kind === CITIZEN) {
          idlePose(0, 0, citizenPose).fall = tilt;
          crew.draw(c.handle, c.owner, c.age, c.x, lieY, c.z, c.heading, UNIT_SCALE, fallen.copy(colors[c.owner % colors.length]!).multiplyScalar(0.55), citizenPose, NO_TOOL, ground);
          continue;
        }
        if (SHIP[c.kind]) {
          // She heels over with slack sails and goes down.
          const p = shipPose({ sail: 0, way: 0, fishing: false, time: 0, seed: 0, since: 99, side: 0 }, rigPose);
          p.roll = c.side * 0.62 * k;
          p.pitch = -0.16 * Math.min(1, since / 2.5);
          machines!.draw(rigFor(c.kind, c.owner, c.age, c.level), c.x, WATER_LEVEL - since * SHIP_SINK_RATE, c.z, c.heading, sizeOf(c.kind, c.level), 0, p, fallen.copy(colors[c.owner % colors.length]!).multiplyScalar(0.55), 0.7);
          continue;
        }
        const wreck = ENGINE[c.kind];
        if (wreck) {
          const scale = sizeOf(c.kind, c.level);
          const col = fallen.copy(colors[c.owner % colors.length]!).multiplyScalar(0.55);
          machines!.draw(rigFor(c.kind, c.owner, c.age, c.level), c.x, lieY - 0.1 * k * scale, c.z, c.heading, scale, 0, wreckPose(wreck, k, c.side, rigPose), col, 0.55, ground);
          const men = crewFor(c.kind, c.owner, c.age);
          const [s, co] = [Math.sin(c.heading) * scale, Math.cos(c.heading) * scale];
          if (men) {
            CREW[wreck].forEach((man, j) => {
              const [ax, az, turned] = man.work;
              const [mx, mz] = [c.x + co * ax + s * az, c.z - s * ax + co * az];
              const lie = footing(hf, mx, mz, 0.2, crewGround);
              soldiers!.draw(men, mx, lie.y + 0.04 - sink, mz, c.heading + turned, scale * CREW_SCALE, (j % 2 === 0 ? c.side : -c.side) * 1.42 * k * k, col, fallenPose('none', k, soldierPose), lie);
            });
          }
          continue;
        }
        if (soldiers && RIGGED[c.kind]) {
          soldiers.draw(rigFor(c.kind, c.owner, c.age, c.level), c.x, lieY, c.z, c.heading, sizeOf(c.kind, c.level), tilt, fallen.copy(colors[c.owner % colors.length]!).multiplyScalar(0.55), fallenPose(weaponFor(c.kind, c.owner, c.age), k, soldierPose), ground);
          continue;
        }
        if (guard[c.kind]) {
          dutyPose(false, 0, 0, 0, 0, guardPose).fall = tilt;
          watch!.draw(c.age, c.x, lieY, c.z, c.heading, UNIT_SCALE, c.owner, guardPose, ground);
          continue;
        }
        const scale = sizeOf(c.kind, c.level);
        fallen.copy(colors[c.owner % colors.length]!).multiplyScalar(0.55);
        if (NAVAL[c.kind]) {
          // A ship heels over and goes down.
          place(c.kind, c.x, WATER_LEVEL - since * SHIP_SINK_RATE, c.z, c.heading, c.side * 0.5 * k, scale, fallen, LEVEL);
          continue;
        }
        place(c.kind, c.x, lieY, c.z, c.heading, tilt, scale, fallen, ground);
      }
      meshes.forEach((p, k) => {
        for (const m of [p.body, p.team]) {
          if (!m) continue;
          showCopies(m, used[k]!);
        }
      });
      crew?.commit();
      soldiers?.commit();
      machines?.commit();
      heroes?.commit();
      showCopies(rings, ringCount);
      showCopies(crests, crestCount);
      bars.commit();
      return drawn;
    },
  };
}
