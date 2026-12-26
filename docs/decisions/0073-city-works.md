# 0073: City works: additions to a City Center

Status: **built, for the owner's review** (2026-12-13, `feature/heroes-and-trades`, not committed).

Owner's request: from the fourth age on, every area of production gets an extra improvement that shows on the City Center, such as a bakery that raises Food by 10%. They are listed in a panel when the city is clicked, are cheap, give a modest gain, and can be raised again in each later age. The City Center may grow to make room. More areas of production will follow.

## Rules

- A **city work** belongs to one City Center and one resource (`CITY_WORKS`, `packages/content/src/city-works.ts`). All values are our own.
- The first level opens with `WORKS_AGE` (Gunpowder). **Every later age opens one more level**, computed from `AGES`: a new age needs no new data here. Gunpowder is the last age today, so there is one level today. Later levels add 30% of the first gain, from half the first price up; see "Balance".
- A work raises what **its own city** makes of the resource (per mille) and, a little, the **side's commerce limit** for it. Without the second part a side at its limit would gain nothing.
- A city builds one at a time. All of them can be asked for at once: the rest wait in a queue (owner request, 2026-12-26). The price is paid on the click, as in training; stopping one or taking it off the queue refunds it all, and the next one begins. Each work is under way or queued once at most.
- A captured city brings its finished works, which count once it has assimilated. Work in progress and the queue are lost.
- The AI builds them with spare resources (1.8 times the price in stock), for the resource it holds least of first, never while saving for an age.

## Balance (revised 2026-12-18, at the owner's request)

The owner asked that the gain stay moderate, since every new age will use these again. Measured with `works-gain` (20 AI matches, seeds 1 to 20; each side's income against what it would make at that moment without its works):

| With most works built | First values | Revised |
|---|---|---|
| Income, all resources | +10.7% | +10.2% |
| Food, Timber | +9.9%, +10.7% | +7.9%, +9.0% |
| Metal | +8.4% | +13.5% |
| Knowledge, Wealth, Culture | +12.2%, +12.7%, +11.1% | +12.2%, +12.7%, +11.7% |

- **Level one was about right** in total, so it keeps its size. The price of all six fell from 780 to 600, mostly on the Foundry, Printing House and Playhouse, which took 25 to 60 minutes to pay back for an AI side. The Foundry rose from 10% to 15%.
- **The commerce limit adds up over cities.** It was 40 Food a city, so four cities raised it by a fifth for works that give a tenth. Four cities now raise it by about what their works add to output (tested).
- **Later levels were the real risk.** At half the first gain each, nine levels (twelve ages) would have come to +50% to +100% per resource. They now add 30% of the first gain, +34% to +68% after nine levels, or an estimated 3 to 4% of a side's income per age. They start at half the first price, so the smaller step is still worth taking.

A full city (`?scenario=works`) goes from 1,092 to 1,221 a minute. 60 AI matches all finished, 29.5 minutes on average.

## State and protocol

- Columns `works0`, `works1` (four bits per work), `workNow`, `workTimer`. Room for 12 works of 15 levels. Snapshot version 14.
- The queue is `workQ0`, `workQ1` (four bits per place, 16 places; snapshot version 16). `cancelCityWork` names the work. The AI still asks for one at a time, so its resources are not tied up.
- Commands `upgradeCityWork` and `cancelCityWork`. The render record grew to six integers (`ENT_WORKS`).
- The content fingerprint now also covers the upgrade tables and the city works, so a change to them refuses older saves and replays instead of loading them wrongly.

## The city on 5 × 5 tiles

The City Center grew from 3 × 3 to 5 × 5. The town keeps the middle; ten lots stand before and beside it, inside the ring of the watch defences and off the flag's corner (`packages/render/src/city-lots.ts`). Work *k* always takes lot *k*; the other lots hold gardens and yards. Four lots are free for later works.

`cityClearing` grew from 4 to 5, so every start has more open ground. In 60 AI matches sides that never reached the last age fell from 28 to 5. The AI only attacked clearly weaker sides, so wars fell from 3.0 to 1.0 per match; see "Restless" in decision 0074.

## Adding one

Append to `CITY_WORKS`, add its name and description to `en.json`, an icon to `WorkIcon`, and a model `work:<id>` to `tools/src/city-recipes.ts`. `?scenario=works` starts with a full city and none built, to see before and after; the other sides have some or all.

The Academy (content id `university`), the Library and the Culture Center were redrawn in the same pass, one look per age each (`academy-recipes.ts`, `library-recipes.ts` and `culture-recipes.ts` in `tools/src`, with shared pieces in `civic-parts.ts`). Every look needs a part with `smoke: true`: smoke is what shows that somebody works inside.
