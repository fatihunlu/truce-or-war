/**
 * How songs are written down (decision 0075): notes, chords and the small
 * helpers every song's arrangement uses. Nothing here makes sound.
 */

export type Mood = 'calm' | 'battle';
export type Instrument = 'lute' | 'flute' | 'strings' | 'drum' | 'harp' | 'viol' | 'dulcimer' | 'tabor';

export interface Note {
  readonly instrument: Instrument;
  /** Seconds from the start of the tune. */
  readonly at: number;
  readonly seconds: number;
  /** MIDI number: 60 is middle C. Ignored by the drums. */
  readonly pitch: number;
  /** 0..1 */
  readonly gain: number;
}

/** One piece of music. A song has one or more of them. */
export interface Tune {
  readonly id: string;
  readonly mood: Mood;
  /** Writes the tune out for the players, a little differently each time, in order of time. */
  readonly arrange: (random: () => number) => Note[];
}

/** A song: its tunes share a sound of their own. */
export interface Song {
  readonly id: string;
  readonly tunes: readonly Tune[];
}

const LETTER: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "Bb4" as a MIDI number. */
export function pitchOf(name: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`tune: bad note "${name}"`);
  return LETTER[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (Number(m[3]) + 1);
}

/** Pitch classes of a chord: root, third, fifth, and the seventh if it is named. */
export function chordOf(name: string): number[] {
  const m = /^([A-G])([#b]?)(m?)(7?)$/.exec(name);
  if (!m) throw new Error(`tune: bad chord "${name}"`);
  const root = (LETTER[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12;
  const chord = [root, (root + (m[3] ? 3 : 4)) % 12, (root + 7) % 12];
  return m[4] ? [...chord, (root + 10) % 12] : chord;
}

/** The melody's bars as [pitch or null for a rest, beats]. */
export function barsOf(melody: string): (readonly [number | null, number])[][] {
  return melody.split('|').map((bar) => bar.trim().split(/\s+/).map((n) => {
    const [name, beats] = n.split(':');
    return [name === '-' ? null : pitchOf(name!), Number(beats)] as const;
  }));
}

/** The pitch of a class at or above `from`. */
export const above = (cls: number, from: number): number => from + ((((cls - from) % 12) + 12) % 12);

/** Two held voices that start near `low` and `high` and move as little as they can from chord to chord. */
export function heldPair(low: number, high: number): (chord: readonly number[]) => readonly [number, number] {
  let held: readonly [number, number] = [low, high];
  return (chord) => {
    const near = (from: number, not: number): number => {
      let best = -1;
      for (let p = 50; p <= 67; p++) if (chord.includes(p % 12) && p !== not && (best < 0 || Math.abs(p - from) < Math.abs(best - from))) best = p;
      return best;
    };
    const first = near(held[0], -1);
    return (held = [first, near(held[1], first)]);
  };
}

/** Chance from a seed: the same seed always arranges a tune the same way, so it can go on from where it was. */
export function seeded(seed: number): () => number {
  let s = (Math.floor(seed) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
