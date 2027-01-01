/**
 * Models built by tools/src/build-assets.ts. Each has a body in its own
 * colours and, usually, a grey part that the renderer tints with the side's
 * colour. Positions are in tile units, base at y = 0, facing +z.
 */
import { BufferAttribute, BufferGeometry } from 'three/webgpu';
import { unpackModels, type ModelFile } from '@truce-or-war/content';

export interface Model {
  readonly height: number;
  readonly body: BufferGeometry;
  readonly team: BufferGeometry | null;
  /** Rigged parts: where the part's joint sits in the whole model (its geometry is around the joint). */
  readonly pivot: readonly [number, number, number] | null;
  /** Chimney mouths, where smoke rises (smoke.ts). */
  readonly smoke: readonly (readonly [number, number, number])[];
  /** Where a moving part sits (a tower's gun), or null. */
  readonly mount: readonly [number, number, number] | null;
  /** Where figures stand on it (a ship's people). */
  readonly spots?: readonly (readonly [number, number, number])[];
}

export type Models = ReadonlyMap<string, Model>;

interface ManifestEntry {
  readonly height: number;
  /** [first vertex, vertex count] in the model file. */
  readonly body: readonly [number, number];
  readonly team: readonly [number, number];
  readonly pivot?: readonly [number, number, number];
  readonly smoke?: readonly (readonly [number, number, number])[];
  readonly mount?: readonly [number, number, number];
  readonly spots?: readonly (readonly [number, number, number])[];
}

function geometry(file: ModelFile, [first, count]: readonly [number, number]): BufferGeometry | null {
  if (count === 0) return null;
  const own = (of: Float32Array): BufferAttribute => new BufferAttribute(of.slice(first * 3, (first + count) * 3), 3);
  const g = new BufferGeometry();
  g.setAttribute('position', own(file.positions));
  g.setAttribute('color', own(file.colors));
  return g;
}

/** Loads the model set from `base` (a URL ending in a slash). */
/**
 * The model file as packed: it is kept gzipped, a fifth of its size, for the hosts of static pages send '.bin' files as
 * they are (decision 0086). One that a host has already unpacked on the way passes as it is.
 */
export async function unzipped(bytes: ArrayBuffer): Promise<ArrayBuffer> {
  const [a, b] = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
  if (a !== 0x1f || b !== 0x8b) return bytes;
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export async function loadModels(base: string): Promise<Models> {
  const [manifest, bin] = await Promise.all([
    fetch(`${base}models.json`).then((r) => {
      if (!r.ok) throw new Error(`models.json: ${r.status}`);
      return r.json() as Promise<Record<string, ManifestEntry>>;
    }),
    fetch(`${base}models.bin`).then((r) => {
      if (!r.ok) throw new Error(`models.bin: ${r.status}`);
      return r.arrayBuffer();
    }),
  ]);
  const file = unpackModels(await unzipped(bin));
  // Models made the same way share their data in the file, and so in memory: an army's limbs are kept once.
  const pieces = new Map<string, BufferGeometry | null>();
  const piece = (range: readonly [number, number]): BufferGeometry | null => {
    const key = range.join();
    let g = pieces.get(key);
    if (g === undefined) pieces.set(key, (g = geometry(file, range)));
    return g;
  };
  const out = new Map<string, Model>();
  for (const [id, e] of Object.entries(manifest)) {
    const body = piece(e.body);
    if (body) out.set(id, { height: e.height, body, team: piece(e.team), pivot: e.pivot ?? null, smoke: e.smoke ?? [], mount: e.mount ?? null, ...(e.spots ? { spots: e.spots } : {}) });
  }
  return out;
}
