import { describe, expect, it } from 'vitest';
import { barsOf, chordOf, pitchOf, type Mood } from './notes.js';
import { SONGS, nextTune, songsFor } from './songs.js';
import { HEARTH_PARTS } from './songs/01-hearth-songs.js';
import { COURT, COURT_SCALE } from './songs/02-candlelit-court.js';

const TUNES = SONGS.flatMap((s) => s.tunes);

/** Seeded, so a failure repeats. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

describe('songs (decision 0075)', () => {
  it('read note and chord names', () => {
    expect(pitchOf('C4')).toBe(60);
    expect(pitchOf('A4')).toBe(69);
    expect(pitchOf('Bb4')).toBe(70);
    expect(chordOf('Dm')).toEqual([2, 5, 9]);
    expect(chordOf('Bb')).toEqual([10, 2, 5]);
    expect(chordOf('A7')).toEqual([9, 1, 4, 7]);
    expect(() => pitchOf('H4')).toThrow();
  });

  it('Hearth Songs keep every bar full, every note in the scale, and the downbeat in the chord', () => {
    for (const tune of HEARTH_PARTS) {
      for (const half of [tune.a, tune.b]) {
        const bars = barsOf(half.melody);
        expect(bars.length, tune.id).toBe(8);
        expect(half.chords.length, tune.id).toBe(8);
        bars.forEach((bar, i) => {
          const where = `${tune.id} bar ${i + 1}`;
          expect(bar.reduce((n, [, beats]) => n + beats, 0), where).toBeCloseTo(tune.beatsPerBar);
          for (const [pitch] of bar) if (pitch !== null) expect(tune.scale, where).toContain(pitch % 12);
          expect(chordOf(half.chords[i]!), where).toContain(bar[0]![0]! % 12);
          for (const c of chordOf(half.chords[i]!)) expect(tune.scale, where).toContain(c);
        });
      }
    }
  });

  it('Candlelit Court keeps its bars full and in the scale, and both voices in the chord where it changes', () => {
    for (const [name, part] of Object.entries(COURT)) {
      for (const voice of [part.melody, ...(part.descant ? [part.descant] : [])]) {
        const bars = barsOf(voice);
        expect(bars.length, name).toBe(part.chords.length);
        bars.forEach((bar, i) => {
          const where = `${name} bar ${i + 1}`;
          expect(bar.reduce((n, [, beats]) => n + beats, 0), where).toBeCloseTo(6);
          const chords = part.chords[i]!.split(' ');
          let t = 0;
          for (const [pitch, beats] of bar) {
            if (pitch !== null) expect(COURT_SCALE, where).toContain(pitch % 12);
            if (pitch !== null && t % 3 === 0) expect(chordOf(chords[t / 3] ?? chords[0]!), `${where}, eighth ${t + 1}`).toContain(pitch % 12);
            t += beats;
          }
          for (const c of chords) for (const p of chordOf(c)) expect(COURT_SCALE, where).toContain(p);
        });
      }
    }
  });

  it('Candlelit Court: where melody and descant sound together on a beat, they agree', () => {
    const part = COURT.a;
    const soundingAt = (voice: string, bar: number, at: number): number | null => {
      let t = 0;
      for (const [pitch, beats] of barsOf(voice)[bar]!) {
        if (at >= t && at < t + beats) return pitch;
        t += beats;
      }
      return null;
    };
    for (let bar = 0; bar < part.chords.length; bar++) {
      for (const beat of [0, 3]) {
        const low = soundingAt(part.melody, bar, beat);
        const high = soundingAt(part.descant!, bar, beat);
        if (low !== null && high !== null) expect([0, 3, 4, 5, 7, 8, 9], `bar ${bar + 1}, eighth ${beat + 1}`).toContain((high - low + 120) % 12);
      }
    }
  });

  it('are arranged in order of time, within each instrument\'s range, for two to four minutes', () => {
    for (const tune of TUNES) {
      for (let seed = 1; seed <= 5; seed++) {
        const notes = tune.arrange(seeded(seed));
        for (let i = 1; i < notes.length; i++) expect(notes[i]!.at).toBeGreaterThanOrEqual(notes[i - 1]!.at);
        const end = notes[notes.length - 1]!.at;
        expect(end, tune.id).toBeGreaterThan(110);
        expect(end, tune.id).toBeLessThan(240);
        for (const n of notes) {
          expect(n.gain).toBeGreaterThan(0);
          expect(n.gain).toBeLessThanOrEqual(0.6);
          if (n.instrument === 'drum') expect(tune.mood).toBe('battle');
          else {
            expect(n.pitch).toBeGreaterThanOrEqual(38);
            expect(n.pitch).toBeLessThanOrEqual(82);
          }
        }
      }
    }
  });

  it('do not repeat one after the other, and fit the mood', () => {
    const random = seeded(3);
    let last: string | null = null;
    for (let i = 0; i < 40; i++) {
      const tune = nextTune(i % 10 < 5 ? 'calm' : 'battle', last, random);
      expect(tune.id).not.toBe(last);
      expect(tune.mood).toBe(i % 10 < 5 ? 'calm' : 'battle');
      last = tune.id;
    }
  });

  it('can be told to play one song only, in any mood', () => {
    expect(songsFor(0)).toBe(SONGS);
    expect(songsFor(99)).toBe(SONGS);
    const random = seeded(5);
    for (const mood of ['calm', 'battle'] as Mood[]) {
      for (let i = 0; i < 5; i++) expect(SONGS[1]!.tunes).toContain(nextTune(mood, null, random, songsFor(2)));
    }
  });

  it('have ids of their own', () => {
    const ids = [...SONGS.map((s) => s.id), ...TUNES.map((t) => t.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });
});
