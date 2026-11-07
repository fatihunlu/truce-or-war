# 0017: Scripted economy run for pacing

Status: accepted (M2)

`pnpm economy -- --seed <n> --minutes <m>` (`tools/src/economy-run.ts`) plays all four sides with the same simple build order:
- keep two citizens in the capital queue;
- build farms, a woodcutter camp and a mine, then a market and a university, then a second city;
- pull up to 3 citizens off their jobs when nobody is idle, since smart citizens otherwise keep everyone busy.

It uses only player commands, plus the read-only `checkPlacement` query the UI also uses, so it exercises the same rules a player does. Every minute it records stock, capped income, population and building counts per side to `tools/out/economy-run.json`.

Purpose:
- give the owner and future tuning passes numbers alongside the hand-played feel;
- serve as the starting point for the M5 economy manager, which will move it into `packages/ai` once there is an AI architecture to host it.

First result (seed 1): population 30 by minute 5, then a plateau at the starting cap. Second city at about 5.3 minutes on every side, matching the design's "found a second city early in the Classical age".
