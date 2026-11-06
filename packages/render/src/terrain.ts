/**
 * Chunked terrain with a territory overlay sampled from a data texture in TSL.
 * Height is cosmetic: gameplay never reads it.
 */
import { BufferAttribute, BufferGeometry, Color, DataTexture, Group, Mesh, MeshLambertNodeMaterial, NearestFilter, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three/webgpu';
import { attribute, mix, texture, uv } from 'three/tsl';
import { TEAM_COLORS } from './palette.js';

export const CHUNK_TILES = 32;
const MAX_HEIGHT = 5;

/** Cosmetic heightfield sampled at tile corners: (w + 1) x (h + 1) values. */
export class Heightfield {
  readonly data: Float32Array;
  constructor(readonly width: number, readonly height: number, seed: number) {
    this.data = new Float32Array((width + 1) * (height + 1));
    for (let z = 0; z <= height; z++) {
      for (let x = 0; x <= width; x++) {
        const n = 0.55 * valueNoise(x / 48, z / 48, seed) + 0.3 * valueNoise(x / 18, z / 18, seed + 1) + 0.15 * valueNoise(x / 7, z / 7, seed + 2);
        this.data[z * (width + 1) + x] = Math.max(0, n - 0.35) * MAX_HEIGHT * 1.6;
      }
    }
  }

  /** Bilinear height at a world position in tile units. */
  sample(x: number, z: number): number {
    const w1 = this.width + 1;
    const cx = Math.min(Math.max(x, 0), this.width - 1e-4);
    const cz = Math.min(Math.max(z, 0), this.height - 1e-4);
    const ix = Math.floor(cx);
    const iz = Math.floor(cz);
    const fx = cx - ix;
    const fz = cz - iz;
    const d = this.data;
    const a = d[iz * w1 + ix]!;
    const b = d[iz * w1 + ix + 1]!;
    const c = d[(iz + 1) * w1 + ix]!;
    const e = d[(iz + 1) * w1 + ix + 1]!;
    return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + e * fx) * fz;
  }
}

function hash2(x: number, z: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  return (a * (1 - sx) + b * sx) * (1 - sz) + (c * (1 - sx) + d * sx) * sz;
}

const LOW = new Color(0x6f9e4f);
const HIGH = new Color(0x9c8a63);
const PEAK = new Color(0xb9b3a6);

function buildChunk(hf: Heightfield, cx: number, cz: number): BufferGeometry {
  const n = CHUNK_TILES + 1;
  const pos = new Float32Array(n * n * 3);
  const col = new Float32Array(n * n * 3);
  const uvs = new Float32Array(n * n * 2);
  const c = new Color();
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = cx * CHUNK_TILES + i;
      const z = cz * CHUNK_TILES + j;
      const h = hf.data[z * (hf.width + 1) + x]!;
      const k = (j * n + i) * 3;
      pos[k] = x;
      pos[k + 1] = h;
      pos[k + 2] = z;
      const t = h / MAX_HEIGHT;
      if (t < 0.5) c.copy(LOW).lerp(HIGH, t * 2);
      else c.copy(HIGH).lerp(PEAK, Math.min(1, (t - 0.5) * 2));
      col[k] = c.r;
      col[k + 1] = c.g;
      col[k + 2] = c.b;
      uvs[(j * n + i) * 2] = x / hf.width;
      uvs[(j * n + i) * 2 + 1] = z / hf.height;
    }
  }
  const idx = new Uint32Array(CHUNK_TILES * CHUNK_TILES * 6);
  let p = 0;
  for (let j = 0; j < CHUNK_TILES; j++) {
    for (let i = 0; i < CHUNK_TILES; i++) {
      const a = j * n + i;
      const b = a + 1;
      const d = a + n;
      const e = d + 1;
      idx.set([a, d, b, b, d, e], p);
      p += 6;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.setAttribute('uv', new BufferAttribute(uvs, 2));
  g.setIndex(new BufferAttribute(idx, 1));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export interface Terrain {
  readonly group: Group;
  readonly heightfield: Heightfield;
  /** Owner per tile (255 = none). Recomputes the overlay texture. */
  setTerritory(owners: Uint8Array): void;
}

export function createTerrain(width: number, height: number, seed: number): Terrain {
  const hf = new Heightfield(width, height, seed);
  const texData = new Uint8Array(width * height * 4);
  const tex = new DataTexture(texData, width, height, RGBAFormat, UnsignedByteType);
  tex.magFilter = NearestFilter;
  tex.minFilter = NearestFilter;
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;

  const material = new MeshLambertNodeMaterial();
  const territory = texture(tex, uv());
  material.colorNode = mix(attribute('color', 'vec3'), territory.rgb, territory.a);

  const group = new Group();
  for (let cz = 0; cz < height / CHUNK_TILES; cz++) {
    for (let cx = 0; cx < width / CHUNK_TILES; cx++) {
      group.add(new Mesh(buildChunk(hf, cx, cz), material));
    }
  }

  return {
    group,
    heightfield: hf,
    setTerritory(owners) {
      for (let z = 0; z < height; z++) {
        for (let x = 0; x < width; x++) {
          const i = z * width + x;
          const o = owners[i]!;
          const k = i * 4;
          if (o === 255) {
            texData[k + 3] = 0;
            continue;
          }
          const border =
            (x > 0 && owners[i - 1] !== o) || (x < width - 1 && owners[i + 1] !== o) ||
            (z > 0 && owners[i - width] !== o) || (z < height - 1 && owners[i + width] !== o);
          const rgb = TEAM_COLORS[o % TEAM_COLORS.length]!;
          texData[k] = (rgb >> 16) & 0xff;
          texData[k + 1] = (rgb >> 8) & 0xff;
          texData[k + 2] = rgb & 0xff;
          texData[k + 3] = border ? 200 : 46;
        }
      }
      tex.needsUpdate = true;
    },
  };
}

/** M0 stub territory: a disc around each team's start area. Real territory comes from sim in M2. */
export function stubTerritory(width: number, height: number, teams: number, radius: number): Uint8Array {
  const owners = new Uint8Array(width * height).fill(255);
  for (let t = 0; t < teams; t++) {
    const cx = Math.trunc((width * (t % 2 === 0 ? 1 : 3)) / 4);
    const cz = Math.trunc((height * (t < 2 ? 1 : 3)) / 4);
    for (let z = Math.max(0, cz - radius); z < Math.min(height, cz + radius); z++) {
      for (let x = Math.max(0, cx - radius); x < Math.min(width, cx + radius); x++) {
        if ((x - cx) * (x - cx) + (z - cz) * (z - cz) <= radius * radius) owners[z * width + x] = t;
      }
    }
  }
  return owners;
}
