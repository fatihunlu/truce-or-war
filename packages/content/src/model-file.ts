/**
 * The model file, assets/game/models.bin (decision 0085): written by
 * tools/src/build-assets.ts, read by packages/render/src/models.ts. A triangle
 * takes 20 bytes: nine whole-number coordinates and the number of its colour.
 *
 *   u32 colours, u32 triangles
 *   f32 r g b          per colour
 *   i16 x y z (x3)     per triangle, in steps of 1 / STEPS tile
 *   u16 colour         per triangle
 */
/** Steps to a tile: fine enough not to be seen, and round decimals stay exact. */
const STEPS = 5000;
const HEAD = 8;

export interface ModelFile {
  /** x y z per vertex, three vertices to a triangle, in tiles. */
  readonly positions: Float32Array;
  /** r g b per vertex. */
  readonly colors: Float32Array;
}

/** `vertices` is x y z r g b per vertex; a triangle has the colour of its first vertex. */
export function packModels(vertices: ArrayLike<number>): Uint8Array {
  const triangles = vertices.length / 18;
  const palette = new Map<string, number>();
  const rgb: number[] = [];
  const at = new Int16Array(triangles * 9);
  const colour = new Uint16Array(triangles);
  for (let t = 0; t < triangles; t++) {
    for (let v = 0; v < 3; v++) {
      for (let c = 0; c < 3; c++) {
        const steps = Math.round(vertices[t * 18 + v * 6 + c]! * STEPS);
        if (Math.abs(steps) > 32767) throw new Error(`a model reaches ${steps / STEPS} tiles from its origin: too far for the model file`);
        at[t * 9 + v * 3 + c] = steps;
      }
    }
    const own = [vertices[t * 18 + 3]!, vertices[t * 18 + 4]!, vertices[t * 18 + 5]!];
    const key = own.join();
    let n = palette.get(key);
    if (n === undefined) {
      palette.set(key, (n = palette.size));
      rgb.push(...own);
    }
    colour[t] = n;
  }
  if (palette.size > 65536) throw new Error('too many colours for the model file');
  const out = new Uint8Array(HEAD + rgb.length * 4 + at.byteLength + colour.byteLength);
  out.set(new Uint8Array(new Uint32Array([palette.size, triangles]).buffer), 0);
  out.set(new Uint8Array(new Float32Array(rgb).buffer), HEAD);
  out.set(new Uint8Array(at.buffer), HEAD + rgb.length * 4);
  out.set(new Uint8Array(colour.buffer), HEAD + rgb.length * 4 + at.byteLength);
  return out;
}

export function unpackModels(file: ArrayBuffer): ModelFile {
  const [colours, triangles] = new Uint32Array(file, 0, 2) as unknown as [number, number];
  const rgb = new Float32Array(file, HEAD, colours * 3);
  const at = new Int16Array(file, HEAD + rgb.byteLength, triangles * 9);
  const colour = new Uint16Array(file, HEAD + rgb.byteLength + at.byteLength, triangles);
  const positions = new Float32Array(at.length);
  const colors = new Float32Array(at.length);
  for (let i = 0; i < at.length; i++) positions[i] = at[i]! / STEPS;
  for (let i = 0; i < at.length; i++) colors[i] = rgb[colour[(i / 9) | 0]! * 3 + (i % 3)]!;
  return { positions, colors };
}
