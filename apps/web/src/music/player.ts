/**
 * Plays the songs (decision 0075). One tune, a pause, then another; when
 * fighting starts near the player the music turns to a darker tune, and back
 * when it is over.
 */
import { SYNTH_RATE } from '../synth.js';
import type { Samples } from './instruments.js';
import type { Instrument, Mood, Note, Song } from './notes.js';
import { SONGS, nextTune } from './songs.js';

/** Notes are handed to the browser this far ahead; also covers a busy page. */
const AHEAD_S = 2.5;
const UPDATE_MS = 400;
/** Quiet between tunes, seconds: at least, and up to this much more. */
const PAUSE_S: Readonly<Record<Mood, readonly [number, number]>> = { calm: [10, 16], battle: [3, 5] };
/** When the mood turns to battle, the calm tune fades over this long. */
const TURN_S = 3;
const LEVEL: Readonly<Record<Instrument, number>> = { lute: 0.6, flute: 0.32, strings: 0.2, drum: 0.6, harp: 0.26, viol: 0.23 };
const PAN: Readonly<Record<Instrument, number>> = { lute: -0.22, flute: 0.24, strings: 0, drum: 0.08, harp: 0.16, viol: -0.14 };

/** A hall to play in: quiet echoes that darken as they fade. Made at the context's own rate, which a convolver insists on. */
function hall(ctx: BaseAudioContext): ConvolverNode {
  const rate = ctx.sampleRate;
  const n = Math.floor(rate * 2.2);
  const buffer = ctx.createBuffer(2, n, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buffer.getChannelData(ch);
    let seed = 0x9e3779b9 ^ (ch * 0x51f1);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      lp += (((seed >>> 0) / 0xffffffff) * 2 - 1 - lp) * Math.min(1, ((0.1 + 0.4 * Math.exp(-t * 3)) * SYNTH_RATE) / rate);
      d[i] = lp * Math.exp(-t * 3.2) * Math.min(1, t / 0.012);
    }
  }
  const node = ctx.createConvolver();
  node.buffer = buffer;
  return node;
}

/** The instruments in their room. */
export class Band {
  private readonly inputs: Readonly<Record<Instrument, AudioNode>>;

  constructor(private readonly ctx: BaseAudioContext, private readonly samples: Samples, out: AudioNode) {
    const room = hall(ctx);
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    room.connect(wet).connect(out);
    const inputs = {} as Record<Instrument, AudioNode>;
    for (const name of Object.keys(LEVEL) as Instrument[]) {
      const level = ctx.createGain();
      const pan = ctx.createStereoPanner();
      level.gain.value = LEVEL[name];
      pan.pan.value = PAN[name];
      level.connect(pan).connect(out);
      pan.connect(room);
      inputs[name] = level;
    }
    this.inputs = inputs;
  }

  /** Plays a note at `when` on the context's clock. */
  play(note: Note, when: number): AudioScheduledSourceNode {
    const { ctx } = this;
    const sample = this.samples[note.instrument].reduce((best, s) => (Math.abs(s.pitch - note.pitch) < Math.abs(best.pitch - note.pitch) ? s : best));
    const source = ctx.createBufferSource();
    source.buffer = sample.buffer;
    source.playbackRate.value = note.instrument === 'drum' ? 1 : 2 ** ((note.pitch - sample.pitch) / 12);
    const amp = ctx.createGain();
    const held = note.instrument === 'flute' || note.instrument === 'strings' || note.instrument === 'viol';
    const attack = note.instrument === 'strings' ? Math.min(0.5, note.seconds * 0.3) : note.instrument === 'flute' ? 0.07 : note.instrument === 'viol' ? Math.min(0.12, note.seconds * 0.3) : 0.002;
    const release = held ? Math.min(0.5, note.seconds * 0.3) : 0.35;
    const end = when + note.seconds;
    amp.gain.setValueAtTime(0, when);
    amp.gain.linearRampToValueAtTime(note.gain, when + attack);
    amp.gain.setValueAtTime(note.gain, Math.max(when + attack, end - (held ? release : 0)));
    amp.gain.linearRampToValueAtTime(0, held ? end : end + release);
    source.connect(amp).connect(this.inputs[note.instrument]);
    source.start(when);
    source.stop(end + release + 0.05);
    return source;
  }
}

/** Keeps the music going: one tune after another, following the mood. */
export class MusicPlayer {
  private readonly band: Band;
  private readonly fade: GainNode;
  private notes: Note[] = [];
  private next = 0;
  private start = 0;
  private playing: Mood = 'calm';
  private lastId: string | null = null;
  /** When the last tune's final note is over, and when the next tune may begin. */
  private over = 0;
  private restUntil: number;
  private readonly sounding = new Set<AudioScheduledSourceNode>();
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly ctx: AudioContext,
    samples: Samples,
    out: AudioNode,
    private readonly mood: () => Mood,
    private readonly songs: readonly Song[] = SONGS,
    private readonly random: () => number = Math.random,
  ) {
    this.fade = ctx.createGain();
    this.fade.connect(out);
    this.band = new Band(ctx, samples, this.fade);
    this.restUntil = ctx.currentTime + 1.5;
  }

  get on(): boolean {
    return this.timer !== null;
  }

  /** Starts or stops the music. Stopping fades it out and drops the tune. */
  set(on: boolean): void {
    if (on === this.on) return;
    if (on) {
      this.restUntil = Math.max(this.restUntil, this.ctx.currentTime + 0.5);
      this.timer = setInterval(() => this.update(), UPDATE_MS);
      return;
    }
    clearInterval(this.timer!);
    this.timer = null;
    this.drop(0.6);
  }

  private update(): void {
    const now = this.ctx.currentTime;
    const mood = this.mood();
    // Fighting does not wait for a calm tune to end; a battle tune plays out.
    if (this.notes.length > 0 && mood === 'battle' && this.playing === 'calm') this.drop(TURN_S);
    if (this.notes.length === 0) {
      // A fight also cuts a long pause short.
      if (now < (mood === 'battle' && this.playing === 'calm' ? this.over : this.restUntil)) return;
      const tune = nextTune(mood, this.lastId, this.random, this.songs);
      this.lastId = tune.id;
      this.playing = mood;
      this.notes = tune.arrange(this.random);
      this.next = 0;
      this.start = now + 0.2;
      this.fade.gain.cancelScheduledValues(now);
      this.fade.gain.setValueAtTime(1, now);
    }
    while (this.next < this.notes.length) {
      const note = this.notes[this.next]!;
      const when = this.start + note.at;
      if (when > now + AHEAD_S) return;
      this.next++;
      // Skips what a sleeping page missed instead of playing it all at once.
      if (when < now) continue;
      const source = this.band.play(note, when);
      this.sounding.add(source);
      source.onended = () => this.sounding.delete(source);
    }
    const last = this.notes[this.notes.length - 1]!;
    const [least, more] = PAUSE_S[this.playing];
    this.over = this.start + last.at + last.seconds;
    this.restUntil = this.over + least + this.random() * more;
    this.notes = [];
  }

  /** Fades the tune out over `seconds` and forgets it. */
  private drop(seconds: number): void {
    const now = this.ctx.currentTime;
    const { gain } = this.fade;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, now + seconds);
    for (const s of this.sounding) s.stop(now + seconds + 0.02);
    this.notes = [];
    this.over = now + seconds + 0.4;
    this.restUntil = this.over;
  }
}
