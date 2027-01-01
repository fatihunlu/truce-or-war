import { describe, expect, it } from 'vitest';
import { murmurBuffer } from '../synth.js';
import { dulcimerBuffer, harpBuffer, luteBuffer, record, stringsBuffer, violBuffer, type Samples } from './instruments.js';
import type { Mood, Note, Song } from './notes.js';
import { MusicPlayer, type MusicMemory } from './player.js';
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
    for (const pitch of [52, 66, 73]) expect(Math.abs(offPitch(dulcimerBuffer(ctx, pitch), 440 * 2 ** ((pitch - 69) / 12))), `dulcimer ${pitch}`).toBeLessThan(8);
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

/** A song of one lute note a second, for `seconds`. */
function ticking(id: string, seconds = 100, moods: readonly Mood[] = ['calm']): Song {
  const notes: Note[] = Array.from({ length: seconds }, (_, at) => ({ instrument: 'lute', at, seconds: 0.5, pitch: 60, gain: 0.3 }));
  return { id, tunes: moods.map((mood) => ({ id: `${id}-${mood}`, mood, arrange: () => notes })) };
}

/** A player with a clock the test turns, and the songs it began. */
async function stage(songs: readonly Song[], memory: MusicMemory | null = null) {
  const { ctx, started } = fakeContext();
  const state = { mood: 'calm' as Mood };
  const heard: string[] = [];
  const player = new MusicPlayer(ctx, await record(ctx, () => Promise.resolve()), ctx.createGain(), () => state.mood, songs, () => 0.5, memory, (id) => { if (id) heard.push(id); });
  const tick = (player as unknown as { update(): void }).update.bind(player);
  const wait = (seconds: number, playing = true): void => {
    for (const end = ctx.currentTime + seconds; ctx.currentTime < end; (ctx as { currentTime: number }).currentTime += 0.4) if (playing) tick();
  };
  const at = (): number => player.memory().place!.at;
  return { player, ctx, started, state, heard, wait, at };
}

describe('the music keeps its place (decision 0079)', () => {
  it('goes on from where it was after the page was hidden, and does not start over', async () => {
    const { player, ctx, started, heard, wait, at } = await stage([ticking('a'), ticking('b')]);
    player.set(true);
    wait(30);
    const left = at();
    expect(left).toBeGreaterThan(25);
    player.set(false);
    wait(300, false);
    expect(at()).toBeCloseTo(left, 5);
    const before = started.length;
    const back = ctx.currentTime;
    player.set(true);
    wait(10);
    expect(heard).toEqual(['a', 'a']);
    expect(at()).toBeGreaterThan(left + 9);
    expect(at()).toBeLessThan(left + 10.5);
    // The next note is the one that was due, at once, not the tune's first after a pause.
    expect(started[before]!.at).toBeGreaterThan(back);
    expect(started[before]!.at).toBeLessThan(back + 1.3);
    expect(started.length - before).toBeLessThan(15);
    player.set(false);
  });

  it('goes on in the next page: from the menu into a match and back', async () => {
    const first = await stage([ticking('a'), ticking('b')]);
    first.player.set(true);
    first.wait(125); // song a, the pause, then into b
    const memory = JSON.parse(JSON.stringify(first.player.memory())) as MusicMemory;
    first.player.set(false);
    expect(memory.place).toMatchObject({ song: 'b' });
    const second = await stage([ticking('a'), ticking('b')], memory);
    second.player.set(true);
    second.wait(4);
    expect(second.heard).toEqual(['b']);
    expect(second.at()).toBeGreaterThan(memory.place!.at + 2);
    second.player.set(false);
    // A song turned off since then does not come back.
    const third = await stage([ticking('a')], memory);
    third.player.set(true);
    third.wait(4);
    expect(third.heard).toEqual(['a']);
    third.player.set(false);
  });

  it('picks the calm tune up again after a fight', async () => {
    const { player, state, heard, wait, at } = await stage([ticking('a', 100, ['calm', 'battle']), ticking('b')]);
    player.set(true);
    wait(40);
    const left = at();
    state.mood = 'battle';
    wait(20);
    state.mood = 'calm';
    expect(at()).toBeCloseTo(left, 0);
    wait(100);
    expect(heard).toEqual(['a', 'a', 'a']);
    expect(at()).toBeGreaterThan(left);
    player.set(false);
  });

  it('lets calm music play on through a fight when no song has battle tunes', async () => {
    const { player, state, heard, wait } = await stage([ticking('a'), ticking('b')]);
    player.set(true);
    wait(20);
    state.mood = 'battle';
    wait(40);
    expect(heard).toEqual(['a']);
    player.set(false);
  });

  it('follows the list as it changes: a song turned off stops, the next one begins', async () => {
    const [a, b, c] = [ticking('a'), ticking('b'), ticking('c')];
    const { player, heard, wait } = await stage([a, b, c]);
    player.set(true);
    wait(20);
    player.setSongs([c, a, b]); // a new order leaves the tune alone
    wait(5);
    expect(heard).toEqual(['a']);
    player.setSongs([c, b]);
    wait(5);
    expect(heard).toEqual(['a', 'b']);
    player.setSongs([]);
    wait(60);
    expect(heard).toEqual(['a', 'b']);
    player.setSongs([c]);
    wait(5);
    expect(heard).toEqual(['a', 'b', 'c']);
    player.set(false);
  });

  it('plays a chosen song at once, even in a fight, then goes on with the list', async () => {
    const [a, b, c] = [ticking('a', 30, ['calm', 'battle']), ticking('b', 30), ticking('c', 30)];
    const { player, state, heard, wait } = await stage([a, b, c]);
    player.set(true);
    wait(10);
    state.mood = 'battle';
    player.play(b);
    wait(20);
    expect(heard).toEqual(['a', 'b']);
    state.mood = 'calm';
    wait(40);
    expect(heard).toEqual(['a', 'b', 'c']);
    player.set(false);
  });
});
