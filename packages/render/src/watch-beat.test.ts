import { describe, expect, it } from 'vitest';
import { TILE } from '@truce-or-war/content';
import {
  Beat, GUARD_INSIDE, GUARD_POST, GUARD_WALK, POST_SECONDS, buildGrid, beatPose, choosePosts, findPath, lineFree, newPose, type BeatMap, type StationSeen,
} from './watch-beat.js';

const W = 48;

function openMap(): BeatMap & { tiles: Uint8Array } {
  return { width: W, height: W, tiles: new Uint8Array(W * W) };
}

/** Footprints as (x, z, half) triples. */
function fps(...list: [number, number, number][]): Float32Array {
  return new Float32Array(list.flat());
}

const CITY: [number, number, number] = [24, 24, 1.5];
const HOUSE: [number, number, number] = [28, 28, 1];
const MARKET: [number, number, number] = [19, 27, 1.5];

function station(over: Partial<StationSeen> = {}): StationSeen {
  return { handle: 77, x: 28, z: 28, owner: 0, guards: 2, age: 0, onDuty: false, cityX: 24, cityZ: 24, ...over };
}

/** Runs the round for `seconds` at 20 frames per second, calling `each` after every frame. */
function run(beat: Beat, seen: StationSeen[], fp: Float32Array, seconds: number, each?: () => void): void {
  const empty = new Float32Array(0);
  for (let i = 0; i < seconds * 20; i++) {
    beat.update(seen, fp, fp.length / 3, empty, 0, 0.05);
    each?.();
  }
}

describe('beat grid and paths', () => {
  it('blocks woods, rock, water and building footprints', () => {
    const map = openMap();
    map.tiles[10 * W + 10] = TILE.forest;
    map.tiles[10 * W + 11] = TILE.lake;
    map.tiles[10 * W + 12] = TILE.mountain;
    map.tiles[10 * W + 13] = TILE.hills;
    const g = buildGrid(map, 0, 0, W - 1, W - 1, fps([20, 20, 1]), 1);
    expect([10, 11, 12].map((x) => g.isFree(x + 0.5, 10.5))).toEqual([false, false, false]);
    expect(g.isFree(13.5, 10.5)).toBe(true);
    expect([g.isFree(19.5, 19.5), g.isFree(20.5, 20.5), g.isFree(21.5, 20.5)]).toEqual([false, false, true]);
  });

  it('walks around a building instead of through it', () => {
    const g = buildGrid(openMap(), 0, 0, W - 1, W - 1, fps([24, 24, 2]), 1);
    const path = findPath(g, 24, 20, 24, 28.5);
    expect(path.length).toBeGreaterThan(4);
    for (let i = 2; i < path.length; i += 2) expect(lineFree(g, path[i - 2]!, path[i - 1]!, path[i]!, path[i + 1]!)).toBe(true);
    expect(path.slice(-2)).toEqual([24, 28.5]);
  });

  it('goes straight when the way is clear', () => {
    const g = buildGrid(openMap(), 0, 0, W - 1, W - 1, fps(), 0);
    expect(findPath(g, 5.5, 5.5, 12.5, 9.5)).toEqual([5.5, 5.5, 12.5, 9.5]);
  });
});

describe('posts', () => {
  it('stand on reachable free ground, apart, in front of buildings first', () => {
    const map = openMap();
    const fp = fps(CITY, HOUSE, MARKET);
    const g = buildGrid(map, 10, 10, 38, 38, fp, 3);
    const posts = choosePosts(g, 24, 24, 28, 29.35, fp, 3, 1, 7, 5);
    expect(posts.length).toBe(7);
    for (const p of posts) expect(g.isFree(p.x, p.z)).toBe(true);
    for (let i = 0; i < posts.length; i++) {
      for (let j = i + 1; j < posts.length; j++) expect(Math.hypot(posts[i]!.x - posts[j]!.x, posts[i]!.z - posts[j]!.z)).toBeGreaterThanOrEqual(2.5);
    }
    // In front of the market (its +z side), facing the street.
    expect(posts.some((p) => p.x === 19 && p.z === 27 + 1.5 + 1.25 && p.face === 0)).toBe(true);
  });

  it('skips places cut off from the Guardhouse door', () => {
    const map = openMap();
    // A lake ring around the far corner: posts there could never be reached.
    for (let i = 30; i < W; i++) {
      map.tiles[30 * W + i] = TILE.lake;
      map.tiles[i * W + 30] = TILE.lake;
    }
    const g = buildGrid(map, 0, 0, W - 1, W - 1, fps(), 0);
    const posts = choosePosts(g, 30, 30, 26, 26, fps(), 0, -1, 9, 1);
    for (const p of posts) expect(p.x < 30 || p.z < 30).toBe(true);
  });
});

describe('the round', () => {
  it('starts with the guards at their posts, then walks between them, standing each post about ten seconds', () => {
    const beat = new Beat(openMap());
    const fp = fps(CITY, HOUSE, MARKET);
    run(beat, [station()], fp, 0.05);
    const st = beat.stations.get(77)!;
    expect(st.guards.length).toBe(2);
    expect(st.guards.every((g) => g.state === GUARD_POST)).toBe(true);
    // Watch one guard: time each stay at a post from arrival to leaving.
    const g = st.guards[0]!;
    const stays: number[] = [];
    let since = -1;
    run(beat, [station()], fp, 90, () => {
      if (g.state === GUARD_POST && since < 0 && g.since === 0) since = 0;
      else if (g.state === GUARD_POST && since >= 0) since += 0.05;
      else if (g.state !== GUARD_POST && since >= 0) {
        stays.push(since);
        since = -1;
      }
    });
    expect(stays.length).toBeGreaterThanOrEqual(2);
    for (const s of stays) expect(Math.abs(s - POST_SECONDS)).toBeLessThanOrEqual(1.1);
  });

  it('every few posts goes into the Guardhouse, out of sight, and comes out again', () => {
    const beat = new Beat(openMap());
    const fp = fps(CITY, HOUSE, MARKET);
    const states = new Set<number>();
    let wentIn = false;
    let cameOut = false;
    let atDoor = false;
    run(beat, [station({ guards: 4 })], fp, 3);
    const st = beat.stations.get(77)!;
    const g = st.guards[1]!;
    let last = g.state;
    run(beat, [station({ guards: 4 })], fp, 180, () => {
      states.add(g.state);
      if (g.state === GUARD_INSIDE && last !== GUARD_INSIDE) {
        wentIn = true;
        atDoor = Math.hypot(g.x - st.doorInX, g.z - st.doorInZ) < 1e-6;
      }
      if (wentIn && last === GUARD_INSIDE && g.state === GUARD_WALK) cameOut = true;
      last = g.state;
    });
    expect(states).toEqual(new Set([GUARD_POST, GUARD_WALK, GUARD_INSIDE]));
    expect(wentIn && atDoor && cameOut).toBe(true);
  });

  it('never walks through a building', () => {
    const beat = new Beat(openMap());
    const fp = fps(CITY, HOUSE, MARKET);
    run(beat, [station({ guards: 6 })], fp, 120, () => {
      for (const g of beat.stations.get(77)!.guards) {
        if (g.state !== GUARD_WALK) continue;
        // Only the Guardhouse itself is entered (through its door).
        for (const [fx, fz, half] of [CITY, MARKET]) expect(Math.abs(g.x - fx) < half - 0.05 && Math.abs(g.z - fz) < half - 0.05).toBe(false);
      }
    });
  });

  it('adds guards from the Guardhouse when the tier rises, and none walk while the watch is called out', () => {
    const beat = new Beat(openMap());
    const fp = fps(CITY, HOUSE);
    run(beat, [station({ guards: 2 })], fp, 1);
    run(beat, [station({ guards: 4 })], fp, 0.05);
    const st = beat.stations.get(77)!;
    expect(st.guards.length).toBe(4);
    expect(st.guards.slice(2).every((g) => g.state === GUARD_INSIDE)).toBe(true);
    const before = st.guards.map((g) => [g.x, g.z, g.state]);
    run(beat, [station({ guards: 4, onDuty: true })], fp, 5);
    expect(st.onDuty).toBe(true);
    expect(st.guards.map((g) => [g.x, g.z, g.state])).toEqual(before);
    // Back from duty: they come out one by one.
    run(beat, [station({ guards: 4 })], fp, 0.05);
    expect(st.guards.every((g) => g.state === GUARD_INSIDE)).toBe(true);
  });

  it('forgets a Guardhouse no longer seen', () => {
    const beat = new Beat(openMap());
    run(beat, [station()], fps(CITY, HOUSE), 0.05);
    run(beat, [], fps(CITY, HOUSE), 0.05);
    expect(beat.stations.size).toBe(0);
  });
});

describe('poses', () => {
  it('swings legs against each other while walking, and stands still at a post', () => {
    const beat = new Beat(openMap());
    run(beat, [station()], fps(CITY, HOUSE), 0.05);
    const g = beat.stations.get(77)!.guards[0]!;
    g.walk = 1;
    g.phase = Math.PI / 2;
    const walking = beatPose(g, 0, newPose());
    expect(walking.legL).toBeCloseTo(-walking.legR);
    expect(Math.abs(walking.legL)).toBeGreaterThan(0.5);
    g.walk = 0;
    g.since = 3;
    const standing = beatPose(g, 0, newPose());
    expect(standing.legL).toBe(0);
    // Looking about while on watch.
    expect(Math.abs(standing.headYaw)).toBeGreaterThan(0.5);
  });
});
