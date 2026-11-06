/**
 * Scripted "player input" for headless runs until the AI exists: every
 * `interval` ticks one side orders a random group of its units somewhere.
 * Uses its own PRNG, independent of world state, so the same script seed
 * always produces the same command stream for the same match.
 */
import { FX_ONE } from './math/fixed.js';
import { createPrng, nextInt } from './prng.js';
import { submitCommand } from './commands.js';
import type { ReplayRecorder } from './replay.js';
import type { World } from './world.js';

export function scriptedOrders(scriptSeed: number, sides: readonly number[][], interval = 20) {
  const r = createPrng(scriptSeed);
  return (w: World, recorder?: ReplayRecorder): void => {
    if (w.tick % interval !== 0) return;
    const p = (w.tick / interval) % sides.length;
    const own = sides[p]!;
    if (own.length === 0) return;
    const start = nextInt(r, own.length);
    const units = Array.from({ length: 1 + nextInt(r, 24) }, (_, i) => own[(start + i) % own.length]!);
    const command =
      nextInt(r, 8) === 0
        ? ({ kind: 'stop', units } as const)
        : ({ kind: 'move', units, x: nextInt(r, w.map.width * FX_ONE), y: nextInt(r, w.map.height * FX_ONE) } as const);
    const sc = submitCommand(w, p, command);
    recorder?.record(w.tick, sc);
  };
}
