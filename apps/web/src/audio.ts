/**
 * Sound effects through Web Audio. Browsers allow sound only after a user
 * gesture, so loading starts on the first click. A sound that cannot load or
 * play is skipped: the game never depends on audio.
 *
 * Combat (decision 0048) picks among variants with a slight change of pitch,
 * so a melee does not repeat one sample. Bows and muskets are made here in
 * code, because the sound packs have nothing that fits. So are the two
 * milestone sounds, a new age and a finished research: warm and full, not
 * loud (made once, on the first click).
 *
 * The mixer (decision 0075): effects, battle and music each have their own
 * level from the settings. `BattleMix` picks which of a battle's sounds are
 * heard; the music steps back while something important sounds.
 */
import type { CombatEvent, CombatSound } from '@truce-or-war/render';
import { gameStore, songsToPlay, type SoundId } from '@truce-or-war/ui';
import { BattleMix, type Corner, type Voice } from './battle-mix.js';
import { record } from './music/instruments.js';
import { readMemory, writeMemory } from './music/memory.js';
import { MusicPlayer } from './music/player.js';
import { SONGS, onlySong } from './music/songs.js';
import { ageBuffer, murmurBuffer, researchBuffer } from './synth.js';
import type { Mood, Song } from './music/notes.js';

/** Sounds loaded from files; the rest of SoundId is made in code (MADE). */
const SOUNDS: readonly SoundId[] = ['click', 'order', 'build', 'notice', 'war', 'alarm', 'victory', 'defeat'];
/** Combat sounds and the files (or made-up sounds) each picks from. */
const COMBAT_FILES: Readonly<Record<CombatSound, readonly string[]>> = {
  swing: ['swing1', 'swing2', 'swing3'],
  clash: ['clash1', 'clash2', 'clash3', 'clash4'],
  charge: ['charge'],
  arrowHit: ['arrowHit1', 'arrowHit2'],
  fall: ['fall'],
  bow: [],
  musket: [],
  cannon: [],
  blast: [],
  // Siege (decision 0072).
  thump: ['thump1', 'thump2'],
  crash: ['crash1', 'crash2'],
  rocket: [],
  firework: [],
  collapse: [],
};
/** The same sound does not restart within this many milliseconds; the ones that call for attention much longer. */
const MIN_GAP_MS = 70;
const GAPS_MS: Readonly<Partial<Record<SoundId, number>>> = { notice: 500, war: 4000, alarm: 12_000 };
/** While these sound, the music and the battle step back for so many milliseconds. */
const STEP_BACK_MS: Readonly<Partial<Record<SoundId, number>>> = { war: 3000, alarm: 1800, age: 4000, research: 1600, victory: 6000, defeat: 6000 };
const MUSIC_BACK = 0.35;
const BATTLE_BACK = 0.6;
/** How loud the battle murmur gets, beside the single blows. */
const MURMUR_GAIN = 0.3;
/** The music turns calm again this long after the last fighting. */
const BATTLE_MOOD_MS = 25_000;
/** The music's loudness at 100%. */
const MUSIC_GAIN = 2.6;
const VARIANTS = 3;

/** Seeded noise for the made-up sounds (cosmetic, no game state). */
function noise(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) / 0xffffffff) * 2 - 1;
  };
}

/** A bow: the string's low twang, then the arrow's short whoosh. */
function bowBuffer(ctx: AudioContext, variant: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const n = Math.floor(rate * 0.32);
  const buf = ctx.createBuffer(1, n, rate);
  const d = buf.getChannelData(0);
  const rnd = noise(0x9e37 + variant * 977);
  const f0 = 120 + variant * 14;
  let lp = 0;
  let bp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    // Twang: a falling pitch with a fast decay.
    const f = f0 * (1 + 1.6 * Math.exp(-t * 60));
    const twang = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 26) * 0.55;
    // Whoosh: band-limited noise that swells and fades.
    const x = rnd();
    lp += (x - lp) * 0.32;
    bp += (lp - bp) * 0.08;
    const env = Math.min(1, t / 0.03) * Math.exp(-Math.max(0, t - 0.03) * 14);
    d[i] = twang + (lp - bp) * env * 0.9;
  }
  return buf;
}

/** A musket: a sharp crack, a low thump and a short rolling tail. */
function musketBuffer(ctx: AudioContext, variant: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const n = Math.floor(rate * 0.9);
  const buf = ctx.createBuffer(1, n, rate);
  const d = buf.getChannelData(0);
  const rnd = noise(0x51f1 + variant * 1543);
  let lp = 0;
  let tail = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const x = rnd();
    // The cutoff falls as the crack fades.
    lp += (x - lp) * (0.08 + 0.6 * Math.exp(-t * 30));
    tail += (x - tail) * 0.04;
    const crack = lp * Math.exp(-t * 18) * 1.1;
    const thump = Math.sin(2 * Math.PI * (62 + variant * 6) * t) * Math.exp(-t * 16) * 0.7;
    const roll = tail * Math.exp(-t * 4.5) * 0.9 * Math.min(1, t / 0.05);
    d[i] = Math.max(-1, Math.min(1, crack + thump + roll));
  }
  return buf;
}

/** A gun or a burst: a deep thump under a crack, with a long rolling tail. */
function boomBuffer(ctx: AudioContext, variant: number, crack: number, thumpHz: number, length: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const n = Math.floor(rate * length);
  const buf = ctx.createBuffer(1, n, rate);
  const d = buf.getChannelData(0);
  const rnd = noise(0x7f4a + variant * 2311 + thumpHz);
  let lp = 0;
  let tail = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const x = rnd();
    lp += (x - lp) * (0.05 + 0.4 * Math.exp(-t * 24));
    tail += (x - tail) * 0.025;
    const thump = Math.sin(2 * Math.PI * (thumpHz + variant * 4) * t * (1 - 0.3 * t)) * Math.exp(-t * 7) * 0.95;
    const roll = tail * Math.exp(-t * 2.6) * 1.2 * Math.min(1, t / 0.04);
    d[i] = Math.max(-1, Math.min(1, lp * Math.exp(-t * 14) * crack + thump + roll));
  }
  return buf;
}

/** A rocket going up: a hiss that climbs and thins out. */
function rocketBuffer(ctx: AudioContext, variant: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const n = Math.floor(rate * 0.95);
  const buf = ctx.createBuffer(1, n, rate);
  const d = buf.getChannelData(0);
  const rnd = noise(0x3c6e + variant * 977);
  let lp = 0;
  let bp = 0;
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const u = t / 0.95;
    lp += (rnd() - lp) * (0.18 + 0.3 * u);
    bp += (lp - bp) * 0.1;
    phase += (2 * Math.PI * (620 + variant * 90 + 900 * u * u)) / rate;
    const env = Math.min(1, t / 0.04) * (1 - u) ** 1.3;
    d[i] = ((lp - bp) * 1.1 + Math.sin(phase) * 0.16) * env;
  }
  return buf;
}

/** A firework: a soft thump far up, then a rain of crackles. */
function fireworkBuffer(ctx: AudioContext, variant: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const buf = boomBuffer(ctx, variant, 0.5, 58, 1.5);
  const d = buf.getChannelData(0);
  const rnd = noise(0x6a09 + variant * 1301);
  for (let c = 0; c < 46; c++) {
    const at = Math.floor(rate * (0.16 + Math.abs(rnd()) * 1.1));
    const loud = 0.3 * Math.exp(-(at / rate) * 1.6) * (0.4 + Math.abs(rnd()) * 0.6);
    for (let i = 0; i < rate * 0.006 && at + i < d.length; i++) d[at + i] = Math.max(-1, Math.min(1, d[at + i]! + rnd() * loud * Math.exp(-i / (rate * 0.0015))));
  }
  return buf;
}

/** A great building coming down: a long rumble with stones falling through it. */
function collapseBuffer(ctx: AudioContext, variant: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const n = Math.floor(rate * 4.2);
  const buf = ctx.createBuffer(1, n, rate);
  const d = buf.getChannelData(0);
  const rnd = noise(0x1f83 + variant * 709);
  let deep = 0;
  let mid = 0;
  let knock = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const x = rnd();
    deep += (x - deep) * 0.012;
    mid += (x - mid) * 0.07;
    if (rnd() > 0.99965 - 0.0006 * Math.exp(-t)) knock = 1;
    knock *= 0.9988;
    const env = Math.min(1, t / 0.25) * Math.min(1, (4.2 - t) / 2.4) ** 1.5;
    d[i] = Math.max(-1, Math.min(1, (deep * 5.5 + mid * 0.5 + mid * knock * 1.6) * env));
  }
  return buf;
}

/** Sounds made in code instead of loaded. */
const MADE: Readonly<Partial<Record<SoundId, (ctx: AudioContext) => AudioBuffer>>> = { age: ageBuffer, research: researchBuffer };

/** A volume setting as loudness: the ear hears the square as even steps. */
const loudness = (percent: number): number => (percent / 100) ** 2;

export class SoundBoard {
  private ctx: AudioContext | null = null;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly lastAt = new Map<string, number>();
  private readonly made = new Map<CombatSound, AudioBuffer[]>();
  private readonly battle = new BattleMix();
  private buses: { effects: GainNode; battle: GainNode; battleBack: GainNode; murmur: GainNode; music: GainNode; musicBack: GainNode } | null = null;
  private player: MusicPlayer | null = null;
  private foughtAt = -1e9;
  /** A song asked for while the instruments were still being made. */
  private asked: Song | null = null;

  /** `song`: play only this one of the game's list (docs/music.md); 0 follows the player's list. */
  constructor(private readonly base: string, private readonly song = 0) {
    window.addEventListener('pointerdown', () => this.unlock(), { capture: true });
    window.addEventListener('keydown', () => this.unlock(), { capture: true });
    gameStore.subscribe((s, before) => { if (s.settings !== before.settings) this.applySettings(); });
    // No music from a tab nobody is looking at; it goes on from the same place on return.
    document.addEventListener('visibilitychange', () => this.applySettings());
    // The menu and a match are pages of their own: the next one takes the music up where this one left it.
    window.addEventListener('pagehide', () => { if (this.player) writeMemory(this.player.memory()); });
    gameStore.setState({ songs: SONGS.map((s) => ({ id: s.id, battle: s.tunes.some((t) => t.mood === 'battle'), calm: s.tunes.some((t) => t.mood === 'calm') })) });
  }

  private unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return;
    }
    const ctx = this.ctx;
    this.buses = this.wire(ctx);
    this.applySettings();
    const files = [...SOUNDS, ...Object.values(COMBAT_FILES).flat()];
    for (const id of files) {
      fetch(`${this.base}audio/${id}.ogg`)
        .then((r) => r.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => this.buffers.set(id, buffer))
        .catch(() => undefined); // Some browsers cannot decode Ogg; those stay silent.
    }
    this.made.set('bow', Array.from({ length: VARIANTS }, (_, v) => bowBuffer(ctx, v)));
    this.made.set('musket', Array.from({ length: VARIANTS }, (_, v) => musketBuffer(ctx, v)));
    this.made.set('cannon', Array.from({ length: VARIANTS }, (_, v) => boomBuffer(ctx, v, 1.0, 46, 1.4)));
    this.made.set('blast', Array.from({ length: VARIANTS }, (_, v) => boomBuffer(ctx, v, 0.7, 38, 1.1)));
    // Made just after the click that unlocked sound, not during it.
    setTimeout(() => {
      for (const [id, make] of Object.entries(MADE)) this.buffers.set(id, make(ctx));
      this.made.set('rocket', Array.from({ length: VARIANTS }, (_, v) => rocketBuffer(ctx, v)));
      this.made.set('firework', Array.from({ length: VARIANTS }, (_, v) => fireworkBuffer(ctx, v)));
      this.made.set('collapse', [collapseBuffer(ctx, 0)]);
      this.startMurmur(ctx);
      void this.startMusic(ctx);
    }, 0);
  }

  /** effects, battle and music, each with its level, into one limiter so nothing ever clips. */
  private wire(ctx: AudioContext): NonNullable<SoundBoard['buses']> {
    const bus = (into: AudioNode, level = 1): GainNode => {
      const g = ctx.createGain();
      g.gain.value = level;
      g.connect(into);
      return g;
    };
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 4;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    // The limiter adds gain of its own; this takes it off again.
    limiter.connect(bus(ctx.destination, 0.7));
    const battle = bus(limiter, 0);
    const battleBack = bus(battle);
    const music = bus(limiter, 0);
    return { effects: bus(limiter, 0), battle, battleBack, murmur: bus(battleBack, 0), music, musicBack: bus(music) };
  }

  private startMurmur(ctx: AudioContext): void {
    const source = ctx.createBufferSource();
    source.buffer = murmurBuffer(ctx);
    source.loop = true;
    source.connect(this.buses!.murmur);
    source.start();
  }

  private async startMusic(ctx: AudioContext): Promise<void> {
    const samples = await record(ctx, () => new Promise((done) => setTimeout(done, 30)));
    this.player = new MusicPlayer(ctx, samples, this.buses!.musicBack, () => this.mood(), this.songs(), Math.random, readMemory(), (nowPlaying) => gameStore.setState({ nowPlaying }));
    if (this.asked) this.player.play(this.asked);
    this.applySettings();
  }

  /** What the player wants to hear, in order (decision 0079). */
  private songs(): readonly Song[] {
    return onlySong(this.song) ?? songsToPlay(SONGS, gameStore.getState().settings);
  }

  /** Plays a song now; the list goes on after it. */
  playSong(id: string): void {
    const song = SONGS.find((s) => s.id === id);
    if (this.player && song) this.player.play(song);
    else this.asked = song ?? null;
  }

  private mood(): Mood {
    return performance.now() - this.foughtAt < BATTLE_MOOD_MS ? 'battle' : 'calm';
  }

  private applySettings(): void {
    const { ctx, buses } = this;
    if (!ctx || !buses) return;
    const { sound, volume, battleVolume, music, musicVolume } = gameStore.getState().settings;
    const now = ctx.currentTime;
    const effects = sound ? volume / 100 : 0;
    buses.effects.gain.setTargetAtTime(effects, now, 0.03);
    buses.battle.gain.setTargetAtTime(effects * loudness(battleVolume), now, 0.03);
    buses.music.gain.setTargetAtTime(loudness(musicVolume) * MUSIC_GAIN, now, 0.05);
    this.player?.setSongs(this.songs());
    this.player?.set(music && musicVolume > 0 && !document.hidden);
  }

  private ready(): boolean {
    const { sound, volume } = gameStore.getState().settings;
    return this.ctx !== null && this.ctx.state === 'running' && sound && volume > 0;
  }

  /** The music and the battle make room for something important. */
  private stepBack(ms: number): void {
    const { ctx, buses } = this;
    if (!ctx || !buses) return;
    for (const [bus, level] of [[buses.musicBack, MUSIC_BACK], [buses.battleBack, BATTLE_BACK]] as const) {
      bus.gain.cancelScheduledValues(ctx.currentTime);
      bus.gain.setTargetAtTime(level, ctx.currentTime, 0.08);
      bus.gain.setTargetAtTime(1, ctx.currentTime + ms / 1000, 0.6);
    }
  }

  /** Plays a sound at `gain` (0..1) times the volume setting. */
  play(id: SoundId, gain = 1): void {
    const buffer = this.buffers.get(id);
    if (!buffer || !this.ready()) return;
    const now = performance.now();
    if (now - (this.lastAt.get(id) ?? -1e9) < (GAPS_MS[id] ?? MIN_GAP_MS)) return;
    this.lastAt.set(id, now);
    const source = this.ctx!.createBufferSource();
    const amp = this.ctx!.createGain();
    amp.gain.value = gain;
    source.buffer = buffer;
    source.connect(amp).connect(this.buses!.effects);
    source.start();
    const back = STEP_BACK_MS[id];
    if (back) this.stepBack(back);
  }

  /** There is fighting, on screen or against the player elsewhere: the music may darken. */
  fighting(): void {
    this.foughtAt = performance.now();
  }

  /** One frame of the fighting on screen (none while the match is paused). See `BattleMix`. */
  battleFrame(events: readonly CombatEvent[], corners: readonly Corner[], cameraDist: number): void {
    if (!this.ready()) return;
    const voices = this.battle.update(events, corners, cameraDist, performance.now());
    if (this.battle.murmur > 0.25) this.fighting();
    this.buses!.murmur.gain.setTargetAtTime(this.battle.murmur * MURMUR_GAIN, this.ctx!.currentTime, 0.5);
    for (const v of voices) this.strike(v);
  }

  /** Plays a combat sound: a random variant at a slightly random pitch, from its side of the screen. */
  private strike(v: Voice): void {
    const made = this.made.get(v.sound);
    const pool = made && made.length > 0 ? made : COMBAT_FILES[v.sound].map((id) => this.buffers.get(id)).filter((b): b is AudioBuffer => !!b);
    if (pool.length === 0) return;
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    source.buffer = pool[Math.floor(Math.random() * pool.length)]!;
    source.playbackRate.value = 0.92 + Math.random() * 0.16;
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = v.cutoff;
    const amp = ctx.createGain();
    amp.gain.value = v.gain;
    const pan = ctx.createStereoPanner();
    pan.pan.value = v.pan;
    source.connect(soft).connect(amp).connect(pan).connect(this.buses!.battleBack);
    source.start();
  }
}
