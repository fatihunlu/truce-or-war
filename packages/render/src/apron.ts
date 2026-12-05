/**
 * Land past the map edge (terrain look plan, phase 6). Cosmetic only: no
 * unit, building or order ever reaches it.
 *
 * - A ring of ground around the map in square cells that grow away from the
 *   edge: half a tile at the edge, 128 tiles at the rim, 512 tiles out, so the
 *   camera never sees past it. Where the cell size doubles, the coarser
 *   cell's inner edge takes the finer ring's middle vertex, so there are no
 *   cracks.
 * - A tuck: half a tile inside the map edge, just under the map's own
 *   ground, so a sliver between the two meshes never shows the sky.
 * - Height (`apronHeight`): the map's own height at the nearest edge point,
 *   carried a few tiles out, then rolling land that rises to gentle hills
 *   and, from about 20 tiles out, ranges of faceted mountains with gaps
 *   between them. A lake on the edge runs on a few tiles before the land
 *   rises out of it; a mountain on the edge runs on as a short ridge. What
 *   continues the map's own content stays within CONTINUE_REACH tiles, under
 *   the clouds that spill over an unexplored edge (clouds.ts).
 * - Vertices farther out are nudged sideways a little, so the facets of
 *   distant hills are irregular rather than a grid.
 *
 * Shading is the map's ground shader (terrain.ts), which fades the map's own
 * data out past the edge, greys the land a little so the playable edge reads,
 * and lets the haze take it over with distance.
 */
import { BufferAttribute, BufferGeometry } from 'three/webgpu';
import { fbm, hash2, ridged, smoothstep as smooth } from './noise.js';

/** Rings of square cells around the map, edge outward: cell size in tiles and how many rings of it. */
export const APRON_RINGS: readonly { readonly size: number; readonly count: number }[] = [
  { size: 0.5, count: 4 },
  { size: 1, count: 6 },
  { size: 2, count: 4 },
  { size: 4, count: 4 },
  { size: 8, count: 4 },
  { size: 16, count: 4 },
  { size: 32, count: 4 },
  { size: 64, count: 2 },
  { size: 128, count: 1 },
];
/** How far inside the map edge the tuck reaches, and how far under the map's ground it sits. */
export const TUCK = 0.5;
export const TUCK_DEPTH = 0.4;
/** The map's own content (heights of lakes, hills and mountains at the edge) fades out within this many tiles of the edge. */
export const CONTINUE_REACH = 14;

/** Distance from (x, z) to the map rectangle [0, width] x [0, height]; 0 on or inside it. */
export function outsideDistance(x: number, z: number, width: number, height: number): number {
  const dx = Math.max(-x, 0, x - width);
  const dz = Math.max(-z, 0, z - height);
  return Math.sqrt(dx * dx + dz * dz);
}

/**
 * Height of the land at (x, z), inside or outside the map. `edge` gives the
 * map's ground height at a point on or inside the map; inside the map this is
 * just `edge`. `waterLevel` is the lakes' surface: generated land stays above
 * it, so only lakes that touch the edge run on past it.
 */
export function apronHeight(edge: (x: number, z: number) => number, width: number, height: number, seed: number, waterLevel: number): (x: number, z: number) => number {
  return (x, z) => {
    const ex = Math.min(width, Math.max(0, x));
    const ez = Math.min(height, Math.max(0, z));
    const at = edge(ex, ez);
    const dx = x - ex;
    const dz = z - ez;
    if (dx === 0 && dz === 0) return at;
    const d = Math.sqrt(dx * dx + dz * dz);
    // Generated land: the map's own rolling plains (same noise, so the edge carries on), lifted clear of the water.
    const rolling = fbm(x / 30, z / 30, seed + 3) * 0.5 + fbm(x / 7, z / 7, seed + 5, 2) * 0.08 + (waterLevel + 0.8);
    const hills = smooth(3, 26, d) * (1.1 + fbm(x / 11, z / 11, seed + 611, 3));
    // Ranges: ridged crests, tallest far out, broken by broad gaps.
    const range = smooth(16, 70, d) * smooth(-0.3, 0.25, fbm(x / 70, z / 70, seed + 617, 2));
    const mountains = range * (2 + 15 * ridged(x / 24, z / 24, seed + 623, 4));
    const generated = rolling + hills + mountains;
    // The map's edge: its own height first, handing over to the generated land over a length that wanders along the edge
    // (so a lake on the edge ends in a natural shore, not a straight line).
    const t = smooth(0, 7 + 9 * (fbm(x / 9, z / 9, seed + 601, 2) * 0.5 + 0.5), d);
    let h = at + (generated - at) * t;
    // A mountain on the edge runs on as a short ridge (the map's mountains are high ground under their rock masses).
    const high = Math.max(0, at - 1.2);
    h += high * smooth(0, 5, d) * (1 - smooth(6, CONTINUE_REACH, d)) * (0.7 + 0.6 * ridged(x / 6, z / 6, seed + 631, 2));
    return h;
  };
}

export interface ApronMesh {
  readonly geometry: BufferGeometry;
  /** Re-reads heights near the edge in the tile range [x0, x1] x [z0, z1] (after levelling near the edge). */
  refresh(x0: number, z0: number, x1: number, z1: number): void;
}

/** Sideways nudge of a vertex, in tiles: none near the edge, growing with distance. */
function jitter(qx: number, qz: number, d: number, seed: number): [number, number] {
  if (d < 2) return [0, 0];
  const amp = Math.min(d * 0.03, 8);
  return [(hash2(qx, qz, seed + 641) - 0.5) * 2 * amp, (hash2(qx, qz, seed + 643) - 0.5) * 2 * amp];
}

/**
 * The apron's geometry: the tuck strip, then APRON_RINGS outward. Heights
 * come from `heightAt` (apronHeight); tuck vertices inside the map sit
 * TUCK_DEPTH under it. Indexed, with smooth normals from the height function.
 */
export function createApron(width: number, height: number, heightAt: (x: number, z: number) => number, seed: number, rings = APRON_RINGS): ApronMesh {
  const xs: number[] = [];
  const zs: number[] = [];
  const ds: number[] = [];
  const inner: boolean[] = [];
  const index: number[] = [];
  const ids = new Map<number, number>();
  // Vertex keys on a half-tile lattice (the finest cell), offset so they stay positive.
  const OFF = 4096;
  const vertex = (x: number, z: number): number => {
    const qx = Math.round(x * 2);
    const qz = Math.round(z * 2);
    const key = (qx + OFF) * 16384 + (qz + OFF);
    let id = ids.get(key);
    if (id !== undefined) return id;
    id = xs.length;
    ids.set(key, id);
    const d = outsideDistance(x, z, width, height);
    const [jx, jz] = jitter(qx, qz, d, seed);
    xs.push(x + jx);
    zs.push(z + jz);
    ds.push(d);
    inner.push(x > 0 && z > 0 && x < width && z < height);
    return id;
  };

  // The tuck, then the rings; each ring wraps the rectangle [x0, x1] x [z0, z1].
  let x0 = TUCK;
  let z0 = TUCK;
  let x1 = width - TUCK;
  let z1 = height - TUCK;
  let prev = TUCK;
  const all = [{ size: TUCK, count: 1 }, ...rings];
  for (const ring of all) {
    for (let c = 0; c < ring.count; c++) {
      // A coarser ring needs the rectangle to split into its cells; otherwise keep the finer size.
      let s = ring.size;
      const fits = (v: number): boolean => Math.abs(v / s - Math.round(v / s)) < 1e-9;
      if (s > prev && !(fits(x1 - x0) && fits(z1 - z0))) s = prev;
      const finer = prev < s;
      const X0 = x0 - s;
      const Z0 = z0 - s;
      const nx = Math.round((x1 - x0) / s) + 2;
      const nz = Math.round((z1 - z0) / s) + 2;
      for (let j = 0; j < nz; j++) {
        for (let i = 0; i < nx; i++) {
          const cx = X0 + i * s;
          const cz = Z0 + j * s;
          if (i > 0 && i < nx - 1 && j > 0 && j < nz - 1) continue;
          // Corners counter-clockwise seen from above (x right, z toward the viewer): A, D, C, B faces up.
          const a: [number, number] = [cx, cz];
          const dd: [number, number] = [cx, cz + s];
          const cc: [number, number] = [cx + s, cz + s];
          const b: [number, number] = [cx + s, cz];
          const poly: [number, number][] = [a];
          // Each side cell touches the inner rectangle along one edge; with a finer ring inside, that edge has a middle vertex.
          const side = i > 0 && i < nx - 1 ? (j === 0 ? 'south' : j === nz - 1 ? 'north' : null) : j > 0 && j < nz - 1 ? (i === 0 ? 'east' : i === nx - 1 ? 'west' : null) : null;
          const mid = (p: [number, number], q: [number, number]): [number, number] => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
          // Edge A-D is the cell's west side, D-C its +z side, C-B its east side, B-A its -z side.
          if (finer && side === 'west') poly.push(mid(a, dd));
          poly.push(dd);
          if (finer && side === 'south') poly.push(mid(dd, cc));
          poly.push(cc);
          if (finer && side === 'east') poly.push(mid(cc, b));
          poly.push(b);
          if (finer && side === 'north') poly.push(mid(b, a));
          // Fan from a corner that is not an end of the split edge.
          const start = side === 'west' || side === 'north' ? poly.indexOf(cc) : 0;
          const ring2 = [...poly.slice(start), ...poly.slice(0, start)].map(([x, z]) => vertex(x, z));
          for (let k = 1; k < ring2.length - 1; k++) index.push(ring2[0]!, ring2[k]!, ring2[k + 1]!);
        }
      }
      x0 = X0;
      z0 = Z0;
      x1 += s;
      z1 += s;
      prev = s;
    }
  }

  const n = xs.length;
  const position = new BufferAttribute(new Float32Array(n * 3), 3);
  const normal = new BufferAttribute(new Float32Array(n * 3), 3);
  const write = (v: number): void => {
    const x = xs[v]!;
    const z = zs[v]!;
    const y = heightAt(x, z) - (inner[v] ? TUCK_DEPTH : 0);
    position.setXYZ(v, x, y, z);
    // Smooth normal from the height function, over a step that grows with the cells.
    const e = Math.max(0.25, ds[v]! * 0.06);
    const gx = heightAt(x + e, z) - heightAt(x - e, z);
    const gz = heightAt(x, z + e) - heightAt(x, z - e);
    const l = Math.sqrt(gx * gx + 4 * e * e + gz * gz);
    normal.setXYZ(v, -gx / l, (2 * e) / l, -gz / l);
  };
  for (let v = 0; v < n; v++) write(v);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  geometry.setIndex(index);
  geometry.computeBoundingSphere();

  return {
    geometry,
    refresh(rx0, rz0, rx1, rz1) {
      let any = false;
      for (let v = 0; v < n; v++) {
        if (ds[v]! > CONTINUE_REACH + 2) continue;
        const ex = Math.min(width, Math.max(0, xs[v]!));
        const ez = Math.min(height, Math.max(0, zs[v]!));
        if (ex < rx0 - 1 || ex > rx1 + 1 || ez < rz0 - 1 || ez > rz1 + 1) continue;
        write(v);
        any = true;
      }
      if (!any) return;
      position.needsUpdate = true;
      normal.needsUpdate = true;
    },
  };
}
