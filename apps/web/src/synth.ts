/**
 * The milestone sounds, made in code: a new age and a finished research.
 * Warm and full, not loud. Kept apart from the sound board so they can be
 * rendered and checked outside a browser.
 */

/** Everything here is below about 2 kHz, so it is made at a low rate (the browser resamples it), which keeps making it quick. */
export const SYNTH_RATE = 22050;

/**
 * A soft room: a few feedback delays per channel (a small Schroeder
 * reverb), mixed under the dry sound. Different delays left and right make
 * it wide.
 */
function addRoom(buf: AudioBuffer, wet: number): void {
  const rate = buf.sampleRate;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch);
    const dry = Float32Array.from(d);
    const out = new Float32Array(d.length);
    for (const [ms, g] of ch === 0 ? [[29.7, 0.78], [37.1, 0.75], [41.1, 0.73], [43.7, 0.7]] : [[31.3, 0.78], [36.1, 0.75], [40.3, 0.73], [45.1, 0.7]]) {
      const delay = Math.floor((ms! / 1000) * rate);
      const y = new Float32Array(d.length);
      let lp = 0;
      for (let i = 0; i < d.length; i++) {
        // Damped: each pass round the loop loses its top end, as in a room.
        lp += ((i >= delay ? y[i - delay]! : 0) - lp) * 0.45;
        y[i] = dry[i]! + g! * lp;
        out[i] = out[i]! + y[i]! * 0.25;
      }
    }
    for (let i = 0; i < d.length; i++) d[i] = dry[i]! + (out[i]! - dry[i]!) * wet;
  }
}

/** Scales a buffer so its loudest sample is `peak`. */
function normalise(buf: AudioBuffer, peak: number): AudioBuffer {
  let max = 0;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) for (const v of buf.getChannelData(ch)) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < d.length; i++) d[i] = (d[i]! / max) * peak;
  }
  return buf;
}

/** A soft, rounded tone: a few harmonics falling off fast, two voices a hair apart for warmth. */
function warm(f: number, t: number, cents: number): number {
  const f2 = f * 2 ** (cents / 1200);
  let s = 0;
  for (let h = 1; h <= 5; h++) s += (Math.sin(2 * Math.PI * f * h * t) + Math.sin(2 * Math.PI * f2 * h * t + h)) / (h * h);
  return s * 0.5;
}

/**
 * A new age: a low drum stroke under a warm major chord that swells and dies
 * away slowly, with a soft bell on top. About three seconds, in a small room.
 */
export function ageBuffer(ctx: AudioContext): AudioBuffer {
  const rate = SYNTH_RATE;
  const n = Math.floor(rate * 3.4);
  const buf = ctx.createBuffer(2, n, rate);
  const chord = [98, 146.83, 196, 246.94];
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    const spread = ch === 0 ? -3 : 3;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      // The drum: a low, falling thump.
      const drum = Math.sin(2 * Math.PI * 62 * t * (1 - 0.18 * Math.min(1, t * 2))) * Math.exp(-t * 4.2) * Math.min(1, t / 0.004) * 1.1;
      // The chord swells in over a quarter second and fades over the rest.
      const swell = Math.min(1, t / 0.28) ** 2 * Math.exp(-Math.max(0, t - 0.28) * 1.25);
      let c = 0;
      chord.forEach((f, k) => { c += warm(f, t, spread + k) * (k === 0 ? 0.9 : 0.6); });
      // The bell: inharmonic partials, struck a moment after the drum.
      const tb = Math.max(0, t - 0.06);
      const bell = t < 0.06 ? 0 : (Math.sin(2 * Math.PI * 392 * tb) * Math.exp(-tb * 1.6)
        + Math.sin(2 * Math.PI * 392 * 2.76 * tb) * 0.35 * Math.exp(-tb * 3.2)
        + Math.sin(2 * Math.PI * 392 * 5.4 * tb) * 0.12 * Math.exp(-tb * 6)) * Math.min(1, tb / 0.003);
      d[i] = drum + c * swell * 0.32 + bell * 0.22;
    }
  }
  addRoom(buf, 0.35);
  return normalise(buf, 0.8);
}

/** A finished research: two round wooden notes, low then a fifth up, like a marimba. */
export function researchBuffer(ctx: AudioContext): AudioBuffer {
  const rate = SYNTH_RATE;
  const n = Math.floor(rate * 1.7);
  const buf = ctx.createBuffer(2, n, rate);
  const notes: readonly [number, number][] = [[0, 196], [0.13, 293.66]];
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      let s = 0;
      for (const [at, f] of notes) {
        const tn = t - at;
        if (tn < 0) continue;
        const hit = Math.min(1, tn / 0.002);
        // A marimba bar's partials: the fundamental rings, the high ones die fast.
        s += hit * (Math.sin(2 * Math.PI * f * tn) * Math.exp(-tn * 3.2)
          + Math.sin(2 * Math.PI * f * 3.93 * tn) * 0.28 * Math.exp(-tn * 14)
          + Math.sin(2 * Math.PI * f * 0.5 * tn) * 0.35 * Math.exp(-tn * 5));
      }
      d[i] = s * (ch === 0 ? 1 : 0.94);
    }
  }
  addRoom(buf, 0.28);
  return normalise(buf, 0.62);
}
