# 0093: City-states

Status: **built** on 2026-12-30 and 31, waiting for the owner's review (plan approved by the owner on 2026-12-30, all phases in one go, not committed). Part of v0.8.0.

Owner's request: city-states on the map, really historical, neutral, that can be fought and taken; how many is chosen when the match is set up, up to a maximum that depends on the land; placed by the game at about equal distances from the players. The fun is in the chance of a ready, grown city.

## Settled with the owner (2026-12-30)

- Part of **v0.8.0**, with a before and after in the release note.
- **Two ways to gain from one: war, or friendship.**
- **The number is chosen per player:** none, 1 or 2, with the total shown beside it. **1 is the default.** The guided first match has none.
- **The first stands near each player, the second between two neighbours.**
- **They never attack anyone,** and are strong enough not to be taken at once.
- **Eight cities:** Carthage, Palmyra, Venice, Ragusa, Samarkand, Malacca, Kilwa, Kano. The owner took Tikal, Tlaxcala, Athens and Sparta off the proposed list. Eight is exactly the most a match can hold (4 players, 2 each).
- **Left for later:** the choice between ruling a taken city and having it pay tribute, and Sapphire Isles, which needs small islands made for them.

## Why

- **The middle of a match is quiet.** In matches between computer players the first war comes at minute 22 to 25 (median) and the first city falls at minute 27 to 28.
- **A ready city is worth having, not decisive.** One more city brings about 180 to 255 resources a minute, 10 to 12% of a side's income, before its buildings are counted.
- **The engine is close.** The rebels are already a side without a player, and a city already changes hands with its buildings and city works.

## Where they stand

Measured on 24 maps for each land and number of sides: a share of maps with room, for 2 / 3 / 4 sides, in one try.

| Land | One near each player | Second between neighbours | Second near each player | Most per player |
|---|---|---|---|---|
| Heartland | 100 / 100 / 96% | 88 / 75 / 58% | 92 / 100 / 92% | 2 |
| Silver Sea | 100 / 96 / 96% | 79 / 63 / 54% | 96 / 88 / 92% | 2 |
| Iron Ridges | 100 / 96 / 96% | next to none | 88 / 88 / 75% | 2 |
| Sundered Realms | 100 / 100 / 100% | none | 96 / 88 / 96% | 2 |
| Wildwood | 96 / 96 / 79% | not used | 46 / 58 / 38% | 1 |
| Sapphire Isles | 29 / 13 / 4% | not used | 4 / 0 / 0% | 0 for now |

- **On Iron Ridges and Sundered Realms the second also stands on each player's own side,** further out than the first. Mountains or the sea lie between the players there, so no place is as near to one neighbour as to the other.
- **Near each player:** the walk from its own capital differs by at most 12% from the common distance (about 44 to 56 tiles), and every other player has at least 15% further to go.
- **Between neighbours:** the two walks differ by at most 10% (1% in the median).
- **The columns for a place between neighbours count ground the generator would clear** of trees and hills. The generator tries again when a map has no room: with eight tries the worst case above, Silver Sea with 4 sides, fails in about 0.2% of matches. Then the second stands near each player instead.
- **With city-states off, the map for a seed is the one it is today.**

## How strong they are

What a side has, in matches between computer players (soldiers, median; 32 sides on Normal, 24 on Expert):

| Minute | 8 | 10 | 12 | 14 | 16 | 18 | 20 |
|---|---|---|---|---|---|---|---|
| Normal | 0 | 2 | 12 | 15 | 20 | 36 | 48 |
| Expert | 3 | 3 | 12 | 19 | 34 | 50 | 50 |

What it takes to storm a city, tried in small battles (4 maps each, no bought levels, no hero, attackers sent straight in):

| Age | Garrison and towers | Holds against | Falls to |
|---|---|---|---|
| Classical | 16 and 2 | 12 soldiers and 1 Ram | 12 soldiers and 2 Rams, half of them lost |
| Medieval | 24 and 4 | 16 soldiers and 2 Rams | 26 soldiers and 2 Rams, 58% lost |
| Gunpowder | 32 and 4 | 20 soldiers and 3 Rams | 30 soldiers and 3 Rams, half of them lost |

- **Rams decide it.** Without one, 20 soldiers of the Classical Age could not break 10 defenders and 2 towers; with two, a weakly held city fell in under a minute.
- **Values to start from:** 10, 16, 24, 32 and 38 soldiers with 1, 2, 4, 4 and 5 towers, by age. City-states change age with the clock, at the minutes at which players do on average. That puts the first capture at about minutes 14 to 17.

## Rules

- **Each is a side of its own,** neutral to all. War with one is not war with the others. It has no fog, no score and no victory, and is not a capital: taking it starts no countdown.
- **It lives:** it changes age, adds a building now and then, replaces lost guards and repairs its towers. It does not found cities or leave its land.
- **War is declared in its panel,** never by a stray click. Its soldiers fight anyone at war with it who comes near, and come out against engines that shoot from afar, but do not follow far. After 3 minutes without a fight it is neutral again.
- **Armies may cross its land** without attrition.
- **Taken like any city:** soldiers near it stronger than its own, once its centre is down. Then the present rules hold: a quarter of its strength, 60 seconds to settle, low stability. If several besiege it, the strongest there takes it.
- **A taken city-state does not count toward the city limit;** otherwise the prize would keep a side from founding its next city.
- **Friendship:** gifts of Wealth raise a side's standing with it; a friend has a third of the city's power, without its income. Several sides can be friends of the same city. Friendship ends when the friend declares war on it or someone takes it; the new owner has the whole power.
- **Every side is told** when one is besieged and when it falls.

## The eight, and their powers

One power each, no two alike, because players of another game complained that its independent peoples were all the same. The values are under "As built".

| City | Why a city-state | Power | Its landmark |
|---|---|---|---|
| Carthage | Phoenician colony, later a republic that fought with hired soldiers | Mercenaries: soldiers join its owner now and then | The round war harbour |
| Palmyra | Caravan city, ruled by its own council | Caravans: Wealth | The great colonnade |
| Venice | Maritime republic, 697 to 1797 | The Arsenal: cheaper ships and siege engines | The Doge's Palace |
| Ragusa | Maritime republic, 1358 to 1808; first quarantine order, 1377 | Quarantine: soldiers heal slowly on their own land, out of battle | City walls with a round tower |
| Samarkand | Greatest of the Sogdian city-states, until about 712 | Learning: Knowledge | The round observatory |
| Malacca | Port sultanate on the strait, until 1511 | Free port: higher commerce limits | The sultan's timber palace |
| Kilwa | Swahili trading city; gold trade; until 1505 | Gold trade: Metal | The palace above the sea |
| Kano | Hausa city-state behind great walls, until the early 1800s | Walls: stronger buildings | A gate in earthen walls |

- **The landmark is the look of its City Center,** so it needs no rule of its own, stays when the city changes hands and costs one model per city.
- No landmark is a house of worship (decisions 0084, 0092). Palmyra's temple and arch, destroyed in our time, are left out on purpose.
- **Checked when drawing:** see "The looks" below.
- Real names of cities are history; no bonus, value or text comes from another game.

## The computer players

Without this only people would gain. An AI side weighs each city-state it has seen: the walk, the garrison against its own army and Rams, danger at home, and Wealth for gifts. Weaker levels start later. A side does not storm one while its capital is threatened. In another game, players complained that computer players took such cities early on; the garrison and a start time per level guard against that.

## Phases

| Phase | Content | Done when |
|---|---|---|
| 1. The choice and the places | None / 1 / 2 on the menu with the total and the land's maximum; match setup, URL, saves, replays, Play again; room for 8 more sides; the generator places them | Equal places on every land, shown by `map-stats`; with city-states off, maps are as before |
| 2. The living city | Garrison, towers, growth, defence, war and calm, capture, city limit, notices; name over the city, minimap, colours; `?scenario=citystates`; one stand-in look | A test for every rule; a match can be played with them |
| 3. Friendship and powers | The city's panel with gifts and war; friends; the eight powers | Each power tested and explained in the panel |
| 4. The computer players | Storm, befriend and hold them | AI sides take some and befriend others, not before their time |
| 5. Looks: Carthage, Palmyra, Venice, Ragusa | Four landmarks and their pictures | Each told apart from above |
| 6. Looks: Samarkand, Malacca, Kilwa, Kano | Four landmarks and their pictures, a dress for the guards | The same; no stand-in is left |
| 7. Balance and finish | AI matches with none, 1 and 2 per player, on every level; nations; speed; texts in both languages, README, the v0.8.0 release note with before, after and pictures | Goals below met, all checks pass |

## Goals for phase 7

- The first capture at minute 14 to 18 in the median, and none before minute 10.
- At least a third of the city-states still free at the end.
- The side that takes the first one wins at most 40% of matches with four sides (fair share 25%).
- No nation further from its fair share than it is without them.
- 95% of ticks under the budget of 10 ms.

## Risks

- **Speed.** Eight cities with 32 guards each are 256 more soldiers. If that is too much, half as many guards with twice the strength do the same work.
- **Nation balance.** An early target helps nations that are strong early. China already wins 41% and Japan 13% (decision 0092); powers of nations stay as they are until the owner decides.
- **Saves and replays** made earlier in this version stop loading, as with other changes of state.

## As built (2026-12-30)

### Where the code is

- **Data:** `packages/content/src/city-states.ts`: the eight cities with colour, flag, faith and power, everything about guards, towers, growth, gifts and friendship, and where they may stand.
- **Rules:** `packages/sim/src/systems/city-states.ts` (life, war and calm, capture, gifts), `systems/state-powers.ts` (the powers), `map/city-state-sites.ts` (the places). Each is a side after the players and the rebels, so relations, ownership and war needed no second kind of rule.
- **Computer players:** `packages/ai/src/city-states.ts`.
- **On the screen:** `CityStates.tsx`: the choice on the menu, the strip in the diplomacy window and each city's own window. The names over the cities are in `city-labels.ts`.
- **Looks:** `tools/src/city-states-west.ts`, `city-states-east.ts`, `city-state-parts.ts`, and `state-guard-recipes.ts` for the guards.

### Values that changed from the plan, or that it left open

| | Value |
|---|---|
| Guards by age | 10, 16, 24, 32, 38 |
| Towers by age | 1, 2, 4, 4, 5 |
| Ages begin for them at minute | 0, 6, 10.5, 16, 23 |
| A lost guard comes back after | 15 seconds of calm |
| A gift | 80, 110, 140, 170, 200 Wealth by age; standing +20; one every 10 seconds |
| A friend from | 50 (one point fades every 20 seconds, so 60 would have asked for a fourth gift) |
| A friend's share | a third |

| City | Whole power | A friend's |
|---|---|---|
| Carthage | a soldier every 75 seconds | every 225 seconds |
| Palmyra | +90 Wealth per minute | +30 |
| Venice | ships and siege engines 30% cheaper | 10% |
| Ragusa | soldiers at home, out of battle, heal 1% each second | 0.3% |
| Samarkand | +60 Knowledge per minute | +20 |
| Malacca | commerce limits 80 higher | 26 |
| Kilwa | +70 Metal per minute | +23 |
| Kano | buildings 30% stronger | 10% |

### Places, measured

40 maps for each number of sides (24 on Sundered Realms, and on Iron Ridges with 4 sides):

| Land | As many as asked for | Longest walk to the first against the shortest: median, worst | Tries for a map, two each, 4 sides |
|---|---|---|---|
| Heartland | 100% | 3 to 7%, 14% | 2.0 |
| Wildwood (one each) | 100% | 6 to 9%, 25% | 1.1 |
| Silver Sea | 100% | 3 to 6%, 21% | 3.4 |
| Iron Ridges | 100% | 5 to 6%, 16% | 1.1 |
| Sundered Realms | 100% | 3 to 7%, 12% | 2.0 |

- **No map had to move the second ones** from between two neighbours to beside each player.
- **Drawing a map takes at most about 1.5 seconds** here (Heartland, 4 sides, two each), with other work running beside it.

### Matches between computer players, measured

4 sides, 2026-12-31. A fair share of the wins is 25%.

| | Normal, none | Normal, 1 each | Normal, 2 each | Hard, 1 each | Expert, 1 each |
|---|---|---|---|---|---|
| Matches | 160 | 160 | 32 | 32 | 32 |
| First one taken, median (earliest) | | 18.6 (15.6) | 18.8 (16.1) | 16.6 (14.6) | 15.9 (13.9) |
| Still free at the end | | 34% | 41% | 24% | 23% |
| The first taker wins | | 31% | 23% | 23% | 13% |
| Won by a capital / Culture / score | 47 / 26 / 27% | 46 / 18 / 36% | 41 / 16 / 44% | 41 / 28 / 31% | 41 / 38 / 22% |
| Sides that reach the last age | 95% | 90% | 90% | 92% | 98% |

On Easy (16 matches, before the last changes) no side ever took one.

| Nation, share of its 80 matches won on Normal | None | 1 each |
|---|---|---|
| England | 19% | 24% |
| Türkiye | 15% | 25% |
| France | 20% | 21% |
| Germany | 31% | 36% |
| Mongolia | 24% | 30% |
| China | 41% | 25% |
| Japan | 21% | 13% |
| Russia | 29% | 26% |

| Goal | Result |
|---|---|
| First capture at minute 14 to 18, none before 10 | Met on Hard and Expert; half a minute late on Normal. None before 13.9 |
| At least a third still free at the end | Met on Normal; about a quarter on Hard and Expert |
| The first taker wins at most 40% | Met: 13 to 31% |
| No nation further from its fair share than without them | Met: the furthest is 12 points away, against 16 without |
| 95% of ticks under 10 ms | Met: 3.9 ms on Normal with 1 each, 6.2 ms on Expert with 2 each. The rare long ticks are as they were without city-states |

- **With 80 matches a nation, a share is uncertain by about 5 points either way.** No single difference in the table is certain: in the 160 matches before the last changes China won 35% with city-states. Japan stayed at 13 to 16% in both.
- **Culture wins less often on Normal than decision 0092 asks for** (18% against 20 to 35%). It was 13% before the changes to the computer players below. What is left is the price of a storm: soldiers and Rams that would have paid for the last age.

### The looks

- **One look per city, in every age and under every owner.** A landmark that changed with the age would no longer be that landmark.
- **Each city flies a flag of its own** while it is free: our own design in its colours, not a historic one.
- **A temple of its people's faith:** western for Venice and Ragusa, Islam for Samarkand, Malacca, Kilwa and Kano. Carthage and Palmyra build none: their faiths are not in the game, and a church there would be wrong.
- **The guards wear their city's dress:** spearman, archer and swordsman, in every age they serve in.
- **Sources:**
  - Malacca: the palace of Mansur Shah as its museum rebuilt it: [Melaka Sultanate Palace Museum](https://www.wikipedia.org/wiki/Melaka_Sultanate_Palace_Museum), [study of the palace](https://www.ukm.my/jkukm/wp-content/uploads/2023/si6-1/41.pdf).
  - Kilwa: the palace of Husuni Kubwa above the sea: [Archaeology Magazine](https://archaeology.org/exclusives/articles/1568-husuni-kubwa-kilwa-kiswani-al-hasan-ibn-sulaiman), [Archnet](https://archnet.org/sites/3780), [World History Encyclopedia](https://www.worldhistory.org/Kilwa/).
  - Kano: walls and gates of earth: [Ancient Kano City Walls](https://en.wikipedia.org/wiki/Ancient_Kano_City_Walls), [city walls and gates in northern Nigeria](https://www.ebsco.com/articles/language-and-linguistics/bb3fe1c4-9a69-5ee3-9427-15294b0b3cf5/the-architecture-of-city-walls-and-gates-in-northern-nigeria).
- **Not from a source:** the pinnacles on Kano's roofs, its dye pits, and what the guards wear in the last age, when several of these cities had long lost their freedom. Samarkand's observatory is from the 1420s; its text in the game says "in a later age".

### Found and fixed on the way

- **Every city-state flew England's flag** and had a western church, because the renderer knew only the players' nations.
- **The window about a city ran off the bottom of a 768 or 720 pixel screen** once it had its picture. It is smaller there now, and the buttons stay in view when the rest scrolls. A browser test holds it to that.
- **Three gifts left a side at 59 of the 60 it needed.** A friend begins at 50 now, and a test asks for three gifts, sent slowly.
- **Killing guards earned points for the score,** and guards come back every 15 seconds: points without end. The losses of a city-state earn nothing now.
- **Those points also made computer players fight too soon.** A side that had just stormed a city thought itself the strongest and began a war with another player while half of its army was gone. Now a war of its own choosing also waits until its war with a city-state is over and the city it took has settled.
- **A computer player stopped saving for the next age** for as long as a city it had taken was uneasy, about three minutes each time. It goes on saving now, unless the city revolts.
- **Eleven tests of the computer players** had the width of the relation table written in by hand; they take it from the game now.
