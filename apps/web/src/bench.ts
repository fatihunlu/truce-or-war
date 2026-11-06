import type { BackendId, BenchResult } from '@truce-or-war/ui';

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))]!;
}

function mean(values: readonly number[]): number {
  return values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;
}

const round = (v: number, d = 2): number => Math.round(v * 10 ** d) / 10 ** d;

/** Collects frame and tick timings over a fixed duration after a warm-up. */
export class BenchRecorder {
  private readonly frameMs: number[] = [];
  private readonly tickMs: number[] = [];
  private startedAt = -1;

  constructor(readonly durationS: number, private readonly warmupS: number) {}

  /** Returns seconds left, or 0 when done. */
  recordFrame(now: number, frameMs: number, firstFrameAt: number): number {
    if (this.startedAt < 0) {
      if (now - firstFrameAt < this.warmupS * 1000) return this.durationS;
      this.startedAt = now;
      return this.durationS;
    }
    this.frameMs.push(frameMs);
    return Math.max(0, this.durationS - (now - this.startedAt) / 1000);
  }

  recordTick(ms: number): void {
    if (this.startedAt >= 0) this.tickMs.push(ms);
  }

  result(backend: BackendId, entities: number, canvas: HTMLCanvasElement): BenchResult {
    const frames = [...this.frameMs].sort((a, b) => a - b);
    const ticks = [...this.tickMs].sort((a, b) => a - b);
    const worst = frames.slice(Math.floor(frames.length * 0.99));
    const avgFrame = mean(frames);
    return {
      version: 1,
      backend,
      durationS: this.durationS,
      entities,
      frames: frames.length,
      fpsAvg: round(avgFrame > 0 ? 1000 / avgFrame : 0, 1),
      fps1Low: round(worst.length > 0 ? 1000 / mean(worst) : 0, 1),
      frameMs: {
        p50: round(percentile(frames, 0.5)),
        p95: round(percentile(frames, 0.95)),
        p99: round(percentile(frames, 0.99)),
        max: round(frames[frames.length - 1] ?? 0),
      },
      tickMs: { avg: round(mean(ticks), 3), p95: round(percentile(ticks, 0.95), 3), max: round(ticks[ticks.length - 1] ?? 0, 3) },
      ticks: ticks.length,
      viewport: { width: canvas.clientWidth, height: canvas.clientHeight, pixelRatio: window.devicePixelRatio },
      userAgent: navigator.userAgent,
    };
  }
}
