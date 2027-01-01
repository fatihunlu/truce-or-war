import { describe, expect, it } from 'vitest';
import { barsOf, chordOf, pitchOf, seeded, type Mood } from './notes.js';
import { NO_TURNS, SONGS, keptTurns, moodFor, nextTune, onlySong, took, type Turns } from './songs.js';
import { HEARTH_PARTS } from './songs/01-hearth-songs.js';
import { COURT, COURT_SCALE } from './songs/02-candlelit-court.js';
import { ORCHARD, ORCHARD_SCALE } from './songs/03-autumn-orchard.js';
import { WINDS, WINDS_SCALE } from './songs/04-fair-winds.js';
import { BANNERS, BANNERS_SCALE } from './songs/05-banners-at-dawn.js';

const TUNES = SONGS.flatMap((s) => s.tunes);

/** Pitches sounding at a beat of a bar. */
function soundingAt(voice: string, bar: number, at: number): number | null {
  let t = 0;
  for (const [pitch, beats] of barsOf(voice)[bar]!) {
    if (at >= t && at < t + beats) return pitch;
    t += beats;
  }
  return null;
}

/** The ids of the next `n` tunes in a mood, and the turns after them. */
function play(n: number, mood: Mood, songs = SONGS, turns: Turns = NO_TURNS): { readonly ids: readonly string[]; readonly turns: Turns } {
  const ids: string[] = [];
  for (let i = 0; i < n; i++) {
    const next = nextTune(mood, turns, songs)!;
    ids.push(next.tune.id);
    turns = took(turns, next.song, next.tune);
  }
  return { ids, turns };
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
    for (let bar = 0; bar < part.chords.length; bar++) {
      for (const beat of [0, 3]) {
        const low = soundingAt(part.melody, bar, beat);
        const high = soundingAt(part.descant!, bar, beat);
        if (low !== null && high !== null) expect([0, 3, 4, 5, 7, 8, 9], `bar ${bar + 1}, eighth ${beat + 1}`).toContain((high - low + 120) % 12);
      }
    }
  });

  /** Songs whose parts keep these rules: name, parts, scale, beats a bar, and the beats where two voices meet. */
  const CHECKED = [
    ['Autumn Orchard', ORCHARD, ORCHARD_SCALE, 4, [0, 2]],
    ['Fair Winds', WINDS, WINDS_SCALE, 4, [0, 2]],
    ['Banners at Dawn', BANNERS, BANNERS_SCALE, 6, [0, 3]],
  ] as const;

  it.each(CHECKED)('%s keeps its bars full and in the scale, its strong beats in the chord, and its two voices in agreement', (_, parts, scale, perBar, meet) => {
    for (const [name, part] of Object.entries(parts)) {
      for (const voice of [part.melody, ...(part.descant ? [part.descant] : [])]) {
        const bars = barsOf(voice);
        expect(bars.length, name).toBe(part.chords.length);
        bars.forEach((bar, i) => {
          const where = `${name} bar ${i + 1}`;
          expect(bar.reduce((n, [, beats]) => n + beats, 0), where).toBeCloseTo(perBar);
          const chords = part.chords[i]!.split(' ');
          const span = perBar / chords.length;
          let t = 0;
          for (const [pitch, beats] of bar) {
            if (pitch !== null) expect(scale, where).toContain(pitch % 12);
            if (pitch !== null && t % span === 0) expect(chordOf(chords[t / span]!), `${where}, beat ${t + 1}`).toContain(pitch % 12);
            t += beats;
          }
          for (const c of chords) for (const p of chordOf(c)) expect(scale, where).toContain(p);
        });
      }
      if (!part.descant) continue;
      for (let bar = 0; bar < part.chords.length; bar++) {
        for (const beat of meet) {
          const low = soundingAt(part.melody, bar, beat);
          const high = soundingAt(part.descant, bar, beat);
          if (low !== null && high !== null) expect([0, 3, 4, 5, 7, 8, 9], `${name} bar ${bar + 1}, beat ${beat + 1}`).toContain((high - low + 120) % 12);
        }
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
          if (n.instrument === 'drum' || n.instrument === 'tabor') expect(tune.mood).toBe('battle');
          else {
            expect(n.pitch).toBeGreaterThanOrEqual(38);
            expect(n.pitch).toBeLessThanOrEqual(82);
          }
        }
      }
    }
  });

  it('are arranged the same way again from the same seed, so a tune can go on from its middle', () => {
    for (const tune of TUNES) expect(tune.arrange(seeded(7)), tune.id).toEqual(tune.arrange(seeded(7)));
  });

  it('take turns in the order of the list, each with its next tune (decision 0079)', () => {
    expect(play(9, 'calm').ids).toEqual(['field_morning', 'candlelit_court', 'autumn_orchard', 'fair_winds', 'river_road', 'candlelit_court', 'autumn_orchard', 'fair_winds', 'lantern_evening']);
    expect(play(2, 'calm', [SONGS[2]!, SONGS[0]!]).ids).toEqual(['autumn_orchard', 'field_morning']);
    expect(play(4, 'battle').ids).toEqual(['iron_sky', 'banners_at_dawn', 'long_march', 'banners_at_dawn']);
    // A fight does not cost the calm songs their turn.
    expect(play(1, 'calm', SONGS, play(1, 'battle', SONGS, play(1, 'calm').turns).turns).ids).toEqual(['candlelit_court']);
  });

  it('never play one that is turned off: calm music goes on when no song has battle tunes', () => {
    const calmOnly = [SONGS[1]!, SONGS[2]!];
    expect(nextTune('battle', NO_TURNS, calmOnly)).toBeNull();
    expect(moodFor('battle', calmOnly)).toBe('calm');
    expect(moodFor('battle', SONGS)).toBe('battle');
    expect(nextTune('calm', NO_TURNS, [])).toBeNull();
  });

  it('go on from the same spot in the list when the song just played is turned off', () => {
    const { turns } = play(2, 'calm');
    const after = [SONGS[0]!, SONGS[2]!];
    expect(nextTune('calm', keptTurns(turns, SONGS, after), after)!.song).toBe(SONGS[2]);
  });

  it('can be told to play one song only', () => {
    expect(onlySong(0)).toBeNull();
    expect(onlySong(99)).toBeNull();
    expect(onlySong(2)).toEqual([SONGS[1]]);
  });

  it('have ids of their own', () => {
    const ids = [...SONGS.map((s) => s.id), ...TUNES.map((t) => t.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });
});
