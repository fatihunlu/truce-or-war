/**
 * Verifies a replay file by re-simulating it.
 * Usage: pnpm replay -- <file.json>
 * Use it on replays downloaded from the game's debug overlay to reproduce bugs.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Replay } from '@truce-or-war/protocol';
import { verifyReplay } from '@truce-or-war/sim';

const file = process.argv.slice(2).find((a) => a !== '--');
if (!file) {
  console.error('usage: pnpm replay -- <file.json>');
  process.exit(2);
}
// pnpm runs scripts inside tools/; resolve against the directory the user ran the command from.
const path = resolve(process.env.INIT_CWD ?? process.cwd(), file);
const replay = JSON.parse(readFileSync(path, 'utf8')) as Replay;
const v = verifyReplay(replay);
console.log(`replay: seed ${replay.setup.seed}, ${replay.ticks} ticks, ${replay.commands.length} commands, ${replay.checkpoints.length} checkpoints`);
if (!v.contentMatches) console.log('  warning: content data differs from the recording; a mismatch is expected');
console.log(v.ok ? `  OK: final hash ${v.finalHash}` : `  MISMATCH: first at tick ${v.firstMismatch?.tick ?? 'final'} (got ${v.finalHash}, recorded ${replay.finalHash})`);
if (!v.ok) process.exitCode = 1;
