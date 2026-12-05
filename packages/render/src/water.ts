/**
 * Lake water (terrain look plan, phase 2). Cosmetic only.
 *
 * - The water line follows a smooth shore field: the lake tiles drawn at four
 *   texels per tile and blurred, read through a little noise in the shaders.
 *   Shores come out rounded and irregular instead of stepping along the tile
 *   grid. The ground uses the same field for its beach and wet band.
 * - Quads over each lake tile and each tile around it, on the ground mesh's
 *   own cells and split along the same diagonal, carrying the depth of the
 *   ground at each corner, so the depth under every pixel is exact: shallow
 *   turquoise near the shores, deep blue in the middle.
 * - Small waves from a tiling slope map, scrolled in two directions.
 * - Full detail (Medium and High): sky reflection by viewing angle (Fresnel),
 *   sun glints, and foam: a line where the water meets the shore and broken
 *   lines that roll in toward it, and now and then a fish ring widening on
 *   deep water. Simple detail (Low): depth colour and one wave layer only.
 *
 * - A lake on the map edge runs on past it (apron.ts): quads over the land
 *   past the edge wherever it dips under the water, with the shore read from
 *   the land's height there instead of the shore field.
 *
 * Every pattern moves on the view's animation clock, so it stops while the
 * game is paused.
 */
import {
  BufferAttribute, BufferGeometry, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshLambertNodeMaterial, type Node, RedFormat,
  RGBAFormat, RepeatWrapping, type Texture, UnsignedByteType,
} from 'three/webgpu';
import {
  abs, attribute, cameraPosition, color, dot, exp, float, floor, fract, hash, length, max, mix, normalize, positionWorld, pow, reflect, smoothstep,
  texture, transformNormalToView, uniform, vec2, vec3,
} from 'three/tsl';
import type { Heightfield } from './terrain.js';
import { noShadow, SUN_DIRECTION } from './lighting.js';
import { blur, tileableNoise } from './noise.js';

/** Water surface height. */
export const WATER_LEVEL = -0.35;
/** Shore field value at the water line (0 on dry land, 1 well inside a lake; 0.5 on a straight lake edge). */
export const SHORE = 0.53;
/** Shore field texels per tile. */
export const FIELD_RES = 4;

/** Shallow, middle and deep water (sRGB). */
const SHALLOW = 0x5fc2b4;
const MIDDLE = 0x2b88a6;
const DEEP = 0x163f6c;
const FOAM = 0xeef6f4;
/** The sky the water reflects: near the horizon and overhead. */
const SKY_HORIZON = 0xcbdce2;
const SKY_ZENITH = 0x7ea7cb;
const GLINT = 0xfff4dc;

/**
 * Fish rings: deep water is split into cells of RING_CELL tiles; some cells
 * have a fish that now and then sends out a ring. Its centre stays at least
 * RING_REACH from the cell's sides, so a ring never crosses into the next
 * cell (each pixel looks at its own cell only).
 */
export const RING_CELL = 6;
export const RING_REACH = 1.4;
/** Share of cells with a fish, seconds a ring lasts, and the shortest and longest wait between rings. */
const RING_SHARE = 0.45;
const RING_LIFE = 2.6;
const RING_WAIT = [7, 16] as const;

/** Edge of the wave slope texture in texels. */
export const WAVE_SIZE = 128;

/**
 * Tiles the water surface covers: every lake tile and its neighbours (the
 * shore field decides where the water shows). One flag per tile, so no part
 * of the see-through surface is ever drawn twice; overlapping quads used to
 * show as darker strips at chunk edges.
 */
export function lakeCover(lake: ArrayLike<number>, width: number, height: number): Uint8Array {
  const cover = new Uint8Array(width * height);
  for (let z = 0; z < height; z++) {
    for (let x = 0; x < width; x++) {
      if (lake[z * width + x] !== 1) continue;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const tx = x + dx;
          const tz = z + dz;
          if (tx >= 0 && tz >= 0 && tx < width && tz < height) cover[tz * width + tx] = 1;
        }
      }
    }
  }
  return cover;
}

/**
 * The shore field: lake tiles at FIELD_RES texels per tile, blurred over
 * about half a tile, so its SHORE contour rounds off the tile steps. Values
 * 0..1, row by row; texel (i, j) sits at ((i + 0.5) / FIELD_RES, (j + 0.5) / FIELD_RES).
 */
export function shoreField(lake: ArrayLike<number>, width: number, height: number): Float32Array {
  const fw = width * FIELD_RES;
  const fh = height * FIELD_RES;
  const raw = new Float32Array(fw * fh);
  for (let j = 0; j < fh; j++) {
    const row = Math.floor(j / FIELD_RES) * width;
    for (let i = 0; i < fw; i++) raw[j * fw + i] = lake[row + Math.floor(i / FIELD_RES)] === 1 ? 1 : 0;
  }
  return blur(raw, fw, fh, 3, 2);
}

/** Shore field value at a world point, read as the texture is (bilinear between texel centres). */
export function shoreAt(field: Float32Array, width: number, x: number, z: number): number {
  const fw = width * FIELD_RES;
  const fh = field.length / fw;
  const fx = Math.min(fw - 1, Math.max(0, x * FIELD_RES - 0.5));
  const fz = Math.min(fh - 1, Math.max(0, z * FIELD_RES - 0.5));
  const ix = Math.min(fw - 2, Math.floor(fx));
  const iz = Math.min(fh - 2, Math.floor(fz));
  const tx = fx - ix;
  const tz = fz - iz;
  const at = (i: number, j: number): number => field[j * fw + i]!;
  return (at(ix, iz) * (1 - tx) + at(ix + 1, iz) * tx) * (1 - tz) + (at(ix, iz + 1) * (1 - tx) + at(ix + 1, iz + 1) * tx) * tz;
}

/** A shore field (shoreField) as a texture, read with uv = world xz / map size. */
export function shoreTexture(field: Float32Array, width: number, height: number): DataTexture {
  const data = new Uint8Array(field.length);
  for (let i = 0; i < field.length; i++) data[i] = Math.round(field[i]! * 255);
  const tex = new DataTexture(data, width * FIELD_RES, height * FIELD_RES, RedFormat, UnsignedByteType);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * A tiling slope map for small waves: red and green hold the surface's slope
 * along x and z (0.5 is flat, scaled so the steepest slope reaches 0 or 1),
 * alpha its height (crests are high).
 */
export function waveSlopes(size: number, seed: number): Uint8Array {
  const a = tileableNoise(size, 6, seed + 11, 3);
  const b = tileableNoise(size, 13, seed + 29, 2);
  const h = new Float32Array(size * size);
  // Sharpened crests: waves are narrow on top and broad in the troughs.
  for (let i = 0; i < h.length; i++) {
    const v = a[i]! * 0.7 + b[i]! * 0.3;
    h[i] = v * v;
  }
  const gx = new Float32Array(size * size);
  const gz = new Float32Array(size * size);
  let peak = 1e-6;
  const at = (x: number, z: number): number => h[((z + size) % size) * size + ((x + size) % size)]!;
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const i = z * size + x;
      gx[i] = at(x + 1, z) - at(x - 1, z);
      gz[i] = at(x, z + 1) - at(x, z - 1);
      peak = Math.max(peak, Math.abs(gx[i]!), Math.abs(gz[i]!));
    }
  }
  let hMin = Infinity;
  let hMax = -Infinity;
  for (const v of h) { hMin = Math.min(hMin, v); hMax = Math.max(hMax, v); }
  const out = new Uint8Array(size * size * 4);
  const byte = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 255);
  for (let i = 0; i < size * size; i++) {
    out[i * 4] = byte(0.5 + (gx[i]! / peak) * 0.5);
    out[i * 4 + 1] = byte(0.5 + (gz[i]! / peak) * 0.5);
    out[i * 4 + 2] = 128;
    out[i * 4 + 3] = byte((h[i]! - hMin) / (hMax - hMin));
  }
  return out;
}

function waveTexture(seed: number): DataTexture {
  const tex = new DataTexture(waveSlopes(WAVE_SIZE, seed), WAVE_SIZE, WAVE_SIZE, RGBAFormat, UnsignedByteType);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * The water surface: one quad per heightfield cell of each covered tile
 * (lakeCover), split like the ground mesh, with a `depth` attribute (water level minus ground height) at
 * each corner. Null without lakes. `corners` gives the heightfield corner of
 * each vertex, so depths can follow later levelling.
 */
export function waterGeometry(hf: Heightfield, lake: ArrayLike<number>): { geometry: BufferGeometry; corners: Int32Array } | null {
  const { width, height, res, nx } = hf;
  const cover = lakeCover(lake, width, height);
  const pos: number[] = [];
  const corner: number[] = [];
  for (let z = 0; z < height; z++) {
    for (let x = 0; x < width; x++) {
      if (cover[z * width + x] === 0) continue;
      // One quad per heightfield cell in the tile, split like the ground mesh along the (i + 1, j) - (i, j + 1) diagonal.
      for (let sj = 0; sj < res; sj++) {
        for (let si = 0; si < res; si++) {
          const i = x * res + si;
          const j = z * res + sj;
          const c = [j * nx + i, j * nx + i + 1, (j + 1) * nx + i, (j + 1) * nx + i + 1] as const;
          for (const [di, dj, k] of [[0, 0, 0], [0, 1, 2], [1, 0, 1], [1, 0, 1], [0, 1, 2], [1, 1, 3]] as const) {
            pos.push((i + di) / res, WATER_LEVEL, (j + dj) / res);
            corner.push(c[k]);
          }
        }
      }
    }
  }
  if (pos.length === 0) return null;
  const corners = Int32Array.from(corner);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  const normals = new Float32Array(pos.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  g.setAttribute('normal', new BufferAttribute(normals, 3));
  g.setAttribute('depth', new BufferAttribute(new Float32Array(corners.length), 1));
  writeDepths(g, corners, hf.data);
  g.computeBoundingSphere();
  return { geometry: g, corners };
}

/**
 * Water past the map edge: a quad per tile of the band `reach` tiles wide
 * around the map wherever the land (`heightAt`, apron.ts) dips under the
 * water at a corner, with each corner's depth. Null when no lake touches the
 * edge.
 */
export function apronWaterGeometry(width: number, height: number, heightAt: (x: number, z: number) => number, reach: number): BufferGeometry | null {
  const pos: number[] = [];
  const depth: number[] = [];
  for (let z = -reach; z < height + reach; z++) {
    for (let x = -reach; x < width + reach; x++) {
      // Skip the map itself.
      if (z >= 0 && z < height && x === 0) x = width;
      const h = [heightAt(x, z), heightAt(x + 1, z), heightAt(x, z + 1), heightAt(x + 1, z + 1)];
      if (Math.min(h[0]!, h[1]!, h[2]!, h[3]!) > WATER_LEVEL - 0.02) continue;
      for (const [dx, dz, k] of [[0, 0, 0], [0, 1, 2], [1, 0, 1], [1, 0, 1], [0, 1, 2], [1, 1, 3]] as const) {
        pos.push(x + dx, WATER_LEVEL, z + dz);
        depth.push(WATER_LEVEL - h[k]!);
      }
    }
  }
  if (pos.length === 0) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  const normals = new Float32Array(pos.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  g.setAttribute('normal', new BufferAttribute(normals, 3));
  g.setAttribute('depth', new BufferAttribute(new Float32Array(depth), 1));
  g.computeBoundingSphere();
  return g;
}

function writeDepths(g: BufferGeometry, corners: Int32Array, heights: Float32Array): void {
  const attr = g.getAttribute('depth') as BufferAttribute;
  const a = attr.array as Float32Array;
  for (let v = 0; v < corners.length; v++) a[v] = WATER_LEVEL - heights[corners[v]!]!;
  attr.needsUpdate = true;
}

export interface WaterOptions {
  readonly seed: number;
  /** Lake flag per tile (1 = lake). */
  readonly lake: ArrayLike<number>;
  /** The shore field node at this pixel (shoreTexture, read through the terrain's noise). */
  readonly shore: Node<'float'>;
  /** The terrain's tiling noise texture (four channels in [0, 1]). */
  readonly noise: Texture;
  /** Fog of war on a lit colour (dims explored land, blacks out unexplored). */
  readonly shade: (c: Node<'vec3'>) => Node<'vec3'>;
  /** The same fog as a brightness factor, for light the water gives off. */
  readonly fogFactor: Node<'float'>;
  /** Cloud colour over unexplored water (clouds.ts), 0 elsewhere. */
  readonly veil?: Node<'vec3'>;
  /** 0 on the map, rising to 1 a few tiles past its edge, where the shore comes from the depth instead of `shore`. */
  readonly pastEdge?: Node<'float'>;
  /** Height of the land past the edge (apron.ts), for lakes that run on past it. */
  readonly apron?: (x: number, z: number) => number;
}

/** How far past the edge a lake on it may run on, in tiles. */
const APRON_WATER_REACH = 16;

export interface Water {
  /** The surface meshes: the map's lakes and their run past the edge (none on a map without lakes). */
  readonly meshes: readonly Mesh[];
  /** Full detail (reflections, glints, foam) or simple (depth colour and one wave layer). */
  setDetail(full: boolean): void;
  /** Animation clock in seconds. */
  setTime(time: number): void;
  /** Re-reads the ground heights after levelling. */
  refresh(): void;
}

export function createWater(hf: Heightfield, opts: WaterOptions): Water {
  const built = waterGeometry(hf, opts.lake);
  const time = uniform(0);
  if (!built) return { meshes: [], setDetail() {}, setTime(t) { time.value = t; }, refresh() {} };

  const waves = waveTexture(opts.seed);
  const xz = positionWorld.xz;
  const depth = max(attribute<'float'>('depth', 'float'), 0);
  // Past the edge the shore comes from the depth: the water shows where the land dips under it, with foam at the line.
  const shore = opts.pastEdge ? mix(opts.shore, float(SHORE).add(attribute<'float'>('depth', 'float').mul(1.2)), opts.pastEdge) : opts.shore;
  const veil = opts.veil ?? vec3(0, 0, 0);
  const noise = (scale: number, drift: Node<'vec2'>): Node<'vec4'> => texture(opts.noise, xz.div(scale).add(drift));
  const slope = (s: Node<'vec4'>): Node<'vec2'> => vec2(s.r, s.g).mul(2).sub(1);

  // Two wave layers crossing at an angle, at different scales and speeds.
  const layerA = texture(waves, xz.div(6.5).add(vec2(time.mul(0.031), time.mul(0.017))));
  const layerB = texture(waves, vec2(xz.y, xz.x.negate()).div(3.7).add(vec2(time.mul(-0.022), time.mul(0.036))));
  const crest = layerA.a.add(layerB.a).sub(1);

  // Depth colour: turquoise over the shallows, through blue to deep blue in the middle.
  const deepness = float(1).sub(exp(depth.mul(-1.3)));
  const depthColour = (): Node<'vec3'> =>
    mix(mix(color(SHALLOW), color(MIDDLE), smoothstep(0.05, 0.55, deepness)), color(DEEP), smoothstep(0.5, 1, deepness));
  // The water shows inside the shore line; the bed shows through shallow water, deep water is nearly opaque.
  const inside = smoothstep(SHORE, SHORE + 0.05, shore);
  const body = mix(float(0.42), float(0.95), smoothstep(0.02, 1.2, depth));

  /* Simple: one wave layer lighting the surface, depth colour. */
  const simple = new MeshLambertNodeMaterial({ transparent: true, depthWrite: false });
  {
    const g = slope(layerA).mul(0.22);
    simple.normalNode = transformNormalToView(normalize(vec3(g.x, 1, g.y)));
    simple.colorNode = opts.shade(depthColour().mul(layerA.a.sub(0.5).mul(0.12).add(1)));
    simple.opacityNode = inside.mul(body);
    simple.emissiveNode = veil;
  }

  /* Full: reflections, glints and foam. */
  const full = new MeshLambertNodeMaterial({ transparent: true, depthWrite: false });
  {
    const g = slope(layerA).add(slope(layerB).mul(0.7)).mul(0.2);
    const n = normalize(vec3(g.x, 1, g.y));
    full.normalNode = transformNormalToView(n);
    const view = normalize(cameraPosition.sub(positionWorld));
    // Fresnel, stylised: water reflects more of the sky toward the top of the screen and on the far side of waves.
    const facing = max(dot(n, view), 0);
    const fresnel = float(0.05).add(pow(float(1).sub(facing), 2.2).mul(0.85));
    const r = reflect(view.negate(), n);
    const sky = mix(color(SKY_HORIZON), color(SKY_ZENITH), smoothstep(0.15, 0.95, r.y));
    // Glints: the finer waves' facets tilted toward the half-way direction between the sun and the eye, in drifting patches.
    const sun = vec3(SUN_DIRECTION.x, SUN_DIRECTION.y, SUN_DIRECTION.z);
    const glintAxis = normalize(mix(vec3(0, 1, 0), normalize(sun.add(view)), 0.42));
    const fine = slope(layerB).mul(0.34);
    const patches = smoothstep(0.55, 0.8, noise(17, vec2(time.mul(0.011), time.mul(0.007))).b);
    const glint = smoothstep(0.9985, 0.9998, dot(normalize(vec3(fine.x, 1, fine.y)), glintAxis)).mul(patches).mul(smoothstep(0.25, 0.6, depth));

    // Foam: a line where water meets the shore, and broken lines rolling in toward it.
    const breakup = noise(3.1, vec2(time.mul(0.006), time.mul(-0.004))).g;
    const contact = smoothstep(SHORE - 0.035, SHORE, shore).mul(float(1).sub(smoothstep(SHORE + 0.012, breakup.mul(0.05).add(SHORE + 0.05), shore)));
    // How far in from the water line, 0 to 1 over about a tile and a half.
    const inward = shore.sub(SHORE).div(1 - SHORE).clamp(0, 1);
    const phase = fract(inward.mul(3.2).add(time.mul(0.22)).add(breakup.mul(0.6)));
    const line = smoothstep(0.66, 0.9, phase).mul(float(1).sub(smoothstep(0.9, 0.97, phase)));
    const band = smoothstep(0.04, 0.12, inward).mul(float(1).sub(smoothstep(0.35, 0.75, inward)));
    const rolling = line.mul(band).mul(smoothstep(0.4, 0.68, breakup)).mul(crest.mul(0.6).add(0.7));
    const foam = max(contact.mul(0.85), rolling.mul(0.7)).clamp(0, 1);

    // Fish rings: two rings widening and fading from a spot in the cell, on deep water only.
    const cell = floor(xz.div(RING_CELL));
    // hash() reads its seed as a whole number: one key per cell, a few apart for each draw.
    const key = cell.x.mul(1031).add(cell.y.mul(7919)).add(opts.seed % 997).add(100000);
    const has = hash(key.add(5)).lessThan(RING_SHARE).select(float(1), float(0));
    const room = RING_CELL - RING_REACH * 2;
    const spot = cell.add(vec2(hash(key), hash(key.add(2))).mul(room / RING_CELL).add(RING_REACH / RING_CELL)).mul(RING_CELL);
    const period = hash(key.add(3)).mul(RING_WAIT[1] - RING_WAIT[0]).add(RING_WAIT[0]);
    const age = fract(time.div(period).add(hash(key.add(4)))).mul(period).div(RING_LIFE);
    const live = age.lessThan(1).select(float(1), float(0));
    const radius = age.mul(RING_REACH - 0.2).add(0.12);
    const d = length(xz.sub(spot));
    const ringAt = (r: Node<'float'>): Node<'float'> => float(1).sub(smoothstep(0, 0.06, abs(d.sub(r))));
    const fade = float(1).sub(age).clamp(0, 1);
    const ring = max(ringAt(radius), ringAt(radius.mul(0.55)).mul(0.6)).mul(fade.mul(fade)).mul(live).mul(has).mul(smoothstep(0.5, 1.1, depth));

    const lit = depthColour().mul(crest.mul(0.1).add(1)).mul(float(1).sub(fresnel));
    full.colorNode = opts.shade(mix(mix(lit, color(FOAM), foam), color(FOAM), ring.mul(0.4)));
    full.emissiveNode = sky.mul(fresnel).mul(float(1).sub(foam)).add(color(GLINT).mul(glint).mul(1.3)).mul(opts.fogFactor).add(veil);
    full.opacityNode = max(inside.mul(body.add(fresnel.mul(0.3))), foam).clamp(0, 1);
  }

  const meshes = [noShadow(new Mesh(built.geometry, full))];
  const past = opts.apron ? apronWaterGeometry(hf.width, hf.height, opts.apron, APRON_WATER_REACH) : null;
  if (past) meshes.push(noShadow(new Mesh(past, full)));
  for (const m of meshes) m.renderOrder = 1;
  return {
    meshes,
    setDetail(on) {
      for (const m of meshes) m.material = on ? full : simple;
    },
    setTime(t) {
      time.value = t;
    },
    refresh() {
      writeDepths(built.geometry, built.corners, hf.data);
    },
  };
}
