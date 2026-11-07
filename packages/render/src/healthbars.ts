/**
 * Health bars: a dark back plate and a coloured fill per damaged or
 * selected entity, floating above it. Two instanced meshes, rebuilt each
 * frame like the units. The fill colour moves from green through yellow
 * to red as hit points fall.
 */
import { BoxGeometry, Color, InstancedMesh, MeshBasicNodeMaterial, type Group } from 'three/webgpu';

export interface HealthBars {
  begin(): void;
  /** Adds a bar centred at (x, y, z), `width` tiles wide, filled to hpMilli / 1000. */
  add(x: number, y: number, z: number, width: number, hpMilli: number): void;
  commit(): void;
}

const HEIGHT = 0.09;
const DEPTH = 0.03;
/** Bars tilt to face the fixed camera (pitch 56 degrees, looking toward -z). */
const PITCH = (56 * Math.PI) / 180;
const C = Math.cos(PITCH);
const S = Math.sin(PITCH);

export function createHealthBars(parent: Group, capacity: number): HealthBars {
  const geo = new BoxGeometry(1, HEIGHT, DEPTH);
  const back = new InstancedMesh(geo, new MeshBasicNodeMaterial({ color: 0x1a1a1a }), capacity);
  const fill = new InstancedMesh(geo, new MeshBasicNodeMaterial({ color: 0xffffff }), capacity);
  for (const m of [back, fill]) {
    m.count = 0;
    m.frustumCulled = false;
    m.renderOrder = 10;
    parent.add(m);
  }
  fill.setColorAt(0, new Color(0x55c04a));
  const tmp = new Color();
  const green = new Color(0x55c04a);
  const yellow = new Color(0xe8c547);
  const red = new Color(0xd8463b);
  let n = 0;

  const put = (arr: Float32Array, i: number, sx: number, x: number, y: number, z: number): void => {
    const o = i * 16;
    arr.fill(0, o, o + 16);
    // Scale x, then rotate about x so the bar's front (+z) faces the camera.
    arr[o] = sx;
    arr[o + 5] = C;
    arr[o + 6] = -S;
    arr[o + 9] = S;
    arr[o + 10] = C;
    arr[o + 12] = x;
    arr[o + 13] = y;
    arr[o + 14] = z;
    arr[o + 15] = 1;
  };

  return {
    begin() {
      n = 0;
    },
    add(x, y, z, width, hpMilli) {
      if (n >= capacity) return;
      const f = Math.min(1, Math.max(0, hpMilli / 1000));
      put(back.instanceMatrix.array as Float32Array, n, width + 0.06, x, y, z);
      // The fill grows from the left edge and sits just in front of the plate, toward the camera.
      put(fill.instanceMatrix.array as Float32Array, n, Math.max(0.001, width * f), x - (width * (1 - f)) / 2, y + S * DEPTH, z + C * DEPTH);
      if (f > 0.5) tmp.copy(yellow).lerp(green, (f - 0.5) * 2);
      else tmp.copy(red).lerp(yellow, f * 2);
      const ca = fill.instanceColor!.array as Float32Array;
      ca[n * 3] = tmp.r;
      ca[n * 3 + 1] = tmp.g;
      ca[n * 3 + 2] = tmp.b;
      n++;
    },
    commit() {
      back.count = n;
      fill.count = n;
      back.instanceMatrix.needsUpdate = true;
      fill.instanceMatrix.needsUpdate = true;
      fill.instanceColor!.needsUpdate = true;
    },
  };
}
