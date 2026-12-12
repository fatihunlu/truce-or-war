import { describe, expect, it } from 'vitest';
import { UNIT_KINDS } from '@truce-or-war/content';
import { unitShapes } from './units.js';

describe('unit shapes', () => {
  it('every unit kind has a shape to draw, siege engines included (decision 0072)', () => {
    expect(unitShapes()).toHaveLength(UNIT_KINDS.length);
  });
});
