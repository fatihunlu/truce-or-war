/**
 * Placement ghost: a translucent footprint box that follows the mouse while
 * placing a building, green when the Worker reports the spot valid, red
 * otherwise. Cosmetic only.
 */
import { BUILDING_KINDS } from '@truce-or-war/content';
import { BoxGeometry, Mesh, MeshBasicNodeMaterial, type Group } from 'three/webgpu';
import type { Heightfield } from './terrain.js';

const VALID = 0x5fd16b;
const INVALID = 0xe0523f;

export interface Ghost {
  /** Shows `kind` with its footprint origin at (tileX, tileY), or hides with kind -1. */
  set(kind: number, tileX: number, tileY: number, valid: boolean): void;
}

export function createGhost(parent: Group, hf: Heightfield): Ghost {
  const material = new MeshBasicNodeMaterial({ color: VALID, transparent: true, opacity: 0.45, depthWrite: false });
  const mesh = new Mesh(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), material);
  mesh.visible = false;
  mesh.renderOrder = 10;
  parent.add(mesh);
  return {
    set(kind, tileX, tileY, valid) {
      const k = BUILDING_KINDS[kind];
      if (!k) {
        mesh.visible = false;
        return;
      }
      const x = tileX + k.size / 2;
      const z = tileY + k.size / 2;
      mesh.scale.set(k.size, 0.9, k.size);
      mesh.position.set(x, hf.sample(x, z), z);
      material.color.setHex(valid ? VALID : INVALID);
      mesh.visible = true;
    },
  };
}
