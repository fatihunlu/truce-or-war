import { describe, expect, it } from 'vitest';
import { SYNTH_RATE, ageBuffer, researchBuffer } from './synth.js';

/** Enough of an AudioContext to make buffers outside a browser. */
const ctx = {
  sampleRate: 48000,
  createBuffer: (channels: number, length: number, sampleRate: number) => {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { sampleRate, numberOfChannels: channels, length, getChannelData: (c: number) => data[c]! };
  },
} as unknown as AudioContext;

/** Zero crossings per second of the first channel: a rough brightness, lower is darker and fuller. */
function crossings(b: AudioBuffer): number {
  const d = b.getChannelData(0);
  let n = 0;
  for (let i = 1; i < d.length; i++) if (d[i - 1]! < 0 !== d[i]! < 0) n++;
  return n / (d.length / b.sampleRate);
}

function peak(b: AudioBuffer): number {
  let p = 0;
  for (let c = 0; c < b.numberOfChannels; c++) for (const v of b.getChannelData(c)) p = Math.max(p, Math.abs(v));
  return p;
}

describe('milestone sounds', () => {
  it('make a new age a full, low sound of about three seconds that never clips', () => {
    const b = ageBuffer(ctx);
    expect(b.sampleRate).toBe(SYNTH_RATE);
    expect(b.numberOfChannels).toBe(2);
    expect(b.length / b.sampleRate).toBeGreaterThan(3);
    expect(peak(b)).toBeCloseTo(0.8, 5);
    expect(crossings(b)).toBeLessThan(600);
    // It has died away by the end.
    const d = b.getChannelData(0);
    const tail = d.subarray(d.length - Math.floor(b.sampleRate * 0.1));
    expect(Math.max(...tail.map(Math.abs))).toBeLessThan(0.08);
  });

  it('make a finished research a short, softer sound than a new age', () => {
    const b = researchBuffer(ctx);
    expect(b.length / b.sampleRate).toBeLessThan(2);
    expect(peak(b)).toBeLessThan(peak(ageBuffer(ctx)));
    expect(crossings(b)).toBeLessThan(900);
  });
});
