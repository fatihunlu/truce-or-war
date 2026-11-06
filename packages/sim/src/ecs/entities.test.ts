import { describe, expect, it } from 'vitest';
import { MAX_CAPACITY, allocSlot, createEntityStore, freeSlot, handleOf, isAlive, slotOf } from './entities.js';

describe('entity store', () => {
  it('allocates ascending slots and never hands out handle 0', () => {
    const s = createEntityStore(8);
    const slots = [allocSlot(s), allocSlot(s), allocSlot(s)];
    expect(slots).toEqual([0, 1, 2]);
    expect(handleOf(s, 0)).toBeGreaterThan(0);
    expect(isAlive(s, 0)).toBe(false);
    expect(s.count).toBe(3);
  });

  it('rejects stale handles after a slot is reused', () => {
    const s = createEntityStore(4);
    const slot = allocSlot(s);
    const old = handleOf(s, slot);
    freeSlot(s, slot);
    expect(isAlive(s, old)).toBe(false);
    const again = allocSlot(s);
    expect(again).toBe(slot);
    const fresh = handleOf(s, again);
    expect(fresh).not.toBe(old);
    expect(slotOf(fresh)).toBe(slot);
    expect(isAlive(s, fresh)).toBe(true);
  });

  it('reports full and ignores double free', () => {
    const s = createEntityStore(2);
    allocSlot(s);
    allocSlot(s);
    expect(allocSlot(s)).toBe(-1);
    freeSlot(s, 0);
    freeSlot(s, 0);
    expect(s.count).toBe(1);
    expect(s.freeCount).toBe(1);
  });

  it('wraps generations without ever producing an invalid handle', () => {
    const s = createEntityStore(1);
    for (let i = 0; i < 40000; i++) {
      const slot = allocSlot(s);
      expect(handleOf(s, slot)).toBeGreaterThanOrEqual(MAX_CAPACITY);
      freeSlot(s, slot);
    }
  });

  it('rejects junk handles', () => {
    const s = createEntityStore(4);
    allocSlot(s);
    for (const h of [-1, 1.5, Number.NaN, 2 ** 40, handleOf(s, 3)]) expect(isAlive(s, h)).toBe(false);
  });
});
