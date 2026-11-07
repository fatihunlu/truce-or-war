# 0023: Combat, orders and auto-targeting

Status: accepted (M3). Rules are in `packages/sim/src/systems/combat.ts`; settings are `COMBAT` in `packages/content/src/units.ts`.

**Who fights.** Only sides at war (decision 0020).
- An `attack` order on a non-war target is ignored.
- An `attack` order also needs the target to be in the issuer's sight.

**Orders** are stored per unit in columns, so the hash and snapshots cover them:

| Order | Behaviour |
|---|---|
| Move | Ignores enemies until it arrives. |
| Attack | Chases one target while the issuer can see it. |
| Attack-move | Moves, engages enemy units and buildings in sight, then resumes toward the destination. |
| Idle | Soldiers engage enemy units in sight. Civilians never engage on their own. |

- `move` and `attackMove` take `queue`: a busy unit appends a waypoint (up to 4) instead of replacing its orders.
- `stop`, `work` and `build` clear orders.

**Targeting.**
- An idle or attack-moving soldier searches every 8 ticks, staggered by slot, using a spatial grid of 8×8-tile cells rebuilt each tick.
- It picks the nearest enemy unit, then buildings (attack-move only); ties go to the lower slot.
- Targets acquired automatically are dropped beyond sight + 4 tiles.

**Chasing.** Within 8 tiles, a unit steers straight at its target and re-aims every 4 ticks. Farther away, it re-plans with A* every 20 ticks.

**Reach.** Units are discs of 0.4 tiles. Range is measured from the attacker's centre to the target's edge, and to a building's footprint by Chebyshev distance.

**Damage** = attack × bonus against the target class (per mille, floored). Classes are infantry, ranged, cavalry, civilian and building.
- Units die at 0 hit points, which frees their population.
- Buildings are removed at 0, except a finished City Centre, which stays at 0 and waits for capture (decision 0024).

**Shooting buildings.** City Centre, Tower and Fort shoot the nearest enemy unit within reach of their footprint. They never shoot buildings, and a fallen City Centre stops shooting.

**Repair.** Citizens repair damaged buildings through the existing `work` order.

**Measured.** `pnpm bench -- --war`: 500 units, all sides at war, attack-moving to the centre. 0.80 ms average tick, max 15.1 ms; 86 units are left after 2,400 ticks. Without war: 1.42 ms average.

**New commands:** `attackMove`, `attack`, `declareWar`. `move` gained `queue`.
