/**
 * The selected building's rally flag: a team-coloured flag at the point and
 * a dotted trail along the ground from the building to it. Cosmetic only.
 */
import type { RallyInfo } from '@truce-or-war/protocol';
import { FX_ONE } from '@truce-or-war/protocol';
import {
  BoxGeometry, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshLambertNodeMaterial, Quaternion, Vector3,
} from 'three/webgpu';
import { noShadow } from './lighting.js';
import type { Models } from './models.js';
import { TEAM_COLORS } from './palette.js';
import type { Heightfield } from './terrain.js';

/** Dots along the trail: one every DOT_SPACING tiles, at most MAX_DOTS. */
const DOT_SPACING = 0.7;
const MAX_DOTS = 160;
const FLAG_SCALE = 1.25;

export interface Rally {
  /** Shows the flag for `rally`, or hides it with null. */
  set(rally: RallyInfo | null): void;
  /** Waves the flag; `time` in seconds. */
  update(time: number): void;
}

export function createRally(parent: Group, hf: Heightfield, models: Models | null, side: number): Rally {
  const team = new Color(TEAM_COLORS[side % TEAM_COLORS.length]!);
  const root = new Group();
  root.visible = false;
  parent.add(root);

  const flag = new Group();
  // A little larger than a building's own flags, so it reads at the usual zoom.
  flag.scale.setScalar(FLAG_SCALE);
  root.add(flag);
  const model = models?.get('prop:rally-flag');
  if (model) {
    flag.add(new Mesh(model.body, new MeshLambertNodeMaterial({ flatShading: true, vertexColors: true })));
    if (model.team) {
      const cloth = new MeshLambertNodeMaterial({ flatShading: true, vertexColors: true });
      cloth.color.copy(team);
      flag.add(new Mesh(model.team, cloth));
    }
  } else {
    flag.add(new Mesh(new CylinderGeometry(0.04, 0.05, 1.5, 6).translate(0, 0.75, 0), new MeshLambertNodeMaterial({ color: 0x6b4d35 })));
    flag.add(new Mesh(new BoxGeometry(0.6, 0.38, 0.04).translate(0.32, 1.28, 0), new MeshLambertNodeMaterial({ color: team })));
  }

  const dotMat = new MeshBasicNodeMaterial({ transparent: true, opacity: 0.75, depthWrite: false });
  dotMat.color.copy(team).lerp(new Color(0xffffff), 0.25);
  const dots = noShadow(new InstancedMesh(new CylinderGeometry(0.09, 0.09, 0.04, 8), dotMat, MAX_DOTS));
  dots.count = 0;
  dots.frustumCulled = false;
  dots.renderOrder = 9;
  root.add(dots);

  const m = new Matrix4();
  const q = new Quaternion();
  const one = new Vector3(1, 1, 1);
  const p = new Vector3();
  let shown: RallyInfo | null = null;

  return {
    set(rally) {
      if (rally === shown || (rally && shown && rally.x === shown.x && rally.y === shown.y && rally.fromX === shown.fromX && rally.fromY === shown.fromY)) return;
      shown = rally;
      if (!rally) {
        root.visible = false;
        return;
      }
      const x = rally.x / FX_ONE;
      const z = rally.y / FX_ONE;
      flag.position.set(x, hf.sample(x, z), z);
      const fx = rally.fromX / FX_ONE;
      const fz = rally.fromY / FX_ONE;
      const length = Math.hypot(x - fx, z - fz);
      const n = Math.min(MAX_DOTS, Math.floor(length / DOT_SPACING));
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const dx = fx + (x - fx) * t;
        const dz = fz + (z - fz) * t;
        dots.setMatrixAt(i - 1, m.compose(p.set(dx, hf.sample(dx, dz) + 0.06, dz), q, one));
      }
      dots.count = Math.max(0, n - 1);
      dots.instanceMatrix.needsUpdate = true;
      root.visible = true;
    },
    update(time) {
      if (root.visible) flag.rotation.y = Math.sin(time * 1.6) * 0.18;
    },
  };
}
