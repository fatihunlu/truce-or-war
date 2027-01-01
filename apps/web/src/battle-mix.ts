/**
 * Decides which of a battle's sounds are heard (decision 0075).
 *
 * A fight asks for dozens of sounds a second. Playing them all is noise, so
 * this picks a few: each kind waits a while before it is heard again, all of
 * them share a small budget, and the more there is going on the softer each
 * one is. What is left out becomes one low murmur of battle that rises and
 * falls with the fighting. Sounds sit left or right by where they happen,
 * and lose their edge as the camera rises.
 */
import type { CombatEvent, CombatSound } from '@truce-or-war/render';

export interface Voice {
  readonly sound: CombatSound;
  /** 0..1, before the volume settings. */
  readonly gain: number;
  /** -1 left .. 1 right. */
  readonly pan: number;
  /** Frequencies above this are taken off, in hertz. */
  readonly cutoff: number;
}

interface Kind {
  readonly gain: number;
  /** Heard again after at least this long, and up to half as much again. */
  readonly gapMs: number;
  /** Who goes first when the budget is short. */
  readonly weight: number;
}

export const KINDS: Readonly<Record<CombatSound, Kind>> = {
  swing: { gain: 0.2, gapMs: 420, weight: 1 },
  clash: { gain: 0.32, gapMs: 340, weight: 2 },
  arrowHit: { gain: 0.2, gapMs: 520, weight: 1 },
  bow: { gain: 0.3, gapMs: 380, weight: 2 },
  fall: { gain: 0.3, gapMs: 900, weight: 2 },
  musket: { gain: 0.42, gapMs: 320, weight: 3 },
  charge: { gain: 0.42, gapMs: 4000, weight: 4 },
  thump: { gain: 0.5, gapMs: 700, weight: 4 },
  crash: { gain: 0.5, gapMs: 900, weight: 5 },
  blast: { gain: 0.42, gapMs: 700, weight: 4 },
  cannon: { gain: 0.55, gapMs: 600, weight: 5 },
  // A Great Work's rockets and its fall (decision 0092).
  rocket: { gain: 0.16, gapMs: 700, weight: 1 },
  firework: { gain: 0.34, gapMs: 300, weight: 3 },
  collapse: { gain: 0.8, gapMs: 3000, weight: 6 },
};
/** Heard like the rest, but no sign of a fight: they stir neither the murmur nor the music. */
const PEACEFUL: ReadonlySet<CombatSound> = new Set<CombatSound>(['rocket', 'firework', 'collapse']);

/** Sounds heard per second in a long fight, and how many may come close together at its start. */
export const VOICES_PER_SECOND = 6;
export const VOICE_BURST = 3;
/** Events per second at which the murmur begins, and at which it is full. */
const MURMUR_FROM = 5;
const MURMUR_FULL = 30;
/** How fast the sense of "how much is going on" fades. */
const HEAT_MS = 1800;
/** The camera distance at which sounds are sharpest, and at which they are most muffled. */
const NEAR = 40;
const FAR = 170;

export interface Corner { readonly x: number; readonly z: number }

export class BattleMix {
  private heat = 0;
  private tokens = VOICE_BURST;
  private last = 0;
  private murmurNow = 0;
  private readonly nextAt = new Map<CombatSound, number>();

  constructor(private readonly random: () => number = Math.random) {}

  /** The murmur's loudness now, 0..1. */
  get murmur(): number {
    return this.murmurNow;
  }

  /**
   * One frame: `events` since the last, the ground corners of the view (top
   * left, top right, bottom right, bottom left) and the camera distance.
   */
  update(events: readonly CombatEvent[], corners: readonly Corner[], cameraDist: number, now: number): Voice[] {
    const dt = Math.min(1000, Math.max(0, now - this.last));
    this.last = now;
    this.tokens = Math.min(VOICE_BURST, this.tokens + (dt / 1000) * VOICES_PER_SECOND);
    this.heat *= Math.exp(-dt / HEAT_MS);
    const far = Math.min(1, Math.max(0, (cameraDist - NEAR) / (FAR - NEAR)));
    const seen = corners.length === 4 ? events.filter((e) => inView(e, corners)) : [];
    this.heat += seen.filter((e) => !PEACEFUL.has(e.sound)).length;
    const rate = this.heat / (HEAT_MS / 1000);
    const crowd = Math.min(1, Math.max(0, (rate - MURMUR_FROM) / (MURMUR_FULL - MURMUR_FROM)));
    this.murmurNow = crowd * (1 - 0.35 * far);
    if (seen.length === 0 || this.tokens < 1) return [];

    const first = new Map<CombatSound, CombatEvent>();
    for (const e of seen) if (!first.has(e.sound) && now >= (this.nextAt.get(e.sound) ?? -1e9)) first.set(e.sound, e);
    const picked = [...first.values()].sort((a, b) => KINDS[b.sound].weight - KINDS[a.sound].weight).slice(0, Math.floor(this.tokens));
    const loudness = (1 - 0.45 * crowd) * (1 - 0.5 * far);
    return picked.map((e) => {
      const k = KINDS[e.sound];
      this.tokens -= 1;
      this.nextAt.set(e.sound, now + k.gapMs * (1 + this.random() * 0.5));
      return {
        sound: e.sound,
        gain: k.gain * loudness * (0.85 + this.random() * 0.15),
        pan: across(e, corners) * 0.7,
        cutoff: 9000 - 6800 * far - 1200 * crowd,
      };
    });
  }
}

function inView(e: CombatEvent, corners: readonly Corner[]): boolean {
  const xs = corners.map((c) => c.x);
  const zs = corners.map((c) => c.z);
  return e.x >= Math.min(...xs) - 2 && e.x <= Math.max(...xs) + 2 && e.z >= Math.min(...zs) - 2 && e.z <= Math.max(...zs) + 2;
}

/** Where a point lies from the left edge (-1) to the right edge (1) of the view, along the view's own middle line. */
export function across(p: Corner, corners: readonly Corner[]): number {
  const [tl, tr, br, bl] = corners as readonly [Corner, Corner, Corner, Corner];
  const lx = (tl.x + bl.x) / 2;
  const lz = (tl.z + bl.z) / 2;
  const dx = (tr.x + br.x) / 2 - lx;
  const dz = (tr.z + br.z) / 2 - lz;
  const len = dx * dx + dz * dz;
  if (len < 1e-6) return 0;
  return Math.min(1, Math.max(-1, (((p.x - lx) * dx + (p.z - lz) * dz) / len) * 2 - 1));
}
