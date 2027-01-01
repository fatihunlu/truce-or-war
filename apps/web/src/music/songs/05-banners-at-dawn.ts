/**
 * Song 5, "Banners at Dawn": a battle song in G minor, in a rolling six. Big
 * drum and tabor carry it, the lute drives on every eighth, and viol and flute
 * throw the tune from one to the other. The middle part drops to the low
 * strings before the banners go up again.
 *
 * Form: drums and lute, A on one voice, A on the other, B, A with a second
 * melody above it, the low middle part, A, B by both, A by both, a last stroke.
 */
import { above, barsOf, chordOf, heldPair, type Instrument, type Note, type Song } from '../notes.js';

interface BannersPart {
  /** One chord a bar, or two parted by a space. */
  readonly chords: readonly string[];
  /** "note:eighths", six to a bar. */
  readonly melody: string;
  /** A second melody over the first. */
  readonly descant?: string;
}

/** G minor with both its sevenths. */
export const BANNERS_SCALE: readonly number[] = [0, 2, 3, 5, 6, 7, 9, 10];

export const BANNERS = {
  a: {
    chords: ['Gm', 'Gm', 'Eb', 'F', 'Gm', 'Cm', 'D', 'Gm'],
    melody: 'G4:2 A4:1 Bb4:2 A4:1 | G4:1 Bb4:1 D5:1 D5:3 | Eb5:2 D5:1 Bb4:2 G4:1 | A4:3 F4:2 A4:1 | Bb4:2 C5:1 D5:2 Bb4:1 | Eb5:1 D5:1 C5:1 G4:3 | A4:2 Bb4:1 A4:1 G4:1 F#4:1 | G4:5 -:1',
    descant: 'D5:3 G5:3 | G5:3 F5:3 | G5:3 Bb5:3 | F5:3 A5:3 | G5:3 Bb5:3 | G5:3 Eb5:3 | F#5:3 D5:3 | G5:5 -:1',
  },
  b: {
    chords: ['Bb', 'F', 'Gm', 'D', 'Eb', 'Bb', 'Cm D', 'Gm'],
    melody: 'D5:2 Eb5:1 F5:2 D5:1 | C5:2 D5:1 C5:1 A4:1 F4:1 | Bb4:2 C5:1 D5:2 G5:1 | F#5:3 D5:3 | G5:2 F5:1 Eb5:2 Bb4:1 | F5:2 D5:1 Bb4:3 | C5:1 D5:1 Eb5:1 D5:1 C5:1 A4:1 | Bb4:2 A4:1 G4:2 -:1',
  },
  c: {
    chords: ['Gm', 'Cm', 'Gm', 'D', 'Eb', 'Cm', 'D', 'D7'],
    melody: 'D4:3 Bb4:2 A4:1 | G4:3 Eb4:2 G4:1 | D4:2 G4:1 Bb4:3 | A4:3 F#4:3 | G4:2 Bb4:1 Eb5:3 | C5:2 Eb5:1 G4:3 | F#4:2 G4:1 A4:3 | C5:2 A4:1 F#4:3',
  },
} satisfies Record<string, BannersPart> as Readonly<Record<'a' | 'b' | 'c', BannersPart>>;

const EIGHTH_S = 0.285;
const PER_BAR = 6;

/** What plays in a stretch of the song. */
interface Passage {
  readonly part: BannersPart;
  readonly bars: readonly [from: number, to: number];
  /** Who sings the melody, and how many semitones from where it is written. */
  readonly lead?: readonly [Instrument, number];
  readonly second?: readonly [Instrument, number, 'melody' | 'descant'];
  /** Held strings under it, by how much. */
  readonly pad: number;
  /** The low part: the big drum alone, and the lute on the beats only. */
  readonly low?: boolean;
  readonly loud: number;
  /** The last bar broadens by this share. */
  readonly broaden?: number;
}

const LEVEL: Readonly<Partial<Record<Instrument, number>>> = { viol: 0.56, flute: 0.38, lute: 0.56 };

function arrange(random: () => number): Note[] {
  const notes: Note[] = [];
  const { a, b, c } = BANNERS;
  const viol = ['viol', -12] as const;
  const flute = ['flute', 0] as const;
  // Which side blows first changes from one battle to the next.
  const [first, then] = random() < 0.5 ? [viol, flute] : [flute, viol];
  const passages: readonly Passage[] = [
    { part: a, bars: [0, 4], pad: 0.5, loud: 0.8 },
    { part: a, bars: [0, 8], lead: first, pad: 0.8, loud: 0.88 },
    { part: a, bars: [0, 8], lead: then, pad: 0.9, loud: 0.94 },
    { part: b, bars: [0, 8], lead: first, pad: 1, loud: 1, broaden: 0.04 },
    { part: a, bars: [0, 8], lead: viol, second: ['flute', 0, 'descant'], pad: 1, loud: 1, broaden: 0.04 },
    { part: c, bars: [0, 8], lead: viol, pad: 1, low: true, loud: 0.84, broaden: 0.08 },
    { part: a, bars: [0, 8], lead: ['lute', 0], pad: 0.9, loud: 0.9 },
    { part: b, bars: [0, 8], lead: flute, second: ['viol', -12, 'melody'], pad: 1, loud: 1, broaden: 0.04 },
    { part: a, bars: [0, 8], lead: viol, second: ['flute', 0, 'descant'], pad: 1, loud: 1, broaden: 0.16 },
  ];

  const push = (instrument: Instrument, at: number, seconds: number, pitch: number, gain: number): void => {
    // Never quite together, never the same touch twice.
    notes.push({ instrument, at: at + random() * 0.012, seconds, pitch, gain: gain * (0.68 + random() * 0.12) });
  };
  const voice = heldPair(55, 62);

  const sing = (melody: ReturnType<typeof barsOf>[number], [instrument, shift]: readonly [Instrument, number], at: number, eighth: number, loud: number): void => {
    let t = 0;
    for (const [written, beats] of melody) {
      if (written !== null) {
        // A march leans on both its beats.
        const weight = t === 0 ? 1 : t === 3 ? 0.96 : 0.86;
        push(instrument, at + t * eighth, beats * eighth * (instrument === 'lute' ? 1.7 : 0.98), written + shift, LEVEL[instrument]! * loud * weight);
      }
      t += beats;
    }
  };

  let start = 0;
  for (const p of passages) {
    const melody = barsOf(p.part.melody);
    const second = p.second && barsOf(p.second[2] === 'descant' ? p.part.descant! : p.part.melody);
    for (let n = p.bars[0]; n < p.bars[1]; n++) {
      const last = n === p.bars[1] - 1;
      const eighth = EIGHTH_S * (1 + (last ? (p.broaden ?? 0) : 0));
      const loud = p.loud * (0.92 + 0.08 * Math.sin((Math.PI * ((n % 4) + 0.5)) / 4));
      const chords = p.part.chords[n]!.split(' ').map(chordOf);
      const span = PER_BAR / chords.length;
      // The drums: a stroke on the first beat, an answer on the second, and a run on the tabor into every fourth bar.
      push('drum', start, 1, 0, 0.5 * loud);
      if (p.low) {
        push('drum', start + 3 * eighth, 1, 0, 0.26 * loud);
      } else {
        push('tabor', start + 2 * eighth, 0.4, 0, 0.16 * loud);
        push('tabor', start + 3 * eighth, 0.4, 0, 0.32 * loud);
        if (n % 2 === 1) push('drum', start + 5 * eighth, 1, 0, 0.24 * loud);
        if (n % 4 === 3) for (const e of [4, 4.5, 5, 5.5]) push('tabor', start + e * eighth, 0.4, 0, (0.14 + (e - 4) * 0.06) * loud);
        else push('tabor', start + 5 * eighth, 0.4, 0, 0.18 * loud);
      }
      chords.forEach((chord, k) => {
        const at = start + k * span * eighth;
        const [root, third, fifth] = chord as [number, number, number];
        const low = above(root, 38);
        const five = above(fifth, low + 1);
        // The lute drives on: root, fifth, octave, and back.
        const drive = [low, five, low + 12, five, low + 12, above(third, low + 12)].slice(0, span);
        drive.forEach((pitch, e) => {
          if (p.low && e % 3 !== 0) return;
          push('lute', at + e * eighth, eighth * 2, pitch, (e === 0 ? 0.46 : e === 3 ? 0.36 : 0.24) * (p.lead?.[0] === 'lute' ? 0.8 : 1) * loud);
        });
        push('strings', at, span * eighth * 1.12, above(root, 43), 0.36 * p.pad * loud);
        for (const pitch of voice(chord)) push('strings', at, span * eighth * 1.12, pitch, 0.22 * p.pad * loud);
      });
      if (p.lead) sing(melody[n]!, p.lead, start, eighth, loud);
      if (p.second && second) sing(second[n]!, [p.second[0], p.second[1]], start, eighth, loud * 0.8);
      start += PER_BAR * eighth;
    }
  }
  // One last stroke of everything.
  push('drum', start, 1, 0, 0.56);
  push('tabor', start, 0.4, 0, 0.3);
  [43, 50, 55, 58, 62, 67].forEach((pitch, i) => push('lute', start + i * 0.03, 3, pitch, 0.44 - i * 0.03));
  for (const pitch of [43, 50, 55]) push('strings', start, 3.2, pitch, 0.3);
  return notes.sort((x, y) => x.at - y.at);
}

export const BANNERS_AT_DAWN: Song = {
  id: 'banners-at-dawn',
  tunes: [{ id: 'banners_at_dawn', mood: 'battle', arrange }],
};
