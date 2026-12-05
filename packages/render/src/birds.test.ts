import { describe, expect, it } from 'vitest';
import { type BufferAttribute, Group } from 'three/webgpu';
import { TILE } from '@truce-or-war/content';
import { ARRIVE, BIRD_CEILING, FLOCK_SPACING, areaDepth, birdGeometry, createBirds, flockAway, placeFlocks } from './birds.js';
import { CLOUD_HEIGHT } from './clouds.js';

const W = 96;
/** Open land with a 30-tile wood in the west and a 16-tile lake in the east. */
function map(): Uint8Array {
  const tiles = new Uint8Array(W * W).fill(TILE.open);
  for (let z = 30; z < 60; z++) for (let x = 5; x < 35; x++) tiles[z * W + x] = TILE.forest;
  for (let z = 40; z < 56; z++) for (let x = 60; x < 76; x++) tiles[z * W + x] = TILE.lake;
  return tiles;
}
const flat = (): number => 0.3;

describe('birds', () => {
  it('measures how deep each tile lies in its area', () => {
    const depth = areaDepth(map(), W, W, TILE.forest);
    expect(depth[30 * W + 5]).toBe(1);
    expect(depth[31 * W + 6]).toBe(2);
    expect(depth[45 * W + 20]).toBe(15);
    expect(depth[10 * W + 10]).toBe(0);
  });

  it('puts flocks over deep woods and lakes, apart, under the clouds and clear of the ground', () => {
    const tiles = map();
    const hill = (x: number, z: number): number => (x < 40 ? 0.3 + Math.max(0, 6 - Math.hypot(x - 20, z - 45)) : 0.3);
    for (let seed = 1; seed <= 20; seed++) {
      const flocks = placeFlocks(tiles, W, W, seed, hill);
      for (const f of flocks) {
        expect(f.height).toBeLessThanOrEqual(BIRD_CEILING);
        expect(f.birds).toBeGreaterThan(0);
        if (f.kind === 'passing') continue;
        const t = tiles[Math.floor(f.z) * W + Math.floor(f.x)];
        expect(t).toBe(f.kind === 'woods' ? TILE.forest : TILE.lake);
        // Well clear of the ground under the flock (up to the ceiling).
        expect(f.height).toBeGreaterThanOrEqual(Math.min(BIRD_CEILING, hill(f.x, f.z) + 2.2) - 1e-9);
        for (const g of flocks) if (g !== f && g.kind === f.kind) expect(Math.hypot(g.x - f.x, g.z - f.z)).toBeGreaterThanOrEqual(FLOCK_SPACING);
      }
    }
    expect(BIRD_CEILING).toBeLessThan(CLOUD_HEIGHT - 1);
  });

  it('sends passing flocks across the map on wide arcs from far outside it', () => {
    const flocks = placeFlocks(map(), W, W, 3, flat).filter((f) => f.kind === 'passing');
    expect(flocks.length).toBeGreaterThan(0);
    for (const f of flocks) {
      const fromMiddle = Math.hypot(f.x - W / 2, f.z - W / 2);
      expect(fromMiddle).toBeGreaterThan(f.radius);
      // The arc passes within the map's half-width of its middle.
      expect(fromMiddle - f.radius).toBeLessThan(W / 2);
    }
  });

  it('lets a flock visit for a minute or so, then stay away for minutes, coming and going from afar', () => {
    const flocks = placeFlocks(map(), W, W, 2, flat);
    for (const f of flocks) {
      let here = 0;
      let circling = 0;
      let visits = 0;
      let was = false;
      for (let t = 0; t < 1800; t += 0.5) {
        const away = flockAway(f, t);
        const now = away >= 0;
        if (now && !was) visits++;
        was = now;
        if (now) here++;
        if (away === 0) circling++;
      }
      if (f.kind === 'passing') {
        expect(here).toBe(3600);
        continue;
      }
      // About a fifth to a half of the time over its place, and back several times in half an hour.
      expect(here / 3600).toBeGreaterThan(0.12);
      expect(here / 3600).toBeLessThan(0.5);
      expect(circling).toBeGreaterThan(0);
      expect(visits).toBeGreaterThanOrEqual(5);
    }
    // Far away as it arrives, then wheeling over its place.
    const f = { period: 200, stay: 60, offset: 0 };
    expect(flockAway(f, 0)).toBeCloseTo(1, 6);
    expect(flockAway(f, ARRIVE)).toBe(0);
    expect(flockAway(f, 59.99)).toBeGreaterThan(0.99);
    expect(flockAway(f, 100)).toBe(-1);
  });

  it('has nothing to fly over on a map without woods or lakes but the passing flocks', () => {
    const flocks = placeFlocks(new Uint8Array(W * W).fill(TILE.open), W, W, 1, flat);
    expect(flocks.every((f) => f.kind === 'passing')).toBe(true);
  });

  it('builds a bird with a body and two wings that flap', () => {
    const g = birdGeometry();
    const wing = g.getAttribute('wing') as BufferAttribute;
    const pos = g.getAttribute('position') as BufferAttribute;
    let wings = 0;
    for (let v = 0; v < wing.count; v++) {
      if (wing.getX(v) === 1) wings++;
      else expect(Math.abs(pos.getZ(v))).toBeLessThanOrEqual(0.03);
    }
    expect(wings).toBe(6);
  });

  it('draws every bird, and hides them when zoomed far out or on Low', () => {
    const birds = createBirds(new Group(), map(), W, W, 1, flat);
    const total = birds.flocks.reduce((n, f) => n + f.birds, 0);
    expect(birds.mesh!.count).toBe(total);
    birds.update(10, 90);
    expect(birds.mesh!.visible).toBe(true);
    birds.update(10, 200);
    expect(birds.mesh!.visible).toBe(false);
    birds.update(10, 90);
    birds.setEnabled(false);
    expect(birds.mesh!.visible).toBe(false);
  });
});
