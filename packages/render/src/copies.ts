/**
 * Instanced meshes that send the graphics card only what they draw (decision
 * 0085). Left alone, an InstancedMesh uploads its whole room every frame: for all
 * units and buildings together that was 20 MB a frame, and now and then the
 * upload queue filled up and a frame waited for it.
 */
import { InstancedMesh, type BufferGeometry, type InstancedBufferAttribute, type Material } from 'three/webgpu';

/**
 * Three.js puts up to 64 KB of matrices (1024 copies) in a uniform buffer, which it
 * writes in full for every pass of every frame, changed or not. With more room
 * than that it uses a vertex buffer, written only when it changes.
 */
const LEAST_ROOM = 1025;

/** An instanced mesh with room for at least `capacity` copies. */
export function copiesOf<G extends BufferGeometry, M extends Material>(geometry: G, material: M, capacity: number): InstancedMesh<G, M> {
  return new InstancedMesh(geometry, material, Math.max(capacity, LEAST_ROOM));
}

function upload(a: InstancedBufferAttribute, count: number): void {
  // Ranges of frames that were never drawn are out of date.
  a.clearUpdateRanges();
  a.addUpdateRange(0, count * a.itemSize);
  a.needsUpdate = true;
}

/** Meshes that have been through a frame, so the renderer has made what it needs for them. */
const prepared = new WeakSet<InstancedMesh>();

/**
 * Draws the first `count` copies, uploading their matrices and colours. A mesh
 * without copies is hidden: the renderer would go through it in every pass of
 * every frame for nothing, and most looks of buildings are not on the map
 * (decision 0086). Its first frame it passes through all the same, so the
 * renderer prepares it while the match opens and not when it first appears.
 */
export function showCopies(mesh: InstancedMesh, count: number): void {
  mesh.count = count;
  mesh.visible = count > 0 || !prepared.has(mesh);
  prepared.add(mesh);
  if (count === 0) return;
  upload(mesh.instanceMatrix, count);
  if (mesh.instanceColor) upload(mesh.instanceColor, count);
}
