# 0086: The fifth age

Status: **built, waiting for the owner's review** (2026-12-27 to 2026-12-28, `feature/v0.8.0`, not committed). The owner settled the direction on 2026-12-27, saw phases 1 and 2 through and then asked for all remaining phases in one go; the review of the looks comes at the end.

Owner's request: start on the fifth age. Nearly everything changes with it: buildings, nations, soldiers, citizens. Analyse it, plan it in phases, and look at whether a new building and a new unit belong in it.

## Settled with the owner (2026-12-27)

- **The age:** Age of Discovery (Turkish: *Keşif Çağı*). Its looks are set about 1650 to 1750, so that it differs from the Gunpowder Age. The theme is maps, science and trade, not colonies.
- **Matches last up to 35 minutes.**
- **Soldiers change form on every age advance**, not only the fifth: the age gives name and dress, and a little base strength. Most of their strength comes from the paid level each age opens at the Barracks, the Stable and the like (decision 0050).
- **New building: the Explorers' Guild.** It sends expeditions of 1 or 2 minutes that bring back Knowledge, soldiers or raw materials. They are paid in Wealth alone.
- **New unit: the Field Gun.**
- **Not in this release:** the Manufactory. The Fort's bastions were not picked either, so they are left out unless the owner says otherwise.
- **Order:** rules first with today's looks, then the looks. The model lookups fall back to the last look there is, so the age can be played and balanced before any of it is drawn.

## Where the game stands

40 AI matches, seeds from 1, four sides, on the v0.7.0 rules:

| | Now (30 minutes) | Same rules, 40 minutes |
|---|---|---|
| Ages 2, 3, 4 entered, minute | 6.0, 10.4, 16.2 (every side) | the same |
| Average length, minutes | 28.8 | 34.8 |
| Won by capital, by score | 14, 26 | 19, 21 |
| Knowledge gathered per side by minute 20, 25, 30 | 1,868, 2,823, 3,685 | the same; 4,484 by 35 |
| Average time per tick, milliseconds | 2.97 | 3.79 |

- Longer matches also decide more on the field: 19 of 40 won by capital against 14. A tick stays well inside the budget of 10 ms.
- The Gunpowder Age gets 14 of the 30 minutes. A fifth age inside the same 30 would leave both of the last two about half of that.
- **Knowledge sets the pace.** The cheapest road to 14 techs with 2 from the Gunpowder Age, the two advances before included, takes 1,320 Knowledge. With 500 more for the new age, an average side has gathered enough at about minute 20; sides also buy other techs, so expect minute 20 to 23 (estimate).
- With a limit of 35 minutes that leaves the new age 12 to 15 minutes, about as the Gunpowder Age has today. The brief's goal of 12 ages in 60 to 90 minutes is 5 to 7.5 minutes an age; five in 35 is 7.

### What follows by itself, and what does not

| Follows from `AGES` | Needs data | Needs code |
|---|---|---|
| One more level for every soldier, engine and ship | Soldiers per production: 6 kinds × 8 nations | `LOOK_AGES`, and `AGES` in `watch.ts` and `workers.ts`, are fixed at 4 |
| Second level of the six city works | 5 techs, one per field | The AI picks the newest unit kind; it has to learn the Field Gun and the Explorers' Guild |
| Tech tree band and gate | Fifth level for towers and Harbor; fourth for the Siege Workshop | Common soldiers with forms per age |
| City income growth, hero growth | Age icon, colours, names in English and Turkish | |

The snapshot has room: three bits for the age and for levels, enough for 8 ages.

Research and ages together reach the population limit of 160 exactly. The age's +15 needs a limit of 175, or it is worth nothing.

## The age

- **Name.** Not used by Rise of Nations, whose fifth age is "Enlightenment". Other games use it (Europa Universalis IV; Age of Empires III before it was renamed there); it is a common term of history.
- **Entering it:** 13 techs in all 5 fields, 1 from the Gunpowder Age; Food 1,300, Metal 550, Wealth 600, Knowledge 400; 75 seconds (tuned in phase 1, below). It gives population +15 and all commerce limits +125.

| Field | Tech | Needs | Effect |
|---|---|---|---|
| Military | Volley Fire | Powder Drill | Ranged attack +10%, all units' hit points +5% |
| Civic | Land Registry | Civil Service | City limit +1, borders +2 |
| Commerce | Trading Houses | Banking | Wealth limit +150, Metal limit +100 |
| Science | Navigation | Printing | Knowledge gathering +20%, ships 10% faster |
| Culture | Travellers' Tales | Humanism | Culture gathering +20%, stability +5 |

## Soldiers

On entering an age each common kind **takes a new form**: same button, price, levels and counters, with a new name and look and slightly better base values. Soldiers in the field change too. The special units work this way today (`unitForm`, decision 0083). Forms for the four older ages: see phase 2 below.

Today a soldier's look follows the level bought (decision 0085). With forms, the age gives the dress and the level the armour and trimmings.

| Kind | Form in the Age of Discovery | Role, unchanged |
|---|---|---|
| Spearman | Fusilier, bayonet fixed | Stops cavalry |
| Archer | Skirmisher | Cheap reach against infantry |
| Swordsman | Grenadier | Breaks infantry and buildings |
| Musketeer | Line Infantry | Main firing line |
| Light Cavalry | Hussar | Raids, hunts ranged units and engines |
| Heavy Cavalry | Cuirassier | Breaks the line |
| Siege Cannon | Heavy Cannon | Brings down walls |
| War Galley, Gunship | Sloop, Frigate | Rule the sea |

**Nations.** Each special unit keeps its edge over the common kind and gets a new name and dress (named in phase 2, below).

## A new unit

| Candidate | What it would add | Verdict |
|---|---|---|
| **Field Gun** | Light, quick gun against massed soldiers. Today's Siege Cannon can hit soldiers too, but it is made for walls and too slow to keep up with an army. Cavalry is its bane | **Yes** |
| Supply Wagon | Less attrition for the army around it: deepens our border rules | Good; next release |
| Ship of the Line | A heavier warship | No: the Frigate form covers it |
| Dragoon | Rides and shoots | No: blurs the counters and copies the Horse Archer |

## A new building

| Candidate | What it would add | Verdict |
|---|---|---|
| Manufactory | One per city; 5 citizens make **Wealth**. No building lets citizens work for Wealth today | Later; the owner chose the Guild |
| Bastions for the Fort | A paid upgrade path. The Fort has no levels and one look for the whole game | Not picked for this release |
| **Explorers' Guild** | Sends expeditions of 1 or 2 minutes for Wealth; they return with Knowledge, soldiers or raw materials. Works on every land, and fits the age's name | **Yes** |
| Embassy | Envoys, tribute, embargoes: fits the heart of the game best | Good, but a system of its own; a release to itself |
| Observatory | More Knowledge | No: a second Academy |
| Hospital | Heals soldiers | No: the clergy do that |

## What has to be drawn

| Group | New looks |
|---|---|
| City Center, Academy, Library, Culture Center, Guardhouse | 5 |
| Farm, Woodcutter Camp, Mine, Market, Fort, Barracks, Stable: one look for all ages until now | 7 |
| Halls of Heroes; heroes | 8; 8 |
| Citizens, a man and a woman per nation; tools | 16; 5 |
| City guard | 1 |
| Towers, Harbor and Siege Workshop at their new level | 4 |
| Soldiers: 6 forms × 8 nations, plain and fully upgraded; Scouts | 96; 8 |
| Engines with the Field Gun, and their crews; ships 4 × 8 | 5, 8; 32 |
| Explorers' Guild | 1 |
| Soldiers' dress in the four older ages | to be counted in phase 2: many of today's looks can serve |

About 210 looks for the new age. The model file is 8.7 MB now; aim to stay under 12.

## Phases

Each ends with tests, a release note entry with before and after, and the owner's review.

| Phase | Content | Done when |
|---|---|---|
| 1. The age | Age, gate, 5 techs, levels, match length, population, texts, icon and colour; today's looks | A match can be played through five ages; AI sides reach the fifth |
| 2. New rules | Soldier forms for every age, Field Gun, Explorers' Guild; the AI uses them; a scenario to see them | Tests for each rule; first balance run in range |
| 3. The city | City Center and civic buildings, the 7 plain buildings, Explorers' Guild, towers, Harbor, Siege Workshop | Every building has a look of the age |
| 4. The people | Citizens, guards, heroes and their Halls | 8 nations told apart from above |
| 5. The army | Infantry, cavalry, special units, Scouts | Kinds told apart from afar |
| 6. Guns and ships | Engines, Field Gun, crews, ships | As phase 5 |
| 7. Release | Balance over 160 matches, frame rate, guided match, README, itch.io page, pictures | Checks green, owner's approval |

## Risks

- **Saves:** the content changes, so matches saved in v0.7.0 cannot be continued. The release note must say so.
- **Speed:** 175 people a side is up to 700 units, where the brief planned for about 500. Measure in phase 1, before anything is drawn.
- **Balance:** forms change every soldier at once. A side that enters the age first may roll over the others; the gains must stay small.
- **Respect:** these uniforms belong to real states and their wars. Dress and names only, no real people.

## Phase 1: as built (2026-12-27)

- The age, its gate, five techs, the 35-minute limit and the population limit of 175 are in; texts in English and Turkish, an icon (a compass rose) and a colour.
- Every soldier, engine and ship has one more paid level and every city work a second one. Towers and the Harbor have a fifth level, the Siege Workshop a fourth (Royal Arsenal).
- **Kept at four levels on purpose:** the temple, whose four steps were settled per religion (decision 0084), and Sea Trade, since a fifth would earn a Harbor more than a Market. The Harbor's fifth level is mostly defence for the same reason.
- `tools/src/look-ages.ts` said how many ages have looks while the art phases ran; phase 6 took it out.
- Determinism fixture and golden hash regenerated on purpose. Matches saved in v0.7.0 no longer load.

**The gate was tuned on 40 AI matches each (seeds from 1):**

| Gate | Entered at minute | Sides that enter | By capital, by score |
|---|---|---|---|
| First values: 14 techs, 2 from the Gunpowder Age; Food 1,600, Metal 800, Wealth 800, Knowledge 500 | 25.7 | 78% | 17, 23 |
| The lower price | 24.9 | 80% | 17, 23 |
| **The lower price, 13 techs, 1 from the Gunpowder Age** | **22.9** | **89%** | 21, 19 |

- The new age gets about 12 minutes. Matches last 31.5 minutes on average; ages 2 to 4 are entered when they were before. No match was won by territory, although borders reach 2 tiles further.
- A tick takes 2.4 ms on average with the higher population limit. The frame rate has not been measured yet.
- Win rates per nation are too few to judge here; phase 7 measures them over 160 matches.

## Phase 2: as built (2026-12-27)

**Soldiers' forms** (`packages/content/src/unit-forms.ts`, `UNIT_FORMS`). Entering an age gives every soldier the kind already had a new name and about 5% more, free, in the field too. Price, training, reach, speed, counters and bought levels stay. The free gain up to any age is kept under half of what the levels sold by then add, and a test holds it there.

| Kind | Classical | Medieval | Gunpowder | Discovery |
|---|---|---|---|---|
| Spearman | Shield Bearer | Halberdier | Pikeman | Fusilier |
| Archer | Master Archer | Crossbowman | Heavy Crossbowman | Skirmisher |
| Swordsman | (first age) | Man-at-Arms | Broadswordsman | Grenadier |
| Light Cavalry | (first age) | Outrider | Border Rider | Hussar |
| Heavy Cavalry | | (first age) | Demi-Lancer | Cuirassier |
| Musketeer | | | (first age) | Line Infantry |
| War Galley, Gunship, Siege Cannon | | | | Sloop, Frigate, Heavy Cannon |

- **Special units** gain the same as the kind they replace, so their lead never changes. They keep their name until the Age of Discovery and take a last one there: Ranger (England), Serdengeçti (Türkiye), Royal Horse Guard (France), Potsdam Giant (Germany), Dzungar Rider (Mongolia), Banner Archer (China), Hatamoto (Japan), Preobrazhensky Guard (Russia).
- This softens decision 0050, which had ages give soldiers nothing by themselves.
- Dress still follows the bought level (decision 0085) until phase 5 draws it per age.

**Explorers' Guild** (`expeditions.ts` in content and sim). One per city from the Age of Discovery: 220 Timber, 80 Metal, 120 Wealth.

| | 1 minute | 2 minutes |
|---|---|---|
| Price | 90 Wealth | 160 Wealth |
| Knowledge | 70 | 180 |
| Soldiers (Line Infantry, or the nation's own) | 2 | 5 |
| Raw materials: Food, Timber, Metal | 70, 70, 50 | 180, 180, 130 |
| Lost | never | 15% |

- One party per Guild. Every party the side has away from another Guild adds 50% to the price, so many Guilds do not pay off endlessly.
- Soldiers keep their places in the population from the moment the party leaves, as missionaries do.
- A Guild that falls or is captured loses its party.
- The risk was proposed, not asked for; the owner kept it on 2026-12-28. It is one number, `lostMilli`.

**Field Gun** (`field_gun`): trained at the Siege Workshop. It walks almost as fast as the infantry, fires into massed foot and picks troops before buildings (`troopsFirst`). In tests a battery behind a line of musketeers beats the same price in musketeers; light cavalry of its price rides it down; against walls it does under a fifth of a Siege Cannon's work.

**The AI** builds a Guild when the age allows and a second later, keeps 120 Wealth back, and sends for soldiers at war, Knowledge while there is something to research, and materials when short. It orders Field Guns and wall engines in turn and brings its Field Guns when defending.

- To see it: `?scenario=discovery`. Until phases 3 and 6 the Guild wore the Library's model and the Field Gun a small Siege Cannon's.
- Snapshot version 17; fixture and golden hash regenerated on purpose.
- Found on the way: the Harbor's panel counted its fifth level "of 4" (phase 1), and the card of another side's soldier used the common name for a special unit (since v0.7.0). Both fixed.

**First balance run**, 40 AI matches, seeds from 1:

| | Phase 1 | Phase 2 |
|---|---|---|
| Ages 2 to 5 entered, minute | 6.0, 10.4, 16.2, 22.9 | 6.0, 10.4, 16.2, 22.8 |
| Sides that reach the Age of Discovery | 89% | 88% |
| Average length, minutes | 31.5 | 31.5 |
| Won by capital, by score | 21, 19 | 20, 20 |

- Per match: 3.4 Guilds placed; about 15 expeditions (10 for soldiers, 3 for Knowledge, 2 for materials); 9 Field Guns ordered beside 21 other engines.
- The AI goes mostly for soldiers because it is at war by then. Knowledge gathered by minute 35 is not affected in a way that shows.
- China won 0 of 11 sides. That is too few to judge; phase 7 measures nations over 160 matches and must look at it.

## Phase 3: as built (2026-12-27)

The city of about 1700: brick or painted plaster with white stone corners, sash windows, mansard roofs in the side's colour, clocks, lamps and gardens.

| Building | Its look in the Age of Discovery |
|---|---|
| City Center | A town hall with a clock tower, steps, lamps and clipped trees |
| Academy | A college with a glasshouse, a sundial and a long telescope |
| Library | A barrel-vaulted reading hall between two globes |
| Culture Center | A garden theatre |
| Guardhouse | A brick watch house with a porch and two sentry boxes |
| Farm, Woodcutter Camp, Mine, Market, Barracks, Stable | Their first change of look in the game: a windmill farm, a saw yard, a mine with a winding wheel, an arcaded exchange, a parade barracks, a riding school |
| Fort | A star fort, low walls with a gun on each point |
| Explorers' Guild (new) | A globe on a tower, a ship's prow over the door, a compass rose in the paving, a boat and a mast in the yard |

- **Second level of the city works:** each of the six has a larger look.
- **Towers, fifth level:** the archers' path ends in a brick tower with a gallery, the guns' path in a round bastion with turrets.
- **Harbor, fifth level:** a lighthouse, a treadwheel crane and a trading house. **Siege Workshop, fourth level:** an arsenal with a foundry chimney and guns laid out in the yard.
- The seven plain buildings keep one look until the Age of Discovery, as before.
- Tests hold every new look inside its footprint, the furrows of the farm and the door of the Guardhouse clear, and ask for a look at every age and level.
- `build-assets -- --only <pattern> --out <folder>` builds a few models by themselves in seconds, for looking at them while drawing.
- Model file: 9.7 MB (8.3 before). `?scenario=works` runs at 100 FPS at 1440 × 860 on the owner's machine.

## Phase 4: as built (2026-12-28)

The people of the city, dressed for about 1700.

| Who | Look in the Age of Discovery |
|---|---|
| Hero and Hall of Heroes, eight nations | A Hall per nation in its own manner of the time (a royal hospital, a Tulip Era pavilion, a gilded dome, a vineyard palace, a walled Khan's palace, a round hall on terraces, a lacquer gate, a gilded spire) and the hero dressed to match |
| Citizens, man and woman, eight nations | Three-cornered hats and long waistcoats in the west; tall caps, robes, war hats and head cloths of their own in the others |
| Tools | Steel with brass bindings: claw hammer, axe with a poll, pick, hoe, an open atlas for the Academy |
| Officers of the city watch | Three-cornered hat, coat with white cross-belts, musket with bayonet, a lamp |

- The pieces every figure of the age shares (hats, coats, belts, wigs, knots) are in `tools/src/discovery-dress.ts`; the soldiers of phase 5 use the same.
- `?scenario=discovery` now also has a Hall of Heroes with its hero out and a Guardhouse, so the change of the whole city shows 12 seconds in.
- Tests ask for a hero, a Hall, citizens, tools and an officer of its own look in every age.
- Model file: 10.7 MB.

## Phase 5: as built (2026-12-28)

The owner's rule, "the age changes the clothes, the levels bought give the strength", now shows on screen as well. Until now a soldier's look followed the levels bought, so an army that had just entered an age still wore the old one.

| | What it is | Model |
|---|---|---|
| **Dress** | Clothes, hat and weapon of the side's age, one per nation and kind | `unit:<kind>_<nation>@<age>` |
| **Gear** | A piece for every level bought in that kind, drawn over the dress and over the levels before it | `unit:<kind>_<nation>@<age>.<level>` |
| **Special units** | The same, under their own name | `unit:<special>@<age>` and `.<level>` |

- The pieces come in the same order in every age, so a side's strength reads at a glance: guards on the shoulders, a wreath in the side's colour (lace on the hats of the last age), a cape, gold, a plume. A kind with fewer levels to buy gets two at once.
- 228 dresses: seven kinds, eight nations, every age from the kind's own, and in the last age the eight special units under their last names. All five ages are drawn anew, not only the last: the older looks were made per level and could not be told apart by age.
- Four of them are common soldiers of nations whose special unit takes the kind's place from its first age on (the Musketeer of Türkiye and of Russia, the Heavy Cavalry of France, the Light Cavalry of Mongolia). A missionary can bring such a soldier over from another side before that age, and a unit without a model stops the picture. The end-to-end tests found it; `built-models.test.ts` now asks for a model for every nation, kind and age.
- The weapon changes with the form: spear, great shield, halberd, pike, then musket with bayonet; bow, long bow, crossbow, heavy crossbow, then musket. The figures' strokes and the sparks and arrows follow it (`weaponOf` in `soldier-motion.ts`).
- The snapshot carries the age of the side with each soldier, next to the level (`withDress`, `extraDress` in `protocol`).
- Crews of engines and ships wear their nation's dress of the age: `crew_<nation>@<age>`, `gunner_<nation>@<age>` from the Gunpowder Age on.
- The German hussar has no skull on its cap: that badge has a later history.
- A look with everything bought stays under 2,400 triangles on foot and 3,600 on horseback (2,000 and 3,000 before). `built-models.test.ts` holds every look to it and asks for a piece at every level.
- The recipes are now one file per matter: `army-recipes.ts` (what each nation fields), `army-gear.ts` (the steps), `foot-`, `cavalry-` and `special-recipes.ts` (four older ages), `discovery-army-recipes.ts` and `discovery-gear.ts` (the last).
- **Four western armies told apart** (owner's wish, 2026-12-28). England, France, Germany and Russia wore the same black three-cornered hat. Now each has a hat of its own for every kind: England a wide black one laced in cream, France grey felt with blue lace and a white feather, Germany a small one with a red edge and wool tufts, Russia the green one of the Preobrazhensky Guard. Their hussars, heavy cavalry, fusiliers, scouts, crews and heroes follow.
- Model file: 11.7 MB.
- Frame rate against v0.7.0, the two builds in turn on the owner's machine (WebGPU, 1400 × 860), three runs each, averages: `?units=125` at Medium 148 to 154 FPS, the heroes scene at High 133 to 125, the army scene at High 122 to 128. In the first and the last the runs of one build differ by more than that. In the heroes scene every old run was faster than every new one: about 5% slower, to look at again in phase 7.

## Phase 6: as built (2026-12-28)

| | Its look in the Age of Discovery |
|---|---|
| Ram, Catapult, Trebuchet at their last level | Timbers tarred black against gilding; a crest and black plates on the Ram, steel springs on the Catapult, boarded trestles on the Trebuchet |
| Heavy Cannon (the Siege Cannon's form), 8 nations, 3 levels | A long gun on a tall painted carriage; baskets of earth and a flag come with the levels |
| Field Gun, 8 nations, 2 levels | A light gun served by two men, with boxes of shot in the side's colour |
| Sloop (the War Galley's form), 8 nations, 6 looks | See below |
| Frigate (the Gunship's form), 8 nations, 5 looks | See below |
| Fishing Boat and Transport Ship at their last level | A second and a third mast; painted ports on the Transport Ship |

- **Every nation builds its own.** Guns: English lead grey, French ochre red and gold, Prussian blue, Russian green, Turkish walnut with turquoise, Mongol ochre with a horsetail, a Chinese dragon's jaws at the muzzle, Japanese black lacquer. Ships: the four western navies have square sails, a bowsprit and jibs, each in its own paint, rig and stern; Türkiye has the three-lateen xebec with a pavilion; Mongolia a junk with a felt tent; China a three-masted junk with a tiled roof; Japan a castle afloat with a keep.
- **Forms choose the model.** Engines and ships follow the level bought, as before, but one that takes a new form with the age goes by the form's name (`machineModel` in `unit-looks.ts`): `sloop_<nation>@<level>`. So a War Galley becomes a Sloop on entering the age, with the levels it had.
- **Levels as pieces.** What a level adds to these guns and ships is a model of its own, `<part>+<level>`, kept once in the file, as with the soldiers.
- A Sloop's archers carry muskets when their nation does, so they fire with smoke and the sound of muskets. China's still shoot bows.
- The borrowed models are gone (`stand-ins.ts`, `look-ages.ts`).
- `?scenario=harbor` now puts each side in the age its Harbor's level opens in, and `?scenario=siege` plays in the last age with every level bought and a Field Gun in the column.
- **The model file is stored gzipped.** With 9,341 models it reached 14.0 MB, over the aim of 12. Hosts of static pages send `.bin` files as they are, so the build now squeezes the file and the game unpacks it: 2.9 MB to download, against 8.7 MB in v0.7.0. A host that unpacks it on the way does no harm. It needs `DecompressionStream`: Chrome 80, Firefox 113, Safari 16.4.
- Tests ask for a look at every engine's and ship's age and level, for eight nations' guns and warships that differ, and hold an engine under 2,800 triangles and a ship under 5,400.

## Phase 7: as built (2026-12-28)

Balance over 160 AI matches (`pnpm ai-matches -- --n 160 --seed 1 --nations`; 80 matches a nation, a fair share is 25%). All finished; the 16 replays checked again gave the same result.

| Nation | v0.7.0 | v0.8.0 |
|---|---|---|
| England | 24% | 16% |
| Türkiye | 15% | 23% |
| France | 28% | 28% |
| Germany | 33% | 33% |
| Mongolia | 23% | 28% |
| China | 31% | 30% |
| Japan | 20% | 20% |
| Russia | 28% | 24% |

- **No power changed.** If all eight nations were equal, a spread this wide or wider would still come up in about half of such runs (simulated, 49%). China's 0 of 11 in an earlier, smaller run was chance. Germany leads in both releases, which is the one figure to watch.
- **More matches are decided on the field.** 54% end on score at the time limit, against about 73% in v0.7.0; 2.7 cities change hands in a match, against 1.3. A match lasts 32.8 minutes on average, from 22.6 to 35.0.
- **The new age gets its time.** Sides enter the ages at minutes 6.0, 10.6, 16.1 and 23.0 on average, and 94% of them reach the Age of Discovery.
- **The AI uses what is new.** Per match: 3.9 Explorers' Guilds, 16 expeditions (11.2 for soldiers, 2.7 for knowledge, 2.1 for materials) and 10.3 Field Guns.

Frame rate against v0.7.0, the two builds in turn on the owner's machine (WebGPU, 1400 × 860, no frame limit), five runs of 12 seconds each, averages:

| Scene | v0.7.0 | v0.8.0 before the fix | v0.8.0 |
|---|---|---|---|
| `?units=125`, Medium | 170 to 181 | 168 | 211 |
| `?scenario=heroes`, High | 144 | 135 | 168 |
| `?scenario=army&noai`, High | 145 | 142 (one slow run aside) | 173 |
| `?scenario=works`, High | 177 | not measured | 207 |

- **The slowdown seen in phase 5 had a cause.** Every look of every building gets its mesh when the match opens, and Three.js goes through a mesh in every pass of every frame even when it has no copies to draw. The fifth age added looks, so it added work, on the processor and not on the graphics card (draw calls and triangles were the same as in v0.7.0).
- **A mesh without copies is hidden now** (`showCopies` in `copies.ts`), except in its first frame, so that the renderer still prepares it while the match opens. The older looks had the same cost, which is why the result is faster than v0.7.0. The longest frame while an age changes stayed the same (21 to 42 ms).
