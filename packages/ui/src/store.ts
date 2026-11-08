import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';

export type BackendId = 'webgpu' | 'webgl2';

export interface BenchResult {
  readonly version: 1;
  readonly backend: BackendId;
  readonly durationS: number;
  readonly entities: number;
  readonly frames: number;
  readonly fpsAvg: number;
  readonly fps1Low: number;
  readonly frameMs: { readonly p50: number; readonly p95: number; readonly p99: number; readonly max: number };
  readonly tickMs: { readonly avg: number; readonly p95: number; readonly max: number };
  readonly ticks: number;
  readonly viewport: { readonly width: number; readonly height: number; readonly pixelRatio: number };
  readonly userAgent: string;
}

export type BenchState =
  | { readonly status: 'off' }
  | { readonly status: 'running'; readonly secondsLeft: number }
  | { readonly status: 'done'; readonly result: BenchResult };

export interface DebugState {
  readonly backend: BackendId | null;
  readonly fps: number;
  readonly frameMs: number;
  readonly tickMs: number;
  readonly tick: number;
  readonly entities: number;
  readonly bench: BenchState;
  readonly error: string | null;
}

export const debugStore = createStore<DebugState>(() => ({
  backend: null,
  fps: 0,
  frameMs: 0,
  tickMs: 0,
  tick: 0,
  entities: 0,
  bench: { status: 'off' },
  error: null,
}));

export function useDebug<T>(selector: (s: DebugState) => T): T {
  return useStore(debugStore, selector);
}

/** Actions the app wires into debug controls. */
export interface DebugActions {
  downloadReplay?: () => void;
  /** Temporary testing aid; set only under the dev server. */
  grantResources?: () => void;
}

export const debugActions: DebugActions = {};
