/**
 * Sound effects through Web Audio. Browsers allow sound only after a user
 * gesture, so loading starts on the first click. A sound that cannot load or
 * play is skipped: the game never depends on audio.
 */
import { gameStore, type SoundId } from '@truce-or-war/ui';

const SOUNDS: readonly SoundId[] = ['click', 'order', 'build', 'hit1', 'hit2', 'hit3', 'notice', 'age', 'war', 'alarm', 'research', 'victory', 'defeat'];
/** The same sound does not restart within this many milliseconds. */
const MIN_GAP_MS = 70;

export class SoundBoard {
  private ctx: AudioContext | null = null;
  private readonly buffers = new Map<SoundId, AudioBuffer>();
  private readonly lastAt = new Map<SoundId, number>();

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
    for (const id of SOUNDS) {
      fetch(`${this.base}audio/${id}.ogg`)
        .then((r) => r.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => this.buffers.set(id, buffer))
        .catch(() => undefined); // Some browsers cannot decode Ogg; those stay silent.
    }
  }

  /** Plays a sound at `gain` (0..1) times the volume setting. */
  play(id: SoundId, gain = 1): void {
    const { ctx } = this;
    const buffer = this.buffers.get(id);
    const volume = gameStore.getState().settings.volume / 100;
    if (!ctx || !buffer || volume <= 0 || ctx.state !== 'running') return;
    const now = performance.now();
    if (now - (this.lastAt.get(id) ?? -1e9) < MIN_GAP_MS) return;
    this.lastAt.set(id, now);
    const source = ctx.createBufferSource();
    const amp = ctx.createGain();
    amp.gain.value = volume * gain;
    source.buffer = buffer;
    source.connect(amp).connect(ctx.destination);
    source.start();
  }
}
