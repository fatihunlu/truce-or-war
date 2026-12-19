/**
 * Pieces the civic buildings share: the Academy, the Library and the Culture
 * Center (one look per age each). They keep to a 3-tile footprint, stand at
 * the same wall height as their neighbours and open toward the camera (+z).
 */
import type { Part } from './asset-recipes.js';

export const PLASTER = '#d9c7a2';
export const MARBLE = '#e4ddcd';
export const MARBLE_DARK = '#c9c0ad';
export const GREY = '#b3aca0';
export const GREY_DARK = '#8f897f';
export const BRICK = '#b98a6a';
export const TRIM = '#eee4cf';
export const TIMBER = '#7a5634';
export const GLASS = '#39434d';
export const GLOW = '#f0c46a';
export const GREEN = '#6f9450';
export const HEDGE = '#4f7a3e';
export const WATER = '#4f9fc4';

/** A turned column `h` tall with a base and a capital. */
export function column(x: number, z: number, h: number, base: number, color = MARBLE, r = 0.05): Part[] {
  return [{ lathe: [[r * 1.5, 0], [r * 1.5, 0.04], [r, 0.06], [r * 0.85, h - 0.07], [r * 1.5, h - 0.03], [r * 1.5, h]], sides: 8, color, p: [x, base, z] }];
}

/** A building block: walls `w` x `h` x `d` standing at `base`, with a trim under the eaves and windows on its front. */
export function block(x: number, z: number, w: number, h: number, d: number, base: number, color: string, windows: number, trim: string = TRIM): Part[] {
  const front = z + d / 2;
  const out: Part[] = [
    { box: [w, h, d], color, p: [x, base, z] },
    { box: [w + 0.06, 0.06, d + 0.06], color: trim, p: [x, base + h - 0.055, z] },
    { box: [w + 0.05, 0.07, d + 0.05], color: trim, p: [x, base, z] },
  ];
  for (let i = 0; i < windows; i++) {
    const wx = x + ((i + 0.5) / windows - 0.5) * w;
    out.push({ box: [0.16, 0.28, 0.03], color: trim, p: [wx, base + h * 0.36, front] });
    out.push({ box: [0.1, 0.22, 0.04], color: GLASS, p: [wx, base + h * 0.36 + 0.03, front + 0.004] });
  }
  return out;
}

/** A door with its frame and a step, on a front at z. */
export function door(x: number, z: number, base: number, trim: string = TRIM): Part[] {
  return [
    { box: [0.3, 0.44, 0.04], color: trim, p: [x, base, z] },
    { box: [0.2, 0.38, 0.05], color: TIMBER, p: [x, base, z + 0.005] },
    { box: [0.36, 0.05, 0.16], color: trim, p: [x, base, z + 0.08] },
  ];
}

/** A roof over `w` x `d` whose ridge runs toward the camera, its front gable filled with `wall`. */
export function roofFacing(x: number, z: number, w: number, h: number, d: number, base: number, wall: string): Part[] {
  return [
    { gable: [d, h, w], color: '#ffffff', team: true, p: [x, base, z], ry: 90 },
    { gable: [d + 0.03, h * 0.82, w * 0.82], color: wall, p: [x, base - 0.005, z], ry: 90 },
  ];
}

/** A book lying open on a stand: what the house is for, readable from above. */
export function lectern(x: number, z: number, base: number, color: string): Part[] {
  return [
    { box: [0.1, 0.26, 0.1], color, p: [x, base, z] },
    { box: [0.3, 0.03, 0.2], color: '#8a3a2c', p: [x, base + 0.27, z], rx: 24 },
    { box: [0.12, 0.03, 0.17], color: '#f6efdc', p: [x - 0.065, base + 0.29, z], rx: 24 },
    { box: [0.12, 0.03, 0.17], color: '#f6efdc', p: [x + 0.065, base + 0.29, z], rx: 24 },
  ];
}

/** A low clipped hedge. */
export const hedge = (x: number, z: number, w: number, d: number, base: number): Part => ({ box: [w, 0.15, d], color: HEDGE, p: [x, base, z] });

/** A classical front: steps, columns, an entablature and a pediment facing the camera. */
export function portico(x: number, z: number, w: number, h: number, d: number, base: number, columns: number, color: string, trim: string): Part[] {
  const out: Part[] = [
    { box: [w + 0.16, 0.06, d + 0.22], color: trim, p: [x, base, z + 0.06] },
    { box: [w + 0.06, 0.06, d + 0.08], color, p: [x, base + 0.06, z + 0.02] },
  ];
  for (let i = 0; i < columns; i++) out.push(...column(x + ((i / (columns - 1)) - 0.5) * (w - 0.14), z + d / 2 - 0.07, h, base + 0.12, color));
  out.push({ box: [w, 0.1, d], color, p: [x, base + 0.12 + h, z] });
  out.push({ gable: [d + 0.04, w * 0.22, w + 0.04], color: trim, p: [x, base + 0.22 + h, z], ry: 90 });
  out.push({ gable: [d + 0.02, w * 0.22 + 0.05, w + 0.12], color: '#ffffff', team: true, p: [x, base + 0.225 + h, z - 0.04], ry: 90 });
  return out;
}

/** An upright window or doorway with a round head, on a front at z. */
export function archWindow(x: number, y: number, z: number, w: number, h: number, color: string, trim: string = TRIM): Part[] {
  const arch = (r: number, d: number, c: string): Part[] => [
    { box: [r * 2, h - w / 2, d], color: c, p: [x, y, z] },
    { lathe: [[r, 0], [r, d]], sides: 12, color: c, p: [x, y + h - w / 2, z - d / 2], rx: 90 },
  ];
  return [...arch(w / 2 + 0.03, 0.03, trim), ...arch(w / 2, 0.045, color)];
}

/** A window with a pointed head, on a front at z. */
export function pointedWindow(x: number, y: number, z: number, w: number, h: number, color: string, trim: string = TRIM): Part[] {
  const pane = (half: number, d: number, c: string, up: number): Part[] => [
    { box: [half * 2, h * 0.66, d], color: c, p: [x, y, z] },
    { gable: [d, h * 0.34 + up, half * 2], color: c, p: [x, y + h * 0.66, z], ry: 90 },
  ];
  return [...pane(w / 2 + 0.035, 0.03, trim, 0.05), ...pane(w / 2, 0.045, color, 0)];
}

/** Pieces set round a circle: `n` of them from `from` to `to` degrees, 0 at the back (-z), each as wide as its share of the ring. */
export function ring(x: number, z: number, r: number, n: number, from: number, to: number, make: (px: number, pz: number, width: number, ry: number, i: number) => Part[]): Part[] {
  const step = (to - from) / n;
  const width = 2 * r * Math.tan((step * Math.PI) / 360);
  return Array.from({ length: n }, (_, i) => {
    const deg = from + (i + 0.5) * step;
    const a = (deg * Math.PI) / 180;
    return make(x + Math.sin(a) * r, z - Math.cos(a) * r, width, -deg, i);
  }).flat();
}
