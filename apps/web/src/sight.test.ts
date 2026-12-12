import { describe, expect, it } from 'vitest';
import {
  ENT_EXTRA, ENT_HANDLE, ENT_STRIDE, FOG_EXPLORED, FOG_VISIBLE, FX_ONE, META_FLAG_BUILDING, extraAttacking, extraRemembered, packExtra, packMeta,
} from '@truce-or-war/protocol';
import { Sight, seeTiles } from './sight.js';

const W = 8;
const H = 4;
const ME = 0;
const ENEMY = 1;
const CITY = 0;

/** A snapshot with one enemy building in slot 2 at tile (5, 1), or with that slot empty. */
function snapshot(withBuilding: boolean, handle = 77): { ents: Int32Array; count: number } {
  const ents = new Int32Array(8 * ENT_STRIDE);
  if (withBuilding) ents.set([handle, 5 * FX_ONE + FX_ONE / 2, FX_ONE + FX_ONE / 2, packMeta(ENEMY, CITY, META_FLAG_BUILDING), packExtra(900, 0, true)], 2 * ENT_STRIDE);
  return { ents, count: 3 };
}

const fogAll = (v: number): Uint8Array => new Uint8Array(W * H).fill(v);

describe('fog memory', () => {
  it('knows borders only where it looked, as they were last seen; its own land always', () => {
    const sight = new Sight(W, H, ME);
    const truth = new Uint8Array(W * H).fill(ENEMY);
    truth[0] = ME;
    const out = new Uint8Array(W * H);
    // Nothing seen yet: only its own tile.
    sight.updateTiles(fogAll(0), truth);
    expect(sight.knownTerritory(truth, out)[0]).toBe(ME);
    expect(out[5]).toBe(255);
    // Seen once, then the fog closes and the land changes hands unseen.
    sight.updateTiles(fogAll(FOG_VISIBLE), truth);
    sight.updateTiles(fogAll(FOG_EXPLORED), truth);
    const changed = truth.slice().fill(2);
    changed[0] = ME;
    expect(sight.knownTerritory(changed, out)[5]).toBe(ENEMY);
    // Looking again shows the new owner.
    sight.updateTiles(fogAll(FOG_VISIBLE), changed);
    expect(sight.knownTerritory(changed, out)[5]).toBe(2);
  });

  it('keeps a building seen once on the map, faded and inert, until its place is seen without it', () => {
    const sight = new Sight(W, H, ME);
    sight.updateTiles(fogAll(FOG_VISIBLE), new Uint8Array(W * H).fill(255));
    sight.applyToSnapshot(snapshot(true).ents, 3);
    // Out of sight: the snapshot no longer has it, the memory writes it back.
    sight.updateTiles(fogAll(FOG_EXPLORED), new Uint8Array(W * H).fill(255));
    const hidden = snapshot(false);
    expect(sight.applyToSnapshot(hidden.ents, hidden.count)).toBe(3);
    const extra = hidden.ents[2 * ENT_STRIDE + ENT_EXTRA]!;
    expect(hidden.ents[2 * ENT_STRIDE + ENT_HANDLE]).toBe(77);
    expect(extraRemembered(extra)).toBe(true);
    expect(extraAttacking(extra)).toBe(false);
    // Saved and loaded, it is still there.
    const copy = new Sight(W, H, ME);
    copy.load(sight.save());
    const again = snapshot(false);
    copy.applyToSnapshot(again.ents, again.count);
    expect(again.ents[2 * ENT_STRIDE + ENT_HANDLE]).toBe(77);
    // In sight and missing: destroyed while nobody looked. It is forgotten.
    sight.updateTiles(fogAll(FOG_VISIBLE), new Uint8Array(W * H).fill(255));
    const gone = snapshot(false);
    sight.applyToSnapshot(gone.ents, gone.count);
    expect(gone.ents[2 * ENT_STRIDE + ENT_HANDLE]).toBe(0);
    sight.updateTiles(fogAll(FOG_EXPLORED), new Uint8Array(W * H).fill(255));
    const later = snapshot(false);
    sight.applyToSnapshot(later.ents, later.count);
    expect(later.ents[2 * ENT_STRIDE + ENT_HANDLE]).toBe(0);
  });

  it('forgets a building whose slot another entity holds, and never remembers its own', () => {
    const sight = new Sight(W, H, ME);
    sight.updateTiles(fogAll(FOG_VISIBLE), new Uint8Array(W * H).fill(255));
    sight.applyToSnapshot(snapshot(true).ents, 3);
    const other = snapshot(true, 99);
    sight.applyToSnapshot(other.ents, other.count);
    sight.updateTiles(fogAll(FOG_EXPLORED), new Uint8Array(W * H).fill(255));
    const hidden = snapshot(false);
    sight.applyToSnapshot(hidden.ents, hidden.count);
    // Slot 2 last held handle 99, which is remembered instead of 77.
    expect(hidden.ents[2 * ENT_STRIDE + ENT_HANDLE]).toBe(99);
    const own = new Sight(W, H, ENEMY);
    own.applyToSnapshot(snapshot(true).ents, 3);
    expect(own.save().buildings).toHaveLength(0);
  });
});

describe('the land as the player knows it (decision 0070)', () => {
  it('shows a cleared forest only once the spot is in sight', () => {
    const FOREST = 1;
    const OPEN = 0;
    const known = new Uint8Array(W * H).fill(FOREST);
    const tiles = known.slice();
    // A city out of sight clears two tiles.
    tiles[1] = OPEN;
    tiles[2] = OPEN;
    const fog = new Uint8Array(W * H).fill(FOG_EXPLORED);
    expect(seeTiles(known, tiles, fog)).toBe(false);
    expect(known[1]).toBe(FOREST);
    // One of them comes into sight; the other stays as last seen.
    fog[1] = FOG_VISIBLE;
    expect(seeTiles(known, tiles, fog)).toBe(true);
    expect(known[1]).toBe(OPEN);
    expect(known[2]).toBe(FOREST);
    // Nothing new to send while it stays the same.
    expect(seeTiles(known, tiles, fog)).toBe(false);
  });
});
