/**
 * Instanced low-poly buildings: one body mesh per building kind (scaled to
 * its footprint), a roof on city centres, team colour per instance and a
 * squat scaffold look while under construction. Rebuilt every frame from
 * the render snapshot.
 */
import { AGES, BUILDING_KINDS, BUILDING_UPGRADES, CITY_STATES, CITY_WORKS, GREAT_WORK_KIND, HERO_HALL_KIND, NATIONS, POLICE, greatWork, religionOf } from '@truce-or-war/content';
import {
  cityStateOf, ENT_EXTRA, ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_WORKS, ENT_X, ENT_Y, extraAge, extraEngaged, extraHpMilli, extraLevel, extraPath, extraRemembered, extraPoliceActive, extraPoliceTier, FX_ONE, greatWorkBuilt, greatWorkChoice, META_FLAG_BUILDING, META_FLAG_CAPITAL, META_FLAG_CONSTRUCTING, META_FLAG_SHIFT,
  metaFacing, metaInside, metaKind, metaOwner, worksLook, worksNow,
} from '@truce-or-war/protocol';
import type { InstancedMesh} from 'three/webgpu';
import { BoxGeometry, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, Mesh, MeshBasicNodeMaterial, MeshLambertNodeMaterial, RingGeometry, type Group } from 'three/webgpu';
import { copiesOf, showCopies } from './copies.js';
import { noShadow } from './lighting.js';
import { uniform } from 'three/tsl';
import { CITY_LOTS, YARDS } from './city-lots.js';
import type { GreatWorksScene } from './great-works.js';
import { createHealthBars } from './healthbars.js';
import { TEAM_COLORS } from './palette.js';
import type { Model, Models } from './models.js';
import { BUSY_SMOKE, HOUSE_SMOKE, type Smoke } from './smoke.js';
import { cannonGeometry } from './towers.js';
import type { Heightfield } from './terrain.js';
import { UNIT_SCALE } from './unit-looks.js';
import type { Watch } from './watch.js';
import type { StationSeen } from './watch-beat.js';

/** Body height in tiles per building kind id; everything else uses DEFAULT_HEIGHT. */
const HEIGHT: Readonly<Record<string, number>> = {
  city_center: 1.6, farm: 0.25, woodcutter_camp: 0.9, mine: 0.8, university: 1.8, market: 1.2, fort: 2.0, culture_center: 1.5, police_station: 1.1,
};
const DEFAULT_HEIGHT = 1;
const CONSTRUCTING_SCALE = 0.35;
const MAX_PER_KIND = 512;
const MAX_PROPS = 2048;
const MAX_LISTED = 1024;
/** Building looks by age: '<id>@<age>' models replace the plain one from that age on (decision 0053). */
const LOOK_AGES = AGES.length;
/** Watch defences by age: timber, pale stone, grey stone, brick, white stone. */
const PROP_COLORS: readonly number[] = [0x8b6a45, 0xcfc6b4, 0x8f8a80, 0xa0806a, 0xe6dcc6];

/** How far inside the footprint's edge the defences stand, in tiles. */
export const DEFENCE_INSET = 0.2;
/** Thickness of barricades and walls; half-width of the opening in front of a Guardhouse's door. */
const DEFENCE_THICK = 0.22;
const DOOR_HALF = 0.34;

export interface DefencePiece {
  readonly kind: 'barricade' | 'wall' | 'post';
  /** Centre, relative to the building's centre. */
  readonly x: number;
  readonly z: number;
  /** Size (posts: scale of the unit post). */
  readonly sx: number;
  readonly sy: number;
  readonly sz: number;
}

/** The ring the defences stand on: this far from the centre along each axis. */
export const defenceRing = (half: number): number => half - DEFENCE_INSET;

/**
 * The watch defences of a footprint of half-edge `half` at `tier`, all inside
 * the footprint. Pure, for tests.
 */
export function defenceLayout(half: number, tier: number, guardhouse: boolean): DefencePiece[] {
  const out: DefencePiece[] = [];
  if (tier < 1) return out;
  const e = defenceRing(half);
  const bar = e * 0.62;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    if (guardhouse && dz === -1) continue;
    const alongX = dz !== 0;
    const door = guardhouse && dz === 1;
    const piece = (kind: DefencePiece['kind'], along: number, len: number, sy: number): void => {
      out.push({
        kind, x: dx * e + (alongX ? along : 0), z: dz * e + (alongX ? 0 : along),
        sx: alongX ? len : DEFENCE_THICK, sy, sz: alongX ? DEFENCE_THICK : len,
      });
    };
    if (!door) piece('barricade', 0, bar, 0.38);
    if (tier < 2) continue;
    // From the barricade (or the door) to the corner, leaving room for a post there.
    const inner = door ? DOOR_HALF : bar / 2 + 0.04;
    const outer = e - 0.16;
    for (const side of [-1, 1]) piece('wall', side * (inner + outer) / 2, outer - inner, 0.55);
  }
  if (tier < 3) return out;
  for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
    if (guardhouse && dz === -1) continue;
    out.push({ kind: 'post', x: dx * e, z: dz * e, sx: 1, sy: 1, sz: 1 });
  }
  return out;
}

/** A fallen city centre is drawn this much lower. */
const FALLEN_SCALE = 0.45;

/** How a hovered building answers the selection: green to work there, gold to build or repair, red when full. */
export type HoverTone = 'work' | 'help' | 'blocked';

const HOVER_COLORS: Readonly<Record<HoverTone, number>> = { work: 0x5fd16b, help: 0xf2c14e, blocked: 0xe0523f };

/** Id of a nation's Hall of Heroes in the model set (decision 0076). */
export const hallLook = (nation: number, age: number): string => `hero_hall:${NATIONS[nation]?.id ?? ''}@${Math.min(age, LOOK_AGES - 1)}`;

/** Id of a Great Work in the model set (decision 0092): one of its nation's three. */
export const greatWorkLook = (nation: number, choice: number): string => `great_work:${greatWork(nation, choice).id}`;

/** Id of a city founded as a city-state in the model set (decision 0093): its own in every age and under every owner; none for any other city. */
export const cityStateLook = (kind: number): string => `city_state:${CITY_STATES[kind]?.id ?? ''}`;

/** Levels a temple shows: as built, then one look per level of its works (decision 0084). */
export const TEMPLE_LOOKS = 5;
const TEMPLE_KIND = BUILDING_KINDS.findIndex((k) => k.id === 'temple');
/** Id of a temple in the model set: its side's religion, at its level (western where the nation is not known). */
export const templeLook = (nation: number, level: number): string => `temple:${religionOf(nation) ?? 'western'}@${Math.max(0, Math.min(level, TEMPLE_LOOKS - 1))}`;

export interface Buildings {
  /** Nation index per side, from the digest: the Hall of Heroes is built in its nation's manner. */
  setNations(nations: readonly number[]): void;
  /** Returns the number of buildings drawn. */
  update(cur: Int32Array, count: number, selected: number, time: number): number;
  /** Highlights one building under the cursor (0 = none). */
  setHover(handle: number, tone: HoverTone): void;
}

/** Levels the ground under a footprint centred on (x, z); called for every building seen, repeats are cheap. */
export type LevelGround = (x: number, z: number, half: number) => void;

/** Below these hit points (per mille) a building smokes, then smokes from two places (decision 0072). */
export const DAMAGE_SMOKE_HP = 500;
export const BURNING_HP = 250;

/** Smoke of a city work's small chimney. */
const WORK_SMOKE = 0.5;

/** Workers inside a building stand within this far of its footprint (the simulation's reach, with room to spare). */
const INSIDE_REACH = 1.5;

export function createBuildings(
  parent: Group, hf: Heightfield, models: Models | null, level: LevelGround = () => {}, watch: Watch | null = null, smoke: Smoke | null = null, greatWorks: GreatWorksScene | null = null, sides: readonly number[] = TEAM_COLORS,
): Buildings {
  const material = new MeshLambertNodeMaterial({ flatShading: true });
  const white = new Color(0xffffff);
  const modelMaterial = new MeshLambertNodeMaterial({ flatShading: true, vertexColors: true });
  const addMesh = (geo: BufferGeometry, mat: MeshLambertNodeMaterial, capacity = MAX_PER_KIND): InstancedMesh => {
    const m = copiesOf(geo, mat, capacity);
    m.count = 0;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  // One look per kind, and per age where the model set has one: lookOf[kind][age] indexes the meshes.
  const lookModels: (Model | undefined)[] = [];
  const lookKind: number[] = [];
  const lookOf: number[][] = BUILDING_KINDS.map((k, kind) => {
    const ages: number[] = [];
    for (let age = 0; age < LOOK_AGES; age++) {
      const id = `building:${k.id}`;
      const model = models?.get(age === 0 ? id : `${id}@${age}`);
      if (age > 0 && !model) {
        ages.push(ages[age - 1]!);
        continue;
      }
      ages.push(lookModels.length);
      lookModels.push(model);
      lookKind.push(kind);
    }
    return ages;
  });
  // Looks on an upgrade path (towers, decision 0051): pathLook[kind][path][level - 1] indexes the meshes, -1 keeps the plain look.
  const pathLook: number[][][] = BUILDING_KINDS.map((k, kind) =>
    (BUILDING_UPGRADES[k.id] ?? []).map((p) => {
      const levels: number[] = [];
      for (let step = 1; step <= p.levels.length; step++) {
        const model = models?.get(`building:${k.id}:${p.id}@${step}`);
        if (!model) {
          levels.push(levels[step - 2] ?? -1);
          continue;
        }
        levels.push(lookModels.length);
        lookModels.push(model);
        lookKind.push(kind);
      }
      return levels;
    }),
  );
  // Slightly inset from the footprint so neighbours read as separate buildings.
  const bodies = lookModels.map((model, i) => {
    const k = BUILDING_KINDS[lookKind[i]!]!;
    return model ? addMesh(model.body, modelMaterial) : addMesh(new BoxGeometry(k.size - 0.3, 1, k.size - 0.3).translate(0, 0.5, 0), material);
  });
  const teams = lookModels.map((model) => (model?.team ? addMesh(model.team, modelMaterial) : null));
  // What stands on a city's lots (decision 0073): its works by level look, the one being built, and yards on the rest.
  interface LotMesh { readonly model: Model; readonly body: InstancedMesh; readonly team: InstancedMesh | null; count: number }
  const lotMeshes: LotMesh[] = [];
  const lotMesh = (id: string): LotMesh | null => {
    const model = models?.get(id);
    if (!model) return null;
    const m: LotMesh = { model, body: addMesh(model.body, modelMaterial), team: model.team ? addMesh(model.team, modelMaterial) : null, count: 0 };
    lotMeshes.push(m);
    return m;
  };
  const workMeshes = CITY_WORKS.map((k) => {
    const looks = [lotMesh(`work:${k.id}`)];
    for (let level = 2; level <= 3; level++) looks.push(lotMesh(`work:${k.id}@${level}`) ?? looks[level - 2]!);
    return looks;
  });
  const siteMesh = lotMesh('lot:site');
  const yardMeshes = [0, 1, 2].map((i) => lotMesh(`lot:${i}`));
  const roofMat = new MeshLambertNodeMaterial({ color: 0x8a4b32, flatShading: true });
  const roofs = copiesOf(new ConeGeometry(1.9, 1.1, 4).rotateY(Math.PI / 4).translate(0, 0.55, 0), roofMat, MAX_PER_KIND);
  roofs.count = 0;
  roofs.frustumCulled = false;
  parent.add(roofs);
  const ringMat = new MeshLambertNodeMaterial({ color: 0xf4f1d0, emissive: 0x403c20 });
  const ring = noShadow(copiesOf(new RingGeometry(0.47, 0.53, 32).rotateX(-Math.PI / 2), ringMat, 1));
  ring.count = 0;
  ring.frustumCulled = false;
  parent.add(ring);

  // Hover highlight: a tinted plate under the footprint and a pulsing ring around it.
  const hoverTint = uniform(new Color(HOVER_COLORS.work));
  const hoverPlateMat = new MeshBasicNodeMaterial({ transparent: true, opacity: 0.32, depthWrite: false });
  hoverPlateMat.colorNode = hoverTint;
  const hoverRingMat = new MeshBasicNodeMaterial({ transparent: true, opacity: 0.95, depthWrite: false });
  hoverRingMat.colorNode = hoverTint;
  const hoverPlate = noShadow(new Mesh(new BoxGeometry(1, 0.05, 1).translate(0, 0.025, 0), hoverPlateMat));
  const hoverRing = noShadow(new Mesh(new RingGeometry(0.43, 0.5, 48).rotateX(-Math.PI / 2), hoverRingMat));
  for (const m of [hoverPlate, hoverRing]) {
    m.visible = false;
    m.renderOrder = 9;
    m.frustumCulled = false;
    parent.add(m);
  }
  let hovered = 0;

  // Modular watch defences: tier 1 barricades, tier 2 adds walls, tier 3 adds watch posts; timber, then stone by age.
  const propMat = new MeshLambertNodeMaterial({ flatShading: true });
  const makeProps = (geo: BoxGeometry | CylinderGeometry): InstancedMesh => {
    const m = copiesOf(geo, propMat, MAX_PROPS);
    m.count = 0;
    m.frustumCulled = false;
    m.setColorAt(0, white);
    parent.add(m);
    return m;
  };
  const barricades = makeProps(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
  const walls = makeProps(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
  const posts = makeProps(new CylinderGeometry(0.15, 0.2, 1.15, 6).translate(0, 0.575, 0));
  const propColors = PROP_COLORS.map((hex) => new Color(hex));

  // A bombard tower's gun (decision 0051): on its platform, turned to its target. The tower itself is a look per path and level.
  const cannons = copiesOf(cannonGeometry(), new MeshLambertNodeMaterial({ flatShading: true, vertexColors: true }), MAX_PER_KIND);
  cannons.name = 'cannons';
  cannons.count = 0;
  cannons.frustumCulled = false;
  parent.add(cannons);
  /** Writes a matrix turned to `yaw` (radians about y), scaled. */
  const writeYaw = (arr: Float32Array, slot: number, yaw: number, sc: number, x: number, y: number, z: number): void => {
    const o = slot * 16;
    const s = Math.sin(yaw) * sc;
    const c = Math.cos(yaw) * sc;
    arr.fill(0, o, o + 16);
    arr[o] = c; arr[o + 2] = -s;
    arr[o + 5] = sc;
    arr[o + 8] = s; arr[o + 10] = c;
    arr[o + 12] = x; arr[o + 13] = y; arr[o + 14] = z; arr[o + 15] = 1;
  };

  const colors = sides.map((hex) => new Color(hex));
  const scaffold = new Color(0xc8b48a);
  const ash = new Color(0x3a3530);
  // Buildings remembered under fog fade toward this cool grey.
  const memory = new Color(0x6f7782);
  const bars = createHealthBars(parent, MAX_PER_KIND);
  const tmp = new Color();
  for (const m of [...bodies, ...teams, ...lotMeshes.flatMap((l) => [l.body, l.team])]) m?.setColorAt(0, colors[0]!);
  const used: number[] = bodies.map(() => 0);
  let nations: readonly number[] = [];
  /** Looks chosen by the owner (the Hall by nation and age, the temple by religion and level), made when first seen; undefined where the model set has none. */
  const namedLooks = new Map<string, number | undefined>();
  const namedLook = (id: string, kind: number): number | undefined => {
    if (namedLooks.has(id)) return namedLooks.get(id);
    const model = models?.get(id);
    let look: number | undefined;
    if (model) {
      look = lookModels.length;
      lookModels.push(model);
      lookKind.push(kind);
      bodies.push(addMesh(model.body, modelMaterial));
      teams.push(model.team ? addMesh(model.team, modelMaterial) : null);
      bodies[look]!.setColorAt(0, white);
      teams[look]?.setColorAt(0, white);
      used.push(0);
    }
    namedLooks.set(id, look);
    return look;
  };
  const inv = 1 / FX_ONE;

  const write = (arr: Float32Array, slot: number, sx: number, sy: number, sz: number, x: number, y: number, z: number): void => {
    const o = slot * 16;
    arr.fill(0, o, o + 16);
    arr[o] = sx; arr[o + 5] = sy; arr[o + 10] = sz;
    arr[o + 12] = x; arr[o + 13] = y; arr[o + 14] = z; arr[o + 15] = 1;
  };

  // Rebuilt every frame: where workers inside buildings stand (x, z).
  const inside = new Float32Array(MAX_LISTED * 2);
  let insideCount = 0;
  const busy = (x: number, z: number, half: number): boolean => {
    const r = half + INSIDE_REACH;
    for (let i = 0; i < insideCount; i++) {
      if (Math.abs(inside[i * 2]! - x) <= r && Math.abs(inside[i * 2 + 1]! - z) <= r) return true;
    }
    return false;
  };

  let barricadeCount = 0;
  let wallCount = 0;
  let postCount = 0;
  // Rebuilt every frame: building footprints (x, z, half-edge), city centres and Guardhouses seen this frame.
  const footprints = new Float32Array(MAX_LISTED * 3);
  let footprintCount = 0;
  const cities: { x: number; z: number; owner: number }[] = [];
  const stations: { x: number; z: number; owner: number; tier: number; handle: number; age: number; onDuty: boolean }[] = [];
  const seen: StationSeen[] = [];
  // Defences block the guards' way like buildings do: (x, z, half-edge) squares.
  const blockers = new Float32Array(MAX_PROPS * 3 * 3);
  let blockerCount = 0;

  const prop = (m: InstancedMesh, slot: number, col: Color, sx: number, sy: number, sz: number, x: number, y: number, z: number): void => {
    write(m.instanceMatrix.array as Float32Array, slot, sx, sy, sz, x, y, z);
    const ca = m.instanceColor!.array as Float32Array;
    ca[slot * 3] = col.r;
    ca[slot * 3 + 1] = col.g;
    ca[slot * 3 + 2] = col.b;
    if (blockerCount < MAX_PROPS * 3) {
      blockers[blockerCount * 3] = x;
      blockers[blockerCount * 3 + 1] = z;
      blockers[blockerCount * 3 + 2] = Math.max(sx, sz) / 2;
      blockerCount++;
    }
  };

  /**
   * The visible defences of a city centre or Guardhouse with footprint
   * half-edge `half`, by watch tier, in the owner's age material: a barricade
   * in the middle of each side (tier 1), walls from it to the corners (tier 2)
   * and a watch post on each corner (tier 3). They stand on a ring just inside
   * the footprint (`defenceRing`), so they never reach into a neighbour. A
   * Guardhouse's back is its own wall, and its front (+z) keeps the door open.
   */
  const addProps = (x: number, y: number, z: number, half: number, tier: number, age: number, guardhouse: boolean): void => {
    const col = propColors[Math.min(age, propColors.length - 1)]!;
    for (const piece of defenceLayout(half, tier, guardhouse)) {
      const n = piece.kind === 'barricade' ? barricadeCount : piece.kind === 'wall' ? wallCount : postCount;
      if (n >= MAX_PROPS) continue;
      prop(piece.kind === 'barricade' ? barricades : piece.kind === 'wall' ? walls : posts, n, col, piece.sx, piece.sy, piece.sz, x + piece.x, y, z + piece.z);
      if (piece.kind === 'barricade') barricadeCount++;
      else if (piece.kind === 'wall') wallCount++;
      else postCount++;
    }
  };

  return {
    setNations(n) {
      nations = n;
    },
    setHover(handle, tone) {
      hovered = handle;
      hoverTint.value.setHex(HOVER_COLORS[tone]);
    },
    update(cur, count, selected, time) {
      let hoverShown = false;
      used.fill(0);
      for (const m of lotMeshes) m.count = 0;
      barricadeCount = 0;
      wallCount = 0;
      postCount = 0;
      blockerCount = 0;
      footprintCount = 0;
      cities.length = 0;
      stations.length = 0;
      let roofCount = 0;
      let drawn = 0;
      ring.count = 0;
      cannons.count = 0;
      bars.begin();
      smoke?.begin();
      greatWorks?.begin();
      insideCount = 0;
      if (smoke) {
        for (let i = 0; i < count && insideCount < MAX_LISTED; i++) {
          const o = i * ENT_STRIDE;
          if (cur[o + ENT_HANDLE] === 0 || !metaInside(cur[o + ENT_META]!)) continue;
          inside[insideCount * 2] = cur[o + ENT_X]! * inv;
          inside[insideCount * 2 + 1] = cur[o + ENT_Y]! * inv;
          insideCount++;
        }
      }
      for (let i = 0; i < count; i++) {
        const o = i * ENT_STRIDE;
        const h = cur[o + ENT_HANDLE]!;
        if (h === 0) continue;
        const meta = cur[o + ENT_META]!;
        const flags = meta >>> META_FLAG_SHIFT;
        if ((flags & META_FLAG_BUILDING) === 0) continue;
        const kind = metaKind(meta);
        const k = BUILDING_KINDS[kind];
        const extra = cur[o + ENT_EXTRA]!;
        // A tower on a path wears that path's look for its level; otherwise the look of its owner's age.
        const pathLevel = extraLevel(extra);
        const onPath = pathLevel > 0 ? (pathLook[kind]?.[extraPath(extra)]?.[pathLevel - 1] ?? -1) : -1;
        const owner = nations[metaOwner(meta)] ?? 0;
        const named = kind === GREAT_WORK_KIND ? namedLook(greatWorkLook(owner, greatWorkChoice(cur[o + ENT_WORKS]!)), kind) : kind === HERO_HALL_KIND ? namedLook(hallLook(owner, extraAge(extra)), kind) : kind === TEMPLE_KIND ? namedLook(templeLook(owner, pathLevel), kind)
          : k?.category === 'city' && cityStateOf(cur[o + ENT_WORKS]!) >= 0 ? namedLook(cityStateLook(cityStateOf(cur[o + ENT_WORKS]!)), kind) : undefined;
        const look = named ?? (onPath >= 0 ? onPath : lookOf[kind]?.[Math.min(extraAge(extra), LOOK_AGES - 1)]);
        const mesh = look === undefined ? undefined : bodies[look];
        if (!k || !mesh || look === undefined || used[look]! >= MAX_PER_KIND) continue;
        const x = cur[o + ENT_X]! * inv;
        const z = cur[o + ENT_Y]! * inv;
        // Level the ground first (slopes would bury a field), then sit on the lowest corner so nothing floats.
        const half = k.size / 2;
        level(x, z, half);
        const y = Math.min(hf.sample(x - half, z - half), hf.sample(x + half, z - half), hf.sample(x - half, z + half), hf.sample(x + half, z + half), hf.sample(x, z));
        const constructing = (flags & META_FLAG_CONSTRUCTING) !== 0;
        const hp = extraHpMilli(cur[o + ENT_EXTRA]!);
        // Out of sight, as last seen (decision 0047): faded stone, the owner's colour kept strong so the city stands out.
        const remembered = extraRemembered(cur[o + ENT_EXTRA]!);
        // A fallen city centre (zero hit points, waiting for capture) sinks and darkens.
        const fallen = !constructing && hp === 0;
        const model = lookModels[look];
        const squash = constructing ? CONSTRUCTING_SCALE : fallen ? FALLEN_SCALE : 1;
        const team = colors[metaOwner(meta) % colors.length]!;
        // A Great Work rises before the eye: while it is built, great-works.ts draws it as high as its walls stand (decision 0092).
        const risen = kind === GREAT_WORK_KIND && model && greatWorks ? greatWorks.show({ handle: h, x, y, z, team, model, constructing, built: greatWorkBuilt(cur[o + ENT_WORKS]!) / 1000, remembered }) : -1;
        const height = risen >= 0 ? risen : (model?.height ?? HEIGHT[k.id] ?? DEFAULT_HEIGHT) * squash;
        const slot = used[look]!;
        if (risen < 0) used[look]!++;
        write(mesh.instanceMatrix.array as Float32Array, slot, 1, model ? squash : height, 1, x, y, z);
        const paint = (m: InstancedMesh, base: Color, at = slot): void => {
          if (constructing) tmp.copy(base).lerp(scaffold, 0.6);
          else if (fallen) tmp.copy(base).lerp(ash, 0.7);
          else tmp.copy(base);
          if (remembered) tmp.lerp(memory, base === white ? 0.45 : 0.15);
          const ca = m.instanceColor!.array as Float32Array;
          ca[at * 3] = tmp.r;
          ca[at * 3 + 1] = tmp.g;
          ca[at * 3 + 2] = tmp.b;
        };
        paint(mesh, model ? white : team);
        const teamMesh = teams[look];
        if (teamMesh) {
          (teamMesh.instanceMatrix.array as Float32Array).set((mesh.instanceMatrix.array as Float32Array).subarray(slot * 16, slot * 16 + 16), slot * 16);
          paint(teamMesh, team);
        }
        if (model && k.category === 'city' && !constructing) {
          const works = cur[o + ENT_WORKS]!;
          CITY_LOTS.forEach(([lx, lz], lot) => {
            const built = lot < CITY_WORKS.length ? worksLook(works, lot) : 0;
            const m = built > 0 ? workMeshes[lot]![built - 1] : worksNow(works) === lot ? siteMesh : yardMeshes[YARDS[lot]!];
            if (!m || m.count >= MAX_PER_KIND) return;
            const at = m.count++;
            write(m.body.instanceMatrix.array as Float32Array, at, 1, squash, 1, x + lx, y, z + lz);
            paint(m.body, white, at);
            if (m.team) {
              write(m.team.instanceMatrix.array as Float32Array, at, 1, squash, 1, x + lx, y, z + lz);
              paint(m.team, team, at);
            }
            // The baker's oven and the furnace smoke as long as the city stands.
            if (smoke && !fallen && !remembered) for (const [px, py, pz] of m.model.smoke) smoke.add(x + lx + px, y + py, z + lz + pz, WORK_SMOKE, h + lot * 7919, true);
          });
        }
        // Plain boxes get a roof, taller on a capital. A modelled city is a settlement; its nation's flag marks a capital (flags.ts).
        if (k.category === 'city' && !constructing && roofCount < MAX_PER_KIND && !model) {
          write(roofs.instanceMatrix.array as Float32Array, roofCount++, (k.size - 0.3) / 2.7, (flags & META_FLAG_CAPITAL) !== 0 ? 1.35 : 1, (k.size - 0.3) / 2.7, x, y + height, z);
        }
        const pathId = BUILDING_UPGRADES[k.id]?.[extraPath(extra)]?.id;
        if (pathId === 'bombard' && pathLevel > 0 && !constructing && cannons.count < MAX_PER_KIND) {
          // Engaged: the gun turns to its target; otherwise it faces south. A little bigger each level.
          const yaw = extraEngaged(extra) ? Math.PI / 2 - metaFacing(meta) : 0;
          const mount = model?.mount ?? [0, height, 0];
          writeYaw(cannons.instanceMatrix.array as Float32Array, cannons.count++, yaw, 1 + (pathLevel - 1) * 0.1, x + mount[0], y + mount[1], z + mount[2]);
        }
        const tier = extraPoliceTier(extra);
        if (tier > 0 && !constructing) {
          addProps(x, y, z, half, tier, extraAge(extra), k.id === 'police_station');
          if (k.id === 'police_station' && !remembered) stations.push({ x, z, owner: metaOwner(meta), tier, handle: h, age: extraAge(extra), onDuty: extraPoliceActive(extra) });
        }
        if (footprintCount < MAX_LISTED) {
          footprints[footprintCount * 3] = x;
          footprints[footprintCount * 3 + 1] = z;
          footprints[footprintCount * 3 + 2] = half;
          footprintCount++;
        }
        if (k.category === 'city' && !constructing) cities.push({ x, z, owner: metaOwner(meta) });
        // Chimneys smoke on buildings in sight; a fire where someone works inside never burns low.
        if (smoke && model && model.smoke.length > 0 && !constructing && !fallen && !remembered) {
          const working = k.workersInside === true && busy(x, z, half);
          for (const [px, py, pz] of model.smoke) smoke.add(x + px, y + py, z + pz, working ? BUSY_SMOKE : HOUSE_SMOKE, h, working || k.category === 'city');
        }
        // Badly damaged (decision 0072): smoke rises from the ruins, more of it below a quarter.
        if (smoke && !constructing && !fallen && !remembered && hp < DAMAGE_SMOKE_HP) {
          const top = y + height * 0.6;
          smoke.add(x - half * 0.35, top, z + half * 0.2, BUSY_SMOKE, h ^ 0x5bd1e995, true);
          if (hp < BURNING_HP) smoke.add(x + half * 0.3, top, z - half * 0.25, BUSY_SMOKE, h ^ 0x27d4eb2f, true);
        }
        if (h === selected) {
          write(ring.instanceMatrix.array as Float32Array, 0, k.size + 0.6, 1, k.size + 0.6, x, y + 0.06, z);
          ring.count = 1;
        }
        if (h === hovered) {
          const pulse = 1 + 0.06 * Math.sin(time * 6);
          hoverPlate.position.set(x, y + 0.02, z);
          hoverPlate.scale.set(k.size + 0.3, 1, k.size + 0.3);
          hoverRing.position.set(x, y + 0.08, z);
          hoverRing.scale.setScalar((k.size + 1.1) * pulse);
          hoverRingMat.opacity = 0.75 + 0.2 * Math.sin(time * 6);
          hoverShown = true;
        }
        if (!constructing && !remembered && (hp < 1000 || h === selected)) bars.add(x, y + height + (k.category === 'city' ? 1.6 : 0.5), z, Math.min(2.4, k.size * 0.8), hp);
        drawn++;
      }
      // Rounds centre on the Guardhouse's city: the nearest own city centre.
      seen.length = 0;
      for (const st of stations) {
        let cx = st.x;
        let cz = st.z;
        let best = Infinity;
        for (const c of cities) {
          const d = (c.x - st.x) ** 2 + (c.z - st.z) ** 2;
          if (c.owner === st.owner && d < best) {
            best = d;
            cx = c.x;
            cz = c.z;
          }
        }
        seen.push({ handle: st.handle, x: st.x, z: st.z, owner: st.owner, guards: POLICE.tiers[st.tier - 1]?.officers ?? 0, age: st.age, onDuty: st.onDuty, cityX: cx, cityZ: cz });
      }
      watch?.patrol(seen, footprints, footprintCount, blockers, blockerCount, time, UNIT_SCALE);
      bodies.forEach((m, k) => {
        for (const part of [m, teams[k]]) {
          if (!part) continue;
          showCopies(part, used[k]!);
        }
      });
      for (const l of lotMeshes) {
        for (const part of [l.body, l.team]) {
          if (!part) continue;
          showCopies(part, l.count);
        }
      }
      showCopies(roofs, roofCount);
      for (const [m, n] of [[barricades, barricadeCount], [walls, wallCount], [posts, postCount]] as const) showCopies(m, n);
      showCopies(ring, ring.count);
      showCopies(cannons, cannons.count);
      smoke?.commit();
      greatWorks?.commit(time);
      hoverPlate.visible = hoverShown;
      hoverRing.visible = hoverShown;
      bars.commit();
      return drawn;
    },
  };
}
