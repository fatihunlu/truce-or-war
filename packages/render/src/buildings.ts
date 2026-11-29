/**
 * Instanced low-poly buildings: one body mesh per building kind (scaled to
 * its footprint), a roof on city centres, team colour per instance and a
 * squat scaffold look while under construction. Rebuilt every frame from
 * the render snapshot.
 */
import { BUILDING_KINDS, BUILDING_UPGRADES, POLICE } from '@truce-or-war/content';
import {
  ENT_EXTRA, ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, ENT_Y, extraAge, extraEngaged, extraHpMilli, extraLevel, extraPath, extraRemembered, extraPoliceActive, extraPoliceTier, FX_ONE, META_FLAG_BUILDING, META_FLAG_CAPITAL, META_FLAG_CONSTRUCTING, META_FLAG_SHIFT,
  metaFacing, metaKind, metaOwner,
} from '@truce-or-war/protocol';
import { BoxGeometry, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, InstancedMesh, Mesh, MeshBasicNodeMaterial, MeshLambertNodeMaterial, RingGeometry, type Group } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { createHealthBars } from './healthbars.js';
import { TEAM_COLORS } from './palette.js';
import type { Model, Models } from './models.js';
import type { Heightfield } from './terrain.js';
import { UNIT_SCALE } from './units.js';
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
const LOOK_AGES = 4;
/** Watch defences by age: timber, pale stone, grey stone, brick. */
const PROP_COLORS: readonly number[] = [0x8b6a45, 0xcfc6b4, 0x8f8a80, 0xa0806a];

/** A fallen city centre is drawn this much lower. */
const FALLEN_SCALE = 0.45;

/** How a hovered building answers the selection: green to work there, gold to build or repair, red when full. */
export type HoverTone = 'work' | 'help' | 'blocked';

const HOVER_COLORS: Readonly<Record<HoverTone, number>> = { work: 0x5fd16b, help: 0xf2c14e, blocked: 0xe0523f };

export interface Buildings {
  /** Returns the number of buildings drawn. */
  update(cur: Int32Array, count: number, selected: number, time: number): number;
  /** Highlights one building under the cursor (0 = none). */
  setHover(handle: number, tone: HoverTone): void;
}

/** Levels the ground under a footprint centred on (x, z); called for every building seen, repeats are cheap. */
export type LevelGround = (x: number, z: number, half: number) => void;

export function createBuildings(parent: Group, hf: Heightfield, models: Models | null, level: LevelGround = () => {}, watch: Watch | null = null): Buildings {
  const material = new MeshLambertNodeMaterial({ flatShading: true });
  const white = new Color(0xffffff);
  const modelMaterial = new MeshLambertNodeMaterial({ flatShading: true, vertexColors: true });
  const addMesh = (geo: BufferGeometry, mat: MeshLambertNodeMaterial, capacity = MAX_PER_KIND): InstancedMesh => {
    const m = new InstancedMesh(geo, mat, capacity);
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
      const model = age === 0 ? models?.get(`building:${k.id}`) : models?.get(`building:${k.id}@${age}`);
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
  // Slightly inset from the footprint so neighbours read as separate buildings.
  const bodies = lookModels.map((model, i) => {
    const k = BUILDING_KINDS[lookKind[i]!]!;
    return model ? addMesh(model.body, modelMaterial) : addMesh(new BoxGeometry(k.size - 0.3, 1, k.size - 0.3).translate(0, 0.5, 0), material);
  });
  const teams = lookModels.map((model) => (model?.team ? addMesh(model.team, modelMaterial) : null));
  const roofMat = new MeshLambertNodeMaterial({ color: 0x8a4b32, flatShading: true });
  const roofs = new InstancedMesh(new ConeGeometry(1.9, 1.1, 4).rotateY(Math.PI / 4).translate(0, 0.55, 0), roofMat, MAX_PER_KIND);
  roofs.count = 0;
  roofs.frustumCulled = false;
  parent.add(roofs);
  const ringMat = new MeshLambertNodeMaterial({ color: 0xf4f1d0, emissive: 0x403c20 });
  const ring = new InstancedMesh(new RingGeometry(0.47, 0.53, 32).rotateX(-Math.PI / 2), ringMat, 1);
  ring.count = 0;
  ring.frustumCulled = false;
  parent.add(ring);

  // Hover highlight: a tinted plate under the footprint and a pulsing ring around it.
  const hoverTint = uniform(new Color(HOVER_COLORS.work));
  const hoverPlateMat = new MeshBasicNodeMaterial({ transparent: true, opacity: 0.32, depthWrite: false });
  hoverPlateMat.colorNode = hoverTint;
  const hoverRingMat = new MeshBasicNodeMaterial({ transparent: true, opacity: 0.95, depthWrite: false });
  hoverRingMat.colorNode = hoverTint;
  const hoverPlate = new Mesh(new BoxGeometry(1, 0.05, 1).translate(0, 0.025, 0), hoverPlateMat);
  const hoverRing = new Mesh(new RingGeometry(0.43, 0.5, 48).rotateX(-Math.PI / 2), hoverRingMat);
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
    const m = new InstancedMesh(geo, propMat, MAX_PROPS);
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

  // Tower paths (decision 0051), by path id: archers get a wooden gallery and a pennant, a bombard a gun on a mount; gold bands count the levels.
  const towerMesh = (geo: BufferGeometry, color: number): InstancedMesh => {
    const m = new InstancedMesh(geo, new MeshLambertNodeMaterial({ color, flatShading: true }), MAX_PER_KIND);
    m.count = 0;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  const gallery = towerMesh(new CylinderGeometry(0.95, 0.85, 0.22, 8).translate(0, 0.11, 0), 0x7a5634);
  const poles = towerMesh(new CylinderGeometry(0.03, 0.035, 1.3, 5).translate(0, 0.65, 0), 0x4a3626);
  const pennants = towerMesh(new BoxGeometry(0.02, 0.32, 0.62).translate(0, 1.1, 0.31), 0xd8b23a);
  const mounts = towerMesh(new BoxGeometry(0.62, 0.22, 0.7).translate(0, 0.11, 0), 0x3b3632);
  const guns = towerMesh(new CylinderGeometry(0.1, 0.15, 1.05, 10).rotateX(Math.PI / 2).translate(0, 0.32, 0.35), 0x26292d);
  const bands = towerMesh(new CylinderGeometry(1, 1, 0.07, 12, 1, true), 0xe8c25c);
  const towerParts = [gallery, poles, pennants, mounts, guns, bands];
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

  const colors = TEAM_COLORS.map((hex) => new Color(hex));
  const scaffold = new Color(0xc8b48a);
  const ash = new Color(0x3a3530);
  // Buildings remembered under fog fade toward this cool grey.
  const memory = new Color(0x6f7782);
  const bars = createHealthBars(parent, MAX_PER_KIND);
  const tmp = new Color();
  for (const m of [...bodies, ...teams]) m?.setColorAt(0, colors[0]!);
  const used = new Int32Array(bodies.length);
  const inv = 1 / FX_ONE;

  const write = (arr: Float32Array, slot: number, sx: number, sy: number, sz: number, x: number, y: number, z: number): void => {
    const o = slot * 16;
    arr.fill(0, o, o + 16);
    arr[o] = sx; arr[o + 5] = sy; arr[o + 10] = sz;
    arr[o + 12] = x; arr[o + 13] = y; arr[o + 14] = z; arr[o + 15] = 1;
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
   * The visible defences around a footprint of half-edge `half`, by watch tier,
   * in the owner's age material. A Guardhouse keeps its door side (+z) open.
   */
  const addProps = (x: number, y: number, z: number, half: number, tier: number, age: number, door: boolean): void => {
    const r = half + 0.55;
    const col = propColors[Math.min(age, propColors.length - 1)]!;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const alongX = dz !== 0;
      const front = door && dz === 1;
      if (!front && barricadeCount < MAX_PROPS) prop(barricades, barricadeCount++, col, alongX ? 1.0 : 0.28, 0.38, alongX ? 0.28 : 1.0, x + dx * r, y, z + dz * r);
      if (tier < 2) continue;
      for (const side of [-1, 1]) {
        if (wallCount >= MAX_PROPS) break;
        const off = side * (front ? half * 0.85 : half * 0.75);
        const len = front ? half * 0.45 : half * 0.7;
        prop(walls, wallCount++, col, alongX ? len : 0.24, 0.55, alongX ? 0.24 : len, x + dx * r + (alongX ? off : 0), y, z + dz * r + (alongX ? 0 : off));
      }
    }
    if (tier < 3) return;
    for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      if (postCount < MAX_PROPS) prop(posts, postCount++, col, 1, 1, 1, x + dx * r, y, z + dz * r);
    }
  };

  return {
    setHover(handle, tone) {
      hovered = handle;
      hoverTint.value.setHex(HOVER_COLORS[tone]);
    },
    update(cur, count, selected, time) {
      let hoverShown = false;
      used.fill(0);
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
      for (const m of towerParts) m.count = 0;
      bars.begin();
      for (let i = 0; i < count; i++) {
        const o = i * ENT_STRIDE;
        const h = cur[o + ENT_HANDLE]!;
        if (h === 0) continue;
        const meta = cur[o + ENT_META]!;
        const flags = meta >>> META_FLAG_SHIFT;
        if ((flags & META_FLAG_BUILDING) === 0) continue;
        const kind = metaKind(meta);
        const k = BUILDING_KINDS[kind];
        const look = lookOf[kind]?.[Math.min(extraAge(cur[o + ENT_EXTRA]!), LOOK_AGES - 1)];
        const mesh = look === undefined ? undefined : bodies[look];
        if (!k || !mesh || look === undefined || used[look]! >= MAX_PER_KIND) continue;
        const x = cur[o + ENT_X]! * inv;
        const z = cur[o + ENT_Y]! * inv;
        // Level the ground first (slopes would bury a field), then sit on the lowest corner so nothing floats.
        const half = k.size / 2;
        level(x, z, half);
        const y =Math.min(hf.sample(x - half, z - half), hf.sample(x + half, z - half), hf.sample(x - half, z + half), hf.sample(x + half, z + half), hf.sample(x, z));
        const constructing = (flags & META_FLAG_CONSTRUCTING) !== 0;
        const hp = extraHpMilli(cur[o + ENT_EXTRA]!);
        // Out of sight, as last seen (decision 0047): faded stone, the owner's colour kept strong so the city stands out.
        const remembered = extraRemembered(cur[o + ENT_EXTRA]!);
        // A fallen city centre (zero hit points, waiting for capture) sinks and darkens.
        const fallen = !constructing && hp === 0;
        const model = lookModels[look];
        const squash = constructing ? CONSTRUCTING_SCALE : fallen ? FALLEN_SCALE : 1;
        const height = (model?.height ?? HEIGHT[k.id] ?? DEFAULT_HEIGHT) * squash;
        const slot = used[look]!++;
        write(mesh.instanceMatrix.array as Float32Array, slot, 1, model ? squash : height, 1, x, y, z);
        const team = colors[metaOwner(meta) % colors.length]!;
        const paint = (m: InstancedMesh, base: Color): void => {
          if (constructing) tmp.copy(base).lerp(scaffold, 0.6);
          else if (fallen) tmp.copy(base).lerp(ash, 0.7);
          else tmp.copy(base);
          if (remembered) tmp.lerp(memory, base === white ? 0.45 : 0.15);
          const ca = m.instanceColor!.array as Float32Array;
          ca[slot * 3] = tmp.r;
          ca[slot * 3 + 1] = tmp.g;
          ca[slot * 3 + 2] = tmp.b;
        };
        paint(mesh, model ? white : team);
        const teamMesh = teams[look];
        if (teamMesh) {
          (teamMesh.instanceMatrix.array as Float32Array).set((mesh.instanceMatrix.array as Float32Array).subarray(slot * 16, slot * 16 + 16), slot * 16);
          paint(teamMesh, team);
        }
        const capitalCity = (flags & META_FLAG_CAPITAL) !== 0;
        // Plain boxes get a roof; on models, a small golden cap marks the capital.
        if (k.category === 'city' && !constructing && roofCount < MAX_PER_KIND && (!model || capitalCity)) {
          const s = model ? 0.28 : (k.size - 0.3) / 2.7;
          write(roofs.instanceMatrix.array as Float32Array, roofCount++, s, model ? 0.5 : capitalCity ? 1.35 : 1, s, x, y + height, z);
        }
        const extra = cur[o + ENT_EXTRA]!;
        const pathId = BUILDING_UPGRADES[k.id]?.[extraPath(extra)]?.id;
        if (pathId && !constructing) {
          const top = y + height;
          const r = k.size / 2 - 0.2;
          const level = extraLevel(extra);
          // Engaged: the gun turns to its target; otherwise it faces south.
          const yaw = extraEngaged(extra) ? Math.PI / 2 - metaFacing(meta) : 0;
          if (pathId === 'bombard') {
            writeYaw(mounts.instanceMatrix.array as Float32Array, mounts.count++, yaw, 1, x, top - 0.02, z);
            writeYaw(guns.instanceMatrix.array as Float32Array, guns.count++, yaw, 1 + level * 0.08, x, top - 0.02, z);
          } else {
            writeYaw(gallery.instanceMatrix.array as Float32Array, gallery.count++, 0, r, x, top - 0.12, z);
            writeYaw(poles.instanceMatrix.array as Float32Array, poles.count++, 0, 1, x + r * 0.6, top, z + r * 0.6);
            writeYaw(pennants.instanceMatrix.array as Float32Array, pennants.count++, Math.sin(time * 1.7 + h) * 0.35 - 0.6, 1, x + r * 0.6, top, z + r * 0.6);
          }
          for (let i = 0; i < level && bands.count < MAX_PER_KIND; i++) {
            write(bands.instanceMatrix.array as Float32Array, bands.count++, r + 0.05, 1, r + 0.05, x, y + height * (0.25 + i * 0.14), z);
          }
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
          part.count = used[k]!;
          part.instanceMatrix.needsUpdate = true;
          part.instanceColor!.needsUpdate = true;
        }
      });
      roofs.count = roofCount;
      roofs.instanceMatrix.needsUpdate = true;
      for (const [m, n] of [[barricades, barricadeCount], [walls, wallCount], [posts, postCount]] as const) {
        m.count = n;
        m.instanceMatrix.needsUpdate = true;
        m.instanceColor!.needsUpdate = true;
      }
      ring.instanceMatrix.needsUpdate = true;
      for (const m of towerParts) m.instanceMatrix.needsUpdate = true;
      hoverPlate.visible = hoverShown;
      hoverRing.visible = hoverShown;
      bars.commit();
      return drawn;
    },
  };
}
