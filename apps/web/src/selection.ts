/**
 * Selection rules, kept pure for tests. Picking uses simulation positions
 * from the render snapshot and a CPU tile grid, never per-instance raycasts.
 * Only the local side's units are selectable.
 */
import { BUILDING_KINDS, MISSIONARY_KIND, TILE, TILE_TYPE_MASK, UNIT_KINDS, canBeWonOver, marchesWithArmy } from '@truce-or-war/content';
import {
  ENT_EXTRA, ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_WORKS, ENT_X, ENT_Y, FX_ONE, META_FLAG_BUILDING, META_FLAG_CONSTRUCTING, META_FLAG_SHIFT, extraCargo, extraHpMilli, extraRemembered, metaInside, metaKind, metaOwner, UNIT_HOLDS, UNIT_PATROLS,
} from '@truce-or-war/protocol';

export interface SnapshotView {
  readonly ents: Int32Array;
  readonly count: number;
}

export interface Rect {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export type ToScreen = (x: number, z: number) => { x: number; y: number; inFront: boolean };

/** Calls fn for each of `owner` units (not buildings) in the snapshot. Positions in tile units. */
export function forEachOwnUnit(snap: SnapshotView, owner: number, fn: (handle: number, kind: number, x: number, z: number) => void, pickableOnly = false): void {
  for (let i = 0; i < snap.count; i++) {
    const o = i * ENT_STRIDE;
    const h = snap.ents[o + ENT_HANDLE]!;
    if (h === 0) continue;
    const meta = snap.ents[o + ENT_META]!;
    if (metaOwner(meta) !== owner || ((meta >>> META_FLAG_SHIFT) & META_FLAG_BUILDING) !== 0) continue;
    // Police officers act on their own and cannot be selected.
    if (UNIT_KINDS[metaKind(meta)]?.role === 'police') continue;
    // Workers inside a building are out of sight: only the building panel reaches them.
    if (pickableOnly && metaInside(meta)) continue;
    fn(h, metaKind(meta), snap.ents[o + ENT_X]! / FX_ONE, snap.ents[o + ENT_Y]! / FX_ONE);
  }
}

/** Ships are long: a click this many times farther out still picks one (decision 0069). */
export const SHIP_PICK_SCALE = 1.6;

/** How far out a click picks a unit of this kind, as a multiple of the pick radius. */
export function pickReach(kind: number): number {
  return UNIT_KINDS[kind]?.naval ? SHIP_PICK_SCALE : 1;
}

/**
 * Tile-bucket grid over unit positions for click picking. Rebuilt on demand
 * from a snapshot; cost is linear in the unit count.
 */
export class UnitGrid {
  private readonly head: Int32Array;
  private readonly next: Int32Array;
  private readonly handles: Int32Array;
  private readonly xs: Float64Array;
  private readonly zs: Float64Array;
  /** Squared pick reach of each unit (ships reach further). */
  private readonly reach2: Float64Array;
  private n = 0;

  constructor(private readonly width: number, private readonly height: number, capacity: number) {
    this.head = new Int32Array(width * height);
    this.next = new Int32Array(capacity);
    this.handles = new Int32Array(capacity);
    this.xs = new Float64Array(capacity);
    this.zs = new Float64Array(capacity);
    this.reach2 = new Float64Array(capacity);
  }

  build(snap: SnapshotView, owner: number): void {
    this.head.fill(-1);
    this.n = 0;
    forEachOwnUnit(snap, owner, (h, kind, x, z) => {
      const tx = Math.min(this.width - 1, Math.max(0, Math.floor(x)));
      const tz = Math.min(this.height - 1, Math.max(0, Math.floor(z)));
      const i = this.n++;
      this.handles[i] = h;
      this.xs[i] = x;
      this.zs[i] = z;
      this.reach2[i] = pickReach(kind) ** 2;
      this.next[i] = this.head[tz * this.width + tx]!;
      this.head[tz * this.width + tx] = i;
    }, true);
  }

  /**
   * Handle of the unit nearest (x, z) within `radius` tiles (ships within their
   * longer reach), or 0. Distance is measured against each unit's reach. Ties go to the lower handle.
   */
  nearest(x: number, z: number, radius: number): number {
    let best = 0;
    let bestD = radius * radius;
    const r = Math.ceil(radius * SHIP_PICK_SCALE);
    const tx = Math.floor(x);
    const tz = Math.floor(z);
    for (let y = Math.max(0, tz - r); y <= Math.min(this.height - 1, tz + r); y++) {
      for (let xx = Math.max(0, tx - r); xx <= Math.min(this.width - 1, tx + r); xx++) {
        for (let i = this.head[y * this.width + xx]!; i !== -1; i = this.next[i]!) {
          const d = ((this.xs[i]! - x) ** 2 + (this.zs[i]! - z) ** 2) / this.reach2[i]!;
          const h = this.handles[i]!;
          if (d < bestD || (d === bestD && best !== 0 && h < best)) {
            best = h;
            bestD = d;
          }
        }
      }
    }
    return best;
  }
}

function normalise(r: Rect): Rect {
  return { x0: Math.min(r.x0, r.x1), y0: Math.min(r.y0, r.y1), x1: Math.max(r.x0, r.x1), y1: Math.max(r.y0, r.y1) };
}

/**
 * Own units inside a screen rectangle, or only those of `kind` (select same
 * type). A box with soldiers in it selects only the army, so citizens working
 * nearby do not join it in a hurried fight. Clergy and missionaries march
 * with the army and are selected as part of it.
 */
export function unitsInRect(snap: SnapshotView, owner: number, rect: Rect, toScreen: ToScreen, kind = -1): number[] {
  const r = normalise(rect);
  const all: number[] = [];
  const army: number[] = [];
  forEachOwnUnit(snap, owner, (h, k, x, z) => {
    if (kind >= 0 && k !== kind) return;
    const p = toScreen(x, z);
    if (!p.inFront || p.x < r.x0 || p.x > r.x1 || p.y < r.y0 || p.y > r.y1) return;
    all.push(h);
    if (UNIT_KINDS[k]?.role === 'military' || marchesWithArmy(k)) army.push(h);
  }, true);
  return army.length > 0 ? army : all;
}

/** Applies a pick to the current selection: replace, or toggle/add with Shift. */
export function applyPick(current: ReadonlySet<number>, picked: readonly number[], additive: boolean): Set<number> {
  if (!additive) return new Set(picked);
  const next = new Set(current);
  if (picked.length === 1) {
    // Shift-click toggles a single unit.
    const h = picked[0]!;
    if (next.has(h)) next.delete(h);
    else next.add(h);
  } else {
    for (const h of picked) next.add(h);
  }
  return next;
}

/** Drops handles that are no longer present (dead) from a selection or group. */
export function prune(handles: ReadonlySet<number>, present: ReadonlySet<number>): Set<number> {
  const out = new Set<number>();
  for (const h of handles) if (present.has(h)) out.add(h);
  return out;
}

/** Count of selected units per kind index, ascending by kind. */
export function countByKind(snap: SnapshotView, owner: number, selected: ReadonlySet<number>): [number, number][] {
  const counts = new Map<number, number>();
  forEachOwnUnit(snap, owner, (h, k) => {
    if (selected.has(h)) counts.set(k, (counts.get(k) ?? 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => a[0] - b[0]);
}

/** The units that go to war: soldiers, engines and warships, with the clergy and missionaries among them. `rect` keeps those on screen in it. */
export function armyOf(snap: SnapshotView, owner: number, rect: Rect | null, toScreen: ToScreen): number[] {
  const out: number[] = [];
  forEachOwnUnit(snap, owner, (h, k, x, z) => {
    if (UNIT_KINDS[k]?.role !== 'military' && !marchesWithArmy(k)) return;
    if (rect) {
      const p = toScreen(x, z);
      if (!p.inFront || p.x < rect.x0 || p.x > rect.x1 || p.y < rect.y0 || p.y > rect.y1) return;
    }
    out.push(h);
  }, true);
  return out;
}

/** The standing order all the selected soldiers keep to (decision 0091), or null when they differ or have none. */
export function standingOf(snap: SnapshotView, owner: number, selected: ReadonlySet<number>): 'hold' | 'patrol' | null {
  let common = -1;
  for (let i = 0; i < snap.count; i++) {
    const o = i * ENT_STRIDE;
    const meta = snap.ents[o + ENT_META]!;
    if (!selected.has(snap.ents[o + ENT_HANDLE]!) || metaOwner(meta) !== owner || UNIT_KINDS[metaKind(meta)]?.role !== 'military') continue;
    const order = snap.ents[o + ENT_WORKS]!;
    if (common >= 0 && order !== common) return null;
    common = order;
  }
  return common === UNIT_HOLDS ? 'hold' : common === UNIT_PATROLS ? 'patrol' : null;
}

/** Average position (tile units) of the given units, or null when none are present. */
export function centroid(snap: SnapshotView, owner: number, handles: ReadonlySet<number>): { x: number; z: number } | null {
  let sx = 0;
  let sz = 0;
  let n = 0;
  forEachOwnUnit(snap, owner, (h, _k, x, z) => {
    if (!handles.has(h)) return;
    sx += x;
    sz += z;
    n++;
  });
  return n === 0 ? null : { x: sx / n, z: sz / n };
}

/** Ten control groups (keys 0-9) of unit handles. */
export class ControlGroups {
  private readonly groups: Set<number>[] = Array.from({ length: 10 }, () => new Set<number>());

  assign(index: number, handles: ReadonlySet<number>): void {
    this.groups[index] = new Set(handles);
  }

  get(index: number): ReadonlySet<number> {
    return this.groups[index]!;
  }

  pruneAll(present: ReadonlySet<number>): void {
    for (let i = 0; i < this.groups.length; i++) this.groups[i] = prune(this.groups[i]!, present);
  }
}

/**
 * Handle of the visible building whose footprint contains (x, z), or 0.
 * `owner` -1 accepts any side's building (inspection); otherwise only that side.
 */
export function pickBuilding(snap: SnapshotView, owner: number, x: number, z: number): number {
  for (let i = 0; i < snap.count; i++) {
    const o = i * ENT_STRIDE;
    const h = snap.ents[o + ENT_HANDLE]!;
    if (h === 0) continue;
    const meta = snap.ents[o + ENT_META]!;
    if (((meta >>> META_FLAG_SHIFT) & META_FLAG_BUILDING) === 0) continue;
    if (owner >= 0 && metaOwner(meta) !== owner) continue;
    // A building remembered under fog is only a picture: a right click there is a move.
    if (extraRemembered(snap.ents[o + ENT_EXTRA]!)) continue;
    const k = BUILDING_KINDS[metaKind(meta)];
    if (!k) continue;
    const half = k.size / 2;
    const cx = snap.ents[o + ENT_X]! / FX_ONE;
    const cz = snap.ents[o + ENT_Y]! / FX_ONE;
    if (Math.abs(x - cx) <= half && Math.abs(z - cz) <= half) return h;
  }
  return 0;
}

/**
 * Another side's unit nearest a ground point within `radius` tiles (ships
 * further out), for the side window (decision 0071); null if none. Units
 * inside buildings and remembered things are left out.
 */
export function foreignUnitAt(snap: SnapshotView, owner: number, x: number, z: number, radius: number): { handle: number; owner: number; kind: number } | null {
  let best: { handle: number; owner: number; kind: number } | null = null;
  let bestD = radius * radius;
  for (let i = 0; i < snap.count; i++) {
    const o = i * ENT_STRIDE;
    const h = snap.ents[o + ENT_HANDLE]!;
    if (h === 0) continue;
    const meta = snap.ents[o + ENT_META]!;
    if (metaOwner(meta) === owner || ((meta >>> META_FLAG_SHIFT) & META_FLAG_BUILDING) !== 0 || metaInside(meta) || extraRemembered(snap.ents[o + ENT_EXTRA]!)) continue;
    const dx = snap.ents[o + ENT_X]! / FX_ONE - x;
    const dz = snap.ents[o + ENT_Y]! / FX_ONE - z;
    const d = (dx * dx + dz * dz) / pickReach(metaKind(meta)) ** 2;
    if (d <= bestD) {
      best = { handle: h, owner: metaOwner(meta), kind: metaKind(meta) };
      bestD = d;
    }
  }
  return best;
}

/**
 * The entity of another side under a ground point: the nearest unit within
 * `radius` tiles, else a building whose footprint covers the point. 0 if none.
 */
export function pickOther(snap: SnapshotView, owner: number, x: number, z: number, radius: number): number {
  let best = 0;
  let bestD = radius * radius;
  for (let i = 0; i < snap.count; i++) {
    const o = i * ENT_STRIDE;
    const h = snap.ents[o + ENT_HANDLE]!;
    if (h === 0) continue;
    const meta = snap.ents[o + ENT_META]!;
    if (metaOwner(meta) === owner || ((meta >>> META_FLAG_SHIFT) & META_FLAG_BUILDING) !== 0 || metaInside(meta)) continue;
    const dx = snap.ents[o + ENT_X]! / FX_ONE - x;
    const dz = snap.ents[o + ENT_Y]! / FX_ONE - z;
    // Measured against the unit's reach: a ship is picked further out.
    const d = (dx * dx + dz * dz) / pickReach(metaKind(meta)) ** 2;
    if (d <= bestD) {
      best = h;
      bestD = d;
    }
  }
  if (best !== 0) return best;
  for (let i = 0; i < snap.count; i++) {
    const o = i * ENT_STRIDE;
    const h = snap.ents[o + ENT_HANDLE]!;
    if (h === 0) continue;
    const meta = snap.ents[o + ENT_META]!;
    if (metaOwner(meta) === owner || ((meta >>> META_FLAG_SHIFT) & META_FLAG_BUILDING) === 0 || extraRemembered(snap.ents[o + ENT_EXTRA]!)) continue;
    const k = BUILDING_KINDS[metaKind(meta)];
    if (!k) continue;
    const half = k.size / 2;
    if (Math.abs(x - snap.ents[o + ENT_X]! / FX_ONE) <= half && Math.abs(z - snap.ents[o + ENT_Y]! / FX_ONE) <= half) return h;
  }
  return 0;
}

/** Owner of a handle in the snapshot, or -1. */
export function ownerOf(snap: SnapshotView, handle: number): number {
  for (let i = 0; i < snap.count; i++) {
    const o = i * ENT_STRIDE;
    if (snap.ents[o + ENT_HANDLE] === handle) return metaOwner(snap.ents[o + ENT_META]!);
  }
  return -1;
}

/** The selected own units of one kind, ascending. */
export function selectedOfKind(snap: SnapshotView, owner: number, selection: ReadonlySet<number>, kind: number): number[] {
  const out: number[] = [];
  forEachOwnUnit(snap, owner, (h, k) => {
    if (k === kind && selection.has(h)) out.push(h);
  });
  return out.sort((a, b) => a - b);
}

/**
 * A right click on an enemy unit (decision 0084): the selected missionaries
 * set out to win it over when it is a soldier they can win, the rest attack.
 */
export function winOverSplit(snap: SnapshotView, owner: number, selection: ReadonlySet<number>, target: number): { missionaries: number[]; others: number[] } {
  let targetKind = -1;
  let targetBuilding = false;
  const kinds = new Map<number, number>();
  for (let i = 0; i < snap.count; i++) {
    const o = i * ENT_STRIDE;
    const h = snap.ents[o + ENT_HANDLE]!;
    const meta = snap.ents[o + ENT_META]!;
    if (h === target) {
      targetKind = metaKind(meta);
      targetBuilding = ((meta >>> META_FLAG_SHIFT) & META_FLAG_BUILDING) !== 0;
    }
    if (selection.has(h) && metaOwner(meta) === owner && ((meta >>> META_FLAG_SHIFT) & META_FLAG_BUILDING) === 0) kinds.set(h, metaKind(meta));
  }
  const winnable = !targetBuilding && targetKind >= 0 && canBeWonOver(targetKind);
  const missionaries: number[] = [];
  const others: number[] = [];
  for (const h of selection) (winnable && kinds.get(h) === MISSIONARY_KIND ? missionaries : others).push(h);
  return { missionaries, others };
}

/** An enemy the selected soldiers would attack with a right click. */
export interface AttackTarget {
  readonly handle: number;
  /** Content kind index: UNIT_KINDS for a unit, BUILDING_KINDS for a building. */
  readonly kind: number;
  readonly owner: number;
  readonly building: boolean;
}

/**
 * The enemy under (x, z) that a right click would attack: a unit within
 * `radius` tiles, else a building there (as pickOther), of a side `hostile` says is at war.
 * Only when the selection holds soldiers (or anyone who can fight). Buildings
 * remembered under fog are not targets.
 */
export function attackTarget(snap: SnapshotView, owner: number, selection: ReadonlySet<number>, x: number, z: number, radius: number, hostile: (side: number) => boolean): AttackTarget | null {
  let fighters = false;
  forEachOwnUnit(snap, owner, (h, k) => {
    if (!fighters && selection.has(h) && (UNIT_KINDS[k]?.attack ?? 0) > 0 && UNIT_KINDS[k]?.role !== 'citizen') fighters = true;
  });
  if (!fighters) return null;
  const h = pickOther(snap, owner, x, z, radius);
  if (h === 0) return null;
  for (let i = 0; i < snap.count; i++) {
    const o = i * ENT_STRIDE;
    if (snap.ents[o + ENT_HANDLE] !== h) continue;
    const meta = snap.ents[o + ENT_META]!;
    return hostile(metaOwner(meta)) ? { handle: h, kind: metaKind(meta), owner: metaOwner(meta), building: ((meta >>> META_FLAG_SHIFT) & META_FLAG_BUILDING) !== 0 } : null;
  }
  return null;
}

/** What a right click on an own building would make the selected citizens do. */
export type CitizenAction = 'work' | 'build' | 'repair' | 'full';

export interface CitizenTarget {
  readonly handle: number;
  /** Building kind (content BUILDING_KINDS index). */
  readonly kind: number;
  readonly action: CitizenAction;
  /** Workers and work places, for 'work' and 'full' (0 otherwise). */
  readonly workers: number;
  readonly slots: number;
}

/** Work places as the digest reports them. */
export interface WorkPlaceView {
  readonly handle: number;
  readonly workers: number;
  readonly slots: number;
}

/**
 * The own building under a ground point and what right-clicking it would make
 * the selection's citizens do, mirroring the simulation's task choice
 * (taskFor): build an unfinished one, repair a damaged one, else work there
 * while it has a free place. Null when no citizen is selected or the building
 * gives them nothing to do. Uses the same picking as the right click.
 */
export function citizenTarget(
  snap: SnapshotView, owner: number, selection: ReadonlySet<number>, x: number, z: number, workPlaces: readonly WorkPlaceView[],
): CitizenTarget | null {
  if (selection.size === 0) return null;
  let citizens = false;
  forEachOwnUnit(snap, owner, (h, kind) => {
    if (!citizens && selection.has(h) && UNIT_KINDS[kind]?.role === 'citizen') citizens = true;
  });
  if (!citizens) return null;
  const handle = pickBuilding(snap, owner, x, z);
  if (handle === 0) return null;
  for (let i = 0; i < snap.count; i++) {
    const o = i * ENT_STRIDE;
    if (snap.ents[o + ENT_HANDLE] !== handle) continue;
    const meta = snap.ents[o + ENT_META]!;
    const kind = metaKind(meta);
    const flags = meta >>> META_FLAG_SHIFT;
    if ((flags & META_FLAG_CONSTRUCTING) !== 0) return { handle, kind, action: 'build', workers: 0, slots: 0 };
    if (extraHpMilli(snap.ents[o + ENT_EXTRA]!) < 1000) return { handle, kind, action: 'repair', workers: 0, slots: 0 };
    const place = workPlaces.find((p) => p.handle === handle);
    if (!place) return null;
    return { handle, kind, action: place.workers < place.slots ? 'work' : 'full', workers: place.workers, slots: place.slots };
  }
  return null;
}

/* ------------------------------------------------------------------ the sea (decision 0069) */

/** An own transport ship within `radius` tiles of a ground point (nearest), or 0. */
export function ownTransportAt(snap: SnapshotView, owner: number, x: number, z: number, radius: number): number {
  let best = 0;
  let bestD = radius * radius;
  forEachOwnUnit(snap, owner, (h, kind, ux, uz) => {
    if ((UNIT_KINDS[kind]?.carry ?? 0) === 0) return;
    const d = (ux - x) * (ux - x) + (uz - z) * (uz - z);
    if (d <= bestD) {
      best = h;
      bestD = d;
    }
  });
  return best;
}

/** Selected ships and land units, and how many units ride in the selected transports. */
export function seaSelection(snap: SnapshotView, owner: number, selection: ReadonlySet<number>): { ships: number[]; land: number[]; loaded: number[]; aboard: number; hold: number } {
  const out = { ships: [] as number[], land: [] as number[], loaded: [] as number[], aboard: 0, hold: 0 };
  for (let i = 0; i < snap.count; i++) {
    const o = i * ENT_STRIDE;
    const h = snap.ents[o + ENT_HANDLE]!;
    if (h === 0 || !selection.has(h)) continue;
    const meta = snap.ents[o + ENT_META]!;
    if (metaOwner(meta) !== owner || ((meta >>> META_FLAG_SHIFT) & META_FLAG_BUILDING) !== 0) continue;
    const k = UNIT_KINDS[metaKind(meta)];
    if (!k) continue;
    if (!k.naval) {
      out.land.push(h);
      continue;
    }
    out.ships.push(h);
    if ((k.carry ?? 0) > 0) {
      const n = extraCargo(snap.ents[o + ENT_EXTRA]!);
      out.hold += k.carry ?? 0;
      out.aboard += n;
      if (n > 0) out.loaded.push(h);
    }
  }
  return out;
}

/** True when the tile under a ground point is land (not lake). */
export function isLandAt(tiles: Uint8Array, width: number, height: number, x: number, z: number): boolean {
  const tx = Math.floor(x);
  const tz = Math.floor(z);
  if (tx < 0 || tz < 0 || tx >= width || tz >= height) return false;
  return (tiles[tz * width + tx]! & TILE_TYPE_MASK) !== TILE.lake;
}
