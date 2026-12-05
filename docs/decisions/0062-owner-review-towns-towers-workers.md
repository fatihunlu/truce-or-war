# 0062: Owner's review: towns, towers, workers, sounds, the watch panel and birds

Date: 2026-12-01. Status: proposed, waiting for the owner.

## Context

The owner played the phase 7 build and asked for seven changes (2026-11-30):

1. The city watch's defences reached into neighbouring buildings, such as fields beside a city centre.
2. The tower's archery look (a brown disc on a pole) did not read as anything. The bombard look needed the same care.
3. Citizens' work looked basic and jerky. Each work should show what is being done, smoothly, without getting complicated.
4. The city centre looked like a tower. It should look like a settlement and change through the ages.
5. The age and research sounds should be fuller and calmer, deep but not loud.
6. Flocks circled the same ring all match, which tired the eye.
7. The Guardhouse's upgrade button should be finer and sit on the right of the panel.

All of this is render, sound and interface. The simulation, saves and replays are not affected.

## Decision

1. **Defences inside the footprint** (`packages/render/src/buildings.ts`, `defenceLayout`).
   - The defences stand on a ring 0.2 tiles inside the building's own footprint, so they never reach a neighbour:
     - tier 1, a barricade in the middle of each side;
     - tier 2, walls from it toward the corners;
     - tier 3, a watch post on each corner.
   - A Guardhouse keeps its back to its own wall, and its door open in front.
   - On the new city centres, the defences become the town's palisade or walls. This replaces the layout in decision 0031 (which drew them 0.55 tiles outside the footprint).
2. **Tower looks per path and level.** Each upgrade path has a model for every level (`building:tower:<path>@<level>`). Below the first level, a tower keeps the plain look.
   - **Archery:** a second storey and a battlemented top with archers on it, one more archer on each of the first three levels.
     - Level 2 hangs the side's banner.
     - Level 3 gives the storey arrow slits and corner pennants.
     - Level 4 roofs the top as an open gallery.
   - **Bombard:** a broad, squat gun tower.
     - Its gun is a field gun on a carriage, with wheels and a tapered barrel, mounted on the platform. It still turns to its target and grows a little each level.
     - Level 2 hangs the banner, level 3 binds the storey with an iron band, and level 4 flies pennants.
   - Shots leave from the archers or the gun's muzzle.
   - This replaces the gallery, pole, pennant and gold bands of decision 0051.
3. **Citizens as a rig with tools** (`workers.ts`, `work-motion.ts`).
   - The citizen is cut at its joints like the city guards (decision 0053). A tool made for the game hangs in the right hand: a hammer for building, an axe for felling, a pickaxe for mining, a hoe for farming, a book for study.
   - Each kind of work is a short stroke of key poses joined by eased curves:
     - the hammer rises slowly and falls fast;
     - the axe and the pick go high with both arms and swing down, the body following;
     - the hoe chops while the farmer walks the furrow;
     - a reader turns a page now and then.
   - Citizens walk with a stepping cycle and breathe and look around when idle.
   - They ease between walking, working and standing over about a third of a second, and turn toward their work instead of snapping.
   - A farmer turns round smoothly at each end of the furrow.
   - The old motion tilted the whole model on a clipped sine, which jerked at every stroke.
4. **The city centre by age** (`tools/src/asset-recipes.ts`). One look per age, all within the paving, with the tallest building at the back. The front-right corner is left free for the nation's flag.
   - **Ancient:** a timber longhall with its hearth, huts, a fire, a pen and a log pile.
   - **Classical:** a pillared stone hall, stone houses and a fountain.
   - **Medieval:** a keep, a high-roofed hall, half-timbered houses and a well.
   - **Gunpowder:** a two-storey town hall, a clock tower, town houses and a fountain square.
   - The capital's cap on top is gone; the full-size nation flag marks a capital.
5. **Age and research sounds made in code** (`apps/web/src/synth.ts`). They replace the two interface clicks.
   - **A new age:** a low drum stroke under a warm major chord that swells and dies away, with a soft bell on top. It lasts about three seconds, in a small room reverb.
   - **A finished research:** two round wooden notes, a fifth apart.
   - Both are made at 22 kHz, since nothing in them is above about 2 kHz. They are made just after the first click, which takes about 0.1 to 0.2 s once.
6. **Birds visit and leave** (`birds.ts`, decision 0061).
   - A flock flies in from about 36 tiles away and wheels over its wood or lake for 40 to 75 seconds, on a centre that wanders and a circle that breathes. Then it flies off another way and stays away until its next visit, every 2.5 to 5 minutes.
   - Birds face the way they fly.
   - There are fewer flocks: 45% of the wood sites and 40% of the lake sites are left out, and flocks of a kind keep 32 tiles apart.
   - Flocks crossing the map are unchanged: their arc already brings them over the map only now and then.
7. **The watch in its own column** (`packages/ui/src/UpgradeUi.tsx`, `WatchUpgrade`).
   - The Guardhouse panel gets a "City Watch" column on the right. Its three tiers form a ladder (barricades, walls, watch posts), each with its guards and stability. The tiers done are lit in gold and the next is hatched.
   - Below the ladder is a gold upgrade card with the price and the time, or a progress bar while the upgrade runs.
   - The status column keeps the tier, the guards and what they are doing.

## Effect

- **Models:** 30 927 to 59 044 triangles in the set. `models.bin` grew from 2.1 MB to 4.05 MB, or 309 KB to 583 KB compressed.
  - The four city centres take about 14 400 triangles, the tower looks about 12 200 (the archers) and the citizen's rig and tools about 1 000.
  - Only a few city centres and towers are on screen at once.
- **Frame time** at a busy AI base after 90 seconds (seed 1, 1280×800): Low 7.0, Medium 11.6 and High 9.4 ms, in line with earlier measurements on this machine.
- **New tests:**
  - defences stay inside the footprint at every tier, add up tier by tier, leave a Guardhouse's back and door clear and do not overlap;
  - towers wear their path's look for their level (or the level below), and only a bombard tower mounts a gun, on its platform;
  - shot heights match the archers and the muzzle;
  - each work holds the right tool, has no joint jump between frames at 60 frames a second, and swings through a real stroke;
  - strokes join end to end; blending, turning at the furrow's end and turning toward work are smooth;
  - the built city centres keep inside the defences and clear of the flag and grow taller age by age;
  - every tower level has a look inside its footprint, and the citizen rig has every tool on the right arm;
  - the new sounds are full, low, never clip, and die away;
  - flocks visit a fifth to a half of the time and come back several times in half an hour.
