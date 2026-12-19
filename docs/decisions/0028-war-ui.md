# 0028: Ages and war UI

Status: accepted (M3). Code is in `packages/ui/src/WarHud.tsx`, `apps/web/src/input.ts`, and the digest in `packages/sim/src/digest.ts`.

**Digest additions** (read-only, built in the Worker):
- age status with the next age's requirements and what the side has;
- research status for every tech, the current research and a usable Library;
- per side: nation, relation, age, territory and score. Scores and ages are public in the score view.
- match state: winner and reason, the territory share and hold timers, and capital hold timers;
- for a training option, the batch size; for a building, assimilation time left.

**Layout:**
- **Match panel** (top left): clock and time limit, age, current research, Tech tree (T) and Score (L; P until v0.6.0, now pause) buttons, relations with Declare war (needs a confirmation click), and victory progress.
- **Event feed** next to it.
- **Command palette** above the selection panel.
- **Tech tree and score** open as modals.
- **End screen** overlay: victory or defeat, the reason, the score table, a replay download and Play again.
- **Building panel:** the batch tag (×2), an assimilation and fallen notice, demolish (or cancel building), and a tech tree shortcut on the Library.

**Tech tree.** A grid of ages by fields.
- Each tech shows its prerequisites, its effects (from content data via `effect.*` keys), and its price, with what you cannot afford in red.
- Colours mark available, in progress and done.
- The next age's block lists each requirement as have / need, with the price and the age's effects.

**Orders:**

| Input | Order |
|---|---|
| Right click an enemy at war | attack |
| Right click a non-war enemy | a plain move (no accidental attack) |
| Shift + right click | queue a waypoint |
| Ctrl + right click | attack-move (Ctrl + Shift: queued) |
| Palette Attack-move, then left click | attack-move |
| H | stop |
| X | explore (scouts) |

**Event feed.** Derived on the main thread from digest changes: war declared on you, ages entered, research done, cities gained or lost, capital fallen. The sim emits no text.

**i18n.** Keys built at run time are checked by `tools/src/i18n-catalog.test.ts`: sim codes (exported as `TRAIN_CODES`, `RESEARCH_CODES`, `ADVANCE_CODES`), effect kinds, unit classes, stats and victory reasons.
