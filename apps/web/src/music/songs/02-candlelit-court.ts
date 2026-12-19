/**
 * Song 2, "Candlelit Court": a slow court dance in D minor, in six, for harp,
 * viol and flute, with the lute joining in the middle. The rocking figure
 * (long, short, middling) and the raised seventh before each close give it
 * its old, dressed-up air.
 *
 * Form: harp alone, A on one voice, A on the other, B, a breath, the quiet
 * middle part, A with a second melody above it, B by both, A dying away.
 */
import { above, barsOf, chordOf, type Instrument, type Note, type Song } from '../notes.js';

interface CourtPart {
  /** One chord a bar, or two parted by a space. */
  readonly chords: readonly string[];
  /** "note:eighths", six to a bar. */
  readonly melody: string;
  /** A second melody over the first. */
  readonly descant?: string;
}

/** D minor with both its sevenths. */
export const COURT_SCALE: readonly number[] = [0, 1, 2, 4, 5, 7, 9, 10];
/** The steps a grace note falls from. */
const STEPS: readonly number[] = [0, 2, 4, 5, 7, 9, 10];

export const COURT = {
  a: {
    chords: ['Dm', 'Dm Gm', 'A', 'Dm', 'Bb', 'F', 'Gm A7', 'Dm'],
    melody: 'A4:1.5 Bb4:.5 A4:1 D5:2 E5:1 | F5:1.5 E5:.5 D5:1 D5:2 Bb4:1 | C#5:1.5 D5:.5 E5:1 A4:3 | D5:1.5 E5:.5 F5:1 D5:3 | F5:1.5 G5:.5 F5:1 D5:2 Bb4:1 | A4:1.5 Bb4:.5 C5:1 F5:3 | G5:1.5 F5:.5 D5:1 E5:2 C#5:1 | D5:5 -:1',
    descant: 'F5:3 A5:3 | A5:3 G5:3 | E5:3 C#5:2 E5:1 | F5:3 A5:3 | D5:3 F5:3 | F5:3 A5:3 | Bb5:3 A5:2 G5:1 | F5:5 -:1',
  },
  b: {
    chords: ['F', 'C', 'Dm', 'Am', 'Bb', 'F', 'Gm C7', 'F A'],
    melody: 'C5:1.5 D5:.5 C5:1 F5:2 A5:1 | G5:1.5 F5:.5 E5:1 C5:3 | D5:1.5 E5:.5 F5:1 A5:2 F5:1 | E5:1.5 D5:.5 C5:1 A4:3 | Bb4:1.5 C5:.5 D5:1 F5:2 D5:1 | C5:1.5 Bb4:.5 A4:1 C5:3 | Bb4:1.5 C5:.5 D5:1 C5:2 E5:1 | F5:3 E5:2 -:1',
  },
  c: {
    chords: ['Gm', 'Dm', 'Bb', 'F', 'Gm', 'Dm', 'Bb Gm', 'A'],
    melody: 'Bb4:2 A4:1 G4:3 | A4:2 G4:1 F4:3 | D5:2 C5:1 Bb4:3 | C5:2 Bb4:1 A4:3 | Bb4:2 C5:1 D5:3 | F5:2 E5:1 D5:3 | F5:2 D5:1 Bb4:2 D5:1 | C#5:3 E5:3',
  },
} satisfies Record<string, CourtPart> as Readonly<Record<'a' | 'b' | 'c', CourtPart>>;

const EIGHTH_S = 0.375;
const PER_BAR = 6;
/** The flute goes no higher. */
const TOP = 82;

/** What plays in a stretch of the dance. */
interface Passage {
  readonly part: CourtPart;
  readonly bars: readonly [from: number, to: number];
  /** Who sings the melody, and how many semitones from where it is written. */
  readonly lead?: readonly [Instrument, number];
  /** A second voice: the descant, or the same melody somewhere else. */
  readonly second?: readonly [Instrument, number, 'melody' | 'descant'];
  /** Held strings under it, and the lute filling in. */
  readonly pad?: number;
  readonly lute?: boolean;
  readonly loud: number;
  /** The last bar broadens by this share. */
  readonly broaden?: number;
}

const LEVEL: Readonly<Partial<Record<Instrument, number>>> = { viol: 0.5, flute: 0.44, lute: 0.56, harp: 0.5 };

function arrange(random: () => number): Note[] {
  const notes: Note[] = [];
  const { a, b, c } = COURT;
  const viol = ['viol', -12] as const;
  const flute = ['flute', 0] as const;
  // Who opens the dance changes from one evening to the next.
  const [first, then] = random() < 0.5 ? [viol, flute] : [flute, viol];
  const passages: readonly Passage[] = [
    { part: a, bars: [0, 4], loud: 0.8 },
    { part: a, bars: [0, 8], lead: first, loud: 0.86 },
    { part: a, bars: [0, 8], lead: then, pad: 0.7, loud: 0.94, broaden: 0.04 },
    { part: b, bars: [0, 8], lead: first, pad: 1, lute: true, loud: 1, broaden: 0.1 },
    { part: a, bars: [3, 4], loud: 0.78 },
    { part: c, bars: [0, 8], lead: ['lute', 0], pad: 0.6, loud: 0.8, broaden: 0.1 },
    { part: a, bars: [0, 8], lead: viol, second: ['flute', 0, 'descant'], pad: 1, lute: true, loud: 1, broaden: 0.04 },
    { part: b, bars: [0, 8], lead: flute, second: ['viol', -12, 'melody'], pad: 1, lute: true, loud: 1, broaden: 0.12 },
    { part: a, bars: [0, 8], lead: viol, pad: 0.6, loud: 0.78, broaden: 0.3 },
  ];

  const push = (instrument: Instrument, at: number, seconds: number, pitch: number, gain: number): void => {
    // Never quite together, never the same touch twice.
    notes.push({ instrument, at: at + random() * 0.016, seconds, pitch, gain: gain * (0.88 + random() * 0.12) });
  };

  let start = 0;
  /** The held strings move as little as they can from chord to chord. */
  let held: readonly [number, number] = [57, 62];
  const voice = (chord: readonly number[]): readonly [number, number] => {
    const near = (from: number, not: number): number => {
      let best = -1;
      for (let p = 50; p <= 67; p++) if (chord.includes(p % 12) && p !== not && (best < 0 || Math.abs(p - from) < Math.abs(best - from))) best = p;
      return best;
    };
    const low = near(held[0], -1);
    return (held = [low, near(held[1], low)]);
  };

  const sing = (melody: ReturnType<typeof barsOf>[number], who: readonly [Instrument, number], at: number, eighth: number, loud: number): void => {
    const [instrument, shift] = who;
    const plucked = instrument === 'lute';
    let t = 0;
    for (const [written, beats] of melody) {
      if (written !== null) {
        const pitch = written + shift;
        // The first beat leans a little; short notes pass lightly.
        const weight = (t === 0 ? 1 : t === 3 ? 0.95 : 0.88) * (beats < 1 ? 0.86 : 1);
        const gain = LEVEL[instrument]! * loud * weight;
        const when = at + t * eighth;
        const from = STEPS.map((s) => above(s, pitch + 1)).reduce((x, y) => Math.min(x, y));
        const grace = beats >= 2 && from <= TOP && random() < 0.28;
        if (grace) push(instrument, when, 0.1, from, gain * 0.62);
        push(instrument, when + (grace ? 0.085 : 0), beats * eighth * (plucked ? 1.7 : 1.02) - (grace ? 0.085 : 0), pitch, gain);
      }
      t += beats;
    }
  };

  for (const p of passages) {
    const melody = barsOf(p.part.melody);
    const second = p.second && barsOf(p.second[2] === 'descant' ? p.part.descant! : p.part.melody);
    for (let n = p.bars[0]; n < p.bars[1]; n++) {
      const last = n === p.bars[1] - 1;
      const eighth = EIGHTH_S * (1 + (last ? (p.broaden ?? 0) : 0));
      // Each four bars swell and ebb.
      const loud = p.loud * (0.9 + 0.1 * Math.sin((Math.PI * ((n % 4) + 0.5)) / 4));
      const chords = p.part.chords[n]!.split(' ').map(chordOf);
      const span = PER_BAR / chords.length;
      chords.forEach((chord, k) => {
        const at = start + k * span * eighth;
        const [root, third, fifth, seventh] = [chord[0]!, chord[1]!, chord[2]!, chord[3]];
        const low = above(root, 38);
        const five = above(fifth, low + 1);
        const top = above(third, low + 12);
        const high = above(seventh ?? root, top + 1);
        // Up and over, like a hand rolling across the strings.
        const roll = span === PER_BAR ? [low, five, top, high, top, five] : [low, five, top];
        roll.forEach((pitch, i) => push('harp', at + i * eighth, i === 0 ? 2.6 : 1.7, pitch, (i === 0 ? 0.36 : i === 3 ? 0.4 : 0.33) * loud));
        if (p.pad) for (const pitch of voice(chord)) push('strings', at, span * eighth * 1.14, pitch, 0.26 * p.pad * loud);
        if (p.lute) {
          push('lute', at, span * eighth, low, 0.3 * loud);
          if (random() < 0.7) push('lute', at + 2 * eighth, eighth * 2, above(fifth, low + 12), 0.17 * loud);
        }
      });
      if (p.lead) sing(melody[n]!, p.lead, start, eighth, loud);
      if (p.second && second) sing(second[n]!, [p.second[0], p.second[1]], start, eighth, loud * 0.78);
      start += PER_BAR * eighth;
    }
  }
  // The harp's last word: the chord spread slowly, and left to ring.
  [38, 45, 50, 53, 57, 62, 69].forEach((pitch, i) => push('harp', start + i * 0.13, 4, pitch, 0.42 - i * 0.03));
  return notes.sort((x, y) => x.at - y.at);
}

export const CANDLELIT_COURT: Song = {
  id: 'candlelit-court',
  tunes: [{ id: 'candlelit_court', mood: 'calm', arrange }],
};
