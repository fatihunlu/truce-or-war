import { describe, expect, it } from 'vitest';
import { murmurBuffer } from '../synth.js';
import { harpBuffer, luteBuffer, record, stringsBuffer, violBuffer, type Samples } from './instruments.js';
import type { Mood } from './notes.js';
import { MusicPlayer } from './player.js';
import { SONGS } from './songs.js';

/** Enough of an AudioContext to make buffers and see what is played, outside a browser. */
function fakeContext() {
  const started: { at: number; stop: number }[] = [];
  const param = () => {
    const p = {
      value: 1,
      setValueAtTime: (v: number) => { p.value = v; },
      linearRampToValueAtTime: (v: number) => { p.value = v; },
      setTargetAtTime: () => undefined,
      cancelScheduledValues: () => undefined,
    };
    return p;
  };
  const node = (): object => ({ gain: param(), pan: param(), playbackRate: param(), connect: (to: unknown) => to });
  const ctx = {
    currentTime: 0, sampleRate: 48000,
    createBuffer: (channels: number, length: number, sampleRate: number) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { sampleRate, numberOfChannels: channels, length, getChannelData: (c: number) => data[c]! };
    },
    createGain: node, createStereoPanner: node, createConvolver: node,
    createBufferSource: () => {
      const s = { at: 0, stop: Infinity };
      return { ...node(), start: (at: number) => { s.at = at; started.push(s); }, stop: (at: number) => { s.stop = at; } };
    },
  };
  return { ctx: ctx as unknown as AudioContext & { currentTime: number }, started };
}

/** Cents between a buffer's pitch and `hz`, from how it repeats over many periods. */
function offPitch(b: AudioBuffer, hz: number): number {
  const d = b.getChannelData(0);
  const period = b.sampleRate / hz;
  const many = Math.max(1, Math.floor(1500 / period));
  const match = (lag: number): number => {
    let s = 0;
    for (let i = 0; i < 6000; i++) s += d[8000 + i]! * d[8000 + i + lag]!;
    return s;
  };
  let best = 0;
  let at = 0;
  for (let lag = Math.floor(period * (many - 0.4)); lag <= period * (many + 0.4); lag++) if (match(lag) > best) { best = match(lag); at = lag; }
  const [x, y, z] = [match(at - 1), best, match(at + 1)];
  return 1200 * Math.log2((at + (x - z) / (2 * (x - 2 * y + z))) / many / period);
}

describe('music (decision 0075)', () => {
  it('has instruments in tune', () => {
    const { ctx } = fakeContext();
    for (const pitch of [40, 52, 64, 76]) expect(Math.abs(offPitch(luteBuffer(ctx, pitch), 440 * 2 ** ((pitch - 69) / 12))), `lute ${pitch}`).toBeLessThan(4);
    for (const pitch of [46, 60]) expect(Math.abs(offPitch(stringsBuffer(ctx, pitch), 440 * 2 ** ((pitch - 69) / 12))), `strings ${pitch}`).toBeLessThan(4);
    for (const pitch of [47, 61, 75]) expect(Math.abs(offPitch(harpBuffer(ctx, pitch), 440 * 2 ** ((pitch - 69) / 12))), `harp ${pitch}`).toBeLessThan(6);
    for (const pitch of [50, 62]) expect(Math.abs(offPitch(violBuffer(ctx, pitch), 440 * 2 ** ((pitch - 69) / 12))), `viol ${pitch}`).toBeLessThan(10);
  });

  it('makes a battle murmur that loops without a click', () => {
    const { ctx } = fakeContext();
    const b = murmurBuffer(ctx);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let step = 0;
      for (let i = 1; i < d.length; i++) step = Math.max(step, Math.abs(d[i]! - d[i - 1]!));
      expect(Math.abs(d[0]! - d[d.length - 1]!)).toBeLessThanOrEqual(step);
    }
  });

  it('plays a calm tune, turns to battle at once, and stops when switched off', async () => {
    const { ctx, started } = fakeContext();
    const samples: Samples = await record(ctx, () => Promise.resolve());
    let mood: Mood = 'calm';
    const player = new MusicPlayer(ctx, samples, ctx.createGain(), () => mood, SONGS, () => 0.5);
    const tick = (player as unknown as { update(): void }).update.bind(player);
    const run = (seconds: number): void => { for (let t = 0; t < seconds; t += 0.4) { tick(); (ctx as { currentTime: number }).currentTime += 0.4; } };
    run(20);
    const calm = started.length;
    expect(calm).toBeGreaterThan(20);
    mood = 'battle';
    const turned = ctx.currentTime;
    run(10);
    // Every calm note was cut by the fade; the battle tune began after it.
    expect(started.slice(0, calm).every((s) => s.stop <= turned + 3.1)).toBe(true);
    expect(started.length).toBeGreaterThan(calm + 10);
    expect(started[calm]!.at).toBeGreaterThanOrEqual(turned + 3);
    player.set(true);
    player.set(false);
    expect(player.on).toBe(false);
    expect(started.every((s) => s.stop <= ctx.currentTime + 0.7)).toBe(true);
  });

  it('rests between tunes', async () => {
    const { ctx, started } = fakeContext();
    const player = new MusicPlayer(ctx, await record(ctx, () => Promise.resolve()), ctx.createGain(), () => 'calm', SONGS, () => 0.5);
    const tick = (player as unknown as { update(): void }).update.bind(player);
    for (; ctx.currentTime < 420; (ctx as { currentTime: number }).currentTime += 0.4) tick();
    const at = started.map((s) => s.at).sort((a, b) => a - b);
    const rests = at.slice(1).map((t, i) => t - at[i]!).filter((gap) => gap > 8);
    expect(rests.length).toBeGreaterThanOrEqual(1);
    expect(rests.length).toBeLessThanOrEqual(4);
  });
});
