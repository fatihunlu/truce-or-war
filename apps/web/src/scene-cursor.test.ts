import { describe, expect, it } from 'vitest';
import { sceneCursor } from './scene-cursor.js';

const at = (over: Partial<Parameters<typeof sceneCursor>[0]>) => sceneCursor({ placing: false, attackMove: false, action: null, ...over });

describe('the cursor over the map', () => {
  it('is the plain arrow when a right click does nothing special', () => {
    expect(at({})).toBe('');
  });

  it('shows what a right click would do', () => {
    expect(at({ action: 'attack' })).toBe('attack');
    for (const action of ['build', 'repair', 'work']) expect(at({ action })).toBe('work');
    expect(at({ action: 'full' })).toBe('blocked');
  });

  it('shows the mode first: placing a building, then attack-move', () => {
    expect(at({ attackMove: true, action: 'attack' })).toBe('attack-move');
    expect(at({ placing: true, attackMove: true })).toBe('work');
  });
});
