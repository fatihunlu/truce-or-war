/**
 * The player's memory of what fog hides (decision 0047): the last owner seen
 * on every tile, and other sides' buildings as they were last seen. A city
 * seen once stays on the map and the minimap, in its owner's colour and with
 * its borders, until the player looks again and finds it changed or gone.
 *
 * Presentation only: it lives in the Worker beside the simulation, never
 * feeds back into it and is not part of the state hash. It travels in saves
 * so a reload keeps what the player knew.
 */
import { ENT_EXTRA, ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, ENT_Y, FOG_VISIBLE, FX_SHIFT, META_FLAG_BUILDING, META_FLAG_SHIFT, metaOwner, rememberedExtra, type SightMemory } from '@truce-or-war/protocol';

/** Tile memory: never seen. Other values are the owner last seen there (255 = nobody). */
const UNSEEN = 254;
const NOBODY = 255;
/** One remembered building: slot, then the snapshot record (handle, x, y, meta, extra). */
const RECORD = 1 + ENT_STRIDE;

/**
 * Updates `known` (tile bytes as the player knows them) from the land where
 * it is in sight: a forest a city cleared out of sight still stands for the
 * player until they see the spot (decision 0070). Returns whether any changed.
 */
export function seeTiles(known: Uint8Array, tiles: Uint8Array, fog: Uint8Array): boolean {
  let changed = false;
  for (let i = 0; i < tiles.length; i++) {
    if (known[i] !== tiles[i] && fog[i] === FOG_VISIBLE) {
      known[i] = tiles[i]!;
      changed = true;
    }
  }
  return changed;
}

export class Sight {
  /** Last owner seen per tile (UNSEEN, NOBODY or a side). */
  readonly owners: Uint8Array;
  /** Remembered buildings of other sides, by snapshot slot. */
  private readonly buildings = new Map<number, Int32Array>();
  /** The viewer's fog at the last update (FOG_* per tile). */
  private readonly fog: Uint8Array;

  constructor(private readonly width: number, height: number, private readonly viewer: number) {
    this.owners = new Uint8Array(width * height).fill(UNSEEN);
    this.fog = new Uint8Array(width * height);
  }

  /** After the fog is recomputed: remember the owner of every tile in sight. */
  updateTiles(fog: Uint8Array, territory: Uint8Array): void {
    this.fog.set(fog);
    for (let i = 0; i < fog.length; i++) if (fog[i] === FOG_VISIBLE) this.owners[i] = territory[i]!;
  }

  private visibleAt(x: number, y: number): boolean {
    return this.fog[(y >> FX_SHIFT) * this.width + (x >> FX_SHIFT)] === FOG_VISIBLE;
  }

  /**
   * Reads a render snapshot just written for the viewer: remembers other
   * sides' buildings in it, forgets those whose place is in sight without
   * them, and writes the rest back into their empty slots, flagged as
   * remembered. Returns the slot count, which may grow.
   */
  applyToSnapshot(ents: Int32Array, count: number): number {
    for (let s = 0; s < count; s++) {
      const o = s * ENT_STRIDE;
      const h = ents[o + ENT_HANDLE]!;
      if (h === 0) continue;
      const meta = ents[o + ENT_META]!;
      if (((meta >>> META_FLAG_SHIFT) & META_FLAG_BUILDING) === 0 || metaOwner(meta) === this.viewer) {
        this.buildings.delete(s);
        continue;
      }
      let rec = this.buildings.get(s);
      if (!rec) {
        rec = new Int32Array(RECORD);
        this.buildings.set(s, rec);
      }
      rec[0] = s;
      rec.set(ents.subarray(o, o + ENT_STRIDE), 1);
      rec[1 + ENT_EXTRA] = rememberedExtra(rec[1 + ENT_EXTRA]!);
    }
    let n = count;
    for (const [s, rec] of this.buildings) {
      const o = s * ENT_STRIDE;
      if (o + ENT_STRIDE > ents.length) {
        this.buildings.delete(s);
        continue;
      }
      if (s < count && ents[o + ENT_HANDLE] !== 0) {
        // Another entity holds the slot now: this building is gone.
        if (ents[o + ENT_HANDLE] !== rec[1 + ENT_HANDLE]) this.buildings.delete(s);
        continue;
      }
      if (this.visibleAt(rec[1 + ENT_X]!, rec[1 + ENT_Y]!)) {
        // In sight but not in the snapshot: destroyed while the player looked away.
        this.buildings.delete(s);
        continue;
      }
      if (s >= count) ents.fill(0, count * ENT_STRIDE, o);
      ents.set(rec.subarray(1), o);
      n = Math.max(n, s + 1);
    }
    return n;
  }

  /**
   * Territory as the player knows it: the truth in sight and on their own
   * land, the last owner seen elsewhere, nobody where they never looked.
   */
  knownTerritory(territory: Uint8Array, out: Uint8Array): Uint8Array {
    for (let i = 0; i < territory.length; i++) {
      const owner = territory[i]!;
      if (this.fog[i] === FOG_VISIBLE || owner === this.viewer) out[i] = owner;
      else out[i] = this.owners[i] === UNSEEN ? NOBODY : this.owners[i]!;
    }
    return out;
  }

  save(): SightMemory {
    const buildings = new Int32Array(this.buildings.size * RECORD);
    let k = 0;
    for (const rec of [...this.buildings.values()].sort((a, b) => a[0]! - b[0]!)) buildings.set(rec, k++ * RECORD);
    return { owners: this.owners.slice(), buildings, fog: this.fog.slice() };
  }

  load(m: SightMemory | undefined): void {
    if (!m || m.owners.length !== this.owners.length) return;
    this.owners.set(m.owners);
    if (m.fog.length === this.fog.length) this.fog.set(m.fog);
    this.buildings.clear();
    for (let k = 0; k + RECORD <= m.buildings.length; k += RECORD) this.buildings.set(m.buildings[k]!, m.buildings.slice(k, k + RECORD));
  }
}
