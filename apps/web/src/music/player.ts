/**
 * Plays the songs (decisions 0075, 0079). One tune, a pause, then another;
 * when fighting starts near the player the music turns to a darker tune, and
 * back to where it was when the fighting is over.
 */
import { SYNTH_RATE } from '../synth.js';
import type { Samples } from './instruments.js';
import { seeded, type Instrument, type Mood, type Note, type Song, type Tune } from './notes.js';
import { NO_TURNS, SONGS, keptTurns, moodFor, nextOf, nextTune, took, type Turns } from './songs.js';

/** Notes are handed to the browser this far ahead; also covers a busy page. */
const AHEAD_S = 2.5;
const UPDATE_MS = 400;
/** Quiet between tunes, seconds: at least, and up to this much more. */
const PAUSE_S: Readonly<Record<Mood, readonly [number, number]>> = { calm: [10, 16], battle: [3, 5] };
/** When the mood turns to battle, the calm tune fades over this long. */
const TURN_S = 3;
const LEVEL: Readonly<Record<Instrument, number>> = { lute: 0.6, flute: 0.32, strings: 0.2, drum: 0.6, harp: 0.26, viol: 0.23, dulcimer: 0.3, tabor: 0.34 };
const PAN: Readonly<Record<Instrument, number>> = { lute: -0.22, flute: 0.24, strings: 0, drum: 0.08, harp: 0.16, viol: -0.14, dulcimer: -0.1, tabor: 0.14 };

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
    source.playbackRate.value = UNPITCHED.has(note.instrument) ? 1 : 2 ** ((note.pitch - sample.pitch) / 12);
    const amp = ctx.createGain();
    const held = HELD.has(note.instrument);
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

/** A place in a tune: how it was arranged, and how many seconds in. */
export interface Place {
  readonly song: string;
  readonly tune: string;
  readonly seed: number;
  readonly at: number;
}
/** What a page hands to the next one (a reload, the menu, a new match), so the music goes on where it was. */
export interface MusicMemory {
  readonly place: Place | null;
  readonly turns: Turns;
}

interface Playing {
  readonly song: Song;
  readonly tune: Tune;
  readonly seed: number;
  readonly notes: readonly Note[];
  next: number;
  /** Where the tune's first note falls on the context's clock, and when its last one is over. */
  readonly start: number;
  readonly over: number;
  /** The player asked to hear it: a fight does not cut it off. */
  readonly asked: boolean;
}

const HELD: ReadonlySet<Instrument> = new Set(['flute', 'strings', 'viol']);
/** Drums have one note, whatever is written. */
const UNPITCHED: ReadonlySet<Instrument> = new Set(['drum', 'tabor']);
/** A tune that goes on from the middle comes in over this long. */
const COME_IN_S = 0.9;

/**
 * Keeps the music going: the songs of the player's list in turn, following
 * the mood. A tune that has to stop (the page is hidden, the music is turned
 * off, a fight breaks out) goes on later from the same place.
 */
export class MusicPlayer {
  private readonly band: Band;
  private readonly fade: GainNode;
  private now: Playing | null = null;
  /** The tune stopped by `set(false)`, and a calm one a fight cut off. */
  private held: (Place & { readonly asked: boolean }) | null = null;
  private aside: Place | null = null;
  private request: Song | null = null;
  private turns: Turns;
  private lastMood: Mood = 'calm';
  /** Nothing starts before the last tune has faded out; a new tune also waits for the pause to end. */
  private quietAt = 0;
  private restUntil: number;
  private restLeft: number | null = null;
  private readonly sounding = new Set<AudioScheduledSourceNode>();
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly ctx: AudioContext,
    samples: Samples,
    out: AudioNode,
    private readonly mood: () => Mood,
    private songs: readonly Song[] = SONGS,
    private readonly random: () => number = Math.random,
    memory: MusicMemory | null = null,
    /** Told when a tune begins, and when the music falls silent (null). */
    private readonly tell: (song: string | null) => void = () => undefined,
  ) {
    this.fade = ctx.createGain();
    this.fade.connect(out);
    this.band = new Band(ctx, samples, this.fade);
    this.turns = memory?.turns ?? NO_TURNS;
    if (memory?.place && songs.some((s) => s.id === memory.place!.song) && this.find(memory.place)) this.held = { ...memory.place, asked: false };
    this.restUntil = ctx.currentTime + 1.5;
  }

  get on(): boolean {
    return this.timer !== null;
  }

  /** Starts or stops the music. Stopped, it keeps its place. */
  set(on: boolean): void {
    if (on === this.on) return;
    const now = this.ctx.currentTime;
    if (on) {
      if (this.restLeft !== null) this.restUntil = now + Math.max(0.5, this.restLeft);
      this.timer = setInterval(() => this.update(), UPDATE_MS);
      return;
    }
    clearInterval(this.timer!);
    this.timer = null;
    this.restLeft = Math.max(0, this.restUntil - now);
    if (this.now) this.held = { ...this.placeOf(this.now), asked: this.now.asked };
    this.stop(0.6);
  }

  /** The player's list changed: its songs, in order, without the ones turned off. */
  setSongs(songs: readonly Song[]): void {
    const before = this.songs;
    if (songs.length === before.length && songs.every((s, i) => s === before[i])) return;
    this.songs = songs;
    this.turns = keptTurns(this.turns, before, songs);
    const left = (id: string | undefined): boolean => before.some((s) => s.id === id) && !songs.some((s) => s.id === id);
    if (left(this.aside?.song)) this.aside = null;
    if (left(this.held?.song)) this.held = null;
    if (left(this.now?.song.id)) {
      this.stop(0.6);
      this.restUntil = this.quietAt;
    }
  }

  /** Plays a song now, on the list or not. The list goes on after it. */
  play(song: Song): void {
    this.request = song;
    this.held = null;
    this.aside = null;
    if (this.now) this.stop(0.4);
  }

  /** Where the music is. A battle tune is not kept: the next page opens on the calm tune it cut off. */
  memory(): MusicMemory {
    const here = this.now ? this.placeOf(this.now) : this.held;
    const calm = here && this.find(here)?.tune.mood === 'calm' ? here : this.aside;
    return { place: calm && { song: calm.song, tune: calm.tune, seed: calm.seed, at: calm.at }, turns: this.turns };
  }

  private find(place: Place): { readonly song: Song; readonly tune: Tune } | null {
    const song = [...this.songs, ...SONGS].find((s) => s.id === place.song);
    const tune = song?.tunes.find((t) => t.id === place.tune);
    return song && tune ? { song, tune } : null;
  }

  private placeOf(p: Playing): Place {
    return { song: p.song.id, tune: p.tune.id, seed: p.seed, at: Math.max(0, this.ctx.currentTime - p.start) };
  }

  private update(): void {
    const now = this.ctx.currentTime;
    const mood = moodFor(this.mood(), this.songs);
    if (this.now && now >= this.now.over) {
      const [least, more] = PAUSE_S[this.now.tune.mood];
      this.restUntil = this.now.over + least + this.random() * more;
      this.now = null;
      this.tell(null);
    }
    // Fighting does not wait for a calm tune to end; a battle tune plays out.
    if (this.now && mood === 'battle' && this.now.tune.mood === 'calm' && !this.now.asked) {
      this.aside = this.placeOf(this.now);
      this.stop(TURN_S);
    }
    if (!this.now && now >= this.quietAt) this.begin(now, mood);
    if (this.now) this.hand(this.now, now);
  }

  /** Starts what comes next, if its time has come. */
  private begin(now: number, mood: Mood): void {
    if (this.request) {
      const song = this.request;
      this.request = null;
      const tune = nextOf(song, 'calm', this.turns) ?? nextOf(song, 'battle', this.turns);
      if (tune) return this.start(song, tune, null, true, now);
    }
    if (this.held) {
      const place = this.held;
      this.held = null;
      const found = this.find(place);
      if (found && mood === 'battle' && found.tune.mood === 'calm' && !place.asked) this.aside = place;
      else if (found) return this.start(found.song, found.tune, place, place.asked, now);
    }
    // A fight cuts a long pause short.
    if (now < this.restUntil && !(mood === 'battle' && this.lastMood === 'calm')) return;
    if (this.aside && mood === 'calm') {
      const place = this.aside;
      this.aside = null;
      const found = this.find(place);
      if (found) return this.start(found.song, found.tune, place, false, now);
    }
    const next = nextTune(mood, this.turns, this.songs);
    if (next) this.start(next.song, next.tune, null, false, now);
  }

  private start(song: Song, tune: Tune, place: Place | null, asked: boolean, now: number): void {
    const seed = place?.seed ?? Math.floor(this.random() * 1e9);
    const from = place?.at ?? 0;
    const notes = tune.arrange(seeded(seed));
    const begin = now + 0.2;
    const start = begin - from;
    const gain = this.fade.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(from > 0 ? 0 : 1, now);
    if (from > 0) {
      gain.setValueAtTime(0, begin);
      gain.linearRampToValueAtTime(1, begin + COME_IN_S);
    }
    let next = notes.findIndex((n) => n.at >= from);
    if (next < 0) next = notes.length;
    // Notes that are still held at this point sound on; plucked ones have died away.
    for (const n of notes.slice(0, next)) {
      const left = n.at + n.seconds - from;
      if (HELD.has(n.instrument) && left > 0.4) this.sound({ ...n, seconds: left }, begin);
    }
    const over = start + notes.reduce((end, n) => Math.max(end, n.at + n.seconds), 0);
    this.now = { song, tune, seed, notes, next, start, over, asked };
    this.lastMood = tune.mood;
    // A song that is off the list plays when asked, and leaves the list where it was.
    if (this.songs.includes(song)) this.turns = took(this.turns, song, tune);
    this.tell(song.id);
  }

  /** Hands the browser the notes that are due soon. */
  private hand(p: Playing, now: number): void {
    for (; p.next < p.notes.length; p.next++) {
      const note = p.notes[p.next]!;
      const when = p.start + note.at;
      if (when > now + AHEAD_S) return;
      // Skips what a sleeping page missed instead of playing it all at once.
      if (when >= now) this.sound(note, when);
    }
  }

  private sound(note: Note, when: number): void {
    const source = this.band.play(note, when);
    this.sounding.add(source);
    source.onended = () => this.sounding.delete(source);
  }

  /** Fades out over `seconds`. */
  private stop(seconds: number): void {
    const now = this.ctx.currentTime;
    const { gain } = this.fade;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, now + seconds);
    for (const s of this.sounding) s.stop(now + seconds + 0.02);
    this.sounding.clear();
    this.quietAt = now + seconds + 0.05;
    if (this.now) this.tell(null);
    this.now = null;
  }
}
