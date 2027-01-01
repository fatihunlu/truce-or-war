/**
 * Builds the game's models from the CC0 packs listed in ASSETS.md.
 *
 * Reads GLB files and their textures from unpacked packs, poses characters,
 * assembles each building and unit from pieces, and bakes one colour per
 * triangle. Triangles on a team-coloured surface go to a separate list that
 * the renderer tints per side. Output: assets/game/models.json and models.bin.
 *
 * Usage: pnpm --filter @truce-or-war/tools build-assets -- [--from assets/incoming/extracted]
 * While drawing, `--only <regex> --out <dir>` builds just the models whose id matches, somewhere else, and no sounds.
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync, inflateSync } from 'node:zlib';
import { packModels } from '@truce-or-war/content';
import { GALLERY_MODELS, SOUNDS, type Part, type Recipe } from './asset-recipes.js';

type Vec3 = [number, number, number];
type Mat4 = number[];

/* ---------------------------------------------------------------- PNG reader */

interface Image { width: number; height: number; rgb: Uint8Array }

function readPng(file: string): Image {
  const b = readFileSync(file);
  let width = 0, height = 0, colorType = 0, depth = 0;
  let palette: Buffer | null = null;
  const idat: Buffer[] = [];
  for (let p = 8; p < b.length;) {
    const len = b.readUInt32BE(p);
    const type = b.toString('latin1', p + 4, p + 8);
    const data = b.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      depth = data[8]!;
      colorType = data[9]!;
      if (data[12] !== 0) throw new Error(`${file}: interlaced PNG`);
    } else if (type === 'PLTE') palette = Buffer.from(data);
    else if (type === 'IDAT') idat.push(Buffer.from(data));
    p += 12 + len;
  }
  if (depth !== 8 || ![2, 3, 6].includes(colorType)) throw new Error(`${file}: unsupported PNG (depth ${depth}, type ${colorType})`);
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : 1;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const out = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]!;
    for (let i = 0; i < stride; i++) {
      const v = raw[y * (stride + 1) + 1 + i]!;
      const a = i >= channels ? out[y * stride + i - channels]! : 0;
      const up = y > 0 ? out[(y - 1) * stride + i]! : 0;
      const c = y > 0 && i >= channels ? out[(y - 1) * stride + i - channels]! : 0;
      let pred = 0;
      if (filter === 1) pred = a;
      else if (filter === 2) pred = up;
      else if (filter === 3) pred = (a + up) >> 1;
      else if (filter === 4) {
        const q = a + up - c;
        const pa = Math.abs(q - a), pb = Math.abs(q - up), pc = Math.abs(q - c);
        pred = pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
      }
      out[y * stride + i] = (v + pred) & 255;
    }
  }
  const rgb = new Uint8Array(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    if (colorType === 3) {
      const e = out[i]! * 3;
      rgb[i * 3] = palette![e]!;
      rgb[i * 3 + 1] = palette![e + 1]!;
      rgb[i * 3 + 2] = palette![e + 2]!;
    } else {
      rgb[i * 3] = out[i * channels]!;
      rgb[i * 3 + 1] = out[i * channels + 1]!;
      rgb[i * 3 + 2] = out[i * channels + 2]!;
    }
  }
  return { width, height, rgb };
}

/* --------------------------------------------------------------- matrix math */

function mul(a: Mat4, b: Mat4): Mat4 {
  const o = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] = o[c * 4 + r]! + a[k * 4 + r]! * b[c * 4 + k]!;
  return o;
}

function trs(t: readonly number[], q: readonly number[], s: readonly number[]): Mat4 {
  const [x, y, z, w] = q as [number, number, number, number];
  const [sx, sy, sz] = s as Vec3;
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    t[0]!, t[1]!, t[2]!, 1,
  ];
}

function apply(m: Mat4, v: readonly number[]): Vec3 {
  return [m[0]! * v[0]! + m[4]! * v[1]! + m[8]! * v[2]! + m[12]!, m[1]! * v[0]! + m[5]! * v[1]! + m[9]! * v[2]! + m[13]!, m[2]! * v[0]! + m[6]! * v[1]! + m[10]! * v[2]! + m[14]!];
}

/* ---------------------------------------------------------------- GLB reader */

interface Triangle {
  /** Three corners, x y z each. */
  v: number[];
  color: Vec3;
  /** Name of the joint that mostly moves this triangle, for skinned models. */
  joint: string | null;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- GLB JSON is external data checked by use. */
const COMPONENTS: Record<number, (b: Buffer, o: number) => number> = {
  5120: (b, o) => b.readInt8(o), 5121: (b, o) => b.readUInt8(o), 5122: (b, o) => b.readInt16LE(o), 5123: (b, o) => b.readUInt16LE(o),
  5125: (b, o) => b.readUInt32LE(o), 5126: (b, o) => b.readFloatLE(o),
};
const COMPONENT_SIZE: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_SIZE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function accessor(j: any, bin: Buffer, index: number): number[][] {
  const a = j.accessors[index];
  const view = j.bufferViews[a.bufferView];
  const n = TYPE_SIZE[a.type]!;
  const size = COMPONENT_SIZE[a.componentType]!;
  const stride = view.byteStride ?? n * size;
  const read = COMPONENTS[a.componentType]!;
  const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const out: number[][] = [];
  for (let i = 0; i < a.count; i++) {
    const e: number[] = [];
    for (let c = 0; c < n; c++) e.push(read(bin, start + i * stride + c * size));
    out.push(e);
  }
  return out;
}

function sample(img: Image, u: number, v: number): Vec3 {
  const x = Math.min(img.width - 1, Math.max(0, Math.floor(((u % 1) + 1) % 1 * img.width)));
  const y = Math.min(img.height - 1, Math.max(0, Math.floor(((v % 1) + 1) % 1 * img.height)));
  const i = (y * img.width + x) * 3;
  return [img.rgb[i]! / 255, img.rgb[i + 1]! / 255, img.rgb[i + 2]! / 255];
}

interface Glb {
  readonly tris: Triangle[];
  /** World position of every named node in the pose, before the part's own placement. */
  readonly joints: ReadonlyMap<string, Vec3>;
}

const cache = new Map<string, Glb>();

export function readGlb(file: string, pose: string | undefined): Glb {
  const key = `${file}|${pose ?? ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const b = readFileSync(file);
  const jsonLen = b.readUInt32LE(12);
  const j = JSON.parse(b.toString('utf8', 20, 20 + jsonLen)) as any;
  const bin = b.subarray(20 + jsonLen + 8);

  const local = (j.nodes as any[]).map((n) => ({ t: n.translation ?? [0, 0, 0], r: n.rotation ?? [0, 0, 0, 1], s: n.scale ?? [1, 1, 1] }));
  if (pose) {
    const anim = (j.animations as any[] | undefined)?.find((a) => a.name === pose);
    if (!anim) throw new Error(`${file}: no animation "${pose}"`);
    for (const ch of anim.channels as any[]) {
      const value = accessor(j, bin, anim.samplers[ch.sampler].output)[0]!;
      const slot = local[ch.target.node]!;
      if (ch.target.path === 'translation') slot.t = value;
      else if (ch.target.path === 'rotation') slot.r = value;
      else if (ch.target.path === 'scale') slot.s = value;
    }
  }
  const world: Mat4[] = new Array(j.nodes.length);
  const visit = (i: number, parent: Mat4): void => {
    const l = local[i]!;
    world[i] = mul(parent, trs(l.t, l.r, l.s));
    for (const c of (j.nodes[i].children ?? []) as number[]) visit(c, world[i]!);
  };
  const identity: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const r of j.scenes[j.scene ?? 0].nodes as number[]) visit(r, identity);

  const textures = new Map<number, Image>();
  const textureOf = (material: number): Image => {
    let t = textures.get(material);
    if (!t) {
      const pbr = j.materials[material].pbrMetallicRoughness;
      if (pbr.baseColorTexture) t = readPng(join(dirname(file), j.images[j.textures[pbr.baseColorTexture.index].source].uri));
      else {
        // A plain colour instead of a texture.
        const [r, g, b] = (pbr.baseColorFactor ?? [1, 1, 1]) as Vec3;
        t = { width: 1, height: 1, rgb: new Uint8Array([r * 255, g * 255, b * 255]) };
      }
      textures.set(material, t);
    }
    return t;
  };

  const out: Triangle[] = [];
  (j.nodes as any[]).forEach((node, ni) => {
    if (node.mesh === undefined) return;
    const skin = node.skin === undefined ? null : j.skins[node.skin];
    const ibm = skin ? accessor(j, bin, skin.inverseBindMatrices) : [];
    for (const p of j.meshes[node.mesh].primitives as any[]) {
      const pos = accessor(j, bin, p.attributes.POSITION);
      const uv = accessor(j, bin, p.attributes.TEXCOORD_0);
      const idx = p.indices === undefined ? pos.map((_, i) => [i]) : accessor(j, bin, p.indices);
      const jv = skin ? accessor(j, bin, p.attributes.JOINTS_0) : null;
      const wv = skin ? accessor(j, bin, p.attributes.WEIGHTS_0) : null;
      const image = textureOf(p.material);
      const moved = pos.map((v, i): Vec3 => {
        if (!jv || !wv) return apply(world[ni]!, v);
        const r: Vec3 = [0, 0, 0];
        jv[i]!.forEach((jointIdx, w) => {
          const weight = wv[i]![w]!;
          if (weight === 0) return;
          const q = apply(mul(world[skin.joints[jointIdx]]!, ibm[jointIdx]!), v);
          r[0] += q[0] * weight;
          r[1] += q[1] * weight;
          r[2] += q[2] * weight;
        });
        return r;
      });
      for (let t = 0; t + 2 < idx.length; t += 3) {
        const [a, c, d] = [idx[t]![0]!, idx[t + 1]![0]!, idx[t + 2]![0]!];
        const u = (uv[a]![0]! + uv[c]![0]! + uv[d]![0]!) / 3;
        const v = (uv[a]![1]! + uv[c]![1]! + uv[d]![1]!) / 3;
        let joint: string | null = null;
        if (jv && wv) {
          const k = wv[a]!.indexOf(Math.max(...wv[a]!));
          joint = j.nodes[skin.joints[jv[a]![k]!]].name as string;
        }
        out.push({ v: [...moved[a]!, ...moved[c]!, ...moved[d]!], color: sample(image, u, v), joint });
      }
    }
  });
  const joints = new Map<string, Vec3>();
  (j.nodes as any[]).forEach((node, ni) => {
    if (typeof node.name === 'string' && world[ni]) joints.set(node.name as string, [world[ni]![12]!, world[ni]![13]!, world[ni]![14]!]);
  });
  const glb = { tris: out, joints };
  cache.set(key, glb);
  return glb;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/* ------------------------------------------------------------------ assembly */

function isBlueRoof([r, g, b]: Vec3): boolean {
  // The kits paint roofs and banners in blue and violet: those carry the side's colour.
  return b > 0.35 && b > r * 1.25 && b > g * 1.2;
}

function isCloth([r, g, b]: Vec3): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  // Skin tones are warm and pale; everything else on the torso is clothing.
  const skin = r > g && g > b && r > 0.6 && g > 0.35;
  return !skin && (max - min > 0.1 || max < 0.5);
}

/** Dyed cloth keeps a little of its own shading; eyes and other near-black details stay as they are. */
function dyed(c: Vec3, dye: Vec3): Vec3 {
  if (!isCloth(c) || Math.max(...c) < 0.3) return c;
  const shade = 0.9 + 0.2 * (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]);
  return dye.map((v) => Math.min(1, v * shade)) as Vec3;
}

/** Team surfaces are stored as grey shading, so the renderer's tint decides the hue. */
function grey([r, g, b]: Vec3): Vec3 {
  const l = 0.55 + 0.45 * Math.min(1, 0.3 * r + 0.59 * g + 0.11 * b + 0.15);
  return [l, l, l];
}

/** Textures hold sRGB; the renderer lights in linear colour. */
function toLinear(c: Vec3): Vec3 {
  return c.map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))) as Vec3;
}

function hex(s: string): Vec3 {
  const n = parseInt(s.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** A box with its base centred on (0, 0, 0), as 12 triangles. */
function boxTriangles(w: number, h: number, d: number, color: Vec3): Triangle[] {
  return taperTriangles(w, d, w, d, h, color);
}

/** A block whose top differs from its base in size, as 12 triangles (fewer when the top comes to an edge or a point). */
function taperTriangles(w: number, d: number, topW: number, topD: number, h: number, color: Vec3): Triangle[] {
  const x = w / 2, z = d / 2, u = topW / 2, v = topD / 2;
  const q = (a: Vec3, b: Vec3, c: Vec3, e: Vec3): Triangle[] => [
    { v: [...a, ...b, ...c], color, joint: null },
    { v: [...a, ...c, ...e], color, joint: null },
  ];
  return [
    ...q([-u, h, v], [u, h, v], [u, h, -v], [-u, h, -v]),
    ...q([-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]),
    ...q([-x, 0, z], [x, 0, z], [u, h, v], [-u, h, v]),
    ...q([x, 0, -z], [-x, 0, -z], [-u, h, -v], [u, h, -v]),
    ...q([x, 0, z], [x, 0, -z], [u, h, -v], [u, h, v]),
    ...q([-x, 0, -z], [-x, 0, z], [-u, h, v], [-u, h, -v]),
  ].filter(({ v: t }) => !meets(t, 0, 3) && !meets(t, 3, 6) && !meets(t, 0, 6));
}

/** Whether two corners of a triangle are the same point. */
function meets(t: readonly number[], a: number, b: number): boolean {
  return t[a] === t[b] && t[a + 1] === t[b + 1] && t[a + 2] === t[b + 2];
}

/** A gabled roof, its ridge along x: two slopes, two gable ends and a floor. */
function gableTriangles(w: number, h: number, d: number, color: Vec3): Triangle[] {
  const x = w / 2, z = d / 2;
  const tri = (a: Vec3, b: Vec3, c: Vec3): Triangle => ({ v: [...a, ...b, ...c], color, joint: null });
  const left: Vec3 = [-x, h, 0], right: Vec3 = [x, h, 0];
  return [
    tri([-x, 0, z], [x, 0, z], right), tri([-x, 0, z], right, left),
    tri([x, 0, -z], [-x, 0, -z], left), tri([x, 0, -z], left, right),
    tri([x, 0, z], [x, 0, -z], right), tri([-x, 0, -z], [-x, 0, z], left),
    tri([-x, 0, -z], [x, 0, -z], [x, 0, z]), tri([-x, 0, -z], [x, 0, z], [-x, 0, z]),
  ];
}

/** An outline of [radius, height] points turned round y, its ends closed unless `open`. */
function latheTriangles(outline: readonly (readonly [number, number])[], sides: number, color: Vec3, open: boolean): Triangle[] {
  const out: Triangle[] = [];
  const points: (readonly [number, number])[] = [...outline];
  if (!open && points[0]![0] > 0) points.unshift([0, points[0]![1]]);
  if (!open && points.at(-1)![0] > 0) points.push([0, points.at(-1)![1]]);
  for (let i = 0; i < sides; i++) {
    const a = ((i + 0.5) * 2 * Math.PI) / sides, b = ((i + 1.5) * 2 * Math.PI) / sides;
    const at = (angle: number, [r, y]: readonly [number, number]): Vec3 => [Math.sin(angle) * r, y, Math.cos(angle) * r];
    for (let k = 1; k < points.length; k++) {
      const low = points[k - 1]!, high = points[k]!;
      if (low[0] > 0) out.push({ v: [...at(a, low), ...at(b, low), ...at(b, high)], color, joint: null });
      if (high[0] > 0) out.push({ v: [...at(a, low), ...at(b, high), ...at(a, high)], color, joint: null });
    }
  }
  return out;
}

/** A skin over rows of points, or one row as a flat face. */
function loftTriangles(rows: readonly (readonly (readonly [number, number, number])[])[], color: Vec3, cap: boolean): Triangle[] {
  const out: Triangle[] = [];
  const add = (a: readonly number[], b: readonly number[], c: readonly number[]): void => {
    const v = [...a, ...b, ...c];
    if (!meets(v, 0, 3) && !meets(v, 3, 6) && !meets(v, 0, 6)) out.push({ v, color, joint: null });
  };
  if (cap) for (const row of rows) for (let k = 2; k < row.length; k++) add(row[0]!, row[k - 1]!, row[k]!);
  else {
    for (let r = 1; r < rows.length; r++) {
      const [p, q] = [rows[r - 1]!, rows[r]!];
      for (let k = 1; k < p.length; k++) {
        add(p[k - 1]!, p[k]!, q[k]!);
        add(p[k - 1]!, q[k]!, q[k - 1]!);
      }
    }
  }
  return out;
}

/** A flat octagon just above the ground. */
function discTriangles(r: number, color: Vec3): Triangle[] {
  const out: Triangle[] = [];
  const y = 0.03;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, b = ((i + 1) * Math.PI) / 4;
    out.push({ v: [0, y, 0, Math.sin(a) * r, y, Math.cos(a) * r, Math.sin(b) * r, y, Math.cos(b) * r], color, joint: null });
  }
  return out;
}

class Packs {
  private readonly dirs = new Map<string, string>();

  constructor(root: string) {
    const names = readdirSync(root);
    for (const [key, prefix] of [['town', 'kenney_fantasy-town-kit'], ['castle', 'kenney_castle-kit'], ['mini', 'kenney_mini-characters']] as const) {
      const d = names.find((n) => n.startsWith(prefix));
      if (!d) throw new Error(`pack missing in ${root}: ${prefix}`);
      this.dirs.set(key, join(root, d, 'Models', 'GLB format'));
    }
  }

  file(ref: string): string {
    const [pack, name] = ref.split(':') as [string, string];
    const dir = this.dirs.get(pack);
    if (!dir) throw new Error(`unknown pack in "${ref}"`);
    return join(dir, `${name}.glb`);
  }
}

interface Baked { body: number[]; team: number[]; pivot: Vec3 | null; smoke: Vec3[] }

/** Where a point of a part lands: scaled, leaned by `rz`, tipped by `rx` and turned by `ry` degrees, moved by `p`. */
function placePoint(part: { s?: number; rz?: number; rx?: number; ry?: number; p?: readonly [number, number, number] }, xIn: number, yUp: number, zIn: number): Vec3 {
  const s = part.s ?? 1;
  const l = ((part.rz ?? 0) * Math.PI) / 180;
  const x0 = part.rz ? xIn * Math.cos(l) - yUp * Math.sin(l) : xIn;
  const yIn = part.rz ? xIn * Math.sin(l) + yUp * Math.cos(l) : yUp;
  const t = ((part.rx ?? 0) * Math.PI) / 180;
  const y0 = part.rx ? yIn * Math.cos(t) - zIn * Math.sin(t) : yIn;
  const z0 = part.rx ? yIn * Math.sin(t) + zIn * Math.cos(t) : zIn;
  const a = ((part.ry ?? 0) * Math.PI) / 180;
  const ca = Math.cos(a), sa = Math.sin(a);
  const [px, py, pz] = part.p ?? [0, 0, 0];
  const x = x0 * s, y = y0 * s, z = z0 * s;
  return [x * ca + z * sa + px, y + py, -x * sa + z * ca + pz];
}

function trianglesOf(part: Part, packs: Packs): Triangle[] {
  if ('box' in part) return boxTriangles(part.box[0], part.box[1], part.box[2], hex(part.color));
  if ('taper' in part) return taperTriangles(...part.taper, hex(part.color));
  if ('gable' in part) return gableTriangles(part.gable[0], part.gable[1], part.gable[2], hex(part.color));
  if ('lathe' in part) return latheTriangles(part.lathe, part.sides, hex(part.color), part.open === true);
  if ('loft' in part) return loftTriangles(part.loft, hex(part.color), part.cap === true);
  if ('disc' in part) return discTriangles(part.disc, hex(part.color));
  return readGlb(packs.file(part.glb), part.pose).tris;
}

function placePart(part: Part, packs: Packs, out: Baked, origin: Vec3): void {
  let tris = trianglesOf(part, packs);
  // A rigged part keeps only the triangles its joints move (decision 0053).
  if ('glb' in part && part.joints) tris = tris.filter((t) => t.joint !== null && part.joints!.includes(t.joint));
  if ('glb' in part && part.dye) {
    const dye = hex(part.dye);
    tris = tris.map((t) => ({ ...t, color: dyed(t.color, dye) }));
  }
  // A chimney's mouth: the middle of its top.
  let x0 = Infinity, x1 = -Infinity, top = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const t of tris) {
    let team = part.team === true;
    if (part.team === 'roof') team = isBlueRoof(t.color);
    if (part.team === 'cloth') team = t.joint === 'torso' && isCloth(t.color);
    const list = team ? out.team : out.body;
    const color = team ? grey(t.color) : toLinear(t.color);
    for (let i = 0; i < 9; i += 3) {
      const [x, yFree, z] = placePoint(part, t.v[i]!, t.v[i + 1]!, t.v[i + 2]!);
      const y = 'glb' in part && part.flat !== undefined ? Math.min(yFree, part.flat) : yFree;
      list.push(x - origin[0], y - origin[1], z - origin[2], ...color);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      z0 = Math.min(z0, z); z1 = Math.max(z1, z);
      top = Math.max(top, y);
    }
  }
  if (part.smoke) out.smoke.push([(x0 + x1) / 2 - origin[0], top - origin[1], (z0 + z1) / 2 - origin[2]]);
}

/** A rigged part turns about its joint: the joint becomes the model's origin, and the manifest keeps where it was. */
function pivotOf(recipe: Recipe, packs: Packs): Vec3 | null {
  const pv = recipe.pivot;
  if (!pv) return null;
  if ('at' in pv) return [pv.at[0], pv.at[1], pv.at[2]];
  const at = readGlb(packs.file(pv.glb), pv.pose).joints.get(pv.joint);
  if (!at) throw new Error(`${recipe.id}: no joint "${pv.joint}" in ${pv.glb}`);
  return placePoint(pv, at[0], at[1], at[2]);
}

function bake(recipe: Recipe, packs: Packs): Baked {
  const pivot = pivotOf(recipe, packs);
  const out: Baked = { body: [], team: [], pivot, smoke: [] };
  for (const part of recipe.parts) placePart(part, packs, out, pivot ?? [0, 0, 0]);
  return out;
}

/* ---------------------------------------------------------------------- main */

function main(): void {
  const argv = process.argv.slice(2);
  const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  const option = (name: string): string | undefined => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
  const from = resolve(option('--from') ?? join(repo, 'assets/incoming/extracted'));
  const only = option('--only');
  const outDir = resolve(option('--out') ?? join(repo, 'assets/game'));
  if (only !== undefined && option('--out') === undefined) throw new Error('--only builds a part of the models: name another folder with --out');
  const packs = new Packs(from);
  const wanted = only === undefined ? GALLERY_MODELS : GALLERY_MODELS.filter((r) => new RegExp(only).test(r.id));
  const manifest: Record<string, { height: number; body: [number, number]; team: [number, number]; pivot?: Vec3; smoke?: Vec3[]; mount?: Vec3; spots?: Vec3[] }> = {};
  // Interleaved x y z r g b per vertex.
  const vertices: number[] = [];
  let triangles = 0;
  const section = (values: number[]): [number, number] => {
    const first = vertices.length / 6;
    for (const v of values) vertices.push(v);
    return [first, values.length / 6];
  };
  // Models made the same way share their data: a hero's limbs are the same in every dress.
  const made = new Map<string, string>();
  for (const recipe of wanted) {
    const how = JSON.stringify({ ...recipe, id: '' });
    const same = made.get(how);
    if (same !== undefined) {
      manifest[recipe.id] = manifest[same]!;
      continue;
    }
    made.set(how, recipe.id);
    const baked = bake(recipe, packs);
    let height = 0;
    for (const list of [baked.body, baked.team]) for (let v = 1; v < list.length; v += 6) height = Math.max(height, list[v]!);
    manifest[recipe.id] = { height: Math.round(height * 100) / 100, body: section(baked.body), team: section(baked.team) };
    if (baked.pivot) manifest[recipe.id]!.pivot = baked.pivot.map((v) => Math.round(v * 1e4) / 1e4) as Vec3;
    if (recipe.spots) manifest[recipe.id]!.spots = recipe.spots.map((p) => p.map((v) => Math.round(v * 1e3) / 1e3) as Vec3);
    if (recipe.mount) manifest[recipe.id]!.mount = recipe.mount.map((v) => Math.round(v * 1e3) / 1e3) as Vec3;
    if (baked.smoke.length > 0) manifest[recipe.id]!.smoke = baked.smoke.map((p) => p.map((v) => Math.round(v * 1e3) / 1e3) as Vec3);
    triangles += (baked.body.length + baked.team.length) / 18;
  }
  mkdirSync(outDir, { recursive: true });
  const bytes = packModels(vertices);
  // The renderer unpacks it (packages/render/src/models.ts): hosts of static pages do not squeeze such files themselves.
  const zipped = gzipSync(bytes, { level: 9 });
  writeFileSync(join(outDir, 'models.bin'), zipped);
  writeFileSync(join(outDir, 'models.json'), `${JSON.stringify(manifest)}\n`);
  console.log(`models: ${wanted.length}, triangles: ${triangles}, size: ${(zipped.length / 1048576).toFixed(2)} MB, unpacked ${(bytes.length / 1048576).toFixed(2)} MB`);
  if (only !== undefined) return;
  const audioDir = join(outDir, 'audio');
  mkdirSync(audioDir, { recursive: true });
  const unpacked = readdirSync(from);
  for (const [id, [pack, file]] of Object.entries(SOUNDS)) {
    const d = unpacked.find((n) => n.startsWith(pack));
    if (!d) throw new Error(`pack missing in ${from}: ${pack}`);
    copyFileSync(join(from, d, 'Audio', file), join(audioDir, `${id}.ogg`));
  }
  console.log(`sounds: ${Object.keys(SOUNDS).length}`);
}

// Run as a script; imported (for checks), only the readers are used.
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
