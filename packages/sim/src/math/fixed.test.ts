import { describe, expect, it } from 'vitest';
import { FX_MAX, FX_MIN, FX_ONE, floorDiv, fxDiv, fxFromInt, fxFromRatio, fxMul, fxToInt } from './fixed.js';
import { createPrng, nextU32 } from '../prng.js';

const MAX = BigInt(FX_MAX);
const MIN = BigInt(FX_MIN);

function sat(v: bigint): number {
  return Number(v > MAX ? MAX : v < MIN ? MIN : v);
}

/** BigInt floor division (BigInt `/` truncates toward zero). */
function bigFloorDiv(n: bigint, d: bigint): bigint {
  const q = n / d;
  return (n % d !== 0n && (n < 0n) !== (d < 0n)) ? q - 1n : q;
}

const refMul = (a: number, b: number): number => sat(bigFloorDiv(BigInt(a) * BigInt(b), 65536n));
const refDiv = (a: number, b: number): number => sat(bigFloorDiv(BigInt(a) * 65536n, BigInt(b)));

const BOUNDARY = [
  0, 1, -1, 2, -2, FX_ONE, -FX_ONE, FX_ONE - 1, -FX_ONE + 1, FX_ONE + 1, 0xffff, 0x10000, 0x7fff, 0x8000,
  FX_MAX, FX_MIN, FX_MAX - 1, FX_MIN + 1, 0x7fff0000, -0x7fff0000, 181 * FX_ONE, -182 * FX_ONE, 181 * FX_ONE + 12345, 0x40000000, -0x40000000,
];

function randomInt32s(seed: number, n: number): number[] {
  const rng = createPrng(seed);
  return Array.from({ length: n }, (_, i) => {
    const v = nextU32(rng) | 0;
    // Mix full-range values with small ones, where rounding matters most.
    return i % 3 === 0 ? v >> 12 : i % 3 === 1 ? v >> 20 : v;
  });
}

describe('floorDiv', () => {
  it('matches BigInt floor division, including near-integer quotients', () => {
    const cases: [number, number][] = [
      [7, 2], [-7, 2], [7, -2], [-7, -2], [0, 5], [2 ** 52, 3], [-(2 ** 52), 3],
      [2 ** 53 - 2, 2 ** 26 - 1], [2 ** 52 + 1, 2 ** 52], [(2 ** 26 + 1) * (2 ** 26 - 1), 2 ** 26 - 1],
    ];
    for (const [n, d] of cases) expect(floorDiv(n, d), `${n} / ${d}`).toBe(Number(bigFloorDiv(BigInt(n), BigInt(d))));
  });

  it('throws on zero', () => {
    expect(() => floorDiv(1, 0)).toThrow(RangeError);
  });
});

describe('fxMul', () => {
  it('is exact at range boundaries', () => {
    for (const a of BOUNDARY) for (const b of BOUNDARY) expect(fxMul(a, b), `${a} * ${b}`).toBe(refMul(a, b));
  });

  it('is exact for random inputs', () => {
    const xs = randomInt32s(11, 400);
    for (let i = 0; i < xs.length - 1; i++) expect(fxMul(xs[i]!, xs[i + 1]!)).toBe(refMul(xs[i]!, xs[i + 1]!));
  });

  it('saturates instead of wrapping', () => {
    expect(fxMul(FX_MAX, FX_MAX)).toBe(FX_MAX);
    expect(fxMul(FX_MIN, FX_MAX)).toBe(FX_MIN);
    expect(fxMul(FX_MIN, FX_MIN)).toBe(FX_MAX);
  });

  it('floors like >>', () => {
    expect(fxMul(-1, FX_ONE >> 1)).toBe(-1); // -0.5 ulp floors to -1 ulp
    expect(fxMul(fxFromInt(3), fxFromInt(-4))).toBe(fxFromInt(-12));
  });
});

describe('fxDiv', () => {
  it('is exact at range boundaries', () => {
    for (const a of BOUNDARY) for (const b of BOUNDARY) {
      if (b !== 0) expect(fxDiv(a, b), `${a} / ${b}`).toBe(refDiv(a, b));
    }
  });

  it('is exact for random inputs', () => {
    const xs = randomInt32s(12, 400);
    for (let i = 0; i < xs.length - 1; i++) if (xs[i + 1] !== 0) expect(fxDiv(xs[i]!, xs[i + 1]!)).toBe(refDiv(xs[i]!, xs[i + 1]!));
  });

  it('throws on zero and saturates on overflow', () => {
    expect(() => fxDiv(FX_ONE, 0)).toThrow(RangeError);
    expect(fxDiv(FX_MAX, 1)).toBe(FX_MAX);
    expect(fxDiv(FX_MIN, 1)).toBe(FX_MIN);
  });
});

describe('conversions', () => {
  it('round-trips integers and floors fractions', () => {
    expect(fxToInt(fxFromInt(-37))).toBe(-37);
    expect(fxToInt(fxFromRatio(7, 2))).toBe(3);
    expect(fxToInt(fxFromRatio(-7, 2))).toBe(-4);
    expect(fxFromRatio(1500, 1000)).toBe(FX_ONE + (FX_ONE >> 1));
  });
});
