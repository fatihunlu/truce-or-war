/**
 * Cosmetic value noise for the renderer (terrain shape and scatter). Not
 * gameplay: floats are fine here, and nothing feeds back into the sim.
 */

/** Hash of an integer lattice point to [0, 1). */
export function hash2(x: number, z: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in [-1, 1]. */
export function valueNoise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  return ((a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v) * 2 - 1;
}

/** Fractal value noise in about [-1, 1]. */
export function fbm(x: number, z: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise(x * f, z * f, seed + o * 1013) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}

/** Ridged fractal noise in [0, 1]: sharp crests, for mountain ranges. */
export function ridged(x: number, z: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let f = 1;
  for (let o = 0; o < octaves; o++) {
    const n = 1 - Math.abs(valueNoise(x * f, z * f, seed + o * 7919));
    sum += n * n * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2.1;
  }
  return sum / norm;
}

/**
 * Tileable fractal value noise, `size` x `size`, wrapping every `cells`
 * lattice cells at the first octave. Values in [0, 1]. Shaders read this
 * texture instead of computing noise per pixel.
 */
export function tileableNoise(size: number, cells: number, seed: number, octaves: number): Float32Array {
  const out = new Float32Array(size * size);
  let amp = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    const c = cells << o;
    const s = seed + o * 977;
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * c;
      const iy = Math.floor(fy);
      const ty = fy - iy;
      const v = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * c;
        const ix = Math.floor(fx);
        const tx = fx - ix;
        const u = tx * tx * (3 - 2 * tx);
        const a = hash2(ix % c, iy % c, s);
        const b = hash2((ix + 1) % c, iy % c, s);
        const d = hash2(ix % c, (iy + 1) % c, s);
        const e = hash2((ix + 1) % c, (iy + 1) % c, s);
        out[y * size + x] = out[y * size + x]! + ((a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + e * u) * v) * amp;
      }
    }
    norm += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] = out[i]! / norm;
  return out;
}

export function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** Separable box blur with clamped edges, `passes` times. */
export function blur(src: Float32Array, w: number, h: number, r: number, passes: number): Float32Array {
  let a = Float32Array.from(src);
  let b = new Float32Array(a.length);
  const span = 2 * r + 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += a[y * w + Math.min(w - 1, Math.max(0, x + k))]!;
        b[y * w + x] = s / span;
      }
    }
    [a, b] = [b, a];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += a[Math.min(h - 1, Math.max(0, y + k)) * w + x]!;
        b[y * w + x] = s / span;
      }
    }
    [a, b] = [b, a];
  }
  return a;
}
