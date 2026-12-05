import { describe, expect, it } from 'vitest';
import { defenceLayout, defenceRing } from './buildings.js';

/** The post's base radius (buildings.ts posts geometry). */
const POST_RADIUS = 0.2;

describe('watch defences', () => {
  it("stay inside the building's own footprint at every tier, so they never reach into a neighbour", () => {
    for (const half of [1, 1.5]) {
      for (const guardhouse of [false, true]) {
        for (let tier = 1; tier <= 3; tier++) {
          for (const p of defenceLayout(half, tier, guardhouse)) {
            const rx = p.kind === 'post' ? POST_RADIUS : p.sx / 2;
            const rz = p.kind === 'post' ? POST_RADIUS : p.sz / 2;
            expect(Math.abs(p.x) + rx).toBeLessThanOrEqual(half + 1e-9);
            expect(Math.abs(p.z) + rz).toBeLessThanOrEqual(half + 1e-9);
          }
        }
      }
    }
  });

  it('add barricades, then walls, then corner posts, tier by tier', () => {
    const count = (tier: number, kind: string): number => defenceLayout(1.5, tier, false).filter((p) => p.kind === kind).length;
    expect([count(1, 'barricade'), count(1, 'wall'), count(1, 'post')]).toEqual([4, 0, 0]);
    expect([count(2, 'barricade'), count(2, 'wall'), count(2, 'post')]).toEqual([4, 8, 0]);
    expect([count(3, 'barricade'), count(3, 'wall'), count(3, 'post')]).toEqual([4, 8, 4]);
    expect(defenceLayout(1.5, 0, false)).toEqual([]);
  });

  it("leave a Guardhouse's back to its own wall and its door open", () => {
    const pieces = defenceLayout(1, 3, true);
    const e = defenceRing(1);
    // Nothing along the back edge, and no posts on the back corners.
    expect(pieces.some((p) => Math.abs(p.z + e) < 1e-9)).toBe(false);
    // Nothing across the door, in the middle of the front.
    const front = pieces.filter((p) => Math.abs(p.z - e) < 1e-9 && p.kind !== 'post');
    for (const p of front) expect(Math.abs(p.x) - p.sx / 2).toBeGreaterThan(0.3);
    expect(front.length).toBe(2);
  });

  it('do not overlap each other along a side', () => {
    const side = defenceLayout(1.5, 3, false).filter((p) => p.kind !== 'post' && Math.abs(p.z - defenceRing(1.5)) < 1e-9);
    const spans = side.map((p) => [p.x - p.sx / 2, p.x + p.sx / 2] as const).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < spans.length; i++) expect(spans[i]![0]).toBeGreaterThanOrEqual(spans[i - 1]![1]);
    // And end short of the corner posts.
    expect(spans[spans.length - 1]![1]).toBeLessThanOrEqual(defenceRing(1.5) - 0.15);
  });
});
