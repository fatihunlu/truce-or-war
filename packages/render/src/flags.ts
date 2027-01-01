/**
 * City flags: every finished city centre flies its owner's nation flag on a
 * pole beside the building, tall at a capital and smaller at other cities.
 * The cloth is a textured plane that ripples. Cosmetic only; the flag follows
 * the current owner, so a conquered city flies the conqueror's colours; a
 * city-state flies its own while it is free (decision 0093). The
 * Hall of Heroes flies it too, at the back of its court (decision 0076).
 */
import { BUILDING_KINDS, FLAG_HEIGHT, FLAG_WIDTH, HERO_HALL_KIND, NATIONS, peopleCityState, starPoints, type FlagLayer } from '@truce-or-war/content';
import {
  ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, ENT_Y, FX_ONE, META_FLAG_BUILDING, META_FLAG_CAPITAL, META_FLAG_CONSTRUCTING, META_FLAG_SHIFT, metaKind, metaOwner,
} from '@truce-or-war/protocol';
import {
  CanvasTexture, CylinderGeometry, DoubleSide, Group, Mesh, MeshLambertNodeMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace,
} from 'three/webgpu';
import type { Heightfield } from './terrain.js';

const MAX_FLAGS = 64;
/** Size of a flag at a city that is not a capital, against a capital's. */
const TOWN_SCALE = 0.6;
const HALL_SCALE = 0.85;
const POLE_HEIGHT = 3.4;
const CLOTH_W = 1.2;
const CLOTH_H = 0.8;
const CLOTH_SEGMENTS = 10;
/** The pole stands this far from the building's centre, toward the south-east corner. */
const OFFSET = 0.42;
const TEXTURE_SCALE = 2;

export interface CapitalFlags {
  /** The people of each side: its nation, or a city-state after them (content cityStatePeople). */
  setNations(nations: readonly number[]): void;
  update(cur: Int32Array, count: number, time: number): void;
}

/** Paints a nation's flag layers onto a 2D canvas. */
export function paintFlag(ctx: CanvasRenderingContext2D, layers: readonly FlagLayer[], scale: number): void {
  ctx.save();
  ctx.scale(scale, scale);
  for (const l of layers) {
    ctx.fillStyle = l.kind === 'hstripes' || l.kind === 'vstripes' ? '#000' : l.color;
    switch (l.kind) {
      case 'field':
        ctx.fillRect(0, 0, FLAG_WIDTH, FLAG_HEIGHT);
        break;
      case 'hstripes': {
        const h = FLAG_HEIGHT / l.colors.length;
        l.colors.forEach((c, i) => {
          ctx.fillStyle = c;
          ctx.fillRect(0, i * h, FLAG_WIDTH, h + 0.5);
        });
        break;
      }
      case 'vstripes': {
        const w = FLAG_WIDTH / l.colors.length;
        l.colors.forEach((c, i) => {
          ctx.fillStyle = c;
          ctx.fillRect(i * w, 0, w + 0.5, FLAG_HEIGHT);
        });
        break;
      }
      case 'rect':
        ctx.fillRect(l.x, l.y, l.w, l.h);
        break;
      case 'disc':
        ctx.beginPath();
        ctx.arc(l.cx, l.cy, l.r, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'star': {
        const pts = starPoints(l.cx, l.cy, l.r, l.turn);
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.closePath();
        ctx.fill();
        break;
      }
    }
  }
  ctx.restore();
}

function flagTexture(nation: number): CanvasTexture | null {
  const n = NATIONS[nation] ?? peopleCityState(nation);
  const canvas = document.createElement('canvas');
  canvas.width = FLAG_WIDTH * TEXTURE_SCALE;
  canvas.height = FLAG_HEIGHT * TEXTURE_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  paintFlag(ctx, n?.flag ?? [{ kind: 'field', color: '#8a8f98' }], TEXTURE_SCALE);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

interface FlagObject {
  readonly group: Group;
  readonly cloth: Mesh;
  nation: number;
  /** Per-flag phase so flags do not ripple in step. */
  phase: number;
}

export function createCapitalFlags(parent: Group, hf: Heightfield): CapitalFlags {
  const textures = new Map<number, CanvasTexture | null>();
  const texture = (nation: number): CanvasTexture | null => {
    if (!textures.has(nation)) textures.set(nation, flagTexture(nation));
    return textures.get(nation) ?? null;
  };
  const poleGeo = new CylinderGeometry(0.035, 0.05, POLE_HEIGHT, 7).translate(0, POLE_HEIGHT / 2, 0);
  const poleMat = new MeshLambertNodeMaterial({ color: 0x5a4330, flatShading: true });
  const finialGeo = new SphereGeometry(0.09, 8, 6).translate(0, POLE_HEIGHT + 0.06, 0);
  const finialMat = new MeshLambertNodeMaterial({ color: 0xe8b94a });
  const clothGeo = new PlaneGeometry(CLOTH_W, CLOTH_H, CLOTH_SEGMENTS, 1).translate(CLOTH_W / 2, POLE_HEIGHT - CLOTH_H / 2 - 0.08, 0);
  const base = clothGeo.attributes.position!.array as Float32Array;

  const pool: FlagObject[] = [];
  const obtain = (i: number): FlagObject => {
    let f = pool[i];
    if (!f) {
      const group = new Group();
      group.add(new Mesh(poleGeo, poleMat));
      group.add(new Mesh(finialGeo, finialMat));
      const cloth = new Mesh(clothGeo.clone(), new MeshLambertNodeMaterial({ side: DoubleSide }));
      group.add(cloth);
      parent.add(group);
      f = { group, cloth, nation: -1, phase: i * 1.7 };
      pool[i] = f;
    }
    return f;
  };

  let nations: readonly number[] = [];
  const inv = 1 / FX_ONE;

  return {
    setNations(n) {
      nations = n;
    },
    update(cur, count, time) {
      let used = 0;
      for (let i = 0; i < count && used < MAX_FLAGS; i++) {
        const o = i * ENT_STRIDE;
        if (cur[o + ENT_HANDLE] === 0) continue;
        const meta = cur[o + ENT_META]!;
        const flags = meta >>> META_FLAG_SHIFT;
        if ((flags & META_FLAG_BUILDING) === 0 || (flags & META_FLAG_CONSTRUCTING) !== 0) continue;
        const k = BUILDING_KINDS[metaKind(meta)];
        const hall = metaKind(meta) === HERO_HALL_KIND;
        if (!k || (k.category !== 'city' && !hall)) continue;
        const nation = nations[metaOwner(meta)] ?? 0;
        const f = obtain(used++);
        const half = k.size / 2;
        const x = cur[o + ENT_X]! * inv + half - (hall ? 0.2 : OFFSET);
        const z = cur[o + ENT_Y]! * inv + (hall ? 0.2 - half : half - OFFSET);
        f.group.position.set(x, hf.sample(x, z), z);
        f.group.scale.setScalar(hall ? HALL_SCALE : (flags & META_FLAG_CAPITAL) !== 0 ? 1 : TOWN_SCALE);
        f.group.visible = true;
        if (f.nation !== nation) {
          f.nation = nation;
          const mat = f.cloth.material as MeshLambertNodeMaterial;
          mat.map = texture(nation);
          mat.needsUpdate = true;
        }
        // Cloth ripple: a travelling wave that grows toward the free edge.
        const pos = f.cloth.geometry.attributes.position!;
        const arr = pos.array as Float32Array;
        const tw = time * 3.2 + f.phase;
        for (let v = 0; v < arr.length; v += 3) {
          const along = base[v]! / CLOTH_W;
          arr[v + 2] = Math.sin(tw - along * 5.5) * 0.09 * along;
        }
        pos.needsUpdate = true;
        f.cloth.geometry.computeVertexNormals();
        // The whole flag swings slightly, as if in a light wind from the west.
        f.group.rotation.y = -0.6 + Math.sin(tw * 0.35) * 0.15;
      }
      for (let i = used; i < pool.length; i++) pool[i]!.group.visible = false;
    },
  };
}
