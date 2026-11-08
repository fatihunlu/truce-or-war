/**
 * Instanced low-poly buildings: one body mesh per building kind (scaled to
 * its footprint), a roof on city centres, team colour per instance and a
 * squat scaffold look while under construction. Rebuilt every frame from
 * the render snapshot.
 */
import { BUILDING_KINDS } from '@truce-or-war/content';
import {
  ENT_EXTRA, ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, ENT_Y, extraHpMilli, FX_ONE, META_FLAG_BUILDING, META_FLAG_CAPITAL, META_FLAG_CONSTRUCTING, META_FLAG_SHIFT,
  metaKind, metaOwner,
} from '@truce-or-war/protocol';
import { BoxGeometry, Color, ConeGeometry, InstancedMesh, MeshLambertNodeMaterial, RingGeometry, type Group } from 'three/webgpu';
import { createHealthBars } from './healthbars.js';
import { TEAM_COLORS } from './palette.js';
import type { Heightfield } from './terrain.js';

/** Body height in tiles per building kind id; everything else uses DEFAULT_HEIGHT. */
const HEIGHT: Readonly<Record<string, number>> = {
  city_center: 1.6, farm: 0.25, woodcutter_camp: 0.9, mine: 0.8, university: 1.8, market: 1.2, fort: 2.0, culture_center: 1.5, police_station: 1.1,
};
const DEFAULT_HEIGHT = 1;
const CONSTRUCTING_SCALE = 0.35;
const MAX_PER_KIND = 512;

/** A fallen city centre is drawn this much lower. */
const FALLEN_SCALE = 0.45;

export interface Buildings {
  /** Returns the number of buildings drawn. */
  update(cur: Int32Array, count: number, selected: number): number;
}

export function createBuildings(parent: Group, hf: Heightfield): Buildings {
  const material = new MeshLambertNodeMaterial({ flatShading: true });
  const bodies = BUILDING_KINDS.map((k) => {
    // Slightly inset from the footprint so neighbours read as separate buildings.
    const geo = new BoxGeometry(k.size - 0.3, 1, k.size - 0.3).translate(0, 0.5, 0);
    const m = new InstancedMesh(geo, material, MAX_PER_KIND);
    m.count = 0;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  });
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

  const colors = TEAM_COLORS.map((hex) => new Color(hex));
  const scaffold = new Color(0xc8b48a);
  const ash = new Color(0x3a3530);
  const bars = createHealthBars(parent, MAX_PER_KIND);
  const tmp = new Color();
  for (const m of bodies) m.setColorAt(0, colors[0]!);
  const used = new Int32Array(bodies.length);
  const inv = 1 / FX_ONE;

  const write = (arr: Float32Array, slot: number, sx: number, sy: number, sz: number, x: number, y: number, z: number): void => {
    const o = slot * 16;
    arr.fill(0, o, o + 16);
    arr[o] = sx; arr[o + 5] = sy; arr[o + 10] = sz;
    arr[o + 12] = x; arr[o + 13] = y; arr[o + 14] = z; arr[o + 15] = 1;
  };

  return {
    update(cur, count, selected) {
      used.fill(0);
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
        // Sit on the lowest corner so the building never floats.
        const half = k.size / 2;
        const y = Math.min(hf.sample(x - half, z - half), hf.sample(x + half, z - half), hf.sample(x - half, z + half), hf.sample(x + half, z + half), hf.sample(x, z));
        const constructing = (flags & META_FLAG_CONSTRUCTING) !== 0;
        const hp = extraHpMilli(cur[o + ENT_EXTRA]!);
        // A fallen city centre (zero hit points, waiting for capture) sinks and darkens.
        const fallen = !constructing && hp === 0;
        const height = (HEIGHT[k.id] ?? DEFAULT_HEIGHT) * (constructing ? CONSTRUCTING_SCALE : fallen ? FALLEN_SCALE : 1);
        const slot = used[kind]!++;
        write(mesh.instanceMatrix.array as Float32Array, slot, 1, height, 1, x, y, z);
        const team = colors[metaOwner(meta) % colors.length]!;
        if (constructing) tmp.copy(team).lerp(scaffold, 0.6);
        else if (fallen) tmp.copy(team).lerp(ash, 0.7);
        else tmp.copy(team);
        const ca = mesh.instanceColor!.array as Float32Array;
        ca[slot * 3] = tmp.r;
        ca[slot * 3 + 1] = tmp.g;
        ca[slot * 3 + 2] = tmp.b;
        if (k.category === 'city' && !constructing && roofCount < MAX_PER_KIND) {
          const s = (k.size - 0.3) / 2.7;
          // A taller roof marks the capital.
          const capital = (flags & META_FLAG_CAPITAL) !== 0 ? 1.35 : 1;
          write(roofs.instanceMatrix.array as Float32Array, roofCount++, s, capital, s, x, y + height, z);
        }
        if (h === selected) {
          write(ring.instanceMatrix.array as Float32Array, 0, k.size + 0.6, 1, k.size + 0.6, x, y + 0.06, z);
          ring.count = 1;
        }
        if (!constructing && (hp < 1000 || h === selected)) bars.add(x, y + height + (k.category === 'city' ? 1.6 : 0.5), z, Math.min(2.4, k.size * 0.8), hp);
        drawn++;
      }
      bodies.forEach((m, k) => {
        m.count = used[k]!;
        m.instanceMatrix.needsUpdate = true;
        m.instanceColor!.needsUpdate = true;
      });
      roofs.count = roofCount;
      roofs.instanceMatrix.needsUpdate = true;
      ring.instanceMatrix.needsUpdate = true;
      bars.commit();
      return drawn;
    },
  };
}
