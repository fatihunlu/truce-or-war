# 0025: Victory conditions and score

Status: accepted (M3). Values are in `packages/content/src/victory.ts`; rules are in `packages/sim/src/systems/victory.ts`. The check runs once per second.

**Changed by decision [0088](0088-conquest.md)** (2026-12-29): the territory condition is gone, and a capital is held for 2 minutes.

All three conditions are on:

| Condition | Rule (initial values) |
|---|---|
| Capital | Hold a capital founded by another side for 90 s. The timer restarts when the city changes hands. |
| Territory | Own at least 40% of the land tiles (all but lakes) for 2 minutes without a break. |
| Score | At the 30-minute limit, the highest score wins. Ties go to the lower side index. |

Within one check the order is capitals (by slot), then territory (by side), then the time limit, so simultaneous wins resolve deterministically.

**Score** (shown in the score view):
- **economy:** 1 point per 10 resources gathered, Culture excluded;
- **culture:** 1 point per 2 Culture gathered;
- **territory:** 1 point per 10 tiles held now;
- **military:** 1 point per 5 units of price of enemy units and buildings destroyed;
- **age:** 100 points per age beyond the first.

Gathered resources and destroyed value are per-side fields in the hash. Attrition deaths credit no one.

**Match end.** The winner's `victory` field holds the reason. After that, `step()` only advances the clock (no commands, no systems), so the final state stays stable for the end screen and replays.
