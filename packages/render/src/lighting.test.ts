import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three/webgpu';
import { SUN_DIRECTION, fitShadowBox } from './lighting.js';

/** The ground rectangle a camera sees, at ground level and at caster height. */
function view(x0: number, z0: number, x1: number, z1: number): { x: number; y: number; z: number }[] {
  const out: { x: number; y: number; z: number }[] = [];
  for (const y of [0, 9]) for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const) out.push({ x, y, z });
  return out;
}

describe('sun shadow box', () => {
  it('holds everything the camera sees', () => {
    const corners = view(10, 20, 70, 60);
    const box = fitShadowBox(corners, 2048);
    const z = SUN_DIRECTION.clone();
    const x = new Vector3(0, 1, 0).cross(z).normalize();
    const y = z.clone().cross(x).normalize();
    for (const c of corners) {
      const p = new Vector3(c.x, c.y, c.z);
      expect(Math.abs(p.dot(x) - box.cx)).toBeLessThanOrEqual(box.size / 2 + 1e-6);
      expect(Math.abs(p.dot(y) - box.cy)).toBeLessThanOrEqual(box.size / 2 + 1e-6);
      expect(p.dot(z)).toBeGreaterThanOrEqual(box.zMin - 1e-6);
      expect(p.dot(z)).toBeLessThanOrEqual(box.zMax + 1e-6);
    }
  });

  it('moves in whole texels and keeps its size while the view pans, so shadows do not crawl', () => {
    const a = fitShadowBox(view(10, 20, 70, 60), 2048);
    const b = fitShadowBox(view(10.37, 20.21, 70.37, 60.21), 2048);
    expect(b.size).toBe(a.size);
    const texel = a.size / 2048;
    expect(Math.abs(b.cx / texel - Math.round(b.cx / texel))).toBeLessThan(1e-6);
    expect(Math.abs(b.cy / texel - Math.round(b.cy / texel))).toBeLessThan(1e-6);
  });
});
