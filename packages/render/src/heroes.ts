/**
 * What tells a hero from its soldiers on the field (decision 0076): a ring in
 * its side's colour shows how far it steadies them, and each soldier it helps
 * has a small gold mark at its feet. The hero itself is a figure like theirs
 * (soldiers.ts, decision 0085).
 */
import { heroAuraMilli } from '@truce-or-war/content';
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, RingGeometry, type Group,
} from 'three/webgpu';
import { LEVEL, followSlope, type Footing } from './footing.js';
import { noShadow } from './lighting.js';
import { TEAM_COLORS } from './palette.js';
import type { Heightfield } from './terrain.js';
import { WATER_LEVEL } from './water.js';

/** The aura's ring: dashes round the circle, their share of it, width in tiles, and how fast it turns (radians per second). */
const DASHES = 40;
const DASH_STEPS = 3;
const DASH_SHARE = 0.62;
const RING_WIDTH = 0.16;
const RING_TURN = 0.05;
const RING_OPACITY = 0.42;
const RING_OPACITY_SELECTED = 0.85;
const MAX_RINGS = 16;

export interface Heroes {
  /** Nation index per side, from the digest. */
  setNations(nations: readonly number[]): void;
  /** Starts a frame: nothing laid yet. */
  begin(time: number): void;
  /** The ring of a living hero's aura. */
  aura(owner: number, x: number, z: number, selected: boolean): void;
  /** The mark at the feet of a soldier the hero helps, on the slope it stands on. */
  mark(x: number, y: number, z: number, ground?: Readonly<Footing>): void;
  /** Uploads what was laid this frame. */
  commit(): void;
}

export function createHeroes(parent: Group, hf: Heightfield, marks: number, sides: readonly number[] = TEAM_COLORS): Heroes {
  const colors = sides.map((hex) => new Color(hex));

  // Aura rings: dashes laid on the ground, rebuilt every frame as the hero walks.
  interface Ring { readonly mesh: Mesh; readonly material: MeshBasicNodeMaterial; readonly pos: BufferAttribute }
  const rings: Ring[] = [];
  const quads = DASHES * DASH_STEPS;
  const ring = (i: number): Ring => {
    let r = rings[i];
    if (r) return r;
    const pos = new BufferAttribute(new Float32Array(DASHES * (DASH_STEPS + 1) * 2 * 3), 3);
    const index: number[] = [];
    for (let d = 0; d < DASHES; d++) {
      for (let s = 0; s < DASH_STEPS; s++) {
        const a = (d * (DASH_STEPS + 1) + s) * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', pos);
    geo.setIndex(index);
    geo.setDrawRange(0, quads * 6);
    const material = new MeshBasicNodeMaterial({ transparent: true, opacity: RING_OPACITY, depthWrite: false, side: DoubleSide });
    const m = noShadow(new Mesh(geo, material));
    m.frustumCulled = false;
    m.renderOrder = 8;
    parent.add(m);
    r = { mesh: m, material, pos };
    rings[i] = r;
    return r;
  };
  let ringCount = 0;

  const markMesh = noShadow(new InstancedMesh(
    new RingGeometry(0.34, 0.42, 4).rotateX(-Math.PI / 2), new MeshBasicNodeMaterial({ color: 0xf0c04a, transparent: true, opacity: 0.75, depthWrite: false }), marks,
  ));
  markMesh.name = 'hero-marks';
  markMesh.count = 0;
  markMesh.frustumCulled = false;
  markMesh.renderOrder = 8;
  parent.add(markMesh);
  let markCount = 0;

  let nations: readonly number[] = [];
  let now = 0;
  const t = new Matrix4();
  const tint = new Color();

  return {
    setNations(n) {
      nations = n;
    },
    begin(time) {
      now = time;
      ringCount = 0;
      markCount = 0;
    },
    aura(owner, x, z, selected) {
      if (ringCount >= MAX_RINGS) return;
      // Some nations' heroes reach further (decision 0083).
      const reach = heroAuraMilli(nations[owner] ?? -1) / 1000;
      const r = ring(ringCount++);
      const arr = r.pos.array as Float32Array;
      let o = 0;
      for (let d = 0; d < DASHES; d++) {
        for (let s = 0; s <= DASH_STEPS; s++) {
          const a = ((d + (s / DASH_STEPS) * DASH_SHARE) / DASHES) * Math.PI * 2 + now * RING_TURN;
          for (const rad of [reach - RING_WIDTH, reach]) {
            const px = x + Math.sin(a) * rad;
            const pz = z + Math.cos(a) * rad;
            arr[o++] = px;
            arr[o++] = Math.max(hf.sample(px, pz), WATER_LEVEL) + 0.09;
            arr[o++] = pz;
          }
        }
      }
      r.pos.needsUpdate = true;
      r.material.color.copy(colors[owner % colors.length]!).lerp(tint.setHex(0xf6d884), 0.35);
      r.material.opacity = (selected ? RING_OPACITY_SELECTED : RING_OPACITY) * (0.9 + 0.1 * Math.sin(now * 2));
    },
    mark(x, y, z, ground = LEVEL) {
      if (markCount >= marks) return;
      t.makeTranslation(x, y + 0.05, z);
      followSlope(t.elements, 0, ground);
      t.toArray(markMesh.instanceMatrix.array as Float32Array, markCount++ * 16);
    },
    commit() {
      rings.forEach((r, i) => {
        r.mesh.visible = i < ringCount;
      });
      markMesh.count = markCount;
      markMesh.visible = markCount > 0;
      markMesh.instanceMatrix.needsUpdate = true;
    },
  };
}
