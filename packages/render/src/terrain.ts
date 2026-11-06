/**
 * Terrain from simulation tiles: chunked meshes with cosmetic height, tile
 * colours, territory and fog applied in TSL from data textures sampled by
 * world position. Height never feeds back into gameplay.
 */
import { TILE, TILE_MINE_SITE, TILE_TYPE_MASK } from '@truce-or-war/content';
import { FOG_EXPLORED, FOG_VISIBLE } from '@truce-or-war/protocol';
import {
  BufferAttribute, BufferGeometry, ConeGeometry, DataTexture, Group, InstancedMesh, LinearFilter, Matrix4, Mesh,
  MeshLambertNodeMaterial, NearestFilter, RGBAFormat, SRGBColorSpace, UnsignedByteType,
} from 'three/webgpu';
import { float, mix, positionWorld, texture, vec2, vec3 } from 'three/tsl';
import { TEAM_COLORS } from './palette.js';

export const CHUNK_TILES = 32;

/** Base cosmetic height per tile type, indexed by tile code. */
const TYPE_HEIGHT = [0.2, 0.35, 1.5, 4.2, -0.7];
/** sRGB colours per tile type, indexed by tile code. */
const TYPE_COLOR = [0x7aa65a, 0x4f7f3c, 0x9c8a63, 0x8f8a84, 0x4f86b8];
const MINE_COLOR = 0xc9a640;

/** Cosmetic heightfield at tile corners: (w + 1) x (h + 1). */
export class Heightfield {
  readonly data: Float32Array;
  constructor(readonly width: number, readonly height: number, tiles: Uint8Array, seed: number) {
    const w1 = width + 1;
    this.data = new Float32Array(w1 * (height + 1));
    for (let y = 0; y <= height; y++) {
      for (let x = 0; x <= width; x++) {
        let sum = 0;
        let n = 0;
        for (let dy = -1; dy <= 0; dy++) {
          for (let dx = -1; dx <= 0; dx++) {
            const tx = x + dx;
            const ty = y + dy;
            if (tx < 0 || ty < 0 || tx >= width || ty >= height) continue;
            sum += TYPE_HEIGHT[tiles[ty * width + tx]! & TILE_TYPE_MASK]!;
            n++;
          }
        }
        this.data[y * w1 + x] = sum / n + (hash2(x, y, seed) - 0.5) * 0.25;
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

function rgbaTexture(width: number, height: number, filter: typeof NearestFilter | typeof LinearFilter, srgb: boolean): DataTexture {
  const tex = new DataTexture(new Uint8Array(width * height * 4), width, height, RGBAFormat, UnsignedByteType);
  tex.magFilter = filter;
  tex.minFilter = filter;
  if (srgb) tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildChunk(hf: Heightfield, cx: number, cz: number): BufferGeometry {
  const n = CHUNK_TILES + 1;
  const pos = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = cx * CHUNK_TILES + i;
      const z = cz * CHUNK_TILES + j;
      const k = (j * n + i) * 3;
      pos[k] = x;
      pos[k + 1] = hf.data[z * (hf.width + 1) + x]!;
      pos[k + 2] = z;
    }
  }
  const idx = new Uint32Array(CHUNK_TILES * CHUNK_TILES * 6);
  let p = 0;
  for (let j = 0; j < CHUNK_TILES; j++) {
    for (let i = 0; i < CHUNK_TILES; i++) {
      const a = j * n + i;
      idx.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], p);
      p += 6;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setIndex(new BufferAttribute(idx, 1));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export interface Terrain {
  readonly group: Group;
  readonly heightfield: Heightfield;
  /** Owner per tile (255 = none). */
  setTerritory(owners: Uint8Array): void;
  /** Fog bytes per tile (FOG_* codes) for the local side. */
  setFog(fog: Uint8Array): void;
}

export function createTerrain(width: number, height: number, tiles: Uint8Array, seed: number): Terrain {
  const hf = new Heightfield(width, height, tiles, seed);

  const colorTex = rgbaTexture(width, height, LinearFilter, true);
  const cd = colorTex.image.data as Uint8Array;
  for (let i = 0; i < width * height; i++) {
    const b = tiles[i]!;
    const rgb = (b & TILE_MINE_SITE) !== 0 ? MINE_COLOR : TYPE_COLOR[b & TILE_TYPE_MASK]!;
    // Slight per-tile variation so large areas do not look flat.
    const v = 0.92 + hash2(i % width, Math.floor(i / width), seed + 7) * 0.16;
    cd[i * 4] = Math.min(255, ((rgb >> 16) & 0xff) * v);
    cd[i * 4 + 1] = Math.min(255, ((rgb >> 8) & 0xff) * v);
    cd[i * 4 + 2] = Math.min(255, (rgb & 0xff) * v);
    cd[i * 4 + 3] = 255;
  }
  const territoryTex = rgbaTexture(width, height, NearestFilter, true);
  const fogTex = rgbaTexture(width, height, LinearFilter, false);

  const mapUv = positionWorld.xz.div(vec2(width, height));
  // Unexplored is near black so it leaks no terrain; explored is dimmed.
  const fogLight = mix(float(0.03), float(1), texture(fogTex, mapUv).r);
  const territory = texture(territoryTex, mapUv);

  const groundMat = new MeshLambertNodeMaterial();
  groundMat.colorNode = mix(texture(colorTex, mapUv).rgb, territory.rgb, territory.a).mul(fogLight);

  const group = new Group();
  for (let cz = 0; cz < height / CHUNK_TILES; cz++) {
    for (let cx = 0; cx < width / CHUNK_TILES; cx++) group.add(new Mesh(buildChunk(hf, cx, cz), groundMat));
  }

  // Trees on forest tiles, fogged like the ground so they do not reveal the map.
  const forest: number[] = [];
  for (let i = 0; i < width * height; i++) if ((tiles[i]! & TILE_TYPE_MASK) === TILE.forest) forest.push(i);
  if (forest.length > 0) {
    const treeMat = new MeshLambertNodeMaterial({ flatShading: true });
    treeMat.colorNode = vec3(0.16, 0.32, 0.14).mul(fogLight);
    const trees = new InstancedMesh(new ConeGeometry(0.38, 1.1, 5).translate(0, 0.55, 0), treeMat, forest.length);
    const m = new Matrix4();
    forest.forEach((i, k) => {
      const x = (i % width) + 0.2 + hash2(i, 1, seed) * 0.6;
      const z = Math.floor(i / width) + 0.2 + hash2(i, 2, seed) * 0.6;
      const s = 0.8 + hash2(i, 3, seed) * 0.5;
      m.makeScale(s, s, s).setPosition(x, hf.sample(x, z), z);
      trees.setMatrixAt(k, m);
    });
    trees.instanceMatrix.needsUpdate = true;
    group.add(trees);
  }

  const fogData = fogTex.image.data as Uint8Array;
  const terrData = territoryTex.image.data as Uint8Array;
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
            terrData[k + 3] = 0;
            continue;
          }
          const border =
            (x > 0 && owners[i - 1] !== o) || (x < width - 1 && owners[i + 1] !== o) ||
            (z > 0 && owners[i - width] !== o) || (z < height - 1 && owners[i + width] !== o);
          const rgb = TEAM_COLORS[o % TEAM_COLORS.length]!;
          terrData[k] = (rgb >> 16) & 0xff;
          terrData[k + 1] = (rgb >> 8) & 0xff;
          terrData[k + 2] = rgb & 0xff;
          terrData[k + 3] = border ? 200 : 40;
        }
      }
      territoryTex.needsUpdate = true;
    },
    setFog(fog) {
      for (let i = 0; i < width * height; i++) {
        const f = fog[i]!;
        fogData[i * 4] = f === FOG_VISIBLE ? 255 : f === FOG_EXPLORED ? 130 : 0;
      }
      fogTex.needsUpdate = true;
    },
  };
}

/** Stub territory until M2: a disc around each start. */
export function stubTerritory(width: number, height: number, starts: readonly { x: number; y: number }[], radius: number): Uint8Array {
  const owners = new Uint8Array(width * height).fill(255);
  starts.forEach((s, t) => {
    for (let z = Math.max(0, s.y - radius); z < Math.min(height, s.y + radius); z++) {
      for (let x = Math.max(0, s.x - radius); x < Math.min(width, s.x + radius); x++) {
        if ((x - s.x) * (x - s.x) + (z - s.y) * (z - s.y) <= radius * radius) owners[z * width + x] = t;
      }
    }
  });
  return owners;
}
