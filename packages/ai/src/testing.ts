/** Matches for the AI's tests. They are the slow part of the unit tests, so they end as soon as what a test waits for has happened (decision 0087). */
import { createMatch, matchWinner, step, submitCommand, type World } from '@truce-or-war/sim';
import { AiPlayer, DEFAULT_AI } from './ai.js';
import type { AiOptions } from './context.js';

/** Ticks a minute. */
export const MIN = 20 * 60;
const SECOND = 20;

/** Lets the AIs play until `done` holds (looked at once a second), someone has won, or `minutes` have passed. Returns their commands as "tick:side:kind". */
export function playUntil(w: World, ais: readonly AiPlayer[], minutes: number, done: (log: readonly string[]) => boolean = () => false): string[] {
  const log: string[] = [];
  while (w.tick < minutes * MIN && matchWinner(w) < 0 && !(w.tick % SECOND === 0 && done(log))) {
    for (const ai of ais) {
      for (const cmd of ai.think(w)) {
        submitCommand(w, ai.player, cmd);
        log.push(`${w.tick}:${ai.player}:${cmd.kind}`);
      }
    }
    step(w);
  }
  return log;
}

/** Four sides, the player's idle and three AIs, played like that. */
export function run(seed: number, minutes: number, options: Partial<AiOptions> = {}, done?: (w: World, log: readonly string[]) => boolean): { w: World; log: string[] } {
  const { world: w } = createMatch({ seed, playerCount: 4, unitsPerSide: 0 });
  const ais = [1, 2, 3].map((p) => new AiPlayer(p, { ...DEFAULT_AI, ...options }));
  return { w, log: playUntil(w, ais, minutes, done && ((log) => done(w, log))) };
}
