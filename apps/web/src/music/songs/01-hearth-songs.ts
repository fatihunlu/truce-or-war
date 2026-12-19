/**
 * Song 1, "Hearth Songs": five short modal tunes over a few chords, for a
 * lute, a soft flute, a held string note and, in battle, a hand drum.
 */
import { above, barsOf, chordOf, type Instrument, type Mood, type Note, type Song } from '../notes.js';

export interface Half {
  readonly chords: readonly string[];
  readonly melody: string;
}

export interface HearthPart {
  readonly id: string;
  readonly mood: Mood;
  readonly beatsPerBar: number;
  readonly beatSeconds: number;
  /** The notes of the scale, as pitch classes. */
  readonly scale: readonly number[];
  /** Two eight-bar halves: a chord per bar, and the melody as "note:beats", bars parted by "|"; "-" is a rest. */
  readonly a: Half;
  readonly b: Half;
}

const WHITE = [0, 2, 4, 5, 7, 9, 11];
const G_MAJOR = [0, 2, 4, 6, 7, 9, 11];
const D_MINOR = [0, 2, 4, 5, 7, 9, 10];

export const HEARTH_PARTS: readonly HearthPart[] = [
  {
    id: 'field_morning', mood: 'calm', beatsPerBar: 3, beatSeconds: 0.84, scale: WHITE,
    a: { chords: ['Dm', 'C', 'Dm', 'G', 'F', 'C', 'Am', 'Dm'], melody: 'D5:2 F5:1 | E5:1.5 D5:.5 C5:1 | D5:1 A4:2 | B4:1 D5:2 | C5:1 A4:1 C5:1 | E5:1 G5:1 E5:1 | C5:1 B4:1 A4:1 | D5:3' },
    b: { chords: ['F', 'C', 'G', 'Dm', 'F', 'C', 'Am', 'Dm'], melody: 'A5:2 G5:1 | G5:1.5 F5:.5 E5:1 | D5:1 G5:1 F5:1 | A5:3 | F5:1 A5:1 F5:1 | E5:2 D5:1 | C5:1 E5:1 C5:1 | D5:3' },
  },
  {
    id: 'river_road', mood: 'calm', beatsPerBar: 4, beatSeconds: 0.88, scale: G_MAJOR,
    a: { chords: ['G', 'Em', 'C', 'D', 'G', 'Bm', 'C', 'G'], melody: 'G4:1 A4:1 B4:2 | B4:1.5 A4:.5 G4:2 | E4:1 G4:1 C5:2 | A4:3 -:1 | B4:1 D5:1 B4:2 | D5:1.5 B4:.5 F#4:2 | E4:1 G4:1 A4:1 G4:1 | G4:3 -:1' },
    b: { chords: ['C', 'G', 'Am', 'Em', 'C', 'G', 'D', 'G'], melody: 'E5:2 D5:1 C5:1 | D5:1 B4:3 | C5:1.5 B4:.5 A4:2 | B4:1 G4:3 | E4:1 G4:1 C5:1 E5:1 | D5:2 B4:2 | A4:1 B4:1 A4:2 | G4:3 -:1' },
  },
  {
    id: 'lantern_evening', mood: 'calm', beatsPerBar: 3, beatSeconds: 0.96, scale: WHITE,
    a: { chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'Em', 'Am'], melody: 'E5:2 C5:1 | A4:2 C5:1 | E5:1 D5:1 C5:1 | B4:3 | C5:1 E5:1 A5:1 | A5:1.5 G5:.5 F5:1 | E5:2 B4:1 | A4:2 -:1' },
    b: { chords: ['C', 'G', 'F', 'C', 'Dm', 'Am', 'Em', 'Am'], melody: 'G5:2 E5:1 | D5:2 B4:1 | C5:1 A4:1 C5:1 | G4:3 | F4:1 A4:1 D5:1 | C5:2 A4:1 | B4:1 G4:1 B4:1 | A4:2 -:1' },
  },
  {
    id: 'iron_sky', mood: 'battle', beatsPerBar: 4, beatSeconds: 0.8, scale: D_MINOR,
    a: { chords: ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Gm', 'Am', 'Dm'], melody: 'D4:2 A4:2 | A4:1.5 G4:.5 F4:2 | D4:1 F4:1 Bb4:2 | G4:3 E4:1 | F4:1 A4:1 D5:2 | D5:1 Bb4:1 G4:2 | E4:2 A4:1 C5:1 | D4:3 -:1' },
    b: { chords: ['F', 'C', 'Gm', 'Dm', 'Bb', 'F', 'C', 'Dm'], melody: 'C5:2 A4:2 | G4:1 E4:1 G4:2 | Bb4:1.5 A4:.5 G4:2 | A4:4 | D5:2 Bb4:1 F4:1 | A4:2 C5:2 | G4:1 E4:1 C4:2 | D4:3 -:1' },
  },
  {
    id: 'long_march', mood: 'battle', beatsPerBar: 4, beatSeconds: 0.76, scale: G_MAJOR,
    a: { chords: ['Em', 'D', 'Em', 'C', 'Am', 'Em', 'D', 'Em'], melody: 'E4:1 G4:1 B4:2 | A4:1 F#4:1 D4:2 | E4:1 B4:1 G4:2 | E4:1 G4:1 C5:2 | C5:1.5 B4:.5 A4:2 | B4:1 G4:1 E4:2 | F#4:1 A4:1 F#4:2 | E4:3 -:1' },
    b: { chords: ['G', 'D', 'Am', 'Em', 'C', 'G', 'D', 'Em'], melody: 'B4:2 D5:2 | A4:1 F#4:1 A4:2 | C5:1 B4:1 A4:2 | G4:1 B4:3 | E5:2 C5:1 G4:1 | B4:2 D5:2 | A4:1.5 G4:.5 F#4:2 | E4:3 -:1' },
  },
];

/**
 * Arranges a tune: the lute alone, then the melody twice round with its
 * second half between, the lute and the flute sharing it, and a quiet end.
 * Notes come in order of time.
 */
function arrange(tune: HearthPart, random: () => number): Note[] {
  const notes: Note[] = [];
  const battle = tune.mood === 'battle';
  const { beatSeconds: beat, beatsPerBar } = tune;
  const bar = beat * beatsPerBar;
  // A player's hands: never quite on the beat, never twice the same touch.
  const late = (): number => random() * 0.018;
  const touch = (g: number): number => g * (0.86 + random() * 0.14);
  const flip = random() < 0.5;
  const add = (instrument: Instrument, at: number, seconds: number, pitch: number, gain: number): void => {
    notes.push({ instrument, at: at + late(), seconds, pitch, gain: touch(gain) });
  };

  /** The lute under everything: a low root, then the chord picked upwards. */
  const accompany = (chord: string, at: number, full: boolean): void => {
    const [root, third, fifth] = chordOf(chord) as [number, number, number];
    const low = above(root, 38);
    const picks = [above(fifth, low + 1), above(root, low + 6), above(third, low + 10), above(fifth, low + 13)];
    add('lute', at, bar, low, 0.5);
    for (let k = 1; k < beatsPerBar; k++) {
      add('lute', at + k * beat, beat * 2, picks[(k - 1 + (flip ? 1 : 0)) % picks.length]!, 0.3);
      if (full && random() < 0.45) add('lute', at + (k + 0.5) * beat, beat, picks[(k + 1) % picks.length]!, 0.2);
    }
    add('strings', at, bar * 1.12, above(root, 43), battle ? 0.34 : 0.22);
    if (full) add('strings', at, bar * 1.12, above(fifth, 50), battle ? 0.24 : 0.16);
  };
  const drum = (at: number, n: number): void => {
    add('drum', at, 1, 0, 0.5);
    if (n % 2 === 1) add('drum', at + beat * (beatsPerBar - 1.5), 1, 0, 0.26);
    add('drum', at + beat * (beatsPerBar - 1), 1, 0, 0.3);
  };
  const sing = (bars: ReturnType<typeof barsOf>, n: number, at: number, lead: Instrument): void => {
    let t = at;
    for (const [pitch, beats] of bars[n]!) {
      if (pitch !== null) add(lead, t, beats * beat * (lead === 'flute' ? 0.96 : 1.6), pitch, lead === 'flute' ? 0.34 : 0.5);
      t += beats * beat;
    }
  };

  let at = 0;
  const play = (half: Half, lead: Instrument | null, count: number, full: boolean): void => {
    const bars = barsOf(half.melody);
    for (let n = 0; n < count; n++, at += bar) {
      accompany(half.chords[n]!, at, full);
      if (battle) drum(at, n);
      if (lead) sing(bars, n, at, lead);
    }
  };
  const [one, two]: readonly [Instrument, Instrument] = random() < 0.5 ? ['flute', 'lute'] : ['lute', 'flute'];
  play(tune.a, null, 4, false);
  play(tune.a, one, 8, false);
  play(tune.b, two, 8, true);
  play(tune.a, null, 2, false);
  play(tune.a, two, 8, true);
  play(tune.b, one, 8, true);
  play(tune.a, 'flute', 8, false);
  const [root, , fifth] = chordOf(tune.a.chords[0]!) as [number, number, number];
  add('lute', at, bar * 2, above(root, 38), 0.45);
  add('lute', at + 0.12, bar * 2, above(fifth, 45), 0.3);
  add('lute', at + 0.24, bar * 2, above(root, 50), 0.3);
  return notes.sort((a, b) => a.at - b.at);
}

export const HEARTH_SONGS: Song = {
  id: 'hearth-songs',
  tunes: HEARTH_PARTS.map((part) => ({ id: part.id, mood: part.mood, arrange: (random) => arrange(part, random) })),
};
