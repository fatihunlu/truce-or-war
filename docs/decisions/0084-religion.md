# 0084: Religion: Faith, temples, clergy and missionaries

Status: **Approved by the owner; built in four steps on `feature/v0.7.0`, not committed.** Steps 1 (Faith and the temple) and 2 (clergy) are built (2026-12-22). Each step ends with tests, docs and a short report; the owner reviews everything together before the release.

Owner's request: real religions, one per nation, each with its own place of worship and its own way of looking; a new resource, Faith; temples that citizens work in and that grow grander with four paid levels; clergy who heal and steady soldiers; and from the Medieval Age missionaries who gather intelligence and win enemy soldiers over.

## Settled with the owner

- **One religion per nation, for the whole match.** Only the look changes with the age.
- **The rules are the same for every religion.** Religions differ in looks and names only; nations already differ through their powers (decision 0083).
- **Respect.** Abilities are named for what they do, not for a faith ("Gather intelligence", "Win over"). No holy person or holy symbol is pictured. The buildings are drawn as architecture, with care. No religion is mocked or made lesser.
- **Faith** is a new resource. It pays for clergy and missionaries, and with Wealth for temple levels. It adds a little to city calm. Great works of faith (wonders bought with a lot of Faith) are left for later.
- **Temple:** one per city, from the Ancient Age, 4 citizens work in it. Four paid levels, one per age. Each level makes the building grander and the clergy stronger.
- **Population:** the highest limit goes from 135 to 160.
- **Clergy:** heal slowly, in and out of battle; give nearby soldiers a small bonus that does not add to a hero's aura (the larger applies); at most one or two per city; as strong as the side's best temple.
- **Missionary (Medieval Age):** two skills, opened by temple levels: gather intelligence and win over.
- **Gather intelligence:** choose a nation; the missionary leaves the map and comes back after a minute or two with that side's military strength and number of soldiers. It works in peace too. The chance to come back grows with the temple's level and the side's lead in ages, and falls with the size of the target's army. A missionary who is caught dies, the target is told, and relations with it worsen. The report shows on the target's card in Diplomacy, with its age.
- **Win over:** at war only. The missionary stands near an enemy soldier for a few seconds; if it is not killed and the soldier stays near, the soldier changes sides. Heroes, siege engines, ships, clergy and missionaries cannot be won over. A won-over special unit becomes the new owner's form of that kind.

## Religions and their buildings

| Nation | Religion | Place of worship, growing with each level | Clergy |
|---|---|---|---|
| England, France, Germany | Christianity (Western) | Chapel, church, abbey church, cathedral | Priest |
| Russia | Orthodox Christianity | Wooden church, stone church, onion domes, a many-domed cathedral | Priest |
| Türkiye | Islam | Masjid, domed mosque, mosque with minarets, a great mosque with its courtyard (külliye) | Imam |
| Mongolia | Tibetan Buddhism | Shrine tent, stupa, monastery, a great monastery on terraces | Lama |
| China | Buddhism | Shrine hall, temple hall, pagoda, temple with a many-storied pagoda | Monk |
| Japan | Shinto | Small shrine and torii, shrine hall, shrine with its gate, a grand shrine | Shinto priest |

Mongolia and Japan each had two candidates (Tengrism and Buddhism, Shinto and Buddhism). One was chosen for each, since a religion does not change: Tibetan Buddhism for Mongolia (the faith of the Yuan court, and it has places of worship that can grow), and Shinto for Japan. China keeps Buddhism, drawn in the Chinese manner.

The missionary is one unit kind with a name and a look per religion (missionary, dervish, pilgrim monk, travelling priest). The rules are the same, the names are not.

## Steps

### 1. Faith and the temple
- Content: `faith` in `RESOURCES`, its starting stock, province income and commerce limit; the `temple` building (Ancient, `perCity: 1`, `workers: { max: 4, resource: 'faith' }`, inside); its upgrade path `temple_works` with four levels in Wealth and Faith; `maxPopCap` 160; the religion of each nation in `NATIONS`.
- Sim: Faith gathered by the temple's workers, raised by the temple's level; a small calm bonus per worker, as artists give now (smaller than Culture's); saves and replays carry the new resource. The snapshot version goes up (15) and the content changes, so saves and replays from before do not load, as with every content change.
- Faith is not sold at the Market nor given in trade deals for now, so its only sources are temples and the land. Like the other gathered resources it counts toward the economy part of the score; it plays no part in victory. To be revisited with the great works.
- UI: the Faith icon and counter in the resource bar, texts in both languages, the temple's building panel with its level and its religion's name, the upgrade path.
- Render: 6 religions × 5 looks (as built, then each of the four levels), built by code like the other buildings. England, France and Germany share one Western look for now.
- AI: builds a temple in each city, staffs it, buys levels when it can spare the Wealth.
- Tests: income, worker cap, levels and their price, the calm bonus, the new limit, save and load.

#### As built (step 1)

- **Temple:** Timber 120 and Wealth 30, 700 ticks to build, 1000 hp, 3×3, one per city, inside a city's economic radius. 4 worshippers, 15 Faith a minute each.
- **Levels** (`temple_works`, one per age from the Ancient): Wealth 60 + Faith 40, 120 + 100, 200 + 180, 300 + 280. Each adds 15% Faith to the temple's worshippers (60% at the top) and 200, 300, 400 and 500 hp.
- **Faith from the land:** 5 a minute per province and a commerce cap of 20 a minute, like the other resources; a limit of 120 to start. No starting stock.
- **Calm:** each worshipper adds 1 point to the city's calm target, scaled like the city's output (the "Worshippers" line in the city's calm breakdown).
- **Population 160:** the three ages now add 15 each (were 10) and Civil Service 35 (was 25): 40 + 45 + 10 (Census) + 15 + 15 (city charters) + 35 = 160, so everything researched still counts (decision 0080). Four full sides come to about 640 units: `pnpm bench -- --war --count 640` averages 1.02 ms a tick (0.99 at 500), well inside the 10 ms budget; the frame rate with that many is for the owner to see in play.
- **Names:** the building is named after the side's religion (church, mosque, monastery, temple, shrine), and so are its levels; without a nation it is a Temple.
- **AI:** a temple in every city (sooner where a city is unsettled), a share of its citizens on Faith from the Classical Age (6%), never moved off for a shortfall elsewhere; levels bought with the other building levels when the Wealth and Faith are there twice over. In two 28-minute four-side matches every side had its temples at level 2 to 4 and reached 160 population.
- **Scenario:** `?scenario=religion` gives every side the Gunpowder Age and a temple at each of the five looks in front of its capital, the first with its four worshippers; best with `&nation=`.

### 2. Clergy
- A unit trained at the temple for Faith (and a little Food), at most one per city (two from the third temple level).
- Heals wounded own soldiers nearby, slowly; heals faster out of battle. Does not heal buildings, engines or ships.
- A small aura: less damage taken by own soldiers nearby. Where a hero's aura also reaches, the larger applies.
- Its healing and aura grow with the side's best temple level.
- Looks per religion; a glyph; the selection panel shows what it heals and the aura.
- AI: keeps its clergy with the army, out of the front line.
- Tests: healing rate in and out of battle, what it does not heal, the aura and its rule with the hero, the level scaling, the limit.

#### As built (step 2)

- **One kind, `clergy`**, with the new unit role `clergy`: Faith 60 and Food 20, 400 ticks, 1 population, 90 hp, no weapon, from the Ancient Age at the temple. Named by the side's religion (priest, imam, lama, monk, Shinto priest) and dressed by it; the plain kind is "Clergy".
- **Limit:** one per finished temple, two for a temple at level 3 or 4, those in training included (`train.clergyLimit`).
- **Healing:** every 5 seconds, each own soldier within 5 tiles of its clergy gets hit points back, never past full: 10, 12, 14, 17 and 20 by the side's best temple level (as built, then levels 1 to 4); 4, 5, 6, 7 and 8 when an enemy unit stands within 8 tiles of that clergy. Two clergy over the same soldier heal it once, by the better of them. Soldiers on foot and on horseback and the hero are healed; citizens, siege engines, ships and other clergy are not.
- **Aura:** every hit on those soldiers is 1 lighter (2 from temple level 3); where a hero's aura also reaches, the larger of the two applies, so the two never add up. A hit still does at least 1.
- **Digest:** `clergy: { count, limit, level }` for the HUD. The selection panel says what the selected clergy heal, with the full numbers in its tooltip; the temple trains them under their religion's name.
- **AI:** trains clergy at its temples once it has 6 soldiers, beyond what it saves for the next age; every 3 seconds it sends any that have strayed to 2 tiles behind the largest knot of its soldiers, on the side of home. In a 26-minute four-side match every side kept its limit (1 to 4 clergy).
- **Scenario:** `?scenario=religion` adds two clergy per side beside six wounded musketeers, right of the capital, who are back to full health within a minute.
- **With the army (owner request, 2026-12-26):** a box with soldiers in it selects clergy and missionaries too, and a box without soldiers picks them over citizens. Ordered to attack with soldiers, they walk along; before, they were left behind. On that order and on an attack-move they stop while a soldier within 4 tiles is fighting, so they heal from behind the line instead of walking into the enemy, and go on when the fight is over or has moved on. They re-form with the soldiers. A right click on an enemy soldier sends a missionary to win it over if it can now, and along with the army if it cannot (temple level, resting). Told to attack without soldiers, they stay.
- **Not done:** no aura ring is drawn around clergy (the hero's is), and the soldiers they help are not marked.

### 3. Missionaries
- A unit trained at the temple for Faith from the Medieval Age. Gather intelligence opens at temple level 2, win over at level 3. Temple level 4 makes both faster and safer.
- **Gather intelligence:** a command with a target side. The missionary leaves the map; after 60 to 120 seconds (less at higher levels) it comes back, or is lost. The outcome is drawn from a seeded stream (`religion`), so replays agree. The chance to return depends on the temple level, the side's lead in ages and the size of the target's army. If the missionary is caught, the target gets a message and the relation score between the two sides drops. The report (strength and soldier count, and when it was taken) goes on the target's card in Diplomacy.
- **Win over:** about 7 seconds within about 4.5 tiles; broken if the missionary dies or the target walks away; at war only, with the exclusions above. Enemy clergy nearby slow it. After it, the missionary waits a while before it can try again.
- Looks and names per religion; glyphs; the command buttons and their texts.
- AI: sends a missionary to its strongest rival from time to time, and brings one with its army to win over soldiers.
- Tests: both skills, their openings by level, the odds and their factors, the message and the relation drop, the exclusions, the special unit changing form, replay determinism.

#### As built (step 3)

- **One kind, `missionary`**, with the new unit role `missionary`: Faith 150 and Wealth 50, 500 ticks, 1 population, 80 hp, no weapon, a little faster than a soldier on foot and sight 9, from the Medieval Age at the temple, and only once a temple is at level 2 (`train.templeLevel`). One per finished temple, those away on a mission included (`train.missionaryLimit`). Named and dressed by the religion for the road: a missionary friar, a wandering monk, a dervish, a wandering lama, a pilgrim monk, a wandering shrine priest; each carries a staff and a bag, and no holy symbol.
- **Gather intelligence** (`gatherIntel`, from temple level 2): the selected missionaries leave the map for a rival that still has a city and is not an ally, at most 8 away per side. They are gone 120 seconds at temple level 2, 90 at level 3 and 60 at level 4, and a missionary away takes no population. The chance it comes back is fixed when it leaves: 60%, +10% per temple level past 2, +10% per age the side is ahead of the target (−10% per age behind, two ages at most), −0.5% per target soldier past 10 (at most −30%), kept between 10% and 95%. It is drawn on the seeded `religion` stream. Back, it walks out of the side's first city and the report holds the target's soldiers (on the map and aboard), their worth (the sum of their prices) and its age, with when it was taken. Caught, the target hears whose missionary it was, the sender hears it was lost, and their relation score drops by 15.
- **Win over** (`winOver`, from temple level 3, at war only): a right click on an enemy soldier sends the selected missionaries (the rest of the selection attacks). The missionary walks up to within 4.5 tiles and works for 7 seconds (5 at temple level 4); half as fast while enemy clergy stand within 5 tiles of the soldier. If the soldier walks out of reach once begun, it breaks off; any other order cancels it. The soldier then changes sides with its wounds, in its new side's form (a longbowman becomes the new side's archer, or its special unit). Heroes, ships, siege engines, citizens, scouts, clergy and missionaries cannot be won over. Then the missionary rests 30 seconds.
- **Digest:** every side's card carries `intelCode` (whether a missionary could go now, and why not) and the last report `intel`; `faith` lists missions on the way, who caught whose missionary, and soldiers won over and lost.
- **HUD:** with missionaries selected, the order card lists the rivals to gather intelligence on (greyed with the reason when they cannot go) and how to win a soldier over, or the temple level that opens it. Each diplomacy card shows the last report and missionaries on the way there. The event feed tells of a report brought back, a missionary caught either way, and soldiers won over or lost.
- **AI:** trains a missionary at each temple once a temple is at level 2 and it has 6 soldiers. Every 3 seconds a free missionary goes for news of the rival with no report or the oldest one (one at war first, a report fresh for 3 minutes); at war, from temple level 3, each rested missionary sets out to win over the nearest visible enemy soldier within 10 tiles; the others walk with the clergy behind the army. In a 28-minute four-side match, three sides sent 2 or 3 missions each.
- **Scenario:** `?scenario=religion` adds two missionaries per side above the clergy; the temples there reach level 4, so both skills are open.
- **Not done:** the win-over has no progress bar on the field. (The odds shown before sending and the population held while away were added in step 4.)

### 4. Balance, docs and release
- `ai-matches` before and after each step; the economy, the length of battles and the win rates per nation stay in their present ranges.
- The release note with before and after pictures, `docs/progress.md`, `CLAUDE.md` (a `?scenario=religion` showing every religion's temple at each level with its clergy).
- The determinism fixture regenerated deliberately; lint, typecheck, tests, build and the browser tests.

#### As built (step 4)

`pnpm ai-matches -- --n 160 --seed 1 --nations` gained a line for religion (temples, their best level, clergy, missionaries, missions and those caught, win-overs). Compared with the same run before religion (2026-12-21):

| | Before religion | With missions to any rival | Final |
|---|---|---|---|
| Matches won by taking a capital | 34 of 160 | 102 of 160 | 37 of 160 |
| Cities taken per match (first, median minute) | 1.3 (26.5) | 3.0 (24.4) | 1.4 (26.2) |
| Wars declared per match | 2.4 | 3.4 | 1.8 |
| Average length (minutes) | 29.3 | 27.7 | 29.4 |
| Age 2 and 3 entered (minute) | 10.0, 16.3 | 10.6, 16.1 | 10.6, 16.0 |
| Gathered per side by minute 30, without Faith | 54,700 | 51,900 | 53,000 (and 1,235 Faith) |
| Win rate per nation (fair share 25%) | 15 to 32% | 18 to 31% | 11 to 31% |

- **Found:** the first run made conquest three times as common. Runs of 40 matches showed it was not the clergy (with their healing and aura both off, still 23 of 40 by capital) but the missionaries: with them off, 8 of 40. The AI sent 14 missions a match to any rival, half were caught, each caught one cost 15 relation, and the sides talked themselves into wars. The AI now sends missionaries only to sides it is already at war with (4.3 missions a match, 1.8 caught), and the numbers are back where they were. A player who sends one to a side at peace still risks the relation; that is the rule.
- **Economy:** Timber and Knowledge by minute 30 are 5 to 7% lower, as citizens work the temples for Faith; the second age comes about half a minute later, for the temple. Within the ranges the release keeps.
- **Nations:** every nation stays within about 10 points of a fair share except Türkiye at 11% (15% before; 80 matches a nation measure to about ±7 points). Türkiye stays lowest for the reason in decision 0083; it is still open for the owner.
- **Win over:** the AI begins about one a match and rarely completes it (0.1 soldiers a match): its missionaries walk with the army only once the battle is on. Left as it is; it is the player's tool more than the AI's.
- **Fixes found in play:** a missionary away now keeps its place in the population, so one coming back never goes past the limit; each rival in the missionary's orders shows the chance to come back, also in its tooltip; the diplomacy window is a little taller so a report fits without cutting the cards' buttons at 800 pixels.

## Not now
- Great works of faith (the owner's plan for large Faith sums).
- More missionary skills.
- Religion changing with conquest, or more than one religion per side.
