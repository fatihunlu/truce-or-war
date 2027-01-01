# 0092: Victory types and the Great Work

Status: **built** (approved 2026-12-29, all phases the same day, `feature/v0.8.0`, not committed; waits for the owner's review). Extends decisions [0025](0025-victory-and-score.md) and [0088](0088-conquest.md).

Owner's request: a choice of victory types when a match is set up, Conquest and Culture, each with a check mark, and room for a third later. Culture is won with a Great Work: a glorious building of the nation, chosen with care. Nothing is committed; the owner reviews everything together.

## Settled with the owner (2026-12-29)

- **Three Great Works per nation;** the player builds one of them. Türkiye's are the owner's choice: Topkapı Palace, the Sultan Ahmed Mosque and Hagia Sophia.
- **A team wins together** in team matches.
- **It is part of v0.8.0,** with a before and after in the release note.

## Why

- **Culture buys nothing.** In 40 AI matches (four sides, Normal, seeds from 1) the sides gathered 452,745 Culture and spent none: no price in the game asks for it. It only adds to the score.
- **Little war.** In 14 of those 40 matches no war was seen; in the others the first came at minute 22 (median). Half the matches ended on score.
- **It fits the clock.** A side of the Age of Discovery held 1,500 Culture and 300 Faith in 31 of the 40, the first at minute 24 (median). The AI was not saving for it.

## Victory types

| Type | How it is won | Default |
|---|---|---|
| **Conquest** | Hold an enemy capital for 2 minutes (as today) | on |
| **Culture** | Finish one of your nation's three Great Works and keep it standing for 4 minutes | on |
| A third | Later: one more row in the table | |

- Either or both can be on; the last one cannot be switched off.
- **The time limit stays in every match:** after 35 minutes the best score wins.
- With Culture off, the Great Work is not in the build menu and the AI does not build it. With Conquest off, a capital can still be taken, but starts no countdown.
- The choice belongs to the match setup, so saves, replays, a reload and Play again keep it. In the URL: `&victory=conquest,culture`. No choice in the URL means both.
- The guided first match has Conquest only.

## The Great Work: rules

Values are all our own. The materials and the strength were tuned in phase 8; the plan had 500 Timber, 400 Metal, 500 Wealth and 5,000 hit points.

| | |
|---|---|
| Opens in | the Age of Discovery |
| Price | 1,500 Culture, 300 Faith, 400 Timber, 300 Metal, 400 Wealth |
| Building time | about 90 seconds with as many citizens as can work on it; longer with fewer |
| Where | in any own city, 5 × 5 tiles like a City Center; one per side |
| Strength | 7,500 hit points, three times a City Center; does not shoot; can be repaired |
| Victory | 4 minutes standing after it is finished |

- **Every side is told** when one is begun, when it is finished and one minute before the end. Once finished, its place is shown to everyone, on the minimap too.
- **Destroyed, or its city taken:** it is gone, with its countdown and its price. It can be built again at full price.
- **Only a side at war with the builder can attack it.** Stopping an ally or a neighbour means breaking the peace first.
- **Too late to win:** when less time is left than building and holding take, the build tile says so.
- **Order within one check:** capitals, then Great Works, then the time limit.
- Paying with Culture does not lower the score, which counts what was gathered.

## Choosing one of three

- The Great Work's tile in the build menu opens a window with the nation's three works: a picture, the name and a line of its history. The player picks one and places it.
- **All three follow the same rules**, with the same price, strength and countdown. The choice is one of taste, so none is the "right" one and no balance hangs on it.
- One per side at a time. If it is lost, any of the three can be chosen for the next.
- The other sides read its name in the notices and in the match panel.
- The AI picks one from the match's seed, so its choice differs from match to match.

## The twenty-four works

Chosen by five rules:

1. **Recognised from above** by its outline, since the camera looks down, and unlike the other two of its nation.
2. **Finished before 1800**, in or near the age.
3. **Not a house of worship,** since the work can be destroyed in war and decision 0084 asks for respect. The owner made an exception for Türkiye's second and third. They are drawn with the same care as the temples, and no work of any nation is shown as a ruin: it goes down in dust and is gone.
4. **Not among the wonders of Rise of Nations.** That rules out Versailles, the Kremlin, the Porcelain Tower, the Terracotta Army and the Forbidden City.
5. **Not already in the game.** The Halls of Heroes of this age show a royal hospital, a gilded dome, a vineyard palace, a round hall with blue roofs, a lacquered gate and a gilded spire.

| Nation | First | Second | Third |
|---|---|---|---|
| Türkiye | **Topkapı Palace** (from 1459): gate with two pointed towers, Tower of Justice, courts, kitchen chimneys | **Sultan Ahmed Mosque** (1609-1616): a cascade of grey-blue domes, six slender minarets, a court of arcades | **Hagia Sophia** (532-537): one vast shallow dome between two half domes, rose walls with heavy buttresses, four minarets |
| England | **Tower of London** (from about 1078): white keep with four corner turrets, ring walls, moat | **Windsor Castle** (from about 1070): round tower on its mound between two walled wards | **Hampton Court** (from 1514): red brick gatehouse with its great clock, twisted chimneys, courts and a formal garden |
| France | **Château de Chambord** (1519-1547): four round towers and a forest of chimneys around a lantern | **The Louvre** (colonnade 1667-1674): four wings around a great square court, a long front of columns | **Carcassonne** (mostly 13th century): two rings of walls with pointed towers |
| Germany | **The Zwinger, Dresden** (1710-1728): Crown Gate in dark and gold, galleries around a garden court with fountains | **Heidelberg Castle** (from about 1214; great front 1601-1607): red palace fronts, a fat round tower, terraced gardens | **Brandenburg Gate** (1788-1791): twelve columns and a four-horse chariot, in its square |
| Russia | **Palace of Kolomenskoye** (1667-1672): a fairy-tale of timber, tent roofs, barrel roofs and onion tops, no two alike | **Peterhof** (from 1714): a stair of water with golden figures and fountains before a long palace | **Sukharev Tower** (from 1692): a stepped tower with a clock on a broad arcaded base, once a school of navigation |
| Mongolia | **Palace of Karakorum and its Silver Tree** (from 1235): a silver tree with serpents that pour drink and an angel with a trumpet | **Shangdu, the Xanadu of the poems** (1252-1256): walls within walls, gilded halls, the Khan's cane palace in its park | **The Khan's Wagon Palace** (13th century): a huge white tent on a wagon drawn by 22 oxen, with its camp |
| China | **The Great Wall at Jiayuguan** (from 1372): a fortress with towers over its gates, the wall running off on both sides | **Yellow Crane Tower** (first told of in 223, rebuilt many times): broad golden roofs with upswept wings, on a terrace | **The Old Observatory of Beijing** (1442): a high brick platform crowned with bronze globes and rings |
| Japan | **Himeji Castle** (1601-1609): white keep of many roofs with three smaller keeps, on a high curved stone base | **Osaka Castle** (1583-1597): dark keep shining with gold leaf, between broad moats | **Nijō Castle** (1601-1626): low linked palaces with golden gables, a garden with a pond, moats around |

- **Little is known of some looks.** Karakorum rests mostly on one traveller's account of 1254, and digs have shown that the site long taken for the palace was a temple. The Wagon Palace, Shangdu, Kolomenskoye, Hideyoshi's Osaka and the old Yellow Crane Tower are also known from texts, drawings or plans alone. They will be free interpretations.
- **The Silver Tree** stood inside the palace. In the game it stands in the court, where the camera can see it.
- **To keep apart from looks we have:** Peterhof is drawn around its water stair, away from Russia's Hall of Heroes; the Yellow Crane Tower is broad and golden, away from the pagodas of China's temples; the Wagon Palace is on its wheels, away from Mongolia's Hall of Heroes and its great tent.
- **Not taken though famous:** Notre-Dame, Cologne Cathedral, Saint Basil's, the Golden Pavilion (houses of worship); Neuschwanstein, the Eiffel Tower, Big Ben, Dolmabahçe (after 1800).

## A team wins together

Today every side wins alone (decision [0039](0039-match-formats.md)): in 2 v 2 a teammate's victory is your defeat.

- **Any victory of one side is its team's:** capital, Great Work or score. The result screen shows Victory to both.
- **On score, the team's points are added up,** and the better team wins.
- **Each side may build a Great Work.** The first countdown to end wins for its team.
- **A teammate's capital never counts as conquered.** As the rules stand, freeing a teammate's capital from the enemy makes it yours and starts your own countdown to victory. That is fixed in phase 1.
- **Alliances made during a match share no victory;** only the fixed teams do.

## The computer players

Without this the countdown would be won unopposed: today the AI does not even march to free a capital, and two AI sides alone on a map become allies and never fight.

- **It answers a countdown** by another side, of either type: it ends an alliance that stands in the way, declares war and marches on the Great Work or the captured capital. An ended alliance gives a minute's warning, as always, so 4 minutes leave time to get there.
- **It builds one itself:** saves Culture and Faith, picks its safest city, and keeps soldiers by it.
- Difficulty changes how fast it does both, through its present settings.

## Phases

| Phase | Content | Done when |
|---|---|---|
| 1. The choice, and team victory | Table of victory types, match setup, URL, saves and replays; the card with two check marks in the menu; the match panel shows the types in play; teams win together by every type | A match can be started with either type or both, a save keeps the choice, and a test shows both teammates winning |
| 2. The Great Work | Building, price, countdown, victory; the window with three works; notices, minimap, end screen; `?scenario=greatwork`; one stand-in look | A test for every rule; a match can be won and stopped by it |
| 3. The computer players | Answering both countdowns, building and guarding their own | AI sides win by Culture and also stop each other |
| 4. The first work of every nation | 8 works, the "First" column | Every nation has one; each told apart from above, in its footprint |
| 5. The second work of every nation | 8 works | The same |
| 6. The third work of every nation | 8 works, and the pictures of all 24 in the window | The same; no stand-in is left |
| 7. The show | Foundations, scaffolding and rising walls while it is built; fireworks, a crowd and a fanfare when finished; its fall; the work on the end screen | Seen in the game at every graphics level |
| 8. Balance and finish | 160 AI matches with both types, then each type alone, and 2 v 2; nations; speed; guided texts, README, both languages; the v0.8.0 release note with before, after and pictures | Goals below met, all checks green |

Drawing goes by rounds, not by nation, so the game is whole after each: after phase 4 every nation has a work of its own.

**Goals for phase 8:** Culture wins 20 to 35% of the matches, at least a third of finished Great Works are stopped, no nation wins far from its fair share, and a tick stays inside its budget.

**In the release note** (written as each phase ends, before against after): two victory types to choose from, against conquest alone; Culture that buys a Great Work, against Culture that only gave score; teams that win together, against each side for itself; computer players that march on a countdown, against ones that let it run out.

## Risks

- **Defending may be too easy** and Culture the best way every time. The hold time, the price and the hit points are single numbers.
- **Everyone against one:** a finished Great Work brings all sides down on the builder. That is wanted, but the builder must be able to win, hence the goals above.
- **The drawing is the bulk of the work:** 24 large models. The set is easier to keep even in quality when each round is compared as a whole.
- **Download size:** the model file is 3.0 MB; 24 works of two buildings' detail each add an estimated 0.7 to 1.0 MB.
- **Saves** made earlier in this version stop loading, as with every change of content.

## As built

**Where it lives**

- Victory types: `packages/content/src/victory.ts`; the choice is `MatchSetup.victories`, in saves, replays, reloads and the URL. Rules: `packages/sim/src/systems/victory.ts`.
- The works: `GREAT_WORKS` in `packages/content/src/great-works.ts`, three per nation id. Texts under `greatWork.<id>` in both catalogs. Pictures: `packages/ui/src/great-works/<id>.webp`, 480 x 360, about 15 KB each, taken from the models.
- Models: `tools/src/great-works-west.ts`, `-middle.ts` and `-east.ts`, on shared parts in `great-work-parts.ts`. Built like every other model with `build-assets`.
- The show: `packages/render/src/great-works.ts`. The AI: `packages/ai/src/great-work.ts`.
- To see it: `?scenario=greatwork&noai&nation=turkiye`, and `&ai=france,turkiye,japan` for the others' works.

**The show**

- **While it is built the walls rise** to the height the builders have reached, inside scaffolding with a ladder and a swinging crane. The model is cut in the vertex shader, so the 24 works need no extra models for their stages.
- **Finished in sight:** the scaffolding comes down, rockets go up for 16 seconds and townspeople dance for half a minute.
- **When it falls** it sinks into its own dust and leaves clean ground. No ruin of a real place is shown.
- **The match won by one:** the camera goes to it, rockets go up over it, and the result comes 7 seconds later with its picture. A click brings the result at once.
- Rockets, the fall and the dance are silent off screen and count as no battle for the music.

**What the AI does about a count**

- It reads only what every side is told: who counts, where, and how long is left.
- **It ends an alliance with a side as soon as that side begins a Great Work,** because the ending takes a minute, and makes none with one. A few thinks after the count begins it declares war, if it has at least four soldiers.
- **Everyone turns on the one who would win first,** and only on that one. The others make peace with each other until it is stopped; a player at war with them is offered peace too. At first every side went to war with every side that counted: on Expert, where four works stood at once, all fought all and 26 of 30 matches ended by Culture.
- **Its army gathers just outside the holder's land,** at least 30 tiles from the target. Each soldier leaves in time, at its own pace, to arrive with 105 seconds left: engines first, riders last. All sides read the same count, so they storm it together without talking to each other. The first version sent waves as they came, the second one pace for all: armies of 80 came half a minute apart and died one after the other against 90.
- **Gathering inside the border was worse still.** A soldier on foreign land loses 0.8% of its health each second, so a minute's wait cost half the army.
- Siege engines go straight for the work. The others fight their way to it and turn on it when no defender is near, or with a minute left.
- It guards its own work with every idle soldier, unless another side's count ends first.
- **It does not begin a Great Work while another side's is under way.** It would only come in second, and the materials buy the army that has to stop the first. So works come one after another, each with its own fight, instead of four in the same two minutes. A site that is not finished within 3 minutes no longer holds it back.

**A fault in combat found on the way.** Soldiers on attack-move, or fighting on their own, kept at the first building or citizen they had met until it was gone, even with enemy soldiers striking them. In one storm 187 attackers fell to 79 defenders who lost six. They now look for enemies who fight back first, then other units, then buildings, and leave a building or a citizen when a soldier, hero or officer comes in sight. A target the player names is still followed to the end. This changes every battle, so the balance below was measured with it.

## Balance

Every number is from matches between computer players, with the final values. Half of the matches in the rows of 320, 80 and 60, and all of Easy, Culture alone and Conquest alone, were played before the last change to the AI, the early end of alliances. A match with four sides is each for itself.

| Matches | Played | Culture | Capital | Score | Finished works stopped |
|---|---|---|---|---|---|
| Normal, four sides, both types | 320 | 24% | 47% | 29% | 130 of 233 (56%) |
| Hard, four sides (an earlier price) | 40 | 18% | 53% | 30% | 23 of 32 |
| Expert, four sides | 60 | 45% | 43% | 12% | 36 of 72 (50%) |
| Easy, four sides | 20 | 0% | 15% | 85% | 2 of 2 |
| Normal, 2 v 2 | 80 | 25% | 49% | 26% | 18 of 52 (35%) |
| Normal, four sides, Culture alone | 40 | 25% | – | 75% | 17 of 33 |
| Normal, four sides, Conquest alone | 40 | – | 43% | 58% | none built |
| 1 v 1, Hard against Normal | 50 | 58% | 0% | 42% | 3 of 32 |
| 1 v 1, Expert against Hard | 50 | 84% | 0% | 16% | 2 of 44 |

- **The goals:** Culture at 20 to 35% and a third of the works stopped are met on Normal and in 2 v 2. The first set of 160 matches gave 18%, the second, on other maps, 31%.
- **Fewer matches wait for the clock:** 29% end on score, against 54% before Great Works and about 73% in v0.7.0.
- **The levels keep their distance:** Hard beat Normal in 43 of 50 mirrored matches, Expert beat Hard in 37 of 50 (target 70 to 90%).
- **Before the last changes to the AI, Expert ended 26 of 30 matches by Culture.** A higher price only moved the problem: at 2,000 Culture hardly anyone built one on Normal. What helped was one target for everyone, armies that arrive together, and one work at a time.
- **While it saves for a Great Work the AI now moves workers to the material it lacks.** It used to look up the price of an age after the last one, found none and moved nobody.

**Speed:** played alone on the development machine, a match with four sides takes 1.4 ms a tick on average and 4 ms at the 95th percentile, of a budget of 10 ms. A few single ticks in a match take 100 to 430 ms: a large army sent to a place closed in by buildings plans a path for each soldier. That is older than this release and is left as it was.

**Open for the owner**

- **China wins too often and Japan too seldom.** Over the 320 matches (160 for each nation, a fair share is 25%): China 41%, Germany 31%, Mongolia 28%, England 25%, France 22%, Russia 22%, Türkiye 19%, Japan 13%. China and Japan came out the same in both sets, so it is not chance. Matches are now decided by armies, where China's 15% more population counts at once and Japan's calm and fishing hardly at all. The goal that no nation is far from its fair share is not met. The powers are unchanged: a proposal is 10% population for China and a second look at Japan's powers.
- **One against one, the first to finish nearly always wins.** With armies of the same size the defender has the edge, and there is no third side to help. A player who fights better than the AI can still stop it.
