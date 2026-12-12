# 0072: Siege: the Siege Workshop and its engines

Status: **built, for the owner's review** (2026-12-11; on the `feature/sea-and-siege` branch at the owner's request, not committed). The owner answered the plan's questions on 2026-12-11; see "Owner decisions". Where the build differs from the plan below, "As built" at the end says so. Owner's request: a building that makes engines that are very good at bringing buildings down, such as catapults; the building and its engines gain levels as the ages go on; it opens in the second age and shows as locked in the first.

All numbers below are our own starting values, to be tuned by testing (`ai-matches`, `match`, unit tests). They will live in `packages/content/src/siege.ts`, `units.ts`, `economy.ts` and `upgrades.ts`. No name, value, table or layout is taken from Rise of Nations: its siege is one line that replaces itself age by age. Here four engines with different jobs stand side by side, a ram among them.

## Why, and the shape of it

Today, swordsmen do most of the work against buildings (×1.6), and a city's towers and forts are fought with the same army that fights other soldiers. Siege adds a second axis:

- **Engines break buildings, and little else.** They are slow, need an escort, and die quickly to riders and swords. Arrows barely harm them.
- **Range against towers is an arms race across the ages.** Tower levels add reach (decision 0051); engine levels add reach too. A catapult outranges a plain tower, a fort and a city centre, but not a fully raised archery tower.
- **Defence is about leaving the walls.** Defenders who sit in range of their towers lose to engines. They have to ride out and kill them.
- **It fits the game's tempo.** Siege opens with the Classical age (minutes 5 to 12), when borders meet. Engines grow up for the Medieval war and the Gunpowder push for a capital (design doc, "Game loop").

## The Siege Workshop

| | |
| --- | --- |
| id | `siege_workshop`, category `military`, size 3 |
| Opens | Classical age (new `age` field on `BuildingKind`). In the Ancient age the tile shows in the Military tab, greyed and locked, and its tooltip says "Needs the Classical Age". The sim refuses placement with `place.age`. |
| Cost | 180 Timber, 80 Metal, 40 Wealth; 45 s to build; 1,500 hp; terraced +15% each |
| Placement | Own territory (`needsEconomicRadius`), **one per city** |
| Trains | Ram, Catapult, Trebuchet, Siege Cannon |
| Defence | None: it does not shoot |
| Engine count | No limit per Workshop. Engines are held back by population instead: each takes 2 to 4 places (below), out of the same cap as the army. |

The Fort does not train engines (owner's decision). A Fort is a forward base for soldiers, and engines should come from a city, so an enemy can see them coming.

### Siege Works: the Workshop's levels

One path, `BUILDING_UPGRADES.siege_workshop = [SIEGE_WORKS]`. There is one level per age **from the Workshop's own age**: level n needs Classical + n − 1. `upgradeAge(baseAge, level)` already takes a base age; buildings pass the kind's age instead of 0.

| Level | Name | Needs | Training time | What it adds | hp | Looks |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | Siege Workshop | Classical | | | 1,500 | a timber shed, stacked beams, a wheel rack |
| 1 | Carpenters' Yard | Classical | −15% | | +200 | a second shed, a saw pit, a half-built catapult frame |
| 2 | Engineers' Hall | Medieval | −25% | **Field repair:** the side's engines mend 1% of their full hp a second while idle on its own land | +300 | a lifting crane over the yard, a stone foundation, the team banner |
| 3 | Arsenal | Gunpowder | −35% | Engines cost 10% less at this Workshop. **Heavy shot:** the side's engines deal +10% against buildings. | +400 | a stone powder store with a smoking forge, cannon barrels on racks, pennants |

Level costs: 160 Timber and 60 Wealth; 220 Timber, 80 Metal, 100 Wealth and 40 Knowledge; 260 Timber, 160 Metal, 160 Wealth and 100 Knowledge. They take 35, 45 and 55 s.

Training time and price apply at the Workshop that has the level. Field repair and heavy shot apply to the whole side once any of its Workshops reaches the level. They are derived on use from that Workshop level, so they add no per-unit state.

## The engines

A new unit class `siege` is appended to `UNIT_CLASSES` (append only; techs can target it later), and a target class `siege` to `TARGET_CLASSES`. Engines have `role: 'military'`, and their batch size is always 1.

| Engine | Opens | Cost | Pop | hp | Speed (tiles/s) | Hit | Reach (min to max) | Against buildings | What makes it different |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ram (`ram`) | Classical | 140 Timber, 40 Metal | 2 | 520 | 1.4 | 40 every 2.5 s | melee | ×3.0, 48 a second | Strikes **buildings only**. The cheapest and toughest engine: walk it to the gate under cover. |
| Catapult (`catapult`) | Classical | 160 Timber, 60 Metal, 20 Wealth | 3 | 240 | 1.3 | 50 every 5 s | 3 to 9 tiles | ×2.5, 25 a second | Also strikes units, with a 1.2-tile blast at 50%. The stone flies 1.5 s, so moving soldiers can step out of the way. |
| Trebuchet (`trebuchet`) | Medieval | 240 Timber, 120 Metal, 60 Wealth | 4 | 320 | 1.0 | 150 every 8 s | 4 to 13 tiles | ×2.5, 47 a second | Strikes **buildings only**. It must **set up** (4 s) before it shoots and **pack up** (3 s) before it moves. It outranges everything. |
| Siege Cannon (`siege_cannon`) | Gunpowder | 140 Timber, 180 Metal, 80 Wealth | 4 | 400 | 1.2 | 80 every 4 s | 2 to 10 tiles | ×2.5, 50 a second | No set-up. The shot flies only 0.6 s, with a 1.4-tile blast at 50%. The all-rounder of the late game. |

Terraced price: +4% for each engine of the same kind already owned.

Population is the only limit (owner's decision). Engines take 2 to 4 places each, so 4 Trebuchets cost as much population as 16 soldiers. With a cap of 125, a side cannot field a siege train and a full army at once.

**Reach compared with the defenders** (decision 0051 and the content):

| | City centre | Fort | Tower | Archery tower lvl 4 | Gun tower lvl 4 | Harbor lvl 4 |
| --- | --- | --- | --- | --- | --- | --- |
| Reach | 6 | 8 | 7 | 10 | 8 | 9 |

A Catapult (9) outranges a plain tower, a Fort and a city centre, but not a raised archery tower. Its own levels add 0.5 a level, up to 10.5 by the Gunpowder age. A Trebuchet (13 to 14) outranges everything, but it is slow, needs set-up and cannot defend itself.

**Time to bring a building down**, as a check:

- 4 Catapults bring down a plain tower (1,000 hp) in about 10 s and a city centre (2,500) in about 25 s, from outside the tower's reach.
- 4 Rams bring down a city centre in about 13 s, but they have to reach it first.
- 3 Trebuchets bring down a Fort (2,500) in about 18 s, from 13 tiles.
- For comparison: 10 swordsmen (10 pop) bring down a city centre in about 13 s, standing under its arrows.

A fallen city centre still stands and waits for capture (decision 0024). **Engines do not count as capture strength**, for the attacker or the defender, just as ships do not: soldiers still have to take the city.

### How engines fight (new sim rules)

1. **Buildings only** (`targets: 'building'`): Ram and Trebuchet never pick or accept a unit target. A right-click on a unit with them selected is a move.
2. **Minimum reach** (`minRangeMilli`): Catapult, Trebuchet and Siege Cannon cannot strike anything closer than their minimum. They do not back away by themselves: an engine with riders on top of it is helpless. That is the counter.
3. **Buildings first:** idle or attack-moving engines take a building in reach before a unit. This is the opposite of soldiers, who take units first (`BUILDING_PENALTY`). Idle engines look only within their reach, not their sight, and do not chase. A catapult on attack-move walks into a town until a building is in reach, then stops and shoots.
4. **Shots in flight:** thrown and fired shots are aimed at the target's spot when loosed and land after the engine's flight time. A building is always hit. A unit is hit in full only if it is still within 0.6 tiles of the landing spot; the blast catches the rest. In-flight shots are a list in the world state, ordered by (landing tick, id), hashed and saved. They are deterministic and cost almost nothing.
5. **Set-up** (Trebuchet): a per-unit column `deploy` (0 is packed, then counts up to set up). The Trebuchet sets itself up when it stops with a building in reach, or on an attack order. A move order packs it first. The HUD has a Set up / Pack up button (hotkey D). Its health bar shows the set-up progress.
6. **Counters:** the existing units get a multiplier against `siege` (attacker side, as every bonus is today):

| Attacker | Against siege |
| --- | --- |
| Light cavalry | ×2.0 |
| Heavy cavalry | ×1.8 |
| Swordsman | ×1.5 |
| Spearman, rebel | ×1.0 |
| Musketeer | ×0.6 |
| Citizen | ×0.5 |
| Archer, war galley | ×0.3 |
| Gunship | ×1.5 |
| Catapult, Siege Cannon (counter-battery) | ×1.5 |
| Tower, archery path; Harbor | ×0.5 |
| City centre | ×0.4 |
| Fort | ×0.8 |
| Tower, gun path (`bombard`) | ×1.6: this gives gun towers a clear job |

7. Attrition, transports and formations apply to engines as to other units. On enemy ground, attrition (0.8% a second) puts engines on a clock: a siege has to be quick. A transport carries them, with each engine taking its pop in places.

## Unit levels across the ages

As for every soldier (decision 0050), each engine has one level per age from its own age, studied at the Siege Workshop: the Ram and Catapult have 3, the Trebuchet 2 and the Siege Cannon 1. The usual formula gives +15% hp, +12% attack and +1 armor a level. Engines that shoot also get **+0.5 tiles of reach** a level (new `rangeTenths` on `UnitUpgradeLevel`), which answers the towers' reach levels. The models show the level: iron plates at level 2, the team banner at level 3.

## The AI

- **Build:** Normal and Hard put up a Workshop once in the Classical age, with a Barracks and a war being planned or under way. Hard takes a second in another city in the Medieval age. Easy builds one only in the Medieval age.
- **Train:** about one engine for every 6 soldiers in an attack wave, when the target city has towers or a Fort. Rams come first, then Catapults; Trebuchets in the Medieval age, against forts and raised towers; Siege Cannons in the Gunpowder age.
- **Attack:** engines march at the back, and the escort keeps to their speed. Each engine picks the defence with the most reach first, then the city centre. A Trebuchet sets up just outside the defences' reach.
- **Defend:** enemy engines seen in its own land draw riders and swords at once (a "siege alarm" in `intruder`).
- **Upgrades:** Siege Works and engine levels come from spare resources, after the soldiers' levels.
- **Check:** `ai-matches -- --n 100` before and after. The median minute of the first capital capture should fall by about 10 to 20%, not more. A Hard vs Normal mirror should stay as it was.

## Interface

- **Build bar:** in the Ancient age the Workshop tile sits in the Military tab, greyed with a lock badge; its tooltip says "Needs the Classical Age". `BuildOption` gets a `code` field (`ok` | `place.age`), as training options have. From the Classical age it is a normal tile.
- **Age panel:** the Classical age's "advance" tooltip lists "Opens: Siege Workshop, Ram, Catapult", and the later ages list their engines.
- **Workshop panel:** training tiles, with each engine's population shown on its tile; the Siege Works upgrade chip with each level's gains (as for Harbor Works).
- **Unit tooltip facts:** "Strikes buildings only", "Minimum reach 3", "Sets up before firing (4 s)", "×2.5 against buildings", "Weak against riders".
- **Selection:** a Set up / Pack up button for Trebuchets. A reach ring with the minimum reach shown as an inner ring while an engine is selected.
- **Alert:** "Enemy siege engines near {city}", with a click to look.
- **Icons:** our own flat SVG icons for the Workshop and the four engines (`icons.tsx`).
- All text through `t()` in `en.json`.

## Looks and sound

- **Models**, from the Castle Kit we already ship (CC0, listed in `ASSETS.md`): `siege-ram`, `siege-catapult` and `siege-trebuchet`, with team-coloured cloth. The Siege Cannon is built from Fantasy Town Kit wheels and a barrel in code, like the gun tower's gun. Two small crew from the character kit walk beside each engine (render only).
- **Wrecks:** a destroyed engine leaves the kit's own `-demolished` model for a few seconds, then sinks into the ground.
- **The Workshop** is built from Fantasy Town Kit sheds, Castle Kit logs and kit wheels, one recipe per level as in the table above. It shows a half-built engine while it trains one.
- **Animation:** the ram swings; the catapult's arm throws; the trebuchet lowers its frame to set up and its arm swings; the cannon recoils in smoke (`smoke.ts`). Shots fly in a high arc: stones, boulders, cannonballs.
- **Impacts:** dust and splinters where a shot lands. Buildings show damage: smoke below 50% hp and fire below 25% (new, for every building).
- **Sound:** heavy impacts from the impact pack we ship; a creak and thud for throwing; the gunship's report for the cannon.
- `models.bin` grows by about nine models (four engines, three of them with a wreck, and four Workshop levels).

## Showcase

`?scenario=siege`: each side gets a Workshop, side 0 at level 3 and each next side one level lower, with one of each engine it may have, in front of an enemy city with a Fort and a raised tower. It serves the e2e test and the release images.

## Compatibility

- `SNAPSHOT_VERSION` 13: the new columns (`deploy`), the shot list and the new kinds. The content fingerprint changes, so older saves and replays are refused.
- The determinism fixture is regenerated on purpose. Nothing else in the rules changes, except the new `siege` entries in existing units' bonuses.

## Tests (every rule gets one)

- content: schema checks for the new fields (`age` on buildings, `targets`, `minRangeMilli`, `deployTicks`, `flightTicks`, `rangeTenths`), and minimum reach below maximum reach.
- sim:
  - The Workshop cannot be placed in the Ancient age (`place.age`) and can be in the Classical age.
  - One per city; engines take their population; each level's training time and price; field repair (only idle, only on own land); heavy shot.
  - Rams ignore units; minimum reach blocks a shot; buildings come before units.
  - A shot in flight misses a unit that moved and always hits a building; the blast share.
  - The Trebuchet does not shoot before it is set up and does not move before it is packed.
  - The counter multipliers; engines do not count toward capture; attrition applies to them.
  - Snapshot and restore mid-flight and mid-set-up give the same hash.
- ai: it builds a Workshop in the Classical age at war, trains engines against a fortified city, and answers enemy engines.
- ui: the locked build tile and its tooltip; engine facts and population on the tiles.
- render: the Workshop recipe per level; projectile arcs (pure functions, as in `combat.test.ts`).
- e2e: `?scenario=siege` loads, the Workshop panel shows the engines and Siege Works, and a Trebuchet sets up.

## Plan of work (one branch, one change per piece; nothing committed without the owner)

Branch: `siege-workshop` (no milestone prefix).

1. **content:** the Workshop with `age`; the four engines; the `siege` class and its bonuses; Siege Works; engine levels with reach; `siege.ts` settings; schemas; `en.json` keys.
2. **sim, rules:** `place.age`; the Workshop's training speed, price, field repair and heavy shot; buildings-only targets, minimum reach and buildings first; capture strength without engines; tests.
3. **sim, shots and set-up:** the shot list, the `deploy` column, the set-up and pack commands, snapshot 13; tests and the regenerated fixture.
4. **protocol and ui:** the build option code and the locked tile; the Workshop panel; unit facts; the Set up button; reach rings; the alert; icons.
5. **render and assets:** the recipes (engines, wrecks, Workshop levels); animation, shots and impacts; building damage smoke and fire; sounds; `ASSETS.md`.
6. **ai:** Workshop, training, escort, set-up and the siege alarm; tuning with `ai-matches`.
7. **showcase and docs:** `?scenario=siege`, e2e, `CLAUDE.md` flags, `docs/progress.md`, release notes.

## Owner decisions (2026-12-11)

1. The Fort does not train engines.
2. There is no engine limit per Workshop. Engines count against population, 2 to 4 places each (Ram 2, Catapult 3, Trebuchet 4, Siege Cannon 4). The Workshop levels that used to raise the limit now give field repair, a lower price and heavy shot instead.
3. Shots fly, and moving units can dodge them.
4. The Trebuchet needs set-up.
5. The Gunpowder engine is called the Siege Cannon.

## As built (2026-12-11)

The rules, numbers, counters, levels and compatibility are as planned above. These parts differ:

- **Set-up is automatic.** A Trebuchet sets itself up when it has a building in reach or an attack order, and packs up when ordered to move. There is no Set up / Pack up button and no set-up progress on the health bar; on screen it rocks while it sets up or packs.
- **An order against a unit:** Rams and Trebuchets ignore it (they keep their current order). It is not turned into a move.
- **Not built yet:** the reach rings when an engine is selected, the age panel's "Opens:" line, the wrecks from the `-demolished` models (a destroyed engine falls like any unit), the level marks on the engine models, the half-built engine in the Workshop while it trains, and fire on badly damaged buildings. Smoke rises from one place below 50% hp and from two below 25%, for every building.
- **Crew:** one figure per engine, not two. A mini character is about 950 triangles, and engines are drawn many times. Engines are 1,500 to 2,500 triangles, Workshop levels 1,700 to 3,000. `models.bin` grew from 6.07 to 7.21 MB.
- **The alert** reads "Enemy siege engines near your buildings" without a city name, with a click to look.
- **The AI** does not hold engines at the back of a wave or keep the escort to their speed, and it does not choose the defence with the most reach first: engines march with the wave and take the nearest building in reach (rule 3). The Workshop comes at war, from the difficulty's age, once a Barracks stands (Easy from the Medieval age, Normal and Hard from the Classical age; Hard may build a second from the Medieval age). Engines are trained only at war, while the engines are fewer than 10% (Easy), 16% (Normal) or 20% (Hard) of the soldiers; it picks the newest engine it may have, and the one it has fewest of. Enemy engines in its land draw its defenders first; its own engines do not defend.
- **The showcase** (`?scenario=siege`): side 0 is in the Gunpowder age, at war with side 1, with a Siege Workshop at level 3 in front of its capital. A column of two Rams, two Catapults, two Trebuchets, one Siege Cannon, six Musketeers and four Swordsmen marches on a field 13 tiles before side 1's capital. Side 1 has a tower and a barracks 5 to 6 tiles out, toward the column, and four spearmen. Within a minute of arriving, the engines bring down the tower, the barracks and then the capital's hit points; taking the city is left to the player's soldiers.
- **Sound:** a heavy wooden blow for the Ram and for a throw (`impactWood_heavy`), a crash of stone where a stone lands (`impactMining`), and the existing cannon and blast for the Siege Cannon.

**Balance check** (`ai-matches -- --n 24 --seed 1`, with and without siege, `--no-siege`): there is little change. Captures are 0.1 a match either way, and the first capture comes at minute 24.3 against 24.2 (median of 3). Ticks average 1.56 against 1.53 ms. The AI builds 3.7 Workshops and trains about 12.6 engines a match (5.7 Rams, 1.2 Catapults, 1.4 Trebuchets, 4.3 Siege Cannons). Captures are too rare in these matches to measure the planned 10 to 20% change. That needs a longer run, or one against a human-like attacker.

**Tests:** content schemas; sim `siege.test.ts` (16 rules: lock and one per city, the Fort, population, levels and price, buildings only, buildings first, minimum reach, a shot in flight missing a unit that moved and hitting one that stood, set-up and packing, reach by level, counters, no capture strength, field repair, heavy shot, save and restore mid-flight) and `scenario.siege.test.ts`; ai (no engines at peace; a Workshop from the Classical age and engines at war); ui (the locked tile, engine facts, the siege alert); render (stone, blow and shell effects with the simulation's flight time, set-up rocking, a shape for every unit kind); e2e (the locked tile in the first age, the scenario's open tile and its level-3 Workshop panel).

**Found on the way:** the renderer made meshes only for the 14 unit kinds that had a fallback shape, so units of any later kind were never drawn, with or without models. Every kind now gets a shape (`unitShapes`), with a test.

## Later (not in this plan)

- Walls and gates, then the siege tower (the kit has `siege-tower`).
- An anti-unit Ballista (the kit has `siege-ballista`).
- Nation flavour: for example, a larger Gunpowder cannon for one nation, once nation powers are decided.
- Engines that can be captured; citizens who repair engines.
