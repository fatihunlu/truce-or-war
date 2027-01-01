/**
 * Song 4, "Fair Winds": a song for the open sea in D major, in four, that goes
 * with the Age of Discovery. The dulcimer rocks in threes and a two (3+3+2
 * eighths), the harp rises and falls under it like a swell, and flute and viol
 * take turns with the tune. The seventh is lowered as often as not, which is
 * the old sailors' way of ending a line.
 *
 * Form: dulcimer alone, A on one voice, A on the other, B over the harp, the
 * quiet middle part, A with a second melody above it, B by both, and the
 * dulcimer sailing out of sight.
 */
import { above, barsOf, chordOf, heldPair, type Instrument, type Note, type Song } from '../notes.js';

interface WindsPart {
  /** One chord a bar, or two parted by a space. */
  readonly chords: readonly string[];
  /** "note:beats", four to a bar. */
  readonly melody: string;
  /** A second melody over the first. */
  readonly descant?: string;
}

/** D major with both its sevenths. */
export const WINDS_SCALE: readonly number[] = [0, 1, 2, 4, 6, 7, 9, 11];

export const WINDS = {
  a: {
    chords: ['D', 'C', 'G', 'D', 'Bm', 'G', 'Em A', 'D'],
    melody: 'A4:1 D5:1.5 E5:.5 F#5:1 | E5:1.5 D5:.5 C5:1 D5:1 | B4:1 D5:1.5 C5:.5 B4:1 | A4:3 -:1 | D5:1 F#5:1.5 E5:.5 D5:1 | G5:1.5 F#5:.5 D5:1 B4:1 | E5:1 G5:.5 F#5:.5 E5:1 C#5:1 | D5:3 -:1',
    descant: 'F#5:2 A5:2 | G5:2 E5:2 | G5:2 D5:2 | F#5:3 E5:1 | F#5:2 A5:2 | D5:2 G5:2 | G5:2 A5:1 G5:1 | F#5:3 -:1',
  },
  b: {
    chords: ['G', 'D', 'Em', 'Bm', 'G', 'D', 'C', 'A'],
    melody: 'D5:1 G5:2 A5:1 | F#5:1.5 E5:.5 D5:1 A4:1 | G5:1 F#5:.5 E5:.5 B4:2 | D5:1.5 C#5:.5 B4:2 | B4:1 D5:1 G5:1 A5:1 | A5:1.5 G5:.5 F#5:1 D5:1 | E5:1 G5:1.5 E5:.5 C5:1 | E5:3 C#5:1',
  },
  c: {
    chords: ['Bm', 'F#m', 'G', 'D', 'Em', 'Bm', 'C', 'A'],
    melody: 'F#4:1 B4:1 D5:2 | C#5:1.5 B4:.5 A4:2 | B4:1 A4:1 G4:2 | F#4:3 A4:1 | B4:1 E5:1.5 D5:.5 B4:1 | D5:1.5 C#5:.5 B4:2 | E5:1.5 D5:.5 C5:1 G4:1 | A4:1 B4:1 C#5:2',
  },
} satisfies Record<string, WindsPart> as Readonly<Record<'a' | 'b' | 'c', WindsPart>>;

const BEAT_S = 0.68;
const PER_BAR = 4;
/** Where the dulcimer's hammers lean, in beats: three eighths, three, and two. */
const LEANS: readonly number[] = [0, 1.5, 3];

/** What plays in a stretch of the song. */
interface Passage {
  readonly part: WindsPart;
  readonly bars: readonly [from: number, to: number];
  /** Who sings the melody, and how many semitones from where it is written. */
  readonly lead?: readonly [Instrument, number];
  readonly second?: readonly [Instrument, number, 'melody' | 'descant'];
  /** Held strings, and the harp's swell, by how much. */
  readonly pad?: number;
  readonly harp?: number;
  /** The dulcimer only marks where it leans. */
  readonly still?: boolean;
  readonly loud: number;
  /** The last bar broadens by this share. */
  readonly broaden?: number;
}

const LEVEL: Readonly<Partial<Record<Instrument, number>>> = { viol: 0.5, flute: 0.4, lute: 0.56 };

function arrange(random: () => number): Note[] {
  const notes: Note[] = [];
  const { a, b, c } = WINDS;
  const viol = ['viol', -12] as const;
  const flute = ['flute', 0] as const;
  // Who sights the shore first changes from one voyage to the next.
  const [first, then] = random() < 0.5 ? [flute, viol] : [viol, flute];
  const passages: readonly Passage[] = [
    { part: a, bars: [0, 4], loud: 0.78 },
    { part: a, bars: [0, 8], lead: first, loud: 0.86 },
    { part: a, bars: [0, 8], lead: then, pad: 0.7, loud: 0.94, broaden: 0.04 },
    { part: b, bars: [0, 8], lead: first, pad: 0.9, harp: 1, loud: 1, broaden: 0.08 },
    { part: c, bars: [0, 8], lead: ['lute', 0], pad: 0.7, harp: 0.7, still: true, loud: 0.82, broaden: 0.1 },
    { part: a, bars: [0, 8], lead: viol, second: ['flute', 0, 'descant'], pad: 1, harp: 0.7, loud: 1, broaden: 0.04 },
    { part: b, bars: [0, 8], lead: flute, second: ['viol', -12, 'melody'], pad: 1, harp: 1, loud: 1, broaden: 0.1 },
    { part: a, bars: [4, 8], lead: ['lute', 0], pad: 0.6, loud: 0.76, broaden: 0.3 },
  ];

  const push = (instrument: Instrument, at: number, seconds: number, pitch: number, gain: number): void => {
    // Never quite together, never the same touch twice.
    notes.push({ instrument, at: at + random() * 0.014, seconds, pitch, gain: gain * (0.82 + random() * 0.14) });
  };
  const voice = heldPair(54, 62);

  const sing = (melody: ReturnType<typeof barsOf>[number], [instrument, shift]: readonly [Instrument, number], at: number, beat: number, loud: number): void => {
    let t = 0;
    for (const [written, beats] of melody) {
      if (written !== null) {
        const weight = (t === 0 ? 1 : beats >= 1.5 ? 0.97 : 0.88) * (beats < 1 ? 0.86 : 1);
        push(instrument, at + t * beat, beats * beat * (instrument === 'lute' ? 1.7 : 1.02), written + shift, LEVEL[instrument]! * loud * weight);
      }
      t += beats;
    }
  };

  let start = 0;
  let bar = 0;
  for (const p of passages) {
    const melody = barsOf(p.part.melody);
    const second = p.second && barsOf(p.second[2] === 'descant' ? p.part.descant! : p.part.melody);
    for (let n = p.bars[0]; n < p.bars[1]; n++, bar++) {
      const last = n === p.bars[1] - 1;
      const beat = BEAT_S * (1 + (last ? (p.broaden ?? 0) : 0));
      // Each four bars swell and ebb.
      const loud = p.loud * (0.88 + 0.12 * Math.sin((Math.PI * ((n % 4) + 0.5)) / 4));
      const chords = p.part.chords[n]!.split(' ').map(chordOf);
      const span = PER_BAR / chords.length;
      const chordAt = (t: number): readonly number[] => chords[Math.floor(t / span)]!;
      // The dulcimer: a hammer on every eighth, up the chord from each place it leans.
      for (let e = 0; e < PER_BAR * 2; e++) {
        const t = e / 2;
        const [root, third, fifth] = chordAt(t) as [number, number, number];
        const lean = LEANS.filter((x) => x <= t).pop()!;
        const low = above(root, 50);
        const steps = [low, above(fifth, low + 1), above(third, low + 8)];
        const step = Math.round((t - lean) * 2);
        if (step > 0 && (p.still || random() < 0.12)) continue;
        push('dulcimer', start + t * beat, beat * 2, steps[step]!, (step === 0 ? 0.36 : 0.25) * loud);
      }
      chords.forEach((chord, k) => {
        const at = start + k * span * beat;
        const [root, third, fifth] = chord as [number, number, number];
        const low = above(root, 38);
        push('lute', at, span * beat, low, 0.4 * loud);
        if (p.harp) {
          // The swell: up through the chord in one bar, down again in the next.
          const wave = [above(fifth, low + 12), above(root, low + 19), above(third, low + 22), above(fifth, low + 26)].slice(0, span === PER_BAR ? 4 : 2);
          if (bar % 2 === 1) wave.reverse();
          wave.forEach((pitch, i) => push('harp', at + (i + 0.5) * beat, 2.4, pitch, (0.3 + (pitch > 66 ? 0 : 0.03)) * p.harp! * loud));
        }
        if (p.pad) for (const pitch of voice(chord)) push('strings', at, span * beat * 1.14, pitch, 0.27 * p.pad * loud);
      });
      if (p.lead) sing(melody[n]!, p.lead, start, beat, loud);
      if (p.second && second) sing(second[n]!, [p.second[0], p.second[1]], start, beat, loud * 0.78);
      start += PER_BAR * beat;
    }
  }
  // The last of it: the open chord, spread upwards over the harp, and the water closes.
  [38, 45, 50, 57, 62, 66, 69].forEach((pitch, i) => push(i % 2 === 0 ? 'harp' : 'dulcimer', start + i * 0.14, 4, pitch, 0.4 - i * 0.03));
  return notes.sort((x, y) => x.at - y.at);
}

export const FAIR_WINDS: Song = {
  id: 'fair-winds',
  tunes: [{ id: 'fair_winds', mood: 'calm', arrange }],
};
