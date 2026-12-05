/**
 * Towers on an upgrade path (decision 0051): the gun on a bombard tower, and
 * where shots leave each kind of tower. The tower bodies themselves are model
 * looks per path and level ('building:tower:<path>@<level>', built by
 * tools/src/asset-recipes.ts).
 */
import { BoxGeometry, BufferAttribute, type BufferGeometry, Color, CylinderGeometry, SphereGeometry } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Height of the archers' fighting top and of the gun platform (tools/src/asset-recipes.ts ARCHERY_FLOOR, BOMBARD_FLOOR). */
export const ARCHERY_FLOOR = 1.01 * 1.3 + 1.01 * 1.2;
export const BOMBARD_FLOOR = 1.01 * 1.5 + 1.01 * 1.38;

/** Where a tower's shots leave it, above the ground: from the archers' bows, or the gun's muzzle. */
export function towerShotHeight(path: string): number {
  if (path === 'archery') return ARCHERY_FLOOR + 0.45;
  if (path === 'bombard') return BOMBARD_FLOOR + 0.42;
  return 3.4;
}

const WOOD = new Color(0x6b4a2e);
const DARK_WOOD = new Color(0x4a3322);
const IRON = new Color(0x2b2d31);
const BRASS = new Color(0xb08d3c);

/** Gives every vertex of `g` one colour, for a merged, vertex-coloured model. */
function paint(g: BufferGeometry, c: Color): BufferGeometry {
  const geo = g.index ? g.toNonIndexed() : g;
  geo.deleteAttribute('uv');
  const n = geo.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new BufferAttribute(col, 3));
  return geo;
}

/**
 * A field gun on its carriage, muzzle toward +z, standing on y = 0: two
 * cheeks, an axle with spoked-looking wheels, a tapered iron barrel raised a
 * little, with a muzzle swell, a brass band and a knob at the breech.
 */
export function cannonGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    // Carriage cheek: a plank sloping down to the trail.
    parts.push(paint(new BoxGeometry(0.07, 0.2, 0.72).rotateX(-0.18).translate(side * 0.15, 0.2, -0.08), WOOD));
    // Wheel with a darker rim.
    parts.push(paint(new CylinderGeometry(0.17, 0.17, 0.06, 10).rotateZ(Math.PI / 2).translate(side * 0.24, 0.17, 0.12), DARK_WOOD));
    parts.push(paint(new CylinderGeometry(0.05, 0.05, 0.08, 6).rotateZ(Math.PI / 2).translate(side * 0.25, 0.17, 0.12), IRON));
  }
  parts.push(paint(new BoxGeometry(0.42, 0.05, 0.05).translate(0, 0.15, 0.12), IRON));
  parts.push(paint(new BoxGeometry(0.26, 0.06, 0.3).translate(0, 0.08, -0.38), WOOD));
  // The barrel: breech wide, muzzle narrower, tilted up a few degrees.
  const tilt = -0.12;
  const barrel = new CylinderGeometry(0.075, 0.115, 0.9, 10).rotateX(Math.PI / 2);
  const swell = new CylinderGeometry(0.095, 0.095, 0.08, 10).rotateX(Math.PI / 2).translate(0, 0, 0.44);
  const band = new CylinderGeometry(0.122, 0.122, 0.05, 10).rotateX(Math.PI / 2).translate(0, 0, -0.22);
  const knob = new SphereGeometry(0.06, 8, 6).translate(0, 0, -0.5);
  for (const [g, c] of [[barrel, IRON], [swell, IRON], [band, BRASS], [knob, IRON]] as const) parts.push(paint(g.rotateX(tilt).translate(0, 0.34, 0.08), c));
  const merged = mergeGeometries(parts);
  merged.computeVertexNormals();
  return merged;
}
