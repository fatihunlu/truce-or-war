/**
 * Writes tools/fixtures/determinism-replay.json: a recorded scripted match
 * that the browser determinism page replays in Chromium, Firefox and WebKit.
 * Regenerate deliberately when rules or content change:
 *   pnpm --filter @truce-or-war/tools determinism:fixture
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { ReplayRecorder, createMatch, scriptedOrders, step } from '@truce-or-war/sim';

export const FIXTURE_SETUP = { seed: 20261106, playerCount: 4, unitsPerSide: 125 };
export const FIXTURE_TICKS = 600;

const { world, sides } = createMatch(FIXTURE_SETUP);
const rec = new ReplayRecorder(FIXTURE_SETUP);
const orders = scriptedOrders(4242, sides, 10);
while (world.tick < FIXTURE_TICKS) {
  orders(world, rec);
  if (world.tick % 100 === 0) rec.checkpoint(world);
  step(world);
}
const replay = rec.finish(world);
const dir = new URL('../fixtures/', import.meta.url);
mkdirSync(dir, { recursive: true });
writeFileSync(new URL('determinism-replay.json', dir), `${JSON.stringify(replay)}\n`);
console.log(`fixture: ${replay.commands.length} commands, ${replay.checkpoints.length} checkpoints, final ${replay.finalHash}`);
