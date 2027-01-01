# 0050: Soldiers are upgraded with resources, one level per age

Date: 2026-11-29. Status: proposed, waiting for the owner.

## Context

Soldiers grew stronger by themselves: each age gave every side's units 8% more hit points and attack, for free. The owner asked that every military unit can take one upgrade per age, bought with resources, shown under its training button with the gains spelled out ("HP +100, Attack +3, Def +3"). The owner chose that the paid levels replace the free bonus, and that a level takes time.

## Decision

- **Levels per unit kind** (`UNIT_UPGRADES`, `packages/content/src/upgrades.ts`): one per age from the age the unit is first trained in, so a Spearman has four, a Musketeer one. Level n needs the unit's age plus n - 1. Each level adds about 15% of the kind's base hit points, 12% of its attack (at least 1) and 1 armor; the price is a few units' worth plus Wealth, and later levels take longer. The values are derived from each kind's own stats, so a new unit kind gets levels without new tables.
- **Armor** is new: it is taken off every hit a unit receives, and a hit always does at least 1. Units have no armor until upgraded, so nothing changes for a side that buys no levels.
- **Worked out over time at a building that trains the unit** (`upgradeUnit`, `cancelUnitUpgrade`; side state `unitLevel`, `unitUpTimer`, `unitUpAt`; snapshot version 10). Training goes on meanwhile. A finished level raises every unit of the kind, those in the field included, keeping full units full. Cancelling refunds the price; so does losing the building.
- **The free age bonus is gone** (`COMBAT.ageUpgradeMilli` removed). Research bonuses still apply on top.
- **On screen:** under each training tile a chip shows the level ("Lv 1/4"), gold when the next one can start, filling while it is worked out; clicking it starts or cancels. Its tooltip gives the totals now, the next level's gains as tags (HP +20, Attack +1, Def +1), price, time and the age it needs. Units show their level in their look (size and crest), instead of the owner's age.
- **The AI** buys a level for the kind it fields most when it holds the price well over, never while saving for an age.

## Effect

40 AI matches on seed 1 (with decision 0051): Age 2 at minute 10.1 by 95% of sides, Age 3 at 19.8 by 78%, wins 29 by score and 11 by capital: close to before. The AI takes a few levels per match. Golden hash and determinism fixture regenerated.

## Later

Decision 0086 gives soldiers a small free gain with each age again (a new form, about 5%), at the owner's request. The levels remain most of a soldier's strength.
