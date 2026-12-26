# 0083: Nation powers and special units

Status: **All eight nations built, for the owner's review** (England, Türkiye and Mongolia 2026-12-20; France, Germany, China, Japan and Russia 2026-12-21; `feature/v0.7.0`, not committed).

Owner's request: make nations play differently. Until now a nation was a flag, a look and a table of batch sizes. The owner approved a great power, a lesser power and a special unit for each of the eight, and that each special unit has an age of its own.

## The rules

- **Powers work from the first minute and only help.** No nation has a penalty.
- **A special unit takes the place of a common kind from its own age on.** Before that the nation trains the common unit. It costs, trains and counts the same, and keeps the kind's upgrade levels.
- **Soldiers already in the field become the special unit** the moment their side enters the age. Nobody is left with old troops, and there is no second button for the same soldier.

| Nation | Great power | Lesser power | Special unit | In place of | From |
|---|---|---|---|---|---|
| England | Markets and Harbors earn 20% more, and the limit on Wealth rises by as much | Ships cost 20% less | Longbowman | Archer | Medieval |
| Türkiye | Cities it takes settle in 60% sooner | Cavalry takes 30% less time to train | Janissary | Musketeer | Gunpowder |
| Mongolia | Razing a finished enemy building pays 60% of its price | Its units lose 50% less health on foreign land | Horse Archer | Light Cavalry | Classical |
| France | Artists make 40% more Culture | The hero's aura reaches 43% further (10 tiles, not 7) | Gendarme | Heavy Cavalry | Medieval |
| Germany | City works cost 30% less, and each level opens an age earlier | Buildings have 25% more hit points | Landsknecht | Swordsman | Gunpowder |
| China | Population limit 15% higher, its highest too | Research costs 20% less | Repeating Crossbow | Archer | Classical |
| Japan | War and enemy soldiers nearby cost its cities 60% less calm | Fishing boats bring in 30% more | Warrior Monk | Swordsman | Medieval |
| Russia | Its borders reach 25% further | Enemy units on its land lose twice the health to attrition | Strelets | Musketeer | Gunpowder |

England's trade counts Markets as well as Harbors, so it is worth as much on a land without a sea.

The cheaper research and city works count wherever a price is shown, paid or refunded (`techPriceFor`, `workPriceFor`, `workAgeFor`), so the tech tree, the city works panel and the AI see what the side really pays. Germany's earlier works open the first level in the Medieval Age.

## How it is built

- `content/unit-forms.ts`: `unitForm(nation, age, kind)` gives a unit kind as a side fields it now. The kind index never changes, so queues, upgrades, orders, saves and replays know nothing of special units. Everything that reads a unit's numbers (fighting, speed, sight, panels) reads the form.
- Powers are `{ kind, milli }` in `NATIONS`, read with `nationPower`. A new kind of power is one entry there and one place in the rules.
- The snapshot carries one bit per unit: this is its side's special unit. The renderer picks the model and the way of fighting from the nation (`render/unit-looks.ts`): a horse archer shoots, a Janissary fires and draws its blade up close.
- The AI leans toward its nation's powers (`ai/nations.ts`): it values its special unit about an age higher, England builds Harbors sooner, Türkiye and Mongolia Stables and Türkiye trains more riders, and Mongolia strikes more often with fewer soldiers and lets idle riders burn what they stand beside. France builds Culture Centers sooner, China Libraries, Japan Harbors, Russia founds cities sooner, and Germany trains more foot soldiers.

## Balance

A special unit must beat as many of the kind it replaces (a test fights them). In equal fights of twelve: the Horse Archer as first written (115 health, attack 7) lost to Light Cavalry and was raised to 145 health and attack 10, so spears no longer stop it, heavy cavalry and guns do; the Longbowman beats Archers and Swordsmen; the Janissary beats Musketeers. Of the next five, each wins the mirror match its common kind loses, and the counters still hold: the Landsknecht and the Warrior Monk lose to Heavy Cavalry, the Repeating Crossbow to riders and guns. The Landsknecht and the Warrior Monk also beat Musketeers, as the Janissary does. The Repeating Crossbow was first written with a shorter range than the Archer; that is a drawback, so it keeps the Archer's range and gets a faster shot instead.

Win rates from `pnpm ai-matches -- --n 160 --seed 1 --nations` (four sides, each nation in 80 matches; a fair share is 25%):

| Nation | No powers | Powers as first set | Final values |
|---|---|---|---|
| England | 18% | 34% | 35% |
| Türkiye | 15% | 20% | 16% |
| Mongolia | 28% | 24% | 30% |
| France, Germany, China, Japan, Russia (no powers yet) | 30, 30, 21, 24, 38% | 29, 20, 19, 26, 29% | 29, 19, 26, 16, 29% |

With all eight built (same command, 2026-12-21): England 24%, Türkiye 15%, Mongolia 23%, France 28%, Germany 33%, China 31%, Japan 20%, Russia 28%. Every nation is within about 10 points of a fair share. Türkiye stays lowest: its powers act on taking cities and on cavalry training, and AI matches rarely take cities (1.3 per match, the first at minute 26).

- 73% of these matches end on score at the time limit, and the score follows the economy. Powers of war hardly reach it, a power of trade does.
- Japan, unchanged, moved from 23% to 16% between two runs: 80 matches a nation measure to about ±7 points. Steps between the first and final values (England's trade from 40% to 20%, the AI's Markets, the Longbowman's attack) did not move England measurably.
- Open: Türkiye stays below 20%, and Germany and China are a little above 30%. A longer run and the owner's play decide the next step.

Not chosen: a separate unit kind beside the common one, which would split upgrades and leave old soldiers behind; and penalties, which the player would feel every minute.

