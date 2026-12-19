/**
 * Placement ghost: the building's own model, see-through and tinted green
 * when the Worker reports the spot valid (red otherwise), over a faint
 * footprint plate. Without models, a tinted box. Trees and hills in front
 * do not hide it: the plate and a faint silhouette of the shape draw over
 * them, so the verdict reads in a forest too (decision 0070). Cosmetic only.
 */
import { BUILDING_KINDS } from '@truce-or-war/content';
import { BoxGeometry, type BufferGeometry, Color, Group, Mesh, MeshBasicNodeMaterial, MeshLambertNodeMaterial } from 'three/webgpu';
import { mix, uniform, vertexColor } from 'three/tsl';
import type { Models } from './models.js';
import type { Heightfield } from './terrain.js';

const VALID = 0x5fd16b;
const INVALID = 0xe0523f;
/** How strongly the tint covers the model's own colours. */
const TINT = 0.45;
const MODEL_OPACITY = 0.6;
const PLATE_OPACITY = 0.3;
/** Opacity of the silhouette drawn over whatever stands in front of the ghost. */
export const THROUGH_OPACITY = 0.3;

export interface Ghost {
  /** Shows `kind` with its footprint origin at (tileX, tileY), or hides with kind -1. */
  set(kind: number, tileX: number, tileY: number, valid: boolean): void;
}

export function createGhost(parent: Group, hf: Heightfield, models: Models | null = null, modelId: (kind: number) => string = (kind) => `building:${BUILDING_KINDS[kind]!.id}`): Ghost {
  const tint = uniform(new Color(VALID));
  // The model keeps its colours under a light tint; depth writes keep its own faces from showing through each other.
  const modelMat = new MeshLambertNodeMaterial({ transparent: true, opacity: MODEL_OPACITY, depthWrite: true });
  modelMat.colorNode = mix(vertexColor(), tint, TINT);
  const boxMat = new MeshBasicNodeMaterial({ transparent: true, opacity: 0.45, depthWrite: false });
  boxMat.colorNode = tint;
  // Drawn over trees and hills: the footprint, and the shape faintly.
  const plateMat = new MeshBasicNodeMaterial({ transparent: true, opacity: PLATE_OPACITY, depthWrite: false, depthTest: false });
  plateMat.colorNode = tint;
  const throughMat = new MeshBasicNodeMaterial({ transparent: true, opacity: THROUGH_OPACITY, depthWrite: false, depthTest: false });
  throughMat.colorNode = tint;

  const root = new Group();
  root.visible = false;
  root.renderOrder = 10;
  parent.add(root);
  const plate = new Mesh(new BoxGeometry(1, 0.06, 1).translate(0, 0.03, 0), plateMat);
  plate.renderOrder = 10;
  root.add(plate);

  /** One child per building kind, made on first use. */
  const shapes = new Map<number, Group>();
  const shapeFor = (kind: number): Group => {
    let g = shapes.get(kind);
    if (g) return g;
    g = new Group();
    const k = BUILDING_KINDS[kind]!;
    const model = models?.get(modelId(kind)) ?? models?.get(`building:${k.id}`);
    const parts: BufferGeometry[] = model ? [model.body, ...(model.team ? [model.team] : [])] : [];
    if (parts.length > 0) {
      for (const geo of parts) {
        const m = new Mesh(geo, modelMat);
        m.renderOrder = 11;
        g.add(m);
        const through = new Mesh(geo, throughMat);
        through.renderOrder = 12;
        g.add(through);
      }
    } else {
      const geo = new BoxGeometry(k.size, 0.9, k.size).translate(0, 0.45, 0);
      const m = new Mesh(geo, boxMat);
      m.renderOrder = 11;
      g.add(m);
      const through = new Mesh(geo, throughMat);
      through.renderOrder = 12;
      g.add(through);
    }
    g.visible = false;
    root.add(g);
    shapes.set(kind, g);
    return g;
  };

  let shown = -1;
  return {
    set(kind, tileX, tileY, valid) {
      const k = BUILDING_KINDS[kind];
      if (!k) {
        root.visible = false;
        return;
      }
      if (shown !== kind) {
        if (shown >= 0) shapeFor(shown).visible = false;
        shapeFor(kind).visible = true;
        shown = kind;
      }
      const half = k.size / 2;
      const x = tileX + half;
      const z = tileY + half;
      // The ground is levelled only once the building is placed: rest on the highest corner so the preview is never buried.
      const y = Math.max(hf.sample(x - half, z - half), hf.sample(x + half - 1e-3, z - half), hf.sample(x - half, z + half - 1e-3), hf.sample(x + half - 1e-3, z + half - 1e-3), hf.sample(x, z));
      root.position.set(x, y, z);
      plate.scale.set(k.size, 1, k.size);
      tint.value.setHex(valid ? VALID : INVALID);
      root.visible = true;
    },
  };
}
