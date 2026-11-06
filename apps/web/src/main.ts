/**
 * App composition: starts the sim Worker, the renderer and the UI overlay.
 *
 * URL flags:
 *   ?webgl2        force the WebGL2 backend
 *   ?bench[=60]    run a benchmark for N seconds (default 60) and produce JSON
 *   ?count=500     entity count
 *   ?seed=1        simulation seed
 */
import { TICK_MS, type MainToWorker, type WorkerToMain, type InitMessage } from '@truce-or-war/protocol';
import { createGameView } from '@truce-or-war/render';
import { debugStore, mountUi, type BenchResult } from '@truce-or-war/ui';
import { BenchRecorder } from './bench.js';
import './main.css';

declare global {
  interface Window {
    /** Set when a benchmark run finishes; read by automation. */
    __towBench?: BenchResult;
  }
}

const params = new URLSearchParams(location.search);
const flags = {
  forceWebGL: params.has('webgl2'),
  benchS: params.has('bench') ? Number(params.get('bench')) || 60 : 0,
  count: Math.min(5000, Math.max(1, Number(params.get('count')) || 500)),
  seed: Number(params.get('seed')) || 1,
};

const STATS_INTERVAL_MS = 250;
const BENCH_WARMUP_S = 3;

async function start(): Promise<void> {
  const canvas = document.getElementById('scene') as HTMLCanvasElement;
  mountUi(document.getElementById('ui')!);

  const worker = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });
  const send = (msg: MainToWorker, transfer: Transferable[] = []): void => worker.postMessage(msg, transfer);

  let init: InitMessage | null = null;
  let prev: Int32Array | null = null;
  let cur: Int32Array | null = null;
  let curAt = 0;
  let tick = 0;
  let tickMsSum = 0;
  let tickCount = 0;
  const bench = flags.benchS > 0 ? new BenchRecorder(flags.benchS, BENCH_WARMUP_S) : null;

  const ready = new Promise<void>((resolve) => {
    worker.onmessage = (e: MessageEvent<WorkerToMain>) => {
      const msg = e.data;
      if (msg.type === 'init') {
        init = msg;
        return;
      }
      if (prev && prev !== cur) send({ type: 'returnBuffer', positions: prev }, [prev.buffer]);
      prev = cur ?? msg.positions;
      cur = msg.positions;
      curAt = performance.now();
      tick = msg.tick;
      if (msg.tick > 0) {
        tickMsSum += msg.tickMs;
        tickCount++;
        bench?.recordTick(msg.tickMs);
      }
      resolve();
    };
  });
  worker.onerror = (e) => debugStore.setState({ error: e.message });
  send({ type: 'start', seed: flags.seed, count: flags.count });
  await ready;

  const view = await createGameView(canvas, init!, { forceWebGL: flags.forceWebGL, terrainSeed: flags.seed, overview: flags.benchS > 0 });
  debugStore.setState({ backend: view.backend, entities: init!.count });
  window.addEventListener('resize', () => view.resize());
  document.addEventListener('visibilitychange', () => send({ type: 'pause', paused: document.hidden }));

  let last = performance.now();
  const firstFrameAt = last;
  let statsAt = last;
  let statFrames = 0;
  let statFrameMs = 0;
  let benchDone = false;

  const frame = (now: number): void => {
    const dt = now - last;
    last = now;
    const alpha = Math.min(1, (now - curAt) / TICK_MS);
    view.frame(dt / 1000, prev!, cur!, alpha);

    statFrames++;
    statFrameMs += dt;
    let secondsLeft = -1;
    if (bench && !benchDone) {
      secondsLeft = bench.recordFrame(now, dt, firstFrameAt);
      if (secondsLeft === 0) {
        benchDone = true;
        const result = bench.result(view.backend, init!.count, canvas);
        window.__towBench = result;
        console.info('[bench]', JSON.stringify(result));
        debugStore.setState({ bench: { status: 'done', result } });
      }
    }
    if (now - statsAt >= STATS_INTERVAL_MS) {
      debugStore.setState({
        fps: (statFrames * 1000) / (now - statsAt),
        frameMs: statFrameMs / statFrames,
        tickMs: tickCount > 0 ? tickMsSum / tickCount : 0,
        tick,
        ...(secondsLeft > 0 ? { bench: { status: 'running', secondsLeft: Math.ceil(secondsLeft) } as const } : {}),
      });
      statsAt = now;
      statFrames = 0;
      statFrameMs = 0;
      tickMsSum = 0;
      tickCount = 0;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

start().catch((err: unknown) => {
  console.error(err);
  debugStore.setState({ error: err instanceof Error ? err.message : String(err) });
});
