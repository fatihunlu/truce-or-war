/**
 * One drawn shape in many copies whose vertex shader reads a row of numbers per
 * copy (decision 0085): soldiers' figures and siege engines. Room grows with need.
 */
import { DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, type BufferGeometry, type Group, type Material } from 'three/webgpu';

const FIRST_ROOM = 32;

export interface Crowd {
  readonly mesh: Mesh<InstancedBufferGeometry>;
  /** This frame's rows; set after `add`, which may replace it. */
  data(): Float32Array;
  begin(): void;
  /** Where the next copy's row starts in `data()`. */
  add(): number;
  /** Uploads this frame's rows. */
  commit(): void;
}

/** `rows` names the shader's attributes, four floats each, in the order they lie in a copy's row. */
export function createCrowd(parent: Group, name: string, shape: BufferGeometry, rows: readonly string[], material: Material): Crowd {
  const stride = rows.length * 4;
  let room = FIRST_ROOM;
  let count = 0;
  let data: Float32Array;
  let buffer: InstancedInterleavedBuffer;
  const build = (): InstancedBufferGeometry => {
    const g = new InstancedBufferGeometry();
    for (const [key, a] of Object.entries(shape.attributes)) g.setAttribute(key, a);
    data = new Float32Array(room * stride);
    buffer = new InstancedInterleavedBuffer(data, stride, 1);
    buffer.setUsage(DynamicDrawUsage);
    rows.forEach((row, i) => g.setAttribute(row, new InterleavedBufferAttribute(buffer, 4, i * 4)));
    g.instanceCount = 0;
    return g;
  };
  const mesh = new Mesh(build(), material);
  mesh.name = name;
  mesh.frustumCulled = false; // Copies move; a fixed bound would cull wrongly.
  mesh.visible = false;
  parent.add(mesh);
  return {
    mesh,
    data: () => data,
    begin() {
      count = 0;
    },
    add() {
      if (count >= room) {
        // Twice the room, keeping the rows written so far this frame.
        const written = data;
        const old = mesh.geometry;
        room *= 2;
        mesh.geometry = build();
        data.set(written);
        old.dispose();
      }
      return count++ * stride;
    },
    commit() {
      mesh.geometry.instanceCount = count;
      mesh.visible = count > 0;
      if (count === 0) return;
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, count * stride);
      buffer.needsUpdate = true;
    },
  };
}
