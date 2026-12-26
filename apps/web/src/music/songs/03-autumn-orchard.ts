/**
 * Song 3, "Autumn Orchard": a walking song in E minor, in four, that gathers
 * its players as it goes. The lute begins alone over a falling bass and never
 * quite stops; viol, flute and harp come in one after another. The raised
 * fourth note before each close, and the sixth that is sometimes raised too,
 * tie it to the other two songs.
 *
 * Form: lute alone, A on one voice, A on the other, B over the harp, the quiet
 * middle part on the lute, A with a second melody above it, B by both, and the
 * lute walking off alone.
 */
import { above, barsOf, chordOf, heldPair, type Instrument, type Note, type Song } from '../notes.js';

interface OrchardPart {
  /** One chord a bar, or two parted by a space. */
  readonly chords: readonly string[];
  /** "note:beats", four to a bar. */
  readonly melody: string;
  /** A second melody over the first. */
  readonly descant?: string;
}

/** E minor with both its sixths and both its sevenths. */
export const ORCHARD_SCALE: readonly number[] = [0, 1, 2, 3, 4, 6, 7, 9, 11];

export const ORCHARD = {
  a: {
    chords: ['G', 'D', 'Em', 'B', 'G', 'D', 'Em B', 'Em'],
    melody: 'B4:1.5 C5:.5 D5:2 | A4:1.5 B4:.5 A4:1 F#4:1 | G4:1 A4:1 B4:1.5 G4:.5 | F#4:2 D#4:1 F#4:1 | B4:1.5 C5:.5 D5:1 G5:1 | F#5:1.5 E5:.5 D5:1 A4:1 | B4:1 G4:1 F#4:1 D#4:1 | E4:3 -:1',
    descant: 'D5:2 G5:2 | F#5:2 D5:2 | E5:2 G5:2 | D#5:2 F#5:1 D#5:1 | G5:3 F#5:1 | A5:2 F#5:2 | G5:2 D#5:2 | E5:3 -:1',
  },
  b: {
    chords: ['C', 'G', 'Am', 'Em', 'C', 'G', 'Am B', 'Em'],
    melody: 'E5:2 G5:1 E5:1 | D5:2 B4:2 | C5:1.5 D5:.5 E5:1 C5:1 | B4:3 G4:1 | G5:1.5 F#5:.5 E5:1 C5:1 | D5:1 E5:1 D5:1 B4:1 | C5:1 A4:1 B4:1 D#5:1 | E5:3 -:1',
  },
  c: {
    chords: ['Em', 'Bm', 'C', 'G', 'Am', 'Em', 'C B', 'Em'],
    melody: 'E4:1 G4:1 B4:2 | D5:1.5 C#5:.5 B4:2 | C5:1 B4:1 G4:2 | B4:2 D5:2 | E5:1.5 D5:.5 C5:1 A4:1 | B4:2 G4:2 | E4:1 G4:1 F#4:1 D#4:1 | E4:3 -:1',
  },
} satisfies Record<string, OrchardPart> as Readonly<Record<'a' | 'b' | 'c', OrchardPart>>;

const BEAT_S = 0.74;
const PER_BAR = 4;

/** What plays in a stretch of the song. */
interface Passage {
  readonly part: OrchardPart;
  readonly bars: readonly [from: number, to: number];
  /** Who sings the melody, and how many semitones from where it is written. */
  readonly lead?: readonly [Instrument, number];
  readonly second?: readonly [Instrument, number, 'melody' | 'descant'];
  /** Held strings and the harp under it, by how much; the lute walks on unless it sings. */
  readonly pad?: number;
  readonly harp?: number;
  readonly loud: number;
  /** The last bar broadens by this share. */
  readonly broaden?: number;
}

const LEVEL: Readonly<Partial<Record<Instrument, number>>> = { viol: 0.5, flute: 0.4, lute: 0.56 };

function arrange(random: () => number): Note[] {
  const notes: Note[] = [];
  const { a, b, c } = ORCHARD;
  const viol = ['viol', -12] as const;
  const flute = ['flute', 0] as const;
  // Who joins the lute first changes from one time to the next.
  const [first, then] = random() < 0.5 ? [viol, flute] : [flute, viol];
  const passages: readonly Passage[] = [
    { part: a, bars: [0, 4], loud: 0.8 },
    { part: a, bars: [0, 8], lead: first, loud: 0.86 },
    { part: a, bars: [0, 8], lead: then, pad: 0.7, loud: 0.94, broaden: 0.04 },
    { part: b, bars: [0, 8], lead: first, pad: 0.9, harp: 1, loud: 1, broaden: 0.08 },
    { part: c, bars: [0, 8], lead: ['lute', 0], pad: 0.6, harp: 0.8, loud: 0.8, broaden: 0.1 },
    { part: a, bars: [0, 8], lead: viol, second: ['flute', 0, 'descant'], pad: 1, harp: 0.7, loud: 1, broaden: 0.04 },
    { part: b, bars: [0, 8], lead: flute, second: ['viol', -12, 'melody'], pad: 1, harp: 1, loud: 1, broaden: 0.12 },
    { part: a, bars: [4, 8], lead: ['lute', 0], pad: 0.5, loud: 0.76, broaden: 0.3 },
  ];

  const push = (instrument: Instrument, at: number, seconds: number, pitch: number, gain: number): void => {
    // Never quite together, never the same touch twice.
    notes.push({ instrument, at: at + random() * 0.016, seconds, pitch, gain: gain * (0.77 + random() * 0.11) });
  };
  const voice = heldPair(55, 62);

  const sing = (melody: ReturnType<typeof barsOf>[number], [instrument, shift]: readonly [Instrument, number], at: number, beat: number, loud: number): void => {
    let t = 0;
    for (const [written, beats] of melody) {
      if (written !== null) {
        const weight = (t === 0 ? 1 : t === 2 ? 0.95 : 0.88) * (beats < 1 ? 0.86 : 1);
        push(instrument, at + t * beat, beats * beat * (instrument === 'lute' ? 1.7 : 1.02), written + shift, LEVEL[instrument]! * loud * weight);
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
      const beat = BEAT_S * (1 + (last ? (p.broaden ?? 0) : 0));
      // Each four bars swell and ebb.
      const loud = p.loud * (0.9 + 0.1 * Math.sin((Math.PI * ((n % 4) + 0.5)) / 4));
      const chords = p.part.chords[n]!.split(' ').map(chordOf);
      const span = PER_BAR / chords.length;
      chords.forEach((chord, k) => {
        const at = start + k * span * beat;
        const [root, third, fifth] = [chord[0]!, chord[1]!, chord[2]!];
        const low = above(root, 38);
        const five = above(fifth, low + 1);
        const top = above(third, low + 12);
        // The lute's walk: the bass, then two fingers in turn. While it sings it only marks the bass.
        push('lute', at, span * beat, low, 0.44 * loud);
        if (p.lead?.[0] !== 'lute') {
          const steps: readonly (readonly [number, number])[] = [[1, five], [1.5, top], [2, low + 12], [3, top], [3.5, five]];
          for (const [on, pitch] of steps) if (on < span && (on % 1 === 0 || random() < 0.75)) push('lute', at + on * beat, beat * 1.6, pitch, (on === 2 ? 0.32 : 0.26) * loud);
        }
        if (p.harp) {
          // Two octaves up the chord, then let it ring.
          const rise = [low + 12, above(fifth, low + 13), above(third, low + 20), above(root, low + 24)];
          rise.slice(0, span === PER_BAR ? 4 : 2).forEach((pitch, i) => push('harp', at + (i + (p.lead?.[0] === 'lute' ? 0 : 0.5)) * beat, 2.4, pitch, (0.34 - i * 0.02) * p.harp! * loud));
        }
        if (p.pad) for (const pitch of voice(chord)) push('strings', at, span * beat * 1.14, pitch, 0.26 * p.pad * loud);
      });
      if (p.lead) sing(melody[n]!, p.lead, start, beat, loud);
      if (p.second && second) sing(second[n]!, [p.second[0], p.second[1]], start, beat, loud * 0.78);
      start += PER_BAR * beat;
    }
  }
  // The lute's last chord, spread from the bass up.
  [40, 47, 52, 55, 59, 64].forEach((pitch, i) => push('lute', start + i * 0.11, 3, pitch, 0.42 - i * 0.03));
  return notes.sort((x, y) => x.at - y.at);
}

export const AUTUMN_ORCHARD: Song = {
  id: 'autumn-orchard',
  tunes: [{ id: 'autumn_orchard', mood: 'calm', arrange }],
};
