# 0085: Soldiers that move, dressed by nation and level

Status: **in progress** (started 2026-12-23, `feature/v0.7.0`, not committed). Phases 1 to 3 are approved (2026-12-23). From phase 4 on the owner reviews everything together once all phases are done (2026-12-24).

Owner's request: every military unit looks shoddy; redraw them all to a real standard, phase by phase, as was done for the buildings.

## What was wrong

- Citizens, heroes and city guards are rigs. Soldiers were one solid model each: they slid over the ground and tipped over whole to strike.
- The Spearman and the Musketeer were the same figure in a modern helmet, the Musketeer with a pistol; the Archer was an unarmoured civilian; the Scout wore a police cap and went on foot.
- Apart from the special units, every nation's soldiers looked the same. A level that was paid for showed as 6% more size and a small cone.

## Direction (approved by the owner, 2026-12-23)

- The nation shows in the dress, the level in the arms and armour. Looks follow the **level bought** (decision 0050), not the age.
- The kind of soldier is told from afar by its outline.
- Drawing only: rules, balance, saves and replays stay as they are.

| Phase | Content | State |
|---|---|---|
| 1 | Rig, movement, `?scenario=army` | approved |
| 2 | Infantry: Spearman, Archer, Swordsman, Musketeer, Rebel; 8 nations, every level | approved |
| 3 | Cavalry and the Scout: a new horse | approved |
| 4 | The eight special units, with their levels | built, for review |
| 5 | Siege engines with moving parts and crews of their time; the Mongol heroes on the new horse (added by the owner, 2026-12-24) | built, for review |
| 6 | Ships | built, for review |
| 7 | Performance pass, release note with before and after pictures | built, for review |
| 8 | A battle film to present the game (owner request, 2026-12-23): two armies meet before a city, 5 to 10 seconds in high quality | built, for review |

## Phase 1: how it works

- **Models** (`tools/src/soldier-recipes.ts`): a figure is `unit:<look>:<part>`: limbs with the dress each one carries, the weapon in either hand as a part of its own, and for riders a horse with its legs apart. A rider is the same standing figure without legs, so figures on foot and on horseback share limbs in the file.
- **Drawing** (`packages/render/src/soldiers.ts`): all parts of a look are one mesh, and each vertex knows its joint. The vertex shader poses the figure from 16 numbers per soldier. One look is one draw call, where the heroes' rig takes one per limb.
- **Movement** (`packages/render/src/soldier-motion.ts`): every way of fighting has key poses (carry, guard, wind-up, blow, loading). The blow lands when the simulation's hit does. Melee soldiers have two blows, so a line does not strike as one. Strides follow the ground covered. A gunner with the enemy upon it thrusts.
- The clergy and the missionaries walk with the same rig, dressed as before.
- Spears, swords, lances, bows and long guns are now built in code. The Janissary and the Strelets carry long guns; the Strelets' axe is on the back.

## Phase 2: the infantry

`tools/src/infantry-recipes.ts` builds 119 looks: `unit:<kind>_<nation>@<level>` for the four kinds, and the Rebel. The renderer picks one by the side's nation and the level bought (`soldierModel` in `unit-looks.ts`).

- **Kind** by outline: the Spearman has a tall spear and a broad shield; the Archer a bow held level at the side, a quiver and soft headgear; the Swordsman a crest and, from its first level bought, a short cape; the Musketeer a wide hat, a long gun and a row of powder flasks. The Rebel is a townsman in a torn hood with a spiked cudgel and a torch.
- **Side**: tunic, shield face, crest and the panel over the armour are always the side's colour.
- **Nation**: the shapes of helmet, shield, spearhead, sword and bow, and the trim.
- **Level**: cloth, bronze, iron, steel, gilded steel. A Swordsman comes an age later and so starts in bronze. The Musketeer's one level brings a breastplate, gilding and a bayonet.
- **Layers**: a part may come as `<part>`, `<part>+` and `<part>++` (limb, nation's dress, level's gear), so what two soldiers share is in the file once.
- A nation has no looks past the level its special unit cuts off (England's Archer stops at level 2). Level 0 is always there.
- `?scenario=army` now gives the player the most levels, and each side after it one fewer: before, the player's own parade was the plainest.
- A musket's smoke is half the size of a cannon's: it used to hide the soldier who fired.

## Phase 3: cavalry and the Scout

`tools/src/horse-recipes.ts` builds the horse, `tools/src/cavalry-recipes.ts` the riders: 59 looks in the same scheme as the infantry, whose helmets, tunics, armour and shields they share.

- **Horse**: a rounded body, neck and head with mane, ears, eyes and bridle; coats by nation. Its neck, its tail and each of its four legs turn on their own, and the legs fold at the knee. The renderer folds whatever lies below the knee's height, so no piece may cross it (test).
- **Movement**: a gallop with each leg a beat after its neighbour; standing, the horse nods, swishes its tail and paws; to strike it rears with its forelegs folded and comes down with the blow. This takes 8 more numbers per soldier.
- **Rider**: sits up clear of the horse's head, with legs in the stirrups.
- **Light Cavalry**: a lance with a two-tailed pennon and an open horse; face and chest plates from the second level.
- **Heavy Cavalry**: crest, cape, shield and sword; its horse is under a cloth in the side's colour, then plates, then gilding and a plume.
- **Scout**: on horseback with a guidon, a short cape, a bedroll and bags. Its speed, sight and price are as before.
- The Mongol heroes got this horse in phase 5.

## Phase 4: the special units

`tools/src/special-recipes.ts`, 29 looks: `unit:<special>@<level>`, one for every level of the kind each unit replaces. They have one nation, so the name has none.

- Each keeps the outline that tells it from afar at every level: iron hat and tall bow, tall folded white hat, feathered beret, wide hat and boxed crossbow, white hood and glaive, fur-edged red hat and crescent axe, bow in the saddle, striped lance and lilies.
- Coats and tunics now take the side's colour; before, most of these units showed it only on their belt and base.
- Levels add armour and gilding. The Landsknecht's last level has a flame-bladed sword; the Janissary and the Strelets get a bayonet with their one level.
- The Landsknecht carries its sword upright beside the hat: over the shoulder it ran through the brim.

## Phase 5: heroes and siege engines

- **Heroes** (`tools/src/hero-rigs.ts`): all heroes are now drawn by the soldiers' rig, so those on foot also gained its walk and blows. Their dress is as in decision 0076. The four Mongol heroes ride the new horse: dun, then with bronze, a gilded pearl, a raven under silk. `heroes.ts` keeps only the aura rings and marks.
- **Engines** (`tools/src/engine-recipes.ts`): one look per level bought: Ram 4, Catapult 4, Trebuchet 3, Siege Cannon 2. Parts turn about their own joints: wheels, the ram's beam, throwing arms, counterweight, sling, barrel.
- **Crews** come from the soldiers' rig in their nation's dress. They push on the road, wind down the arm, load, and stand clear of the shot.
- **Drawing** (`packages/render/src/machines.ts`, poses in `engine-motion.ts`): as with soldiers, one mesh per look, posed in the vertex shader.
- **Timing**: a stone leaves when the arm lets go of it and still lands when the simulation says; its flight is drawn a little shorter for that.
- An engine that is lost breaks apart, with its men fallen beside it.

## Phase 6: ships

`tools/src/ship-recipes.ts`: Fishing Boat, Transport, War Galley and Gunship for 8 nations at every level, drawn by the same `machines.ts` with poses in `ship-motion.ts`.

- **Hull**: curved planking in one of three manners: western, southern or eastern. Nations of a manner share it in the file.
- **Nation**: the cut of the sail (square, lateen, battened), its badge, and the figure at the bow. A nation's level 0 fishing boats and transports have plain patched sails, so there some nations look alike.
- **Level**: patched canvas, whole canvas, gilded hems; shields, castles, more guns.
- **Movement**: sails fill and white water spreads with speed, oars pull and are held out of the water in a fight, nets are out while fishing.
- **Fighting**: archers on deck draw and shoot at the target. A Gunship lies across it, and only the battery on that side fires and smokes. In drawing only: the simulation's facing is as before.
- A ship that is lost heels over and goes down.

## Phase 7: performance

- **Cause of the slow frames.** Not the soldiers. Every frame the renderer uploaded the whole room of every instanced mesh of units and buildings, used or not: 30 MB a frame in the old build, 20 MB in the new one. When the upload queue filled up, one small write waited up to 0.4 s.
- **Fix** (`packages/render/src/copies.ts`): only the copies drawn are uploaded. Meshes with room for 1024 copies or fewer get a little more room, because Three.js keeps those in a uniform buffer that it writes in full for every pass of every frame. Now about 0.3 MB a frame.
- One long frame (about 0.4 s) remains within the first seconds of a match, when land and soldiers are drawn for the first time. The old build had it too.
- **Model file** (`packages/content/src/model-file.ts`): 20 bytes a triangle instead of 72: coordinates in steps of 1/5000 tile and a colour number. Colours are exact.

## Phase 8: the battle film

- 9.7 seconds, 1080p at 60 frames a second, no sound: France's army meets Türkiye's before a Turkish city, about 120 soldiers and engines a side, then the logo.
- The game's own simulation and renderer, with the balance as it is. Drawn frame by frame at 4K and scaled down, so it does not stutter. Not as in play: the camera goes lower than a player's can, the haze is thinner, and health bars and aura rings are hidden.
- `docs/media/battle-film.mp4` is the film, and `battle-film.webp` its small version, which plays in the README and the release note (owner request, 2026-12-24). The near-lossless master and the scripts that make them are in `tools/out/film`, which git ignores: they are only on the owner's machine.
- `docs/media/gameplay-siege.webp`, the clip at the top of the README until the cover film (decision 0094), was recorded again with the new soldiers (owner request, 2026-12-24): the same match (seed 11, Sundered Realms) played again in this build and staged the same way, with every level bought for the player's army and the camera nearer.
- `docs/media/gameplay-sea.webp`, the sea battle in the README, was recorded again the same way with the new ships (owner request, 2026-12-25): seed 3, Sapphire Isles, every level bought for both fleets, which sail closer together under a nearer camera.
- The release note's pictures of special units, clergy and missionaries were taken again with the new soldiers.
- Seen up close, a shell's smoke was a few flat hexagons that vanished at their largest. In the game too, it is now more and smaller puffs with shaded facets that thin out (`combat.ts`).

## Cost

- `models.bin`: 17.5 to 16.9 MB in phase 1, 20.6 MB with phase 2, 22.0 MB with phase 3, 23.1 MB with phase 4.
- Frame rate, old and new builds in turn on the owner's machine (WebGPU, 1400×860), averages: heroes scene at High (594 units, 4 runs each) 24.1 to 28.9 FPS; `?units=125` at Medium (528 units, 3 runs each) 23.7 to 32.5 FPS.
- With phase 2, same method, 3 runs each: heroes scene at High 20.2 to 23.3 FPS; `?units=125` at Medium 22.8 to 31.0 FPS. The slowest 1% of frames are a little slower than in the old build (5.5 to 4.7 FPS, and 6.5 to 5.4): to look into in phase 7.
- With phase 3, same method: `?units=125` at Medium 29.9 to 33.7 FPS; heroes scene at High 34.3 to 31.8 FPS, but the old build's three runs were 44, 31 and 28, so no clear difference. The slowest 1% are again worse than in the old build (8.8 to 6.6 and 10.5 to 5.6 FPS): phase 7 has to find out why.
- With phase 4, same method: `?units=125` at Medium 45.3 to 53.8 FPS, slowest 1% 12.3 to 14.1; heroes scene at High 41.7 to 44.7 FPS, slowest 1% 10.8 to 9.1. Both builds ran faster than in the earlier rounds, so only old against new within a round can be compared.

- With phases 5 and 6 `models.bin` grew to 29.8 MB. Phase 7's format brings it to 8.3 MB (1.6 MB compressed), less than before the redraw.
- With phase 7, same method, averages: `?units=125` at Medium (4 runs each) 28.8 to 72.8 FPS, slowest 1% 8.9 to 13.8; heroes scene at High (3 runs each) 29.5 to 57.2 FPS, slowest 1% 8.3 to 11.8.

## Known and left alone

- The model loader skips a model made only of the side's colour, so the coloured bases of citizens and city guards have never been drawn. Left alone: the owner approved the citizens as they look now.
