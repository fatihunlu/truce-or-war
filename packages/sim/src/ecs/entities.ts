/**
 * Entity slots with generation-checked handles.
 *
 * A handle is `generation * 65536 + slot`. Generations start at 1, so 0 is
 * never a valid handle, and a freed slot gets a new generation, so stale
 * handles held by commands or the UI are rejected instead of hitting a new
 * entity. Systems iterate slots in ascending order.
 */
export const SLOT_BITS = 16;
export const MAX_CAPACITY = 1 << SLOT_BITS;
const SLOT_MASK = MAX_CAPACITY - 1;
const MAX_GENERATION = 0x7fff;

export type Handle = number;

export interface EntityStore {
  readonly capacity: number;
  readonly generation: Uint16Array;
  readonly alive: Uint8Array;
  /** Free slots, used as a stack. */
  readonly freeList: Int32Array;
  freeCount: number;
  /** One past the highest slot ever used. */
  highWater: number;
  count: number;
}

export function createEntityStore(capacity: number): EntityStore {
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > MAX_CAPACITY) throw new RangeError(`invalid capacity ${capacity}`);
  return {
    capacity,
    generation: new Uint16Array(capacity).fill(1),
    alive: new Uint8Array(capacity),
    freeList: new Int32Array(capacity),
    freeCount: 0,
    highWater: 0,
    count: 0,
  };
}

export function slotOf(h: Handle): number {
  return h & SLOT_MASK;
}

export function handleOf(store: EntityStore, slot: number): Handle {
  return store.generation[slot]! * MAX_CAPACITY + slot;
}

export function isAlive(store: EntityStore, h: Handle): boolean {
  if (!Number.isInteger(h) || h < MAX_CAPACITY) return false;
  const slot = slotOf(h);
  return slot < store.highWater && store.alive[slot] === 1 && handleOf(store, slot) === h;
}

/** Returns the new slot, or -1 when the store is full. */
export function allocSlot(store: EntityStore): number {
  let slot: number;
  if (store.freeCount > 0) slot = store.freeList[--store.freeCount]!;
  else if (store.highWater < store.capacity) slot = store.highWater++;
  else return -1;
  store.alive[slot] = 1;
  store.count++;
  return slot;
}

export function freeSlot(store: EntityStore, slot: number): void {
  if (store.alive[slot] !== 1) return;
  store.alive[slot] = 0;
  const g = store.generation[slot]!;
  store.generation[slot] = g >= MAX_GENERATION ? 1 : g + 1;
  store.freeList[store.freeCount++] = slot;
  store.count--;
}
