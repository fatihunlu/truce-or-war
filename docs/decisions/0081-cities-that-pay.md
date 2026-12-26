# 0081: Cities that pay

Status: **built, for the owner's review** (2026-12-20, `feature/v0.7.0`, not committed).

Owner's report: holding more cities does not seem to raise the economy, and some AI sides stay at one city and still do well.

## What was wrong

Measured with the new `cities-gain` tool, which notes every side's cities and income once a minute in AI matches:

- **The limits did not know about cities.** Commerce limits and the population limit belong to the side. Six farms of a single city make 432 Food a minute against a limit of 400, so a second city's farms added next to nothing.
- **A city brought nothing by itself**, only room for buildings that needed the same citizens.
- **The AI founded late.** At minute 10, 77% of sides had one city: the price kept going to work places first, and while it saved for an age it built nothing.
- **Some AI sides stopped building for the whole match**, for two reasons. An opening building with nowhere to stand held up everything after it. And a gap between a capital's own buildings was taken for an island, which put a Harbor into the opening of a side far from the sea.

## The rule

Every finished city beyond the side's seat brings, by itself, per minute:

| | Food | Timber | Metal | Knowledge | Wealth | Culture |
|---|---|---|---|---|---|---|
| Income | 30 | 30 | 15 | 10 | 25 | 10 |
| Commerce limit | +80 | +70 | +50 | +40 | +60 | +30 |

- The income grows by 25% of this with every age after the first: 120 in all in the Ancient Age, 207 in the Gunpowder Age. The limits rise by more than the income, so the city's own farms and camps have room too.
- The seat is the side's own capital, or without one its first city. It brings nothing by itself, so the start of a match is unchanged.
- A city taken from another side counts like one founded, once it has assimilated. Unrest and revolt lower its income as they do any output; city works raise it.
- The values are in `ECONOMY.province`.

Not chosen: a bonus in per cent on everything for each city, which grows with the leader's lead and cannot be traced to a city; and more population for each city, which would break the limit that keeps four sides near 500 units.

## What the player sees

The panel of such a city lists what it brings. The City Center's description and tooltip say so too.

## The AI

- The second city comes before more work places, and also while the side saves for an age.
- An opening building with nowhere to stand is passed over.
- The land a capital stands on is the nearest region of at least 200 tiles.
- It no longer saves for an age whose price includes something it does not earn; it builds on instead.

Each has a regression test in `packages/ai/src/ai.test.ts`.

## Before and after

AI matches on Normal, four sides, seeds from 1 (24 matches before, 40 after). Average income per minute over all resources:

| | Before | After |
|---|---|---|
| Two cities or more at minute 10 | 23% of sides | 100% |
| One city, minute 15 | 1,537 | no such side |
| Two cities, minute 15 | 1,641 | 1,927 |
| Three cities, minute 20 | 1,982 | 2,257 |
| Four cities, minute 25 | 1,872 | 2,527 |

Before, the fourth city came with less income than the third (1,952). The figures compare different sides, so they show the trend and not the exact worth of one city.

Match length (29.5 minutes on average) and the first two ages stay where they were; the last age comes half a minute sooner (16.3 instead of 16.7). Every side of the 40 matches reached it. The war benchmark takes 1.0 ms a tick on average, against a budget of 10.

Hard beats Normal in mirrored 1v1 games as before: 50 of 50 now, 49 of 50 with the code of v0.6.0.
