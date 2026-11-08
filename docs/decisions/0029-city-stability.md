# 0029: City stability

Status: accepted (M4). Code is in `packages/sim/src/systems/stability.ts`; values are in `packages/content/src/stability.ts`.

**Model.** Each city has a whole-number stability from 0 to 100. Once per second it moves one point toward a target:

| Term | Value |
|---|---|
| Base | +65 |
| Artists in the local Culture Center | +3 each (up to +15 with 5 artists), scaled by the city's output |
| Culture research | the side's total stability bonus |
| Police Station tier | +5 / +10 / +15 |
| Recent conquest | -30, fading to 0 over 3 minutes |
| Starvation | -20 while Food stock is under 10 and Food income is under 40 per minute |
| Enemy soldiers within 12 tiles | -2 each, up to -20 |
| Any unit of a side at war within 24 tiles | -5 |
| In revolt | -10 (the reinforcing loop) |

A new city starts at 70; a captured city restarts at 35.

**States.** 60+ is Calm. 30-59 is Unrest: gathering, passive income and training run at 75%. Below 30 is Revolt: they run at 40%, and culture from artists falls with them.

**Starvation has two conditions** because the game has no food upkeep. A player who spends all their Food but has farms is not starving.

**Training slows by skipping ticks.** Queues advance only on the right share of ticks, so no fractional state is needed.
