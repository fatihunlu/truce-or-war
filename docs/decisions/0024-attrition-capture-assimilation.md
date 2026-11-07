# 0024: Attrition, city capture and assimilation

Status: accepted (M3). Rules are in `packages/sim/src/systems/capture.ts`; values are `COMBAT` in `packages/content/src/units.ts`. The system runs once per second.

**Attrition.**
- A unit on territory owned by another side loses 0.8% of its full hit points per second, at least 1. At that rate a unit with no healing lasts about two minutes.
- It applies to every unit, civilians included, and on Neutral sides' land too ("non-allied").
- Own and unowned land are safe. Allies become exempt when alliances arrive in M5.

**Capture.**
- A finished City Centre at 0 hit points stands, fallen (decision 0023).
- Each second, the side at war with its owner that has the most military strength within 10 tiles captures it, if that strength is strictly greater than the owner's there. Strength is the sum of the soldiers' current hit points.
- Civilians and buildings do not count.
- The owner can avoid capture by repairing the City Centre above 0, or by bringing more soldiers.

**On capture:**
- the City Centre and every building of that city change hands;
- training queues are cleared (no refund) and targets reset;
- other sides' workers at those buildings lose their task;
- the City Centre restarts at 25% hit points, and territory is recomputed.

**Assimilation.** For 60 seconds, a captured city's buildings produce no resources and train nothing. Low starting stability arrives with stability in M4.

**Capitals.**
- City centres record their founder (`origOwner`).
- A side's own capital is one it founded and still holds, so a captured capital counts for the captor's capital victory (decision 0025).
- The victim has no capital until it recaptures its own.

**Also fixed:** a citizen produces only at buildings its own side owns, so a captured farm's old workers no longer feed the old owner.
