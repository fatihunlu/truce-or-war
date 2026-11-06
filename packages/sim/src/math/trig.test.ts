import { describe, expect, it } from 'vitest';
import { FX_ONE, fxMul } from './fixed.js';
import { ANGLE_FULL, ANGLE_HALF, ANGLE_QUARTER, fxAtan2, fxCos, fxSin, wrapAngle } from './trig.js';
import { ATAN_RATIO, SIN_QUARTER } from './trig-tables.js';

const toRad = (a: number): number => (a / ANGLE_FULL) * 2 * Math.PI;

describe('trig tables', () => {
  // Tests may use float math as a reference; sim code may not.
  it('match float trig within rounding', () => {
    SIN_QUARTER.forEach((v, i) => expect(Math.abs(v - Math.sin(toRad(i)) * FX_ONE)).toBeLessThanOrEqual(0.5));
    ATAN_RATIO.forEach((v, i) => expect(Math.abs(v - (Math.atan(i / 1024) / (2 * Math.PI)) * ANGLE_FULL)).toBeLessThanOrEqual(0.5));
  });

  it('have exact endpoints', () => {
    expect(SIN_QUARTER[0]).toBe(0);
    expect(SIN_QUARTER[ANGLE_QUARTER]).toBe(FX_ONE);
    expect(ATAN_RATIO[1024]).toBe(ANGLE_FULL / 8);
  });
});

describe('fxSin and fxCos', () => {
  it('hit the cardinal values', () => {
    expect([fxSin(0), fxSin(ANGLE_QUARTER), fxSin(ANGLE_HALF), fxSin(3 * ANGLE_QUARTER)]).toEqual([0, FX_ONE, 0, -FX_ONE]);
    expect([fxCos(0), fxCos(ANGLE_QUARTER), fxCos(ANGLE_HALF)]).toEqual([FX_ONE, 0, -FX_ONE]);
  });

  it('match float trig over the full turn and wrap any integer angle', () => {
    for (let a = -ANGLE_FULL * 2; a <= ANGLE_FULL * 2; a += 13) {
      expect(Math.abs(fxSin(a) - Math.sin(toRad(a)) * FX_ONE)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(fxCos(a) - Math.cos(toRad(a)) * FX_ONE)).toBeLessThanOrEqual(0.5);
    }
    expect(wrapAngle(-1)).toBe(ANGLE_FULL - 1);
  });

  it('keep sin^2 + cos^2 close to one', () => {
    for (let a = 0; a < ANGLE_FULL; a += 5) {
      const s = fxSin(a);
      const c = fxCos(a);
      expect(Math.abs(fxMul(s, s) + fxMul(c, c) - FX_ONE)).toBeLessThanOrEqual(3);
    }
  });
});

describe('fxAtan2', () => {
  it('returns cardinal directions exactly', () => {
    expect(fxAtan2(0, FX_ONE)).toBe(0);
    expect(fxAtan2(FX_ONE, 0)).toBe(ANGLE_QUARTER);
    expect(fxAtan2(0, -FX_ONE)).toBe(ANGLE_HALF);
    expect(fxAtan2(-FX_ONE, 0)).toBe(3 * ANGLE_QUARTER);
    expect(fxAtan2(0, 0)).toBe(0);
  });

  it('is within one angle unit of float atan2 in every quadrant', () => {
    for (let y = -40; y <= 40; y += 3) {
      for (let x = -40; x <= 40; x += 3) {
        if (x === 0 && y === 0) continue;
        const expected = ((Math.atan2(y, x) / (2 * Math.PI)) * ANGLE_FULL + ANGLE_FULL) % ANGLE_FULL;
        const got = fxAtan2(y * 997, x * 997);
        const diff = Math.abs(((got - expected + ANGLE_HALF + ANGLE_FULL) % ANGLE_FULL) - ANGLE_HALF);
        expect(diff, `(${x}, ${y})`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('inverts fxSin and fxCos', () => {
    for (let a = 0; a < ANGLE_FULL; a += 7) {
      const diff = Math.abs(((fxAtan2(fxSin(a), fxCos(a)) - a + ANGLE_HALF + ANGLE_FULL) % ANGLE_FULL) - ANGLE_HALF);
      expect(diff).toBeLessThanOrEqual(1);
    }
  });

  it('handles extreme components', () => {
    expect(fxAtan2(0x7fffffff, 1)).toBe(ANGLE_QUARTER);
    expect(fxAtan2(-0x80000000, -0x80000000)).toBe(ANGLE_HALF + ANGLE_FULL / 8);
  });
});
