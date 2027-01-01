/**
 * The instruments, made in code (decision 0075): every note is one of these
 * recordings at the right pitch.
 */
import { SYNTH_RATE } from '../synth.js';
import type { Instrument } from './notes.js';

/** A recorded note: what it sounds like at `pitch`. */
export interface Sample { readonly pitch: number; readonly buffer: AudioBuffer }

const hz = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);

function make(ctx: BaseAudioContext, seconds: number, fill: (d: Float32Array) => void, peak = 0.9): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(SYNTH_RATE * seconds), SYNTH_RATE);
  const d = buffer.getChannelData(0);
  fill(d);
  let max = 0;
  for (const v of d) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < d.length; i++) d[i] = (d[i]! / max) * peak;
  return buffer;
}

/** A plucked string: a burst of soft noise going round a loop that loses its edge each time. */
export function luteBuffer(ctx: BaseAudioContext, pitch: number): AudioBuffer {
  const f = hz(pitch);
  // The loop is a whole number of samples; reading between two of them, and the half sample the softening takes, give the exact pitch.
  const delay = SYNTH_RATE / f - 0.5;
  const size = Math.ceil(delay);
  const part = size - delay;
  return make(ctx, 3.2, (d) => {
    let seed = 0x2545f491 ^ (pitch * 7919);
    const line = new Float32Array(size);
    let soft = 0;
    for (let i = 0; i < line.length; i++) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      soft += (((seed >>> 0) / 0xffffffff) * 2 - 1 - soft) * 0.42;
      line[i] = soft;
    }
    // Plucked a fifth of the way along: that overtone and its kin are weak, which rounds the tone.
    const at = Math.max(1, Math.round(line.length / 5));
    const plucked = line.map((v, i) => v - 0.8 * line[(i + at) % line.length]!);
    // Higher strings lose their sound faster by themselves; keep the fall even.
    const keep = Math.min(0.9995, 0.5 ** (1 / (f * 0.55)));
    let head = 0;
    let prev = 0;
    for (let i = 0; i < d.length; i++) {
      const a = plucked[head]!;
      const b = plucked[(head + 1) % size]!;
      const now = a + (b - a) * part;
      plucked[head] = (now + prev) * 0.5 * keep;
      prev = now;
      head = (head + 1) % size;
      const t = i / SYNTH_RATE;
      d[i] = now * Math.min(1, t / 0.002) * Math.min(1, (3.2 - t) / 0.3);
    }
  });
}

/** A soft wooden flute: nearly a pure tone with a breath in it, and a slow waver once it settles. */
export function fluteBuffer(ctx: BaseAudioContext, pitch: number): AudioBuffer {
  const f = hz(pitch);
  return make(ctx, 4.6, (d) => {
    let phase = 0;
    let seed = 0x1f123bb5 + pitch;
    let air = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SYNTH_RATE;
      const waver = Math.min(1, Math.max(0, t - 0.45) / 0.8);
      phase += (f * (1 + 0.0032 * waver * Math.sin(2 * Math.PI * 4.7 * t))) / SYNTH_RATE;
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      air += (((seed >>> 0) / 0xffffffff) * 2 - 1 - air) * 0.25;
      const p = 2 * Math.PI * phase;
      const tone = Math.sin(p) + 0.22 * Math.sin(2 * p) + 0.09 * Math.sin(3 * p) + 0.02 * Math.sin(4 * p);
      d[i] = (tone * (1 + 0.06 * waver * Math.sin(2 * Math.PI * 4.7 * t + 1)) + air * (0.05 + 0.25 * Math.exp(-t * 18))) * Math.min(1, (4.6 - t) / 0.2);
    }
  });
}

/** Low strings held together: a few players a hair apart, with no bite. */
export function stringsBuffer(ctx: BaseAudioContext, pitch: number): AudioBuffer {
  const f = hz(pitch);
  return make(ctx, 5.2, (d) => {
    for (const [cents, start] of [[-6, 0.1], [1, 0.47], [7, 0.8]] as const) {
      const own = f * 2 ** (cents / 1200);
      for (let h = 1; h <= 9 && own * h < 2600; h++) {
        const level = 1 / h ** 1.55;
        const step = (2 * Math.PI * own * h) / SYNTH_RATE;
        // A turning point instead of a sine per sample: the same tone, much quicker.
        const [c, s] = [Math.cos(step), Math.sin(step)];
        let x = level * Math.cos(start * h * 6);
        let y = level * Math.sin(start * h * 6);
        for (let i = 0; i < d.length; i++) {
          d[i] = d[i]! + y;
          const turned = x * c - y * s;
          y = x * s + y * c;
          x = turned;
        }
      }
    }
    for (let i = 0; i < d.length; i++) d[i] = d[i]! * Math.min(1, (d.length - i) / (SYNTH_RATE * 0.3));
  });
}

/** A frame drum under the palm: a low skin note and a little hand. */
export function drumBuffer(ctx: BaseAudioContext): AudioBuffer {
  return make(ctx, 1.1, (d) => {
    let seed = 0x6d2b79f5;
    let hand = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SYNTH_RATE;
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      hand += (((seed >>> 0) / 0xffffffff) * 2 - 1 - hand) * 0.12;
      d[i] = Math.sin(2 * Math.PI * (74 * t + 2.2 * (1 - Math.exp(-t * 22)))) * Math.exp(-t * 6.5) * Math.min(1, t / 0.005) + hand * 0.7 * Math.exp(-t * 38);
    }
  });
}

/** A small rope-strung drum with a gut across its skin: a short, dry note and a rustle. */
export function taborBuffer(ctx: BaseAudioContext): AudioBuffer {
  return make(ctx, 0.5, (d) => {
    let seed = 0x5bd1e995;
    let low = 0;
    let gut = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SYNTH_RATE;
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      const noise = ((seed >>> 0) / 0xffffffff) * 2 - 1;
      // The gut's rustle is the middle of the noise: neither its rumble nor its hiss.
      low += (noise - low) * 0.12;
      gut += (noise - low - gut) * 0.45;
      const skin = Math.sin(2 * Math.PI * (178 * t + 0.9 * (1 - Math.exp(-t * 40)))) + 0.4 * Math.sin(2 * Math.PI * 283 * t);
      d[i] = (skin * Math.exp(-t * 21) + gut * 0.62 * Math.exp(-t * 17)) * Math.min(1, t / 0.002) * Math.min(1, (0.5 - t) / 0.05);
    }
  });
}

/** A hammered dulcimer: pairs of wire strings a hair apart, struck with leather on the hammers, so it shimmers without a sting. */
export function dulcimerBuffer(ctx: BaseAudioContext, pitch: number): AudioBuffer {
  const f = hz(pitch);
  const seconds = 3.4;
  return make(ctx, seconds, (d) => {
    for (const [cents, share] of [[-2.2, 1], [2.2, 0.85]] as const) {
      const own = f * 2 ** (cents / 1200);
      for (let h = 1; h <= 11 && own * h < SYNTH_RATE * 0.4; h++) {
        // Struck an eighth of the way along; the leather takes the edge off the highest tones.
        const level = (share * (Math.abs(Math.sin((h * Math.PI) / 8)) + 0.1) * Math.exp(-(((own * h) / 3800) ** 2))) / h ** 0.75;
        const step = (2 * Math.PI * own * h * Math.sqrt(1 + 0.00012 * h * h)) / SYNTH_RATE;
        const fall = Math.exp(-(1.1 + 0.0012 * f + 0.55 * (h - 1)) / SYNTH_RATE);
        const [c, s] = [Math.cos(step) * fall, Math.sin(step) * fall];
        let x = level;
        let y = 0;
        for (let i = 0; i < d.length; i++) {
          d[i] = d[i]! + y;
          const turned = x * c - y * s;
          y = x * s + y * c;
          x = turned;
        }
      }
    }
    for (let i = 0; i < d.length; i++) {
      const t = i / SYNTH_RATE;
      d[i] = d[i]! * Math.min(1, t / 0.002) * Math.min(1, (seconds - t) / 0.4);
    }
  });
}

/** One turn of a wave made of overtones, to be read round and round: far quicker than a sine for each. */
function waveTable(levels: readonly number[]): Float32Array {
  const n = 2048;
  const table = new Float32Array(n + 1);
  levels.forEach((level, k) => { for (let i = 0; i <= n; i++) table[i] = table[i]! + level * Math.sin((2 * Math.PI * (k + 1) * i) / n); });
  return table;
}

function readWave(table: Float32Array, phase: number): number {
  const x = (phase - Math.floor(phase)) * 2048;
  const i = Math.floor(x);
  return table[i]! + (table[i + 1]! - table[i]!) * (x - i);
}

/** A small harp: a round, clear pluck whose upper tones fade first and whose low ones ring on. */
export function harpBuffer(ctx: BaseAudioContext, pitch: number): AudioBuffer {
  const f = hz(pitch);
  const seconds = 4.2;
  return make(ctx, seconds, (d) => {
    for (let h = 1; h <= 12 && f * h < SYNTH_RATE * 0.42; h++) {
      // Plucked near the middle, with the flesh of the finger: even tones are weak and high ones few.
      // So small a body hardly carries the deepest tones.
      const body = ((f * h) / (f * h + 220)) ** 1.6;
      const level = ((Math.abs(Math.sin(h * Math.PI * 0.42)) + 0.12) * body) / h ** 1.1;
      const step = (2 * Math.PI * f * h * Math.sqrt(1 + 0.00006 * h * h)) / SYNTH_RATE;
      const fall = Math.exp(-(0.75 + 0.0011 * f + 0.38 * (h - 1)) / SYNTH_RATE);
      const [c, s] = [Math.cos(step) * fall, Math.sin(step) * fall];
      let x = level;
      let y = 0;
      for (let i = 0; i < d.length; i++) {
        d[i] = d[i]! + y;
        const turned = x * c - y * s;
        y = x * s + y * c;
        x = turned;
      }
    }
    for (let i = 0; i < d.length; i++) {
      const t = i / SYNTH_RATE;
      d[i] = d[i]! * Math.min(1, t / 0.003) * Math.min(1, (seconds - t) / 0.4);
    }
  });
}

/** Where a viol's body rings, as [Hz, width, how much]. */
const BODY: readonly (readonly [number, number, number])[] = [[280, 110, 1], [480, 150, 0.8], [1050, 320, 0.45], [2100, 600, 0.16]];

/** A bass viol, bowed gently: warm, a little hollow, with a waver that comes once the note is settled. */
export function violBuffer(ctx: BaseAudioContext, pitch: number): AudioBuffer {
  const f = hz(pitch);
  const levels = Array.from({ length: 18 }, (_, k) => {
    const own = f * (k + 1);
    if (own > 4200) return 0;
    return (0.22 + BODY.reduce((sum, [at, width, much]) => sum + much * Math.exp(-(((own - at) / width) ** 2)), 0)) / (k + 1) ** 0.8;
  });
  return make(ctx, 4.8, (d) => {
    const table = waveTable(levels);
    let phase = 0;
    let seed = 0x3c6ef372 + pitch;
    let hair = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SYNTH_RATE;
      const waver = Math.min(1, Math.max(0, t - 0.35) / 0.7);
      const swing = Math.sin(2 * Math.PI * 5.1 * t);
      phase += (f * (1 + 0.0042 * waver * swing)) / SYNTH_RATE;
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      hair += (((seed >>> 0) / 0xffffffff) * 2 - 1 - hair) * 0.3;
      d[i] = (readWave(table, phase) * (1 + 0.07 * waver * swing) + hair * (0.018 + 0.1 * Math.exp(-t * 14))) * Math.min(1, (4.8 - t) / 0.25);
    }
  });
}

/** The recordings every instrument plays from. */
export type Samples = Readonly<Record<Instrument, readonly Sample[]>>;

const RECORDED: readonly (readonly [Instrument, (ctx: BaseAudioContext, pitch: number) => AudioBuffer, readonly number[]])[] = [
  ['lute', luteBuffer, [40, 46, 52, 58, 64, 70, 76]],
  ['flute', fluteBuffer, [60, 66, 72, 78]],
  ['strings', stringsBuffer, [46, 53, 60]],
  ['drum', drumBuffer, [0]],
  ['harp', harpBuffer, [40, 47, 54, 61, 68, 75]],
  ['viol', violBuffer, [50, 56, 62, 68]],
  ['dulcimer', dulcimerBuffer, [52, 59, 66, 73]],
  ['tabor', taborBuffer, [0]],
];

/** Records the instruments. `rest` runs between two recordings, so the page never waits for all of them. */
export async function record(ctx: BaseAudioContext, rest: () => Promise<void>): Promise<Samples> {
  const samples: Record<Instrument, Sample[]> = { lute: [], flute: [], strings: [], drum: [], harp: [], viol: [], dulcimer: [], tabor: [] };
  for (const [name, of, pitches] of RECORDED) {
    for (const pitch of pitches) {
      samples[name].push({ pitch, buffer: of(ctx, pitch) });
      await rest();
    }
  }
  return samples;
}

