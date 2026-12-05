/**
 * Chimney smoke (terrain look plan, phase 7). Cosmetic only.
 *
 * Each chimney in sight sends up a train of small low-poly puffs that rise,
 * swell, drift off with the wind and shrink away. The motion runs in the
 * shader from the animation clock: the CPU only lists the chimneys each
 * frame. A house's fire burns low now and then (no smoke for a while); where
 * someone works inside, it never does.
 */
import { Color, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, MeshLambertNodeMaterial, type Group } from 'three/webgpu';
import { color, cos, float, fract, instancedBufferAttribute, mix, positionGeometry, sin, smoothstep, uniform, vec3 } from 'three/tsl';
import { noShadow } from './lighting.js';

/** Puffs in the air per chimney at once. */
export const PUFFS = 10;
/** Seconds from a puff leaving the chimney to it being gone. */
export const PUFF_LIFE = 6.5;
export const MAX_CHIMNEYS = 512;
/** Which way the smoke drifts (x, z), unit length: to the right of the screen and a little away from the camera. */
export const WIND: readonly [number, number] = [0.86, -0.51];
/** How high a puff rises and how far it drifts over its life, in tiles. */
const RISE = 2.4;
const DRIFT = 1.7;
/** Smoke strength for a house fire, and where someone works inside. */
export const HOUSE_SMOKE = 0.8;
export const BUSY_SMOKE = 1;

export interface Smoke {
  readonly mesh: InstancedMesh;
  /** Starts this frame's list of chimneys. */
  begin(): void;
  /**
   * A chimney mouth at (x, y, z). `strength` scales the puffs; `seed` (the
   * building's handle) keeps its puffs' timing steady from frame to frame.
   * `steady` fires never burn low.
   */
  add(x: number, y: number, z: number, strength: number, seed: number, steady: boolean): void;
  commit(): void;
  /** Animation clock in seconds. */
  setTime(time: number): void;
}

/** A fixed fraction in [0, 1) from an integer: each chimney's own beat. */
export function chimneyBeat(seed: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 0x100000000;
}

export function createSmoke(parent: Group): Smoke {
  const time = uniform(0);
  const capacity = MAX_CHIMNEYS * PUFFS;
  // Per puff: the chimney's mouth (x, y, z) and the puff's phase in the train (chimney beat + slot / PUFFS);
  // then its strength and whether the fire is steady (1) or not (0). The instance matrices stay at identity.
  const mouthData = new Float32Array(capacity * 4);
  const mouthAttr = new InstancedBufferAttribute(mouthData, 4);
  const puffData = new Float32Array(capacity * 2);
  const puffAttr = new InstancedBufferAttribute(puffData, 2);
  const geometry = new IcosahedronGeometry(1, 0);
  const mouth = instancedBufferAttribute<'vec4'>(mouthAttr, 'vec4');
  const puff = instancedBufferAttribute<'vec2'>(puffAttr, 'vec2');
  const phase = mouth.w;
  const strength = puff.x;
  const steady = puff.y;

  const age = fract(time.div(PUFF_LIFE).add(phase));
  // The fire burns low for a while now and then: judged when the puff was born, so puffs in the air carry on.
  const born = time.sub(age.mul(PUFF_LIFE));
  const burning = steady.max(smoothstep(-0.8, -0.45, sin(born.mul(0.05).add(phase.mul(6.2831853)))));
  // Each puff its own size and turn, so the train does not read as a row of beads.
  const jitter = fract(phase.mul(7.31));
  const swell = smoothstep(0, 0.5, age).mul(0.2).add(0.05);
  const fade = float(1).sub(smoothstep(0.65, 1, age));
  const size = swell.mul(fade).mul(strength).mul(burning).mul(jitter.mul(0.5).add(0.75));
  const drift = age.mul(age).mul(DRIFT);
  // Sideways sway that grows as the puff rises, out of step from puff to puff.
  const sway = age.mul(0.22);
  const wobble = vec3(sin(time.mul(1.1).add(jitter.mul(20))).mul(sway), 0, cos(time.mul(0.8).add(jitter.mul(13))).mul(sway.mul(0.6)));
  const offset = vec3(drift.mul(WIND[0]), age.mul(RISE).mul(strength), drift.mul(WIND[1])).add(wobble);
  const turn = jitter.mul(6.2831853).add(age.mul(1.5));
  const p = positionGeometry;
  const turned = vec3(p.x.mul(cos(turn)).sub(p.z.mul(sin(turn))), p.y.mul(0.85), p.x.mul(sin(turn)).add(p.z.mul(cos(turn))));

  const material = new MeshLambertNodeMaterial({ flatShading: true });
  material.positionNode = turned.mul(size).add(mouth.xyz).add(offset);
  // Sooty just out of the chimney, paler as it thins out; partly self-lit, so its facets stay soft.
  const tone = mix(color(new Color(0x8a8681)), color(new Color(0xdedcd8)), smoothstep(0, 0.6, age));
  material.colorNode = tone.mul(0.62);
  material.emissiveNode = tone.mul(0.4);

  const mesh = noShadow(new InstancedMesh(geometry, material, capacity));
  mesh.name = 'smoke';
  mesh.userData.mouths = mouthAttr;
  mesh.userData.puffs = puffAttr;
  mesh.count = 0;
  mesh.frustumCulled = false;
  parent.add(mesh);
  let n = 0;

  return {
    mesh,
    begin() {
      n = 0;
    },
    add(x, y, z, s, seed, isSteady) {
      if (n + PUFFS > capacity) return;
      const beat = chimneyBeat(seed);
      for (let k = 0; k < PUFFS; k++, n++) {
        mouthData[n * 4] = x;
        mouthData[n * 4 + 1] = y;
        mouthData[n * 4 + 2] = z;
        mouthData[n * 4 + 3] = beat + k / PUFFS;
        puffData[n * 2] = s;
        puffData[n * 2 + 1] = isSteady ? 1 : 0;
      }
    },
    commit() {
      mesh.count = n;
      mouthAttr.needsUpdate = true;
      puffAttr.needsUpdate = true;
    },
    setTime(t) {
      time.value = t;
    },
  };
}
