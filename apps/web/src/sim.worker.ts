/**
 * Simulation Worker: ticks the sim at a fixed 20 Hz and posts transferable
 * position snapshots. Wall-clock timing lives here, never in sim.
 */
import { SNAPSHOT_STRIDE, TICK_MS, type MainToWorker, type WorkerToMain } from '@truce-or-war/protocol';
import { createBenchWorld, stepBenchWorld, writePositions, type BenchWorld } from '@truce-or-war/sim';

interface WorkerScope {
  postMessage(message: WorkerToMain, transfer?: Transferable[]): void;
  onmessage: ((e: MessageEvent<MainToWorker>) => void) | null;
}
const scope = self as unknown as WorkerScope;

const MAX_CATCH_UP_STEPS = 4;
const MAP = { width: 256, height: 256 };

let world: BenchWorld | null = null;
let paused = false;
let nextTickAt = 0;
const pool: Int32Array[] = [];

function takeBuffer(size: number): Int32Array {
  const b = pool.pop();
  return b && b.length === size ? b : new Int32Array(size);
}

function loop(): void {
  const w = world;
  if (!w) return;
  const now = performance.now();
  if (paused) {
    nextTickAt = now + TICK_MS;
  } else {
    let steps = 0;
    while (now >= nextTickAt && steps < MAX_CATCH_UP_STEPS) {
      const t0 = performance.now();
      stepBenchWorld(w);
      const tickMs = performance.now() - t0;
      const positions = takeBuffer(w.count * SNAPSHOT_STRIDE);
      writePositions(w, positions);
      scope.postMessage({ type: 'snapshot', tick: w.tick, tickMs, positions }, [positions.buffer]);
      nextTickAt += TICK_MS;
      steps++;
    }
    // Drop backlog after a long stall (tab in background) instead of fast-forwarding.
    if (now - nextTickAt > 250) nextTickAt = now + TICK_MS;
  }
  setTimeout(loop, Math.max(0, nextTickAt - performance.now()));
}

scope.onmessage = (e) => {
  const msg = e.data;
  switch (msg.type) {
    case 'start': {
      world = createBenchWorld(msg.seed, msg.count, MAP);
      const positions = new Int32Array(world.count * SNAPSHOT_STRIDE);
      writePositions(world, positions);
      const kinds = world.kinds.slice();
      const teams = world.teams.slice();
      scope.postMessage({ type: 'init', map: MAP, count: world.count, kinds, teams }, [kinds.buffer, teams.buffer]);
      scope.postMessage({ type: 'snapshot', tick: 0, tickMs: 0, positions }, [positions.buffer]);
      nextTickAt = performance.now() + TICK_MS;
      loop();
      break;
    }
    case 'returnBuffer':
      pool.push(msg.positions);
      break;
    case 'pause':
      paused = msg.paused;
      break;
  }
};
