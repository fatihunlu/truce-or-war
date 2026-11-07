# 0021: Research and ages

Status: accepted (M3). Values are in `packages/content/src/research.ts`; rules are in `packages/sim/src/systems/research.ts`.

**Tree.** Four ages and five fields (Military, Civic, Commerce, Science, Culture) with 23 techs, 4–5 per field. Each tech has:
- an age from which it can be researched;
- prerequisites (all required), which must be listed before it, so the graph cannot have cycles;
- a price, a time and typed effects.

Validation also checks that every age can be reached with the techs of earlier ages.

**Effects** are a typed union: `popCap`, `cityLimit`, `borderRange`, `farmsPerCity`, `commerce`, `commerceAll`, `gatherRate`, `unitStat`, `buildingHp` and `stability`.
- Limits and bonuses are stored in per-side fields, applied once, and covered by the hash.
- `unitStat` is derived from completed techs when it is used (`unitStatBonus`), so no extra state is needed.
- `buildingHp` raises current hit points by the increase, so full buildings stay full.
- `gatherRate` scales worker output, not passive income.
- `stability` is stored now and used from M4.

**Research.**
- One tech at a time per side, at a finished Library the side owns (one Library per city).
- The price is paid at the start, and cancelling refunds it.
- If the Library is lost, the research is cancelled and refunded.

**Age advancement** is a side-level timer that needs no building. Entering an age needs:
- a number of completed techs;
- spread over at least a number of fields;
- with a number of them from the age just before;
- and the age's price.

| Into | Techs | Fields | From previous age | Price | Time |
|---|---|---|---|---|---|
| Classical | 2 | 2 | 2 | Food 400, Timber 250 | 30 s |
| Medieval | 5 | 3 | 1 | Food 800, Timber 400, Metal 200, Wealth 200, Knowledge 150 | 45 s |
| Gunpowder | 9 | 4 | 2 | Food 1200, Metal 500, Wealth 500, Knowledge 400 | 60 s |

Each age adds population cap +10 and raises all commerce limits (+50, +75, +100). The tree and the ages together reach the 125 population cap. Ancient techs cost no Knowledge, because the University usually comes around minute 4.

Ages are data, so growing to 12 ages is a data change.

**Tech text.** Descriptions are short flavor text without numbers. The tech tree shows each effect from the data, so text never drifts from the values.

**New commands:** `research`, `cancelResearch`, `advanceAge`, `cancelAdvance`. Snapshot version 2.
