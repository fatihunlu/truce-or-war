# 0089: A level between Normal and Hard

Status: **built, waiting for the owner's review** (2026-12-29, `feature/v0.8.0`, not committed). Extends the difficulty levels of the brief (section 7.10).

Owner's request: the gap between Normal and Hard is too wide; add a level.

## What was wrong

Hard beat Normal in 12 of 12 mirrored 1 v 1 matches. Its lead is its income: with Normal's income it won 6 of 12. A player who had outgrown Normal went straight to opponents who earn a quarter more.

## Decision

Four levels: **Easy, Normal, Hard, Expert**. Expert is the Hard of v0.7.0 with nothing changed, and the new Hard stands between.

| | Easy | Normal | Hard (new) | Expert |
|---|---|---|---|---|
| Decides every | 2.5 s | 1 s | 0.75 s | 0.5 s |
| Income | −20% | equal | +10% | +25% |
| Scouts | 1 | 1 | 2 | 3 |
| Siege workshops | 1 | 1 | 1 | 2 |
| Share of siege engines in the army | 10% | 16% | 18% | 20% |

All levels run the same AI code and obey the fog of war. The menu's hint says what a level gets.

## Measured

Mirrored 1 v 1 matches on Heartland: each seed is played twice, with the levels swapped. The target was 70 to 90% for each step.

| Pair | As they play (50 matches, seed 801) | At war (40 matches, seed 901) |
|---|---|---|
| Hard against Normal | 43 (86%) | 33 (83%), 22 of the 24 decided before time ran out |
| Expert against Hard | 44 (88%) | 34 (85%), 21 of the 23 decided before time ran out |

**Why two columns:** left alone, two AIs in a 1 v 1 become allies and never fight, so all 100 matches of the first column ran 35 minutes and were won on score. That compares economies only. For the second column a scratch script dropped every offer and declared war from minute 8 on.

**Four sides, free for all:** one old Hard among three Normals won 7 of 20, and so did one new Hard. Chance alone gives 5. With several sides the level of one opponent says less about who wins.

**With Great Works** (decision [0092](0092-great-works.md), 2026-12-29) most of these 1 v 1 matches end by one instead of on score, and the steps hold: Hard beat Normal in 43 of 50 and Expert beat Hard in 37 of 50 (seed 1).

Repeat the first column with `pnpm ai-matches -- --n 25 --seed 801 --mirror --levels hard,normal` (or `expert,hard`).

## Consequences

- `?difficulty=hard` and a "Hard" chosen from habit now mean the new, milder level.
- The brief's exit criterion "Hard beats Normal in at least 70%" holds for the new Hard as well.
