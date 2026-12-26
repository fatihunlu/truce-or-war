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
  const file = unpackModels(bin);
  const out = new Map<string, Model>();
  for (const [id, e] of Object.entries(manifest)) {
    const body = geometry(file, e.body);
    if (body) out.set(id, { height: e.height, body, team: geometry(file, e.team), pivot: e.pivot ?? null, smoke: e.smoke ?? [], mount: e.mount ?? null, ...(e.spots ? { spots: e.spots } : {}) });
  }
  return out;
}
