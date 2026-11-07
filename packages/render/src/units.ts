/**
 * Instanced low-poly entities: one InstancedMesh per kind, team colour per
 * instance. Instances are rebuilt every frame from the render snapshot;
 * slot i is interpolated between snapshots while its handle is unchanged.
 */
import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, IcosahedronGeometry, InstancedMesh, MeshLambertNodeMaterial,
  OctahedronGeometry, RingGeometry, type BufferGeometry, type Group,
} from 'three/webgpu';
import {
  ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, ENT_Y, FX_ONE, META_FLAG_BUILDING, META_FLAG_SHIFT, META_FLAG_WORKING, WORK_BUILD, WORK_CHOP,
  WORK_FARM, WORK_MINE, WORK_STUDY, metaFacing, metaKind, metaOwner, metaWork,
} from '@truce-or-war/protocol';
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
    // swordsman, heavy cavalry, musketeer
    new ConeGeometry(0.4, 1.0, 4).translate(0, 0.5, 0),
    new BoxGeometry(0.62, 0.8, 1.3).translate(0, 0.4, 0),
    new CylinderGeometry(0.18, 0.3, 1.05, 5).translate(0, 0.52, 0),
  ];
}

export interface Units {
  /** Rebuilds instances; returns the number drawn. `alpha` in [0, 1] blends prev to cur. */
  update(prev: Int32Array, prevCount: number, cur: Int32Array, curCount: number, alpha: number, selected: ReadonlySet<number>, time: number): number;
}

const TAU = Math.PI * 2;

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
  const pose: Pose = { tilt: 0, bob: 0, side: 0, turn: 0 };

  return {
    update(prev, prevCount, cur, curCount, alpha, selected, time) {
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
        let x = (px + (cx - px) * alpha) * inv;
        let z = (pz + (cz - pz) * alpha) * inv;
        if (cx !== px || cz !== pz) heading[i] = Math.atan2(cx - px, cz - pz);
        let tilt = 0;
        let bob = 0;
        let turn = 0;
        if (((meta >>> META_FLAG_SHIFT) & META_FLAG_WORKING) !== 0) {
          // Face the work: snapshot facing is 0 along +x; heading is measured from +z.
          heading[i] = Math.PI / 2 - metaFacing(meta);
          const p = workPose(metaWork(meta), time, (h % 97) * 0.37, pose);
          tilt = p.tilt;
          bob = p.bob;
          turn = p.turn;
          const hd = heading[i]!;
          x += Math.cos(hd) * p.side;
          z -= Math.sin(hd) * p.side;
        }
        const s = Math.sin(heading[i]! + turn);
        const co = Math.cos(heading[i]! + turn);
        const st = Math.sin(tilt);
        const ct = Math.cos(tilt);
        const slot = used[k]!++;
        const e = mesh.instanceMatrix.array as Float32Array;
        const m = slot * 16;
        // Rotation Ry(heading) * Rx(tilt), column-major: lean toward the facing direction.
        e[m] = co; e[m + 1] = 0; e[m + 2] = -s; e[m + 3] = 0;
        e[m + 4] = s * st; e[m + 5] = ct; e[m + 6] = co * st; e[m + 7] = 0;
        e[m + 8] = s * ct; e[m + 9] = -st; e[m + 10] = co * ct; e[m + 11] = 0;
        const y = hf.sample(x, z) + bob;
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
