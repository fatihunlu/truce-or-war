# 0022: Military roster, nations and soldiers per production

Status: accepted (M3). Values are in `packages/content/src/units.ts`, `nations.ts` and `economy.ts`.

**Roster.** Six original roles over four ages, each with a class:

| Unit | Class | Age | Trained at | Strong against |
|---|---|---|---|---|
| Spearman | infantry | Ancient | Barracks | cavalry (×2.2) |
| Archer | ranged | Ancient | Barracks | infantry (×1.4) |
| Light Cavalry | cavalry | Classical | Stable | ranged (×2.0), civilians |
| Swordsman | infantry | Classical | Barracks | infantry (×1.4), buildings (×1.6) |
| Heavy Cavalry | cavalry | Medieval | Stable | ranged (×1.5), infantry (×1.2) |
| Musketeer | ranged | Gunpowder | Barracks | cavalry (×1.5), buildings (×1.2) |

The counter cycle is spears beat cavalry, cavalry beats ranged, and ranged beats infantry. Multipliers are per target class (infantry, ranged, cavalry, civilian, building); a missing class means ×1.

**Upgrades.**
- Each age a side reaches adds 8% hit points and attack to its soldiers.
- Research adds per-class modifiers.
- Both are derived when used. When they change, existing units gain the increase in maximum hit points, and their speed is refreshed.

**Buildings.** New: Barracks and Stable (inside the economic radius), and Tower (anywhere on own territory). City Centre, Tower and Fort have an `attack` and shoot automatically (piece 3); Fort hit points rose to 2,500.

**Nations.** Türkiye and England, with no special powers yet. Each nation has a soldiers-per-production table, per unit and age, with values from 1 to 3:
- Türkiye has larger cavalry and archer batches early.
- England has larger infantry and ranged batches.

**Batch trade-off.** A batch of 2 costs 1.9× and takes 1.5× the time; a batch of 3 costs 2.7× and takes 1.9×. Larger batches are cheaper and faster per soldier, but they cost more up front and arrive later.
- The batch is fixed when the entry is queued. A queue value is `kind + 1 + 64 × (batch − 1)`.
- Population counts the whole batch, and cancelling refunds the batch's base price.
- Each soldier is a separate entity.

**Nation choice.** The human chooses side 0's nation (`MatchSetup.playerNation`). The other sides' nations are an integer mix of seed and side, so no RNG stream and no map changes.

The replay content fingerprint now covers buildings, economy, ages, techs, nations and combat settings as well.
