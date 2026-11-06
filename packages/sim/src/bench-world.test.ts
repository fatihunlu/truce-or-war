import { describe, expect, it } from 'vitest';
import { FX_SHIFT } from '@truce-or-war/protocol';
import { createBenchWorld, stepBenchWorld, writePositions } from './bench-world.js';

describe('bench world', () => {
  it('keeps every entity inside the map', () => {
    const w = createBenchWorld(9, 500, { width: 256, height: 256 });
    for (let t = 0; t < 2000; t++) stepBenchWorld(w);
    for (let i = 0; i < w.count; i++) {
      const x = w.px[i]! >> FX_SHIFT;
      const z = w.pz[i]! >> FX_SHIFT;
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(256);
      expect(z).toBeGreaterThanOrEqual(0);
      expect(z).toBeLessThan(256);
    }
  });

  it('moves entities each tick', () => {
    const w = createBenchWorld(9, 50, { width: 256, height: 256 });
    const before = Int32Array.from(w.px);
    stepBenchWorld(w);
    expect(w.px.some((v, i) => v !== before[i])).toBe(true);
  });

  it('writes packed positions', () => {
    const w = createBenchWorld(3, 4, { width: 256, height: 256 });
    const out = new Int32Array(8);
    writePositions(w, out);
    expect(out[2]).toBe(w.px[1]);
    expect(out[3]).toBe(w.pz[1]);
  });
});
