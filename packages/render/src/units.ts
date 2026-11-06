/**
 * Instanced low-poly entities: one InstancedMesh per kind, team colour per
 * instance. Instances are rebuilt every frame from the render snapshot;
 * slot i is interpolated between snapshots while its handle is unchanged.
 */
import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, IcosahedronGeometry, InstancedMesh, MeshLambertNodeMaterial,
  OctahedronGeometry, RingGeometry, type BufferGeometry, type Group,
} from 'three/webgpu';
import { ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, ENT_Y, FX_ONE, META_FLAG_BUILDING, META_FLAG_SHIFT, metaKind, metaOwner } from '@truce-or-war/protocol';
import { TEAM_COLORS } from './palette.js';
import type { Heightfield } from './terrain.js';

/** Geometry per content kind index (order matches UNIT_KINDS). Base sits at y = 0. */
function kindGeometries(): BufferGeometry[] {
  return [
    new CylinderGeometry(0.22, 0.28, 0.8, 6).translate(0, 0.4, 0),
    new ConeGeometry(0.34, 1.1, 5).translate(0, 0.55, 0),
    new OctahedronGeometry(0.42).translate(0, 0.45, 0),
    new BoxGeometry(0.5, 0.6, 1.1).translate(0, 0.3, 0),
    new IcosahedronGeometry(0.32, 0).translate(0, 0.32, 0),
  ];
}

export interface Units {
  /** Rebuilds instances; returns the number drawn. `alpha` in [0, 1] blends prev to cur. */
  update(prev: Int32Array, prevCount: number, cur: Int32Array, curCount: number, alpha: number, selected: ReadonlySet<number>): number;
}

export function createUnits(parent: Group, capacity: number, hf: Heightfield): Units {
  const material = new MeshLambertNodeMaterial({ flatShading: true });
  const meshes = kindGeometries().map((g) => {
    const m = new InstancedMesh(g, material, capacity);
    m.count = 0;
    m.frustumCulled = false; // Instances move; a static bounding sphere would cull wrongly.
    parent.add(m);
    return m;
  });
  const colors = TEAM_COLORS.map((hex) => new Color(hex));
  // Ensure instanceColor exists before writing raw arrays.
  for (const m of meshes) m.setColorAt(0, colors[0]!);

  // Selection rings, flat on the ground under selected units.
  const ringMat = new MeshLambertNodeMaterial({ color: 0xf4f1d0, emissive: 0x403c20 });
  const rings = new InstancedMesh(new RingGeometry(0.42, 0.55, 20).rotateX(-Math.PI / 2), ringMat, capacity);
  rings.count = 0;
  rings.frustumCulled = false;
  parent.add(rings);

  const heading = new Float32Array(capacity);
  const lastHandle = new Int32Array(capacity);
  const used = new Int32Array(meshes.length);
  const inv = 1 / FX_ONE;

  return {
    update(prev, prevCount, cur, curCount, alpha, selected) {
      used.fill(0);
      let drawn = 0;
      let ringCount = 0;
      const re = rings.instanceMatrix.array as Float32Array;
      for (let i = 0; i < curCount; i++) {
        const o = i * ENT_STRIDE;
        const h = cur[o + ENT_HANDLE]!;
        if (h === 0) continue;
        const meta = cur[o + ENT_META]!;
        if (((meta >>> META_FLAG_SHIFT) & META_FLAG_BUILDING) !== 0) continue; // drawn by buildings.ts
        const k = metaKind(meta);
        const mesh = meshes[k];
        if (!mesh) continue;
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
        }
        const x = (px + (cx - px) * alpha) * inv;
        const z = (pz + (cz - pz) * alpha) * inv;
        if (cx !== px || cz !== pz) heading[i] = Math.atan2(cx - px, cz - pz);
        const s = Math.sin(heading[i]!);
        const co = Math.cos(heading[i]!);
        const slot = used[k]!++;
        const e = mesh.instanceMatrix.array as Float32Array;
        const m = slot * 16;
        e[m] = co; e[m + 1] = 0; e[m + 2] = -s; e[m + 3] = 0;
        e[m + 4] = 0; e[m + 5] = 1; e[m + 6] = 0; e[m + 7] = 0;
        e[m + 8] = s; e[m + 9] = 0; e[m + 10] = co; e[m + 11] = 0;
        const y = hf.sample(x, z);
        e[m + 12] = x; e[m + 13] = y; e[m + 14] = z; e[m + 15] = 1;
        if (selected.has(h)) {
          const r = ringCount++ * 16;
          re.fill(0, r, r + 16);
          re[r] = 1; re[r + 5] = 1; re[r + 10] = 1;
          re[r + 12] = x; re[r + 13] = y + 0.06; re[r + 14] = z; re[r + 15] = 1;
        }
        const col = colors[metaOwner(meta) % colors.length]!;
        const ca = mesh.instanceColor!.array as Float32Array;
        ca[slot * 3] = col.r;
        ca[slot * 3 + 1] = col.g;
        ca[slot * 3 + 2] = col.b;
        drawn++;
      }
      meshes.forEach((m, k) => {
        m.count = used[k]!;
        m.instanceMatrix.needsUpdate = true;
        m.instanceColor!.needsUpdate = true;
      });
      rings.count = ringCount;
      rings.instanceMatrix.needsUpdate = true;
      return drawn;
    },
  };
}
