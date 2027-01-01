import { describe, expect, it } from 'vitest';
import type { CombatEvent, CombatSound } from '@truce-or-war/render';
import { BattleMix, KINDS, VOICES_PER_SECOND, VOICE_BURST, across, type Voice } from './battle-mix.js';

const VIEW = [{ x: 0, z: 0 }, { x: 60, z: 0 }, { x: 60, z: 40 }, { x: 0, z: 40 }];
const FRAME = 1000 / 60;

/** Runs a fight: `per` events a second of these kinds in turn, for `seconds`. */
function fight(kinds: readonly CombatSound[], per: number, seconds: number, dist = 60): { voices: (Voice & { at: number })[]; mix: BattleMix; end: number } {
  let seed = 7;
  const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mix = new BattleMix(random);
  const voices: (Voice & { at: number })[] = [];
  let due = 0;
  let n = 0;
  let now = 1000;
  for (; now < 1000 + seconds * 1000; now += FRAME) {
    const events: CombatEvent[] = [];
    for (due += (per * FRAME) / 1000; due >= 1; due--, n++) events.push({ sound: kinds[n % kinds.length]!, x: (n * 7) % 60, z: 20 });
    for (const v of mix.update(events, VIEW, dist, now)) voices.push({ ...v, at: now });
  }
  return { voices, mix, end: now };
}

const ALL = Object.keys(KINDS) as CombatSound[];

describe('battle mix (decision 0075)', () => {
  it('lets only a few sounds through, however large the battle', () => {
    for (const per of [60, 300]) {
      const { voices } = fight(ALL, per, 20);
      expect(voices.length).toBeLessThanOrEqual(VOICES_PER_SECOND * 20 + VOICE_BURST);
      expect(voices.length).toBeGreaterThan(40);
    }
  });

  it('does not repeat one kind quickly', () => {
    const { voices } = fight(['clash'], 120, 10);
    for (let i = 1; i < voices.length; i++) expect(voices[i]!.at - voices[i - 1]!.at).toBeGreaterThanOrEqual(KINDS.clash.gapMs);
  });

  it('plays a small skirmish blow by blow, without the murmur', () => {
    const { voices, mix } = fight(['swing', 'clash'], 2, 10);
    expect(voices.length).toBeGreaterThanOrEqual(15);
    expect(mix.murmur).toBe(0);
  });

  it('turns a large battle into a murmur with softer blows, which dies away after it', () => {
    const small = fight(['clash'], 2, 10);
    const { voices, mix, end } = fight(['clash'], 80, 10);
    expect(mix.murmur).toBeGreaterThan(0.6);
    expect(Math.max(...voices.slice(5).map((v) => v.gain))).toBeLessThan(Math.min(...small.voices.map((v) => v.gain)));
    for (let t = end; t < end + 8000; t += FRAME) mix.update([], VIEW, 60, t);
    expect(mix.murmur).toBe(0);
  });

  it('lets the heavy sounds through first', () => {
    const { voices } = fight(['swing', 'arrowHit', 'bow', 'clash', 'cannon'], 200, 20);
    // Cannon is heard nearly as often as its own gap allows.
    const cannon = voices.filter((v) => v.sound === 'cannon').length;
    expect(cannon).toBeGreaterThan((20_000 / (KINDS.cannon.gapMs * 1.5)) * 0.9);
  });

  it('hears the rockets of a Great Work without taking them for a battle (decision 0092)', () => {
    const { voices, mix } = fight(['rocket', 'firework'], 80, 10);
    expect(new Set(voices.map((v) => v.sound))).toEqual(new Set(['rocket', 'firework']));
    expect(mix.murmur).toBe(0);
  });

  it('is softer and duller from high above, and silent for what is off screen', () => {
    const near = fight(['clash'], 2, 5, 40).voices[0]!;
    const far = fight(['clash'], 2, 5, 170).voices[0]!;
    expect(far.gain).toBeLessThan(near.gain * 0.7);
    expect(far.cutoff).toBeLessThan(near.cutoff * 0.5);
    const mix = new BattleMix();
    expect(mix.update([{ sound: 'cannon', x: 200, z: 20 }], VIEW, 60, 1000)).toEqual([]);
  });

  it('places sounds left to right across the view, whichever way the camera faces', () => {
    expect(across({ x: 0, z: 20 }, VIEW)).toBeCloseTo(-1);
    expect(across({ x: 30, z: 5 }, VIEW)).toBeCloseTo(0);
    expect(across({ x: 60, z: 20 }, VIEW)).toBeCloseTo(1);
    const turned = [VIEW[2]!, VIEW[3]!, VIEW[0]!, VIEW[1]!];
    expect(across({ x: 60, z: 20 }, turned)).toBeCloseTo(-1);
  });
});
