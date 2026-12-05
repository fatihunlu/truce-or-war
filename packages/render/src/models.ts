/**
 * Models built by tools/src/build-assets.ts. Each has a body in its own
 * colours and, usually, a grey part that the renderer tints with the side's
 * colour. Positions are in tile units, base at y = 0, facing +z.
 */
import { BufferAttribute, BufferGeometry } from 'three/webgpu';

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
}

export type Models = ReadonlyMap<string, Model>;

interface ManifestEntry {
  readonly height: number;
  /** [first float, vertex count] of interleaved x y z r g b data. */
  readonly body: readonly [number, number];
  readonly team: readonly [number, number];
  readonly pivot?: readonly [number, number, number];
  readonly smoke?: readonly (readonly [number, number, number])[];
  readonly mount?: readonly [number, number, number];
}

function geometry(data: Float32Array, [start, count]: readonly [number, number]): BufferGeometry | null {
  if (count === 0) return null;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  for (let v = 0; v < count; v++) {
    for (let c = 0; c < 3; c++) {
      pos[v * 3 + c] = data[start + v * 6 + c]!;
      col[v * 3 + c] = data[start + v * 6 + 3 + c]!;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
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
  const data = new Float32Array(bin);
  const out = new Map<string, Model>();
  for (const [id, e] of Object.entries(manifest)) {
    const body = geometry(data, e.body);
    if (body) out.set(id, { height: e.height, body, team: geometry(data, e.team), pivot: e.pivot ?? null, smoke: e.smoke ?? [], mount: e.mount ?? null });
  }
  return out;
}
