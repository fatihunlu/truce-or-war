/**
 * Instanced low-poly entities: one InstancedMesh per kind, team colour per instance.
 * Positions are interpolated between the last two simulation snapshots.
 */
import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, IcosahedronGeometry, InstancedMesh, MeshLambertNodeMaterial, OctahedronGeometry, type BufferGeometry, type Group } from 'three/webgpu';
import { FX_ONE, SNAPSHOT_STRIDE } from '@truce-or-war/protocol';
import { TEAM_COLORS } from './palette.js';
import type { Heightfield } from './terrain.js';

/** Geometry per content kind index (order matches BENCH_KINDS). Base sits at y = 0. */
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
  /** Updates instance matrices. `alpha` in [0, 1] blends prev to cur. */
  update(prev: Int32Array, cur: Int32Array, alpha: number): void;
}

export function createUnits(parent: Group, kinds: Uint8Array, teams: Uint8Array, hf: Heightfield): Units {
  const geometries = kindGeometries();
  const count = kinds.length;
  const perKind = new Array<number>(geometries.length).fill(0);
  const slot = new Uint32Array(count);
  for (let i = 0; i < count; i++) slot[i] = perKind[kinds[i]!]!++;

  const material = new MeshLambertNodeMaterial({ flatShading: true });
  const meshes = geometries.map((g, k) => {
    const m = new InstancedMesh(g, material, Math.max(1, perKind[k]!));
    m.count = perKind[k]!;
    m.frustumCulled = false; // Instances move; a static bounding sphere would cull wrongly.
    parent.add(m);
    return m;
  });

  const c = new Color();
  for (let i = 0; i < count; i++) {
    c.setHex(TEAM_COLORS[teams[i]! % TEAM_COLORS.length]!);
    meshes[kinds[i]!]!.setColorAt(slot[i]!, c);
  }
  for (const m of meshes) if (m.instanceColor) m.instanceColor.needsUpdate = true;

  const heading = new Float32Array(count);
  const inv = 1 / FX_ONE;

  return {
    update(prev, cur, alpha) {
      for (let i = 0; i < count; i++) {
        const px = prev[i * SNAPSHOT_STRIDE]!;
        const pz = prev[i * SNAPSHOT_STRIDE + 1]!;
        const cx = cur[i * SNAPSHOT_STRIDE]!;
        const cz = cur[i * SNAPSHOT_STRIDE + 1]!;
        const x = (px + (cx - px) * alpha) * inv;
        const z = (pz + (cz - pz) * alpha) * inv;
        if (cx !== px || cz !== pz) heading[i] = Math.atan2(cx - px, cz - pz);
        const s = Math.sin(heading[i]!);
        const co = Math.cos(heading[i]!);
        const mesh = meshes[kinds[i]!]!;
        const e = mesh.instanceMatrix.array as Float32Array;
        const o = slot[i]! * 16;
        e[o] = co; e[o + 1] = 0; e[o + 2] = -s; e[o + 3] = 0;
        e[o + 4] = 0; e[o + 5] = 1; e[o + 6] = 0; e[o + 7] = 0;
        e[o + 8] = s; e[o + 9] = 0; e[o + 10] = co; e[o + 11] = 0;
        e[o + 12] = x; e[o + 13] = hf.sample(x, z); e[o + 14] = z; e[o + 15] = 1;
      }
      for (const m of meshes) m.instanceMatrix.needsUpdate = true;
    },
  };
}
