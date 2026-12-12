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
 */
import type { CombatSound } from '@truce-or-war/render';
import { gameStore, type SoundId } from '@truce-or-war/ui';
import { ageBuffer, researchBuffer } from './synth.js';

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
};
/** The same sound does not restart within this many milliseconds. */
const MIN_GAP_MS = 70;
/** Combat sounds of one kind are spaced at least this far apart; louder when several fall together. */
const COMBAT_GAP_MS = 55;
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

/** Sounds made in code instead of loaded. */
const MADE: Readonly<Partial<Record<SoundId, (ctx: AudioContext) => AudioBuffer>>> = { age: ageBuffer, research: researchBuffer };

export class SoundBoard {
  private ctx: AudioContext | null = null;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly lastAt = new Map<string, number>();
  private readonly made = new Map<CombatSound, AudioBuffer[]>();

  constructor(private readonly base: string) {
    window.addEventListener('pointerdown', () => this.unlock(), { capture: true });
    window.addEventListener('keydown', () => this.unlock(), { capture: true });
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
    }, 0);
  }

  private start(buffer: AudioBuffer, gain: number, rate: number): void {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    const amp = ctx.createGain();
    amp.gain.value = gain;
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(amp).connect(ctx.destination);
    source.start();
  }

  private ready(): number {
    const volume = gameStore.getState().settings.volume / 100;
    return this.ctx && this.ctx.state === 'running' ? volume : 0;
  }

  /** Plays a sound at `gain` (0..1) times the volume setting. */
  play(id: SoundId, gain = 1): void {
    const volume = this.ready();
    const buffer = this.buffers.get(id);
    if (!buffer || volume <= 0) return;
    const now = performance.now();
    if (now - (this.lastAt.get(id) ?? -1e9) < MIN_GAP_MS) return;
    this.lastAt.set(id, now);
    this.start(buffer, volume * gain, 1);
  }

  /** Plays a combat sound: a random variant at a slightly random pitch. `gain` 0..1. */
  combat(sound: CombatSound, gain: number): void {
    const volume = this.ready();
    if (volume <= 0 || gain <= 0) return;
    const now = performance.now();
    if (now - (this.lastAt.get(sound) ?? -1e9) < COMBAT_GAP_MS) return;
    const made = this.made.get(sound);
    const pool = made && made.length > 0 ? made : COMBAT_FILES[sound].map((id) => this.buffers.get(id)).filter((b): b is AudioBuffer => !!b);
    if (pool.length === 0) return;
    this.lastAt.set(sound, now);
    const buffer = pool[Math.floor(Math.random() * pool.length)]!;
    this.start(buffer, volume * Math.min(1, gain), 0.92 + Math.random() * 0.16);
  }
}
