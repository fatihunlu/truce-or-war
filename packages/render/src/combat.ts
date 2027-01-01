/**
 * Combat on screen (decision 0048): how fighters move, what flies and
 * sparks, who falls, and which sounds the moment makes. Cosmetic only.
 *
 * The render snapshot says when a hit lands (the strike flag rises), while a
 * unit holds a target in reach (engaged, facing it) and how far the target
 * is. From that:
 * - Melee fighters stand on guard, wind up before the next blow (the attack
 *   interval is content data) and swing through it; sparks fly at the point
 *   of contact. Cavalry rear and plunge.
 * - Archers, towers and forts loose arrows that arc to the target and stick
 *   in the ground; musketeers fire with a flash, smoke and recoil.
 * - Siege engines (decision 0072): a ram swings its beam into the wall;
 *   catapults and trebuchets lob a stone that flies as long as the
 *   simulation's shot and crashes in dust and rubble; a siege cannon fires a
 *   ball that bursts. A trebuchet rocks while it sets up or packs.
 * - A unit that loses hit points flinches; a unit that vanishes hurt, or
 *   right after a hit, falls and sinks into the ground.
 */
import { AGES, BUILDING_KINDS, BUILDING_UPGRADES, COMBAT } from '@truce-or-war/content';
import {
  ENT_EXTRA, ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, ENT_Y, FX_ONE, META_FLAG_BUILDING, META_FLAG_CONSTRUCTING, META_FLAG_SHIFT, extraAge, extraAttacking, extraDress, extraEngaged,
  extraHpMilli, extraLevel, extraPath, extraRemembered, extraTargetDistance, metaFacing, metaInside, metaKind, metaOwner, extraDeploy, DEPLOY_PACKING, DEPLOY_SETTING_UP,
} from '@truce-or-war/protocol';
import { Color, CylinderGeometry, IcosahedronGeometry, MeshBasicNodeMaterial, MeshLambertNodeMaterial, Object3D, type Group } from 'three/webgpu';
import { normalLocal, vec3 } from 'three/tsl';
import { copiesOf, showCopies } from './copies.js';
import { MUZZLE, RAM_CONTACT_S, RELEASE_S, isGun, type EngineKind } from './engine-motion.js';
import { weaponOf, type Moment } from './soldier-motion.js';
import type { Heightfield } from './terrain.js';
import { ENGINE_SCALE, UNIT_LOOKS, crewLook, levelScale, unitLook } from './unit-looks.js';
import { towerShotHeight } from './towers.js';
import { WATER_LEVEL } from './water.js';

export type CombatSound = 'swing' | 'clash' | 'charge' | 'bow' | 'musket' | 'arrowHit' | 'fall' | 'cannon' | 'blast' | 'thump' | 'crash' | SceneSound;
/** Sounds of the scene that are no fighting: a Great Work's rockets, and its fall (great-works.ts). */
export type SceneSound = 'rocket' | 'firework' | 'collapse';

/** Something that makes a sound, at a ground position in tile units. */
export interface CombatEvent {
  readonly sound: CombatSound;
  readonly x: number;
  readonly z: number;
}

/** A pose on top of walking or working: lean, hop, twist and a step along the facing (tiles). */
export interface Motion {
  tilt: number;
  bob: number;
  turn: number;
  lunge: number;
}

/** A unit that fell: drawn by units.ts in its look's mesh. `kind` is a look (unit-looks.ts). */
export interface Corpse {
  readonly handle: number;
  readonly kind: number;
  readonly owner: number;
  /** Its side's age, and the level its kind was bought to. */
  readonly age: number;
  readonly level: number;
  readonly x: number;
  readonly z: number;
  readonly heading: number;
  /** When it fell, on the animation clock. */
  readonly at: number;
  /** Falls to the left or right. */
  readonly side: number;
}

type Style = 'melee' | 'cavalry' | 'bow' | 'gun' | 'deck' | 'broadside' | 'ram' | 'throw' | 'siegeGun' | 'none';

/** How each look fights in each age: a soldier's weapon changes with its form (decision 0086). */
const STYLES: readonly (readonly Style[])[] = UNIT_LOOKS.map((k) => AGES.map((_, age) => {
  if (k.attack <= 0) return 'none';
  // Siege engines (decision 0072): a ram strikes; the others shoot, a stone or a ball.
  if (k.unitClass === 'siege') return (k.flightTicks ?? 0) === 0 ? 'ram' : isGun(k.id) ? 'siegeGun' : 'throw';
  // Warships (decision 0069): archers loose from the deck; a gunship fires its side battery.
  if (k.naval) return (k.splashTenths ?? 0) > 0 ? 'broadside' : 'deck';
  if (weaponOf(k.id, age) === 'gun') return 'gun';
  if (k.rangeMilli > 1500) return 'bow';
  return k.unitClass === 'cavalry' ? 'cavalry' : 'melee';
}));
const styleOf = (look: number, age: number): Style => STYLES[look]?.[Math.min(age, AGES.length - 1)] ?? 'none';
/** Within this many tiles a gunner with a blade draws it (decision 0083); 0 for the rest. */
const BLADE_TILES = UNIT_LOOKS.map((k) => (k.closeBonusMilli ? COMBAT.closeMilli / 1000 : 0));
/** How a unit fights at the distance its target is at now. */
function styleAt(look: number, extra: number): Style {
  return BLADE_TILES[look]! > 0 && extraTargetDistance(extra) <= BLADE_TILES[look]! ? 'melee' : styleOf(look, extraDress(extra));
}
const ATTACK_S = UNIT_LOOKS.map((k) => k.attackTicks / 20);
/** A siege shot's time in the air (s), as long as the simulation's (content flightTicks at 20 Hz). */
const FLIGHT_S = UNIT_LOOKS.map((k) => (k.flightTicks ?? 0) / 20);
/** Where and when a shot leaves an engine as drawn (engine-motion.ts), in tiles on the map. */
const muzzle = (look: number, level: number): readonly [ahead: number, up: number] => {
  const [ahead, up] = MUZZLE[UNIT_LOOKS[look]!.id as EngineKind];
  const s = levelScale(level) * ENGINE_SCALE;
  return [ahead * s, up * s];
};
const releaseOf = (look: number): number => RELEASE_S[UNIT_LOOKS[look]!.id as EngineKind];
const STONE = new Color(0x8a8178);
const RUBBLE = new Color(0x6f6457);
/** Height an arrow leaves a building from. */
const SHOOT_HEIGHT = BUILDING_KINDS.map((k) => (k.id === 'tower' ? towerShotHeight('') : k.category === 'city' ? 2.8 : 2.4));
/** A Harbor's corner towers by level (content HARBOR_WORKS): each looses an arrow from its top. */
const HARBOR_TOWERS = [0, ...(BUILDING_UPGRADES['harbor']?.[0]?.levels ?? []).map((_, i, all) => all.slice(0, i + 1).reduce((n, l) => n + (l.towers ?? 0), 0))];
const HARBOR_CORNERS: readonly (readonly [number, number])[] = [[-1.15, -1.15], [1.15, -1.15], [1.15, 1.15], [-1.15, 1.15]];
/** Height of a Harbor tower's archers (asset-recipes harborTower). */
const HARBOR_TOP = 1.3;

/** Swing timing: the blade meets the target this long after the strike flag rises, then recovers. */
const CONTACT_S = 0.1;
const RECOVER_S = 0.36;
const WINDUP_S = 0.26;
const FLINCH_S = 0.22;
/** A unit that disappears this soon after a hit, or this hurt, has fallen. */
const DEATH_HIT_S = 1.6;
const DEATH_HP = 350;
const CORPSE_S = 5;
export const MAX_CORPSES = 160;
const MAX_ARROWS = 400;
const MAX_PARTICLES = 1400;
/** The part of a puff's life after which it shrinks away. */
const THINS = 0.6;
/** Arrows stay stuck in the ground this long. */
const STUCK_S = 1.4;

interface Track {
  hp: number;
  attacking: boolean;
  strikeAt: number;
  blows: number;
  hitAt: number;
  seen: number;
  kind: number;
  building: boolean;
  owner: number;
  age: number;
  x: number;
  z: number;
  heading: number;
  /** A building's upgrade path id (decision 0051), or ''; and its level on it, or the level a unit's kind was bought to. */
  path: string;
  level: number;
}

interface Arrow {
  x0: number; y0: number; z0: number;
  x1: number; y1: number; z1: number;
  arc: number;
  at: number;
  flight: number;
  /** Musket balls are not drawn; they only land. */
  visible: boolean;
  landed: boolean;
  /** A bombard's shot: drawn as a ball, bursts where it lands. */
  shell: boolean;
  /** A thrown stone: drawn as a stone, crashes where it lands. */
  stone: boolean;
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

interface Pending {
  at: number;
  x: number;
  z: number;
  sound: CombatSound;
  sparks: number;
}

const SPARK = new Color(0xfff2b0);
const SPARK_HOT = new Color(0xffb347);
const DUST = new Color(0x9b8466);
const SMOKE = new Color(0xc9c6c0);
/** A musket smokes less than a cannon, so the cloud does not hide who fired it. */
const MUSKET_SMOKE = 0.5;
const FLASH = new Color(0xffd27a);
const DEBRIS = new Color(0x7d6a55);
const FIRE = new Color(0xff8a3d);
const SOOT = new Color(0x55504a);

export interface CombatFx {
  /** Reads the latest snapshot (once per new snapshot): strikes, hits and falls. */
  observe(cur: Int32Array, count: number, time: number): void;
  /** Nation index per side, from the digest: special units fight their own way. */
  setNations(nations: readonly number[]): void;
  /** Fills `out` with the fighting pose of a unit; returns false when it is not fighting or hit. */
  motion(handle: number, look: number, extra: number, time: number, out: Motion): boolean;
  /** Fills `out` with the moment of a unit's fight, for the soldiers' poses (soldier-motion.ts); returns whether it is fighting. */
  moment(handle: number, look: number, extra: number, time: number, out: Moment): boolean;
  /** Advances arrows, sparks and smoke, and draws them. */
  update(time: number): void;
  readonly corpses: readonly Corpse[];
  /** Sounds since the last call. */
  takeEvents(): CombatEvent[];
}

export function createCombatFx(parent: Group, hf: Heightfield): CombatFx {
  /** Nation index per side. */
  let nations: readonly number[] = [];
  const tracks = new Map<number, Track>();
  const arrows: Arrow[] = [];
  const particles: Particle[] = [];
  const pending: Pending[] = [];
  const corpses: Corpse[] = [];
  let events: CombatEvent[] = [];
  let frame = 0;
  let lastCur: Int32Array | null = null;
  let lastTime = 0;
  const inv = 1 / FX_ONE;
  // Cosmetic randomness only.
  let seed = 0x2545f491;
  const rnd = (): number => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 0xffffffff;
  };

  const arrowMesh = copiesOf(
    new CylinderGeometry(0.016, 0.016, 0.62, 4).rotateX(Math.PI / 2),
    new MeshLambertNodeMaterial({ color: 0x4a3626, flatShading: true }),
    MAX_ARROWS,
  );
  const fletchMesh = copiesOf(new CylinderGeometry(0.05, 0.0, 0.14, 3).rotateX(Math.PI / 2).translate(0, 0, -0.26), new MeshLambertNodeMaterial({ color: 0xe9e2d0, flatShading: true }), MAX_ARROWS);
  // Smoke is lit a little from above, facet by facet: in one flat tone a large puff looked like a hexagon.
  const puffShape = new IcosahedronGeometry(1, 1);
  puffShape.computeVertexNormals();
  const puffMat = new MeshBasicNodeMaterial();
  puffMat.colorNode = vec3(normalLocal.y.mul(0.26).add(normalLocal.x.mul(0.1)).add(0.84));
  const puffs = copiesOf(puffShape, puffMat, MAX_PARTICLES);
  const shellMesh = copiesOf(new IcosahedronGeometry(0.13, 1), new MeshLambertNodeMaterial({ color: 0x1e1f22, flatShading: true }), MAX_ARROWS);
  const stoneMesh = copiesOf(new IcosahedronGeometry(0.2, 0), new MeshLambertNodeMaterial({ color: STONE, flatShading: true }), MAX_ARROWS);
  for (const m of [arrowMesh, fletchMesh, puffs, shellMesh, stoneMesh]) {
    m.count = 0;
    m.frustumCulled = false;
    parent.add(m);
  }
  puffs.setColorAt(0, SPARK);
  const dummy = new Object3D();

  const emit = (p: Omit<Particle, 'at'>, time: number): void => {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push({ ...p, at: time });
  };

  const sparks = (x: number, y: number, z: number, n: number, time: number): void => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const s = 1.6 + rnd() * 2.2;
      emit({ x, y, z, vx: Math.cos(a) * s, vy: 1 + rnd() * 2.4, vz: Math.sin(a) * s, gravity: 9, drag: 2, size0: 0.045, size1: 0.01, life: 0.22 + rnd() * 0.18, color: rnd() < 0.5 ? SPARK : SPARK_HOT }, time);
    }
  };

  const dust = (x: number, y: number, z: number, n: number, size: number, time: number, color = DUST): void => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const s = 0.3 + rnd() * 0.5;
      emit({ x, y, z, vx: Math.cos(a) * s, vy: 0.4 + rnd() * 0.5, vz: Math.sin(a) * s, gravity: 0.4, drag: 2.5, size0: size * 0.5, size1: size * (1 + rnd() * 0.5), life: 0.5 + rnd() * 0.4, color }, time);
    }
  };

  const smoke = (x: number, y: number, z: number, hx: number, hz: number, time: number, k = 1): void => {
    emit({ x, y, z, vx: 0, vy: 0, vz: 0, gravity: 0, drag: 0, size0: 0.22, size1: 0.02, life: 0.09, color: FLASH }, time);
    for (let i = 0; i < 5; i++) {
      const s = 0.5 + rnd() * 0.9;
      emit({ x, y, z, vx: hx * s + (rnd() - 0.5) * 0.3, vy: 0.25 + rnd() * 0.35, vz: hz * s + (rnd() - 0.5) * 0.3, gravity: -0.15, drag: 1.6, size0: 0.08 * k, size1: (0.34 + rnd() * 0.2) * k, life: (1.1 + rnd() * 0.6) * k, color: SMOKE }, time);
    }
  };

  const shoot = (x0: number, y0: number, z0: number, x1: number, z1: number, time: number, visible: boolean, shell = false): void => {
    const d = Math.hypot(x1 - x0, z1 - z0);
    if (arrows.length >= MAX_ARROWS) arrows.shift();
    const arc = shell ? 0.8 + d * 0.22 : visible ? 0.25 + d * 0.16 : 0;
    const flight = shell ? 0.35 + d * 0.06 : visible ? 0.16 + d * 0.05 : 0.04;
    arrows.push({ x0, y0, z0, x1, y1: Math.max(hf.sample(x1, z1), WATER_LEVEL) + (shell ? 0.15 : 0.45), z1, arc, at: time, flight, visible: visible && !shell, landed: false, shell, stone: false });
  };

  /** A siege shot: in the air for `flight` seconds (the simulation's), high and slow; a stone or a ball. */
  const lob = (x0: number, y0: number, z0: number, x1: number, z1: number, time: number, flight: number, stone: boolean): void => {
    const d = Math.hypot(x1 - x0, z1 - z0);
    if (arrows.length >= MAX_ARROWS) arrows.shift();
    const arc = stone ? 1.2 + d * 0.3 : 0.6 + d * 0.16;
    arrows.push({ x0, y0, z0, x1, y1: Math.max(hf.sample(x1, z1), WATER_LEVEL) + 0.2, z1, arc, at: time, flight: Math.max(0.2, flight), visible: false, landed: false, shell: !stone, stone });
  };

  /** A stone crashing down: thrown earth and rubble, and dust that hangs. */
  const crash = (x: number, y: number, z: number, time: number): void => {
    for (let i = 0; i < 8; i++) {
      const a = rnd() * Math.PI * 2;
      const s = 1 + rnd() * 1.8;
      emit({ x, y: y + 0.1, z, vx: Math.cos(a) * s, vy: 1.4 + rnd() * 1.8, vz: Math.sin(a) * s, gravity: 8, drag: 1.2, size0: 0.08, size1: 0.05, life: 0.5 + rnd() * 0.3, color: i % 2 === 0 ? RUBBLE : STONE }, time);
    }
    dust(x, y, z, 8, 0.32, time, DEBRIS);
    dust(x, y, z, 4, 0.24, time);
  };

  /** A shell bursting: a flash, fire, soot and thrown earth. */
  const burst = (x: number, y: number, z: number, time: number): void => {
    emit({ x, y: y + 0.2, z, vx: 0, vy: 0, vz: 0, gravity: 0, drag: 0, size0: 0.55, size1: 0.1, life: 0.14, color: FLASH }, time);
    for (let i = 0; i < 6; i++) {
      const a = rnd() * Math.PI * 2;
      const s = 0.8 + rnd() * 1.4;
      emit({ x, y: y + 0.2, z, vx: Math.cos(a) * s, vy: 0.6 + rnd(), vz: Math.sin(a) * s, gravity: 0.6, drag: 2.4, size0: 0.14, size1: 0.05, life: 0.35 + rnd() * 0.2, color: FIRE }, time);
    }
    for (let i = 0; i < 10; i++) {
      const a = rnd() * Math.PI * 2;
      const s = 0.4 + rnd() * 1.1;
      emit({ x, y: y + 0.3, z, vx: Math.cos(a) * s, vy: 0.5 + rnd() * 0.5, vz: Math.sin(a) * s, gravity: -0.2, drag: 1.4, size0: 0.12, size1: 0.26 + rnd() * 0.24, life: 1.1 + rnd() * 0.8, color: SOOT }, time);
    }
    dust(x, y, z, 6, 0.22, time);
  };

  /** The strike flag rose: start the blow, the shot or the volley. */
  const strike = (t: Track, extra: number, time: number): void => {
    const hx = Math.sin(t.heading);
    const hz = Math.cos(t.heading);
    const d = Math.max(0.6, extraTargetDistance(extra));
    // Ships sit on the water, not on the lake bed under it.
    const ground = !t.building && UNIT_LOOKS[t.kind]?.naval ? WATER_LEVEL : hf.sample(t.x, t.z);
    t.strikeAt = time;
    t.blows++;
    if (t.building && t.path === 'harbor_works') {
      // Every corner tower looses at the target.
      const n = HARBOR_TOWERS[Math.min(t.level, HARBOR_TOWERS.length - 1)] ?? 0;
      const tx = t.x + hx * d;
      const tz = t.z + hz * d;
      for (const [cx, cz] of HARBOR_CORNERS.slice(0, n)) shoot(t.x + cx, ground + HARBOR_TOP, t.z + cz, tx + cx * 0.2, tz + cz * 0.2, time, true);
      if (n > 0) events.push({ sound: 'bow', x: t.x, z: t.z });
      return;
    }
    if (t.building) {
      // A tower on a path shoots from its archers' top or its gun's muzzle.
      const top = ground + (t.path ? towerShotHeight(t.path) : SHOOT_HEIGHT[t.kind]!);
      if (t.path === 'bombard') {
        // The gun on the tower: smoke at the muzzle, a ball that arcs and bursts.
        smoke(t.x + hx * 0.55, top, t.z + hz * 0.55, hx, hz, time);
        shoot(t.x + hx * 0.55, top, t.z + hz * 0.55, t.x + hx * d, t.z + hz * d, time, true, true);
        events.push({ sound: 'cannon', x: t.x, z: t.z });
        return;
      }
      // Archers: one arrow, two from the second level on.
      const volley = t.path === 'archery' && t.level >= 2 ? 2 : 1;
      for (let i = 0; i < volley; i++) {
        const side = (i - (volley - 1) / 2) * 0.5;
        shoot(t.x + hx * 0.6 + hz * side, top, t.z + hz * 0.6 - hx * side, t.x + hx * d + hz * side * 0.6, t.z + hz * d - hx * side * 0.6, time, true);
      }
      events.push({ sound: 'bow', x: t.x, z: t.z });
      return;
    }
    const style = styleAt(t.kind, extra);
    switch (style) {
      case 'ram':
        // The beam swings home: a heavy blow and splinters where it meets the wall.
        pending.push({ at: time + RAM_CONTACT_S, x: t.x + hx * Math.min(d, 1), z: t.z + hz * Math.min(d, 1), sound: 'thump', sparks: 0 });
        break;
      case 'throw': {
        // The arm swings, and the stone leaves from the top of the swing; it lands when the simulation's does.
        const [ahead, up] = muzzle(t.kind, t.level);
        const after = releaseOf(t.kind);
        lob(t.x + hx * ahead, ground + up, t.z + hz * ahead, t.x + hx * d, t.z + hz * d, time + after, FLIGHT_S[t.kind]! - after, true);
        events.push({ sound: 'thump', x: t.x, z: t.z });
        break;
      }
      case 'siegeGun': {
        const [ahead, up] = muzzle(t.kind, t.level);
        smoke(t.x + hx * ahead, ground + up, t.z + hz * ahead, hx, hz, time);
        lob(t.x + hx * ahead, ground + up, t.z + hz * ahead, t.x + hx * d, t.z + hz * d, time, FLIGHT_S[t.kind]!, false);
        events.push({ sound: 'cannon', x: t.x, z: t.z });
        break;
      }
      case 'melee':
      case 'cavalry': {
        const reach = Math.min(d, 0.75) * 0.7;
        events.push({ sound: 'swing', x: t.x, z: t.z });
        pending.push({ at: time + CONTACT_S, x: t.x + hx * reach, z: t.z + hz * reach, sound: style === 'cavalry' ? 'charge' : 'clash', sparks: style === 'cavalry' ? 5 : 7 });
        break;
      }
      case 'bow':
        shoot(t.x + hx * 0.25, ground + 0.75, t.z + hz * 0.25, t.x + hx * d, t.z + hz * d, time, true);
        events.push({ sound: 'bow', x: t.x, z: t.z });
        break;
      case 'deck':
        // Two of the archers aboard loose together, or fire their muskets when that is what their nation arms them with.
        if (weaponOf(crewLook('archer', nations[t.owner], t.age), t.age) === 'gun') {
          for (const side of [-0.2, 0.2]) {
            smoke(t.x + hx * 0.5 + hz * side, ground + 0.62, t.z + hz * 0.5 - hx * side, hx, hz, time, MUSKET_SMOKE);
            shoot(t.x + hx * 0.3 + hz * side, ground + 0.7, t.z + hz * 0.3 - hx * side, t.x + hx * d + hz * side, t.z + hz * d - hx * side, time, false);
          }
          events.push({ sound: 'musket', x: t.x, z: t.z });
          break;
        }
        for (const side of [-0.18, 0.18]) shoot(t.x + hz * side, ground + 0.6, t.z - hx * side, t.x + hx * d + hz * side, t.z + hz * d - hx * side, time, true);
        events.push({ sound: 'bow', x: t.x, z: t.z });
        break;
      case 'broadside': {
        // The guns on the side toward the target: smoke along the hull, a ball that bursts where it lands.
        for (const along of [-0.45, 0.15]) {
          const ox = t.x + hx * 0.4 + hz * along;
          const oz = t.z + hz * 0.4 - hx * along;
          smoke(ox, ground + 0.15, oz, hx, hz, time);
        }
        shoot(t.x + hx * 0.45, ground + 0.15, t.z + hz * 0.45, t.x + hx * d, t.z + hz * d, time, true, true);
        events.push({ sound: 'cannon', x: t.x, z: t.z });
        break;
      }
      case 'gun':
        smoke(t.x + hx * 0.7, ground + 0.5, t.z + hz * 0.7, hx, hz, time, MUSKET_SMOKE);
        shoot(t.x + hx * 0.5, ground + 0.72, t.z + hz * 0.5, t.x + hx * d, t.z + hz * d, time, false);
        events.push({ sound: 'musket', x: t.x, z: t.z });
        break;
      default:
        break;
    }
  };

  return {
    corpses,
    observe(cur, count, time) {
      if (cur === lastCur) return;
      lastCur = cur;
      frame++;
      for (let i = 0; i < count; i++) {
        const o = i * ENT_STRIDE;
        const h = cur[o + ENT_HANDLE]!;
        if (h === 0) continue;
        const meta = cur[o + ENT_META]!;
        const extra = cur[o + ENT_EXTRA]!;
        if (extraRemembered(extra) || metaInside(meta)) continue;
        const flags = meta >>> META_FLAG_SHIFT;
        const building = (flags & META_FLAG_BUILDING) !== 0;
        if (building && (flags & META_FLAG_CONSTRUCTING) !== 0) continue;
        const hp = extraHpMilli(extra);
        let t = tracks.get(h);
        if (!t) {
          t = { hp, attacking: false, strikeAt: -99, blows: 0, hitAt: -99, seen: frame, kind: 0, building, owner: metaOwner(meta), age: extraAge(extra), x: 0, z: 0, heading: 0, path: '', level: 0 };
          tracks.set(h, t);
        }
        t.seen = frame;
        t.owner = metaOwner(meta);
        t.kind = building ? metaKind(meta) : unitLook(metaKind(meta), extra, nations[t.owner]);
        t.age = building ? extraAge(extra) : extraDress(extra);
        if (!building) t.level = extraAge(extra);
        else {
          t.path = BUILDING_UPGRADES[BUILDING_KINDS[t.kind]?.id ?? '']?.[extraPath(extra)]?.id ?? '';
          t.level = extraLevel(extra);
        }
        const nx = cur[o + ENT_X]! * inv;
        const nz = cur[o + ENT_Y]! * inv;
        if (!building && (nx !== t.x || nz !== t.z) && t.x !== 0) t.heading = Math.atan2(nx - t.x, nz - t.z);
        t.x = nx;
        t.z = nz;
        const attacking = extraAttacking(extra);
        if (attacking || extraEngaged(extra)) t.heading = Math.PI / 2 - metaFacing(meta);
        if (hp < t.hp) {
          t.hitAt = time;
          if (building) dust(t.x + (rnd() - 0.5) * 1.6, hf.sample(t.x, t.z) + 0.8 + rnd(), t.z + (rnd() - 0.5) * 1.6, 3, 0.22, time, DEBRIS);
        }
        t.hp = hp;
        if (attacking && !t.attacking) strike(t, extra, time);
        t.attacking = attacking;
      }
      for (const [h, t] of tracks) {
        if (t.seen === frame) continue;
        tracks.delete(h);
        // Gone from one snapshot to the next: a unit hit or badly hurt has fallen (not one that walked into the fog unharmed).
        if (t.building || t.seen !== frame - 1 || (t.hp > DEATH_HP && time - t.hitAt > DEATH_HIT_S)) continue;
        if (corpses.length >= MAX_CORPSES) corpses.shift();
        corpses.push({ handle: h, kind: t.kind, owner: t.owner, age: t.age, level: t.level, x: t.x, z: t.z, heading: t.heading, at: time, side: rnd() < 0.5 ? -1 : 1 });
        dust(t.x, hf.sample(t.x, t.z) + 0.1, t.z, 4, 0.18, time);
        events.push({ sound: 'fall', x: t.x, z: t.z });
      }
    },

    setNations(n) {
      nations = n;
    },

    moment(handle, look, extra, time, out) {
      const t = tracks.get(handle);
      out.since = t ? time - t.strikeAt : 99;
      out.blows = t?.blows ?? 0;
      out.hurt = t ? time - t.hitAt : 99;
      out.interval = ATTACK_S[look]!;
      out.close = BLADE_TILES[look]! > 0 && extraTargetDistance(extra) <= BLADE_TILES[look]!;
      return styleOf(look, 0) !== 'none' && (extraEngaged(extra) || extraAttacking(extra) || out.since < CONTACT_S + RECOVER_S);
    },
    motion(handle, kind, extra, time, out) {
      const t = tracks.get(handle);
      out.tilt = 0;
      out.bob = 0;
      out.turn = 0;
      out.lunge = 0;
      if (!t) return false;
      const style = styleAt(kind, extra);
      const engaged = extraEngaged(extra) || extraAttacking(extra);
      const since = time - t.strikeAt;
      const phase = (handle % 29) * 0.41;
      let active = false;
      if (style === 'melee' || style === 'cavalry') {
        const big = style === 'cavalry' ? 1.25 : 1;
        if (since >= 0 && since < CONTACT_S + RECOVER_S) {
          // The blow: from the wound-up twist through the target, then back to guard.
          if (since < CONTACT_S) {
            const k = since / CONTACT_S;
            out.turn = 0.5 - 1.15 * k;
            out.tilt = (0.12 + 0.36 * k) * big;
            out.lunge = 0.24 * k * big;
          } else {
            const k = (since - CONTACT_S) / RECOVER_S;
            const e = k * k * (3 - 2 * k);
            out.turn = -0.65 * (1 - e);
            out.tilt = (0.48 * (1 - e) + 0.1 * e) * big;
            out.lunge = 0.24 * (1 - e) * big;
          }
          active = true;
        } else if (engaged) {
          const next = t.strikeAt + ATTACK_S[kind]!;
          const wind = time - (next - WINDUP_S);
          if (t.strikeAt > 0 && wind > 0 && wind < WINDUP_S + 0.4) {
            // Winding up: the weapon drawn back, weight on the back foot (a horse rears).
            const k = Math.min(1, wind / WINDUP_S);
            out.turn = 0.5 * k;
            out.tilt = style === 'cavalry' ? -0.32 * k : 0.1 - 0.22 * k;
            out.bob = (style === 'cavalry' ? 0.12 : 0.03) * k;
          } else {
            // On guard: crouched, shifting weight.
            out.tilt = 0.1;
            out.turn = 0.14 * Math.sin(time * 2.3 + phase);
            out.bob = 0.018 * Math.abs(Math.sin(time * 4.2 + phase));
          }
          active = true;
        }
      } else if (style === 'bow') {
        if (engaged || since < 0.3) {
          // Drawing and loosing: lean back as the string comes back, a jolt at release.
          const draw = Math.min(1, Math.max(0, (time - t.strikeAt) / ATTACK_S[kind]!));
          out.tilt = since < 0.18 ? -0.16 * (1 - since / 0.18) : -0.04 - 0.08 * draw;
          out.turn = 0.12 * draw;
          active = true;
        }
      } else if (style === 'ram') {
        if (since >= 0 && since < CONTACT_S * 1.6 + RECOVER_S) {
          // The whole engine lurches as the beam swings home, then settles.
          const k = since < CONTACT_S * 1.6 ? since / (CONTACT_S * 1.6) : 1 - (since - CONTACT_S * 1.6) / RECOVER_S;
          out.lunge = 0.12 * k;
          active = true;
        } else if (engaged) {
          // Drawing the beam back for the next blow.
          const k = Math.min(1, Math.max(0, (time - t.strikeAt) / ATTACK_S[kind]!));
          out.lunge = -0.08 * k;
          active = true;
        }
      } else if (style === 'throw' || style === 'siegeGun') {
        if (since >= 0 && since < 0.5) {
          // The kick of the arm or the recoil of the gun.
          const k = 1 - since / 0.5;
          out.tilt = (style === 'throw' ? 0.08 : -0.12) * k;
          out.lunge = (style === 'throw' ? 0.03 : -0.14) * k;
          active = true;
        }
        const deploy = extraDeploy(extra);
        if (deploy === DEPLOY_SETTING_UP || deploy === DEPLOY_PACKING) {
          // Setting up or packing: the crew heave it about.
          out.tilt += 0.04 * Math.sin(time * 5.3 + phase);
          out.bob += 0.025 * Math.abs(Math.sin(time * 7.1 + phase));
          active = true;
        }
      } else if (style === 'gun') {
        if (since >= 0 && since < 0.35) {
          const k = 1 - since / 0.35;
          out.tilt = -0.26 * k;
          out.lunge = -0.1 * k;
          active = true;
        } else if (engaged) {
          out.tilt = 0.04;
          active = true;
        }
      }
      const hit = time - t.hitAt;
      if (hit >= 0 && hit < FLINCH_S) {
        // Struck: a jolt back and a small hop.
        const k = 1 - hit / FLINCH_S;
        out.tilt -= 0.24 * k;
        out.bob += 0.045 * k;
        out.lunge -= 0.09 * k;
        active = true;
      }
      return active;
    },

    update(time) {
      const dt = Math.min(0.1, Math.max(0, time - lastTime));
      lastTime = time;
      // Blades meeting their target.
      for (let i = pending.length - 1; i >= 0; i--) {
        const p = pending[i]!;
        if (time < p.at) continue;
        pending.splice(i, 1);
        if (p.sparks > 0) sparks(p.x, hf.sample(p.x, p.z) + 0.62, p.z, p.sparks, time);
        else dust(p.x, hf.sample(p.x, p.z) + 0.4, p.z, 5, 0.2, time, DEBRIS);
        events.push({ sound: p.sound, x: p.x, z: p.z });
      }
      // Corpses rest a while, then go.
      while (corpses.length > 0 && time - corpses[0]!.at > CORPSE_S) corpses.shift();

      let n = 0;
      let shells = 0;
      let stones = 0;
      const am = arrowMesh.instanceMatrix.array as Float32Array;
      for (let i = arrows.length - 1; i >= 0; i--) {
        const a = arrows[i]!;
        const k = (time - a.at) / a.flight;
        if (k >= 1 && !a.landed) {
          // Landed, once: a shell bursts; an arrow or a ball raises a puff with a thud.
          a.landed = true;
          if (a.shell) {
            burst(a.x1, a.y1, a.z1, time);
            events.push({ sound: 'blast', x: a.x1, z: a.z1 });
          } else if (a.stone) {
            crash(a.x1, a.y1, a.z1, time);
            events.push({ sound: 'crash', x: a.x1, z: a.z1 });
          } else {
            dust(a.x1, a.y1 - 0.2, a.z1, a.visible ? 2 : 3, a.visible ? 0.1 : 0.14, time);
            events.push({ sound: 'arrowHit', x: a.x1, z: a.z1 });
          }
        }
        // Gone once it has stuck long enough (after landing, so a landing is never skipped).
        if (k >= 1 && a.at + a.flight + STUCK_S < time) {
          arrows.splice(i, 1);
          continue;
        }
        if (a.shell || a.stone) {
          // Not before an engine's arm lets go of it.
          if (k >= 1 || k < 0) continue;
          const u = k;
          const sm = (a.stone ? stoneMesh : shellMesh).instanceMatrix.array as Float32Array;
          const q = (a.stone ? stones : shells) * 16;
          sm.fill(0, q, q + 16);
          sm[q] = 1; sm[q + 5] = 1; sm[q + 10] = 1; sm[q + 15] = 1;
          sm[q + 12] = a.x0 + (a.x1 - a.x0) * u;
          sm[q + 13] = a.y0 + (a.y1 - a.y0) * u + a.arc * 4 * u * (1 - u);
          sm[q + 14] = a.z0 + (a.z1 - a.z0) * u;
          if (a.stone) stones++;
          else shells++;
          continue;
        }
        if (!a.visible || n >= MAX_ARROWS) continue;
        const u = Math.min(1, Math.max(0, k));
        const arc = a.arc;
        const x = a.x0 + (a.x1 - a.x0) * u;
        const z = a.z0 + (a.z1 - a.z0) * u;
        const y = a.y0 + (a.y1 - a.y0) * u + arc * 4 * u * (1 - u);
        // Along the flight path; stuck arrows keep the angle they landed at.
        const du = Math.min(0.999, u);
        const dy = (a.y1 - a.y0) + arc * 4 * (1 - 2 * du);
        const dl = Math.hypot(a.x1 - a.x0, a.z1 - a.z0) || 1;
        dummy.position.set(x, y, z);
        dummy.rotation.set(-Math.atan2(dy, dl), Math.atan2(a.x1 - a.x0, a.z1 - a.z0), 0, 'YXZ');
        const fade = k >= 1 ? Math.max(0.01, 1 - (time - a.at - a.flight) / STUCK_S) : 1;
        dummy.scale.setScalar(k >= 1 ? 0.6 + 0.4 * fade : 1);
        dummy.updateMatrix();
        dummy.matrix.toArray(am, n * 16);
        n++;
      }
      showCopies(shellMesh, shells);
      showCopies(stoneMesh, stones);
      (fletchMesh.instanceMatrix.array as Float32Array).set(am.subarray(0, n * 16));
      showCopies(arrowMesh, n);
      showCopies(fletchMesh, n);

      let m = 0;
      const pm = puffs.instanceMatrix.array as Float32Array;
      const pc = puffs.instanceColor!.array as Float32Array;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]!;
        const age = time - p.at;
        if (age >= p.life) {
          particles.splice(i, 1);
          continue;
        }
        const damp = Math.max(0, 1 - p.drag * dt);
        p.vx *= damp;
        p.vz *= damp;
        p.vy = p.vy * damp - p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const k = age / p.life;
        // Smoke and dust swell, then thin out to nothing: they do not vanish at their largest.
        const s = (p.size0 + (p.size1 - p.size0) * k) * (p.size1 > p.size0 && k > THINS ? (1 - k) / (1 - THINS) : 1);
        const q = m * 16;
        pm.fill(0, q, q + 16);
        pm[q] = s; pm[q + 5] = s; pm[q + 10] = s;
        pm[q + 12] = p.x; pm[q + 13] = p.y; pm[q + 14] = p.z; pm[q + 15] = 1;
        pc[m * 3] = p.color.r;
        pc[m * 3 + 1] = p.color.g;
        pc[m * 3 + 2] = p.color.b;
        m++;
      }
      showCopies(puffs, m);
    },

    takeEvents() {
      const out = events;
      events = [];
      return out;
    },
  };
}
