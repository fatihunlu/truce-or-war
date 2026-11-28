/**
 * Instanced low-poly buildings: one body mesh per building kind (scaled to
 * its footprint), a roof on city centres, team colour per instance and a
 * squat scaffold look while under construction. Rebuilt every frame from
 * the render snapshot.
 */
import { BUILDING_KINDS, POLICE } from '@truce-or-war/content';
import {
  ENT_EXTRA, ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, ENT_Y, extraHpMilli, extraPoliceActive, extraPoliceTier, FX_ONE, META_FLAG_BUILDING, META_FLAG_CAPITAL, META_FLAG_CONSTRUCTING, META_FLAG_SHIFT,
  metaKind, metaOwner,
} from '@truce-or-war/protocol';
import { BoxGeometry, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, InstancedMesh, Mesh, MeshBasicNodeMaterial, MeshLambertNodeMaterial, RingGeometry, type Group } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { createHealthBars } from './healthbars.js';
import { TEAM_COLORS } from './palette.js';
import type { Model, Models } from './models.js';
import type { Heightfield } from './terrain.js';
import { UNIT_SCALE } from './units.js';

/** Body height in tiles per building kind id; everything else uses DEFAULT_HEIGHT. */
const HEIGHT: Readonly<Record<string, number>> = {
  city_center: 1.6, farm: 0.25, woodcutter_camp: 0.9, mine: 0.8, university: 1.8, market: 1.2, fort: 2.0, culture_center: 1.5, police_station: 1.1,
};
const DEFAULT_HEIGHT = 1;
const CONSTRUCTING_SCALE = 0.35;
const MAX_PER_KIND = 512;
const MAX_PROPS = 2048;
const MAX_PATROLS = 1024;
const TAU = Math.PI * 2;
/** Patrol beats: rings this far from the city centre (tiles), and walking pace (tiles per second). */
const PATROL_MIN = 5;
const PATROL_STEP = 2.5;
const PATROL_SPEED = 1.1;
const MAX_LISTED = 1024;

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

export function createBuildings(parent: Group, hf: Heightfield, models: Models | null, level: LevelGround = () => {}): Buildings {
  const material = new MeshLambertNodeMaterial({ flatShading: true });
  const modelMaterial = new MeshLambertNodeMaterial({ flatShading: true, vertexColors: true });
  const addMesh = (geo: BufferGeometry, mat: MeshLambertNodeMaterial, capacity = MAX_PER_KIND): InstancedMesh => {
    const m = new InstancedMesh(geo, mat, capacity);
    m.count = 0;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  const kindModels: (Model | undefined)[] = BUILDING_KINDS.map((k) => models?.get(`building:${k.id}`));
  // Slightly inset from the footprint so neighbours read as separate buildings.
  const bodies = BUILDING_KINDS.map((k, i) => {
    const model = kindModels[i];
    return model ? addMesh(model.body, modelMaterial) : addMesh(new BoxGeometry(k.size - 0.3, 1, k.size - 0.3).translate(0, 0.5, 0), material);
  });
  const teams = kindModels.map((model) => (model?.team ? addMesh(model.team, modelMaterial) : null));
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

  // Modular police props: tier 1 barricades, tier 2 adds walls, tier 3 adds watch posts.
  const propMat = new MeshLambertNodeMaterial({ color: 0x9a9488, flatShading: true });
  const makeProps = (geo: BoxGeometry | CylinderGeometry): InstancedMesh => {
    const m = new InstancedMesh(geo, propMat, MAX_PROPS);
    m.count = 0;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  const barricades = makeProps(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
  const walls = makeProps(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
  const posts = makeProps(new CylinderGeometry(0.2, 0.26, 1.7, 6).translate(0, 0.85, 0));
  // Cosmetic patrols: no gameplay state; they walk around the station on the frame clock.
  const officer = models?.get('unit:officer');
  const patrols = officer ? addMesh(officer.body, modelMaterial, MAX_PATROLS) : addMesh(new CylinderGeometry(0.16, 0.2, 0.78, 6).translate(0, 0.39, 0), material, MAX_PATROLS);
  const patrolTeam = officer?.team ? addMesh(officer.team, modelMaterial, MAX_PATROLS) : null;
  const patrolTint = officer ? patrolTeam : patrols;

  const colors = TEAM_COLORS.map((hex) => new Color(hex));
  patrolTint?.setColorAt(0, colors[0]!);
  const scaffold = new Color(0xc8b48a);
  const ash = new Color(0x3a3530);
  const bars = createHealthBars(parent, MAX_PER_KIND);
  const tmp = new Color();
  const white = new Color(0xffffff);
  for (const m of [...bodies, ...teams]) m?.setColorAt(0, colors[0]!);
  const used = new Int32Array(bodies.length);
  const inv = 1 / FX_ONE;

  const write = (arr: Float32Array, slot: number, sx: number, sy: number, sz: number, x: number, y: number, z: number): void => {
    const o = slot * 16;
    arr.fill(0, o, o + 16);
    arr[o] = sx; arr[o + 5] = sy; arr[o + 10] = sz;
    arr[o + 12] = x; arr[o + 13] = y; arr[o + 14] = z; arr[o + 15] = 1;
  };

  /** A patrolling officer, turned to `heading` and drawn at the units' size. */
  const writeTurned = (arr: Float32Array, slot: number, heading: number, x: number, y: number, z: number): void => {
    const o = slot * 16;
    const s = Math.sin(heading) * UNIT_SCALE;
    const c = Math.cos(heading) * UNIT_SCALE;
    arr.fill(0, o, o + 16);
    arr[o] = c; arr[o + 2] = -s;
    arr[o + 5] = UNIT_SCALE;
    arr[o + 8] = s; arr[o + 10] = c;
    arr[o + 12] = x; arr[o + 13] = y; arr[o + 14] = z; arr[o + 15] = 1;
  };

  let barricadeCount = 0;
  let wallCount = 0;
  let postCount = 0;
  let patrolCount = 0;
  const patrolPos = { x: 0, z: 0 };
  // Rebuilt every frame: building footprints (x, z, half-edge), city centres and stations seen this frame.
  const footprints = new Float32Array(MAX_LISTED * 3);
  let footprintCount = 0;
  const cities: { x: number; z: number; owner: number }[] = [];
  const stations: { x: number; z: number; owner: number; tier: number; handle: number }[] = [];

  /** The visible upgrades around a footprint of half-edge `half`, by police tier. */
  const addProps = (x: number, y: number, z: number, half: number, tier: number): void => {
    const r = half + 0.55;
    const ba = barricades.instanceMatrix.array as Float32Array;
    const wa = walls.instanceMatrix.array as Float32Array;
    const pa = posts.instanceMatrix.array as Float32Array;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const alongX = dz !== 0;
      if (barricadeCount < MAX_PROPS) write(ba, barricadeCount++, alongX ? 1.0 : 0.3, 0.4, alongX ? 0.3 : 1.0, x + dx * r, y, z + dz * r);
      if (tier < 2) continue;
      for (const side of [-1, 1]) {
        if (wallCount >= MAX_PROPS) break;
        const off = side * (half * 0.75);
        write(wa, wallCount++, alongX ? half * 0.7 : 0.26, 0.75, alongX ? 0.26 : half * 0.7, x + dx * r + (alongX ? off : 0), y, z + dz * r + (alongX ? 0 : off));
      }
    }
    if (tier < 3) return;
    for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      if (postCount < MAX_PROPS) write(pa, postCount++, 1, 1, 1, x + dx * r, y, z + dz * r);
    }
  };

  /** Moves a point out of any building footprint it stands on. */
  const clearOfBuildings = (p: { x: number; z: number }): void => {
    for (let b = 0; b < footprintCount; b++) {
      const fx = footprints[b * 3]!;
      const fz = footprints[b * 3 + 1]!;
      const r = footprints[b * 3 + 2]! + 0.35;
      const dx = p.x - fx;
      const dz = p.z - fz;
      if (Math.abs(dx) >= r || Math.abs(dz) >= r) continue;
      if (Math.abs(dx) > Math.abs(dz)) p.x = fx + Math.sign(dx || 1) * r;
      else p.z = fz + Math.sign(dz || 1) * r;
    }
  };

  /** Each officer walks its own winding beat through the city, at walking pace. */
  const addPatrol = (cx: number, cz: number, tier: number, handle: number, team: Color, time: number): void => {
    const n = POLICE.tiers[tier - 1]?.officers ?? 0;
    const ma = patrols.instanceMatrix.array as Float32Array;
    const mt = patrolTeam?.instanceMatrix.array as Float32Array | undefined;
    const ca = patrolTint?.instanceColor!.array as Float32Array | undefined;
    for (let i = 0; i < n && patrolCount < MAX_PATROLS; i++) {
      const beat = PATROL_MIN + (i % 3) * PATROL_STEP;
      const dir = i % 2 === 0 ? 1 : -1;
      const a = (dir * time * PATROL_SPEED) / beat + (i / n) * TAU + (handle % 17);
      const r = beat + 1.6 * Math.sin(a * 3 + i * 1.7);
      patrolPos.x = cx + Math.cos(a) * r;
      patrolPos.z = cz + Math.sin(a) * r;
      clearOfBuildings(patrolPos);
      const px = patrolPos.x;
      const pz = patrolPos.z;
      // Facing along the walk: the model looks toward +z.
      const heading = a + (dir > 0 ? 0 : Math.PI);
      writeTurned(ma, patrolCount, heading, px, hf.sample(px, pz) + 0.04 * Math.abs(Math.sin(time * 6 + i)), pz);
      if (mt) mt.set(ma.subarray(patrolCount * 16, patrolCount * 16 + 16), patrolCount * 16);
      if (ca) {
        ca[patrolCount * 3] = team.r;
        ca[patrolCount * 3 + 1] = team.g;
        ca[patrolCount * 3 + 2] = team.b;
      }
      patrolCount++;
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
      patrolCount = 0;
      footprintCount = 0;
      cities.length = 0;
      stations.length = 0;
      let roofCount = 0;
      let drawn = 0;
      ring.count = 0;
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
        const mesh = bodies[kind];
        if (!k || !mesh || used[kind]! >= MAX_PER_KIND) continue;
        const x = cur[o + ENT_X]! * inv;
        const z = cur[o + ENT_Y]! * inv;
        // Level the ground first (slopes would bury a field), then sit on the lowest corner so nothing floats.
        const half = k.size / 2;
        level(x, z, half);
        const y =Math.min(hf.sample(x - half, z - half), hf.sample(x + half, z - half), hf.sample(x - half, z + half), hf.sample(x + half, z + half), hf.sample(x, z));
        const constructing = (flags & META_FLAG_CONSTRUCTING) !== 0;
        const hp = extraHpMilli(cur[o + ENT_EXTRA]!);
        // A fallen city centre (zero hit points, waiting for capture) sinks and darkens.
        const fallen = !constructing && hp === 0;
        const model = kindModels[kind];
        const squash = constructing ? CONSTRUCTING_SCALE : fallen ? FALLEN_SCALE : 1;
        const height = (model?.height ?? HEIGHT[k.id] ?? DEFAULT_HEIGHT) * squash;
        const slot = used[kind]!++;
        write(mesh.instanceMatrix.array as Float32Array, slot, 1, model ? squash : height, 1, x, y, z);
        const team = colors[metaOwner(meta) % colors.length]!;
        const paint = (m: InstancedMesh, base: Color): void => {
          if (constructing) tmp.copy(base).lerp(scaffold, 0.6);
          else if (fallen) tmp.copy(base).lerp(ash, 0.7);
          else tmp.copy(base);
          const ca = m.instanceColor!.array as Float32Array;
          ca[slot * 3] = tmp.r;
          ca[slot * 3 + 1] = tmp.g;
          ca[slot * 3 + 2] = tmp.b;
        };
        paint(mesh, model ? white : team);
        const teamMesh = teams[kind];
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
        const tier = extraPoliceTier(extra);
        if (tier > 0 && !constructing) {
          addProps(x, y, z, half, tier);
          if (k.id === 'police_station' && !extraPoliceActive(extra)) stations.push({ x, z, owner: metaOwner(meta), tier, handle: h });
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
        if (!constructing && (hp < 1000 || h === selected)) bars.add(x, y + height + (k.category === 'city' ? 1.6 : 0.5), z, Math.min(2.4, k.size * 0.8), hp);
        drawn++;
      }
      // Patrols centre on the station's city: the nearest own city centre.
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
        addPatrol(cx, cz, st.tier, st.handle, colors[st.owner % colors.length]!, time);
      }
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
      barricades.count = barricadeCount;
      barricades.instanceMatrix.needsUpdate = true;
      walls.count = wallCount;
      walls.instanceMatrix.needsUpdate = true;
      posts.count = postCount;
      posts.instanceMatrix.needsUpdate = true;
      for (const p of [patrols, patrolTeam]) {
        if (!p) continue;
        p.count = patrolCount;
        p.instanceMatrix.needsUpdate = true;
      }
      if (patrolTint) patrolTint.instanceColor!.needsUpdate = true;
      ring.instanceMatrix.needsUpdate = true;
      hoverPlate.visible = hoverShown;
      hoverRing.visible = hoverShown;
      bars.commit();
      return drawn;
    },
  };
}
