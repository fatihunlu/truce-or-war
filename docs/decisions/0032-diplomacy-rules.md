# 0032: Diplomacy rules

Status: accepted (M5). Code is in `packages/sim/src/systems/diplomacy.ts`; values are in `packages/content/src/diplomacy.ts`.

**State.** Every pair of sides has a score from -100 to +100, a state (Neutral, War or Alliance) and a separate trade flag. All of it is per-side table data, so it is hashed and snapshotted.

**Actions** are commands, with a check function that returns a code: declare war, propose (peace, alliance, trade), respond, break alliance, cancel trade. A new action means a new check and effect.

**Offers** wait for an answer from the side they were made to, and lapse after 30 s.

**Two cooldowns, 60 s each.** One stops a side repeating offers to the same side. The other holds back war, peace and alliance steps right after a change of state, and covers both directions. They are separate so that offering trade does not stop a side declaring war.

**A side cannot declare war on its ally** without breaking the alliance first, and the state cooldown then applies. Betrayal therefore gives a warning of at least 60 s.

**Alliance effects.**
- Vision is shared with direct allies only, not passed along a chain of allies.
- Allies suffer no attrition on each other's land.
- Allied land counts as own for placement. Civil buildings still need the builder's own city's economic radius, so in practice forts, towers and new cities are what can be built there.

**Trade** pays each side 40 Wealth per minute per pact, within its commerce limit, and needs no Market.
