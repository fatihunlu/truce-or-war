# Progress

**Current milestone:** M6, demo and launch preparation. Complete and waiting for the owner's gate approval. All M6 work is merged into `develop`: PR #8 (`m6/demo-and-launch`), PR #9 (`m6/static-deploy`) and PR #10 (`m6/repo-presentation`). The repository is public and the game is live at https://fatihunlu.github.io/truce-or-war/ (2026-11-28).
**M5:** approved by the owner on 2026-11-08 (PR #6 merged into `develop`). The owner will comment on match tempo later.
**M4:** approved by the owner on 2026-11-08 (PR #5 merged into `develop`).
**M3:** approved by the owner on 2026-11-08 (PR #4 merged into `develop`).
**M2:** approved by the owner on 2026-11-08 (PR #3 merged into `develop`).
**M1:** approved by the owner on 2026-11-07 (PR #2 merged into `develop`). Movement feel verified: "flows well".

## M6 plan

1. [x] `save-load`: versioned saves in IndexedDB, manual save and autosave, AI memory and the replay log included.
2. [x] `main-menu`: main menu with nation and difficulty, settings, loading saves from the menu.
3. [x] `assets-and-audio`: CC0 packs, verified at their source and listed in `ASSETS.md`; shared palette and scale; sounds.
4. [x] `guided-match`: a guided first match teaching economy, research, culture, police and diplomacy.
5. [x] `polish-and-performance`: loading states, error handling, performance pass, WebGL2 fallback check, removing the temporary resource button.
6. [x] `launch-docs`: `README.md`, `CONTRIBUTING.md`, `LICENSE`, asset license file, third-party notices, dependency audit, open-source checklist, gate report.

**Owner choices for M6** (2026-11-08): assets are downloaded here; static deployment is left for later, so that part of the M6 build list stays open; the nation keeps the name Türkiye.

**Owner playtest feedback** (2026-11-10), on `m6/demo-and-launch`, not committed yet: from now on nothing is committed without the owner's approval.
- [x] Workers per economy area: the resource bar shows workers and work places per resource (such as "4/4 workers" under Food), the city panel shows them per building kind ("Farm 3 · 4/4 Food"), and the building panel names the resource. Free places show in green.
- [x] Fields on hills looked broken: the ground is now levelled under every building (decision 0036).
- [x] The terrain looked like 8 pixels: new heights, ground shader, water, soft borders and fog, kit trees and rocks, adaptive detail (decision 0036).
- [x] Mining should look like digging at a rock face: every mine site now has a large crag behind it, and the Mine stands at its foot (decision 0036).
- [x] The placement ghost shows the building's own model, see-through and tinted green (red where it cannot go), over a faint footprint plate. Without models it stays a tinted box.
- [x] Rally flags: units leaving a training building go to its flag, and citizens start work when the flag is on a farm, camp or mine. Set it by right-clicking with the building selected (decision 0037). Saves from before this change no longer load (snapshot version 7).
- [x] Smart citizens are off by default (decision 0037).
- [x] Farmers work inside the field: the renderer moves a working farmer from its spot on the field's edge into a furrow, where it walks up and down (render only; the simulation keeps the edge spot). Units are drawn at 80% size, and the field model fills its 2x2 footprint.
- [x] Build bar (2026-11-12): the build menu is now a dock along the bottom of the screen, grouped by Economy, Civic, Military and City, with our own flat SVG icons for every building and resource (`packages/ui/src/icons.tsx`). Hovering or focusing a tile shows a tooltip with the description, the cost against the stock, build time, size, hit points, workers and output, income, territory, trained units, attack and placement rules; the facts come from `content` only (`packages/ui/src/build-facts.ts`, tested). Unaffordable tiles stay hoverable and say what is short. The categories are tabs (owner request, 2026-11-12), so more buildings and per-nation variety fit later; each tab counts what is affordable now, the open tab is kept in the UI store, and the guided match opens the tab that holds the building it points at. The inspected building moved to the same bottom dock (status, buildings in the city, training tiles, actions): training options are icon tiles with resource-icon prices and a tooltip of unit facts (`unit.<id>.desc`, `unitFacts()`), the queue shows unit icons, and the resource bar carries the same resource icons.
- [x] Main menu redesign (owner request, 2026-11-12): emblem and serif title over a contour-map background, a guided-match banner, nation cards with SVG flags and a one-line trait from the content comments (`nation.<id>.desc`), difficulty cards with icons and hints, a gold primary button, saved games with icons, switch-style settings and a filled volume slider (`packages/ui/src/menu-icons.tsx`). Same test ids, except the nation select became `menu-nation-<id>` buttons.
- [x] Eight nations (owner request, 2026-11-12): France, Germany, Spain, Japan, Greece and Sweden join Türkiye and England, each with its own batch table (decision 0038). Flags are content data (a few drawing layers per nation) that the menu renders as SVG and the renderer paints onto a cloth texture: every capital city centre flies its owner's flag on a tall pole, rippling, and a conquered capital changes flag with its owner. The rally flag is drawn smaller (scale 1.25 instead of 1.9).
- [x] Nation list and order (owner request, 2026-11-21): England, Türkiye, France, Germany, Mongolia, China, Japan, Russia. Spain, Greece and Sweden were replaced by Mongolia, China and Russia, each with its own batch table and flag; England is now the default (decision 0038). Older saves and replays are refused by the content fingerprint; the determinism fixture was regenerated. lint, typecheck, test (420), test:determinism, build, test:e2e (14) and test:determinism:browsers (3) pass.
- [x] Other sides nation dropdown (owner request, 2026-11-21): each other side on the menu chooses its nation from a dropdown instead of a strip of flags. The closed dropdown shows the chosen flag and name; the open list shows "random" and every nation with its flag and lean, fits the room below it, and works with the keyboard (arrows, Home/End, Enter, Escape). The e2e menu test picks France through it.
- [x] Own nation dropdown (owner request, 2026-11-21): the eight nation cards are replaced by one gold "You" row with the same dropdown (no "random" entry); the chosen nation's lean shows next to it. The New game card now fits a 900 px high window without scrolling.
- [x] Scrollbars (owner request, 2026-11-21): one game-wide style in `ui.css` instead of the browser default: a thin dark rounded track and a rounded gold thumb that brightens on hover and drag, no arrow buttons. Chromium and Safari use the `::-webkit-scrollbar` parts; Firefox gets the same colours from `scrollbar-color` (behind `@supports`, since Chromium ignores the parts once that is set).
- [x] Match panel and production strip (owner request, 2026-11-12): the left panel has a large clock with a pause icon button, an age banner with an age icon and colour, a gold advance button with the next age's icon and resource-icon price, a research row with a progress bar, three icon buttons (tech tree, score, menu), city rows with a city glyph, relations with each side's flag, and a territory bar. Under the resource bar a production strip shows everything the side is training, grouped by unit with the units coming and the furthest progress; the digest carries `production` entries for it (sim test added).
- [x] Match formats (owner request, 2026-11-12): a Match card on the main menu between saved games and settings offers 1 v 1, free for all with 3 or 4 sides, and 2 v 2, drawn as shield diagrams; teams start allied and stay so, with the AI never targeting a teammate (decision 0039). The side count now comes from the start message instead of a Worker constant.
- [x] Opponents' nations and the saves dialog (owner request, 2026-11-13): under the player's nation the menu lists every other side of the chosen format (ally or opponent) with a strip of small flags, so each AI nation can be chosen or left to the seed; the choice travels as `?ai=` and `MatchSetup.nations`, so replays and saves keep it. Saved games left the menu column and open as a dialog from the settings card; a failed load opens it with the reason.
- [x] Difficulty picker (owner request, 2026-11-28): the three difficulty cards became a segmented control in the side-row frame, gold when chosen like the Match cards, with rank chevrons (one, two or three lit) instead of leaf, scales and flame; the chosen level's hint shows once below. Same test ids.
- [x] Idle citizens button (owner request, 2026-11-28): moved from above the minimap to the end of the resource bar, with a citizen icon and a count badge; it glows and pulses gold while anyone is idle (no pulse under reduced motion). Click cycles through idle citizens and centres the camera; Shift-click selects all. Same test id.
- [x] Pause stops animation (owner request, 2026-11-28): `GameView.setPaused` holds the render animation clock, so walking, work poses, flags, patrols and the rally flag stop; the water ripples on that clock instead of the global shader time; combat sounds stay quiet. The camera still moves. Checked by comparing two paused frames in the browser.
- [x] Static deployment (owner choice, 2026-11-28; branch `m6/static-deploy`): GitHub Pages through GitHub Actions, released from `main` once CI passes there (decision 0040). The README names the address. Before the first release the owner makes the repository public (or uses a paid plan), sets Settings → Pages → Source to "GitHub Actions", creates `main` from `develop`, and allows `main` next to `develop` in the `github-pages` environment. Done by the owner on 2026-11-28: the repository is public and the game is live at https://fatihunlu.github.io/truce-or-war/.
- [x] Public repository presentation (owner request, 2026-11-28; branch `m6/repo-presentation`): a friendlier README with a play badge, CI and license badges and a screenshot (`docs/media/`), `SECURITY.md` (private reporting through the Security tab), `CODE_OF_CONDUCT.md` (adapted from the Contributor Covenant 2.1), issue forms for bugs (asking for a replay) and ideas, a pull request template, and a social preview image for the repository settings. Decision 0040 now says that `develop` must stay allowed in the `github-pages` environment.
- [x] Events with a place (owner request, 2026-11-28; branch `m6/event-locations`, not committed yet): city events point at their City Center (`CityStatus.tileX/tileY`), and a new "under attack" alert fires when own units or buildings lose hit points with a hostile side striking nearby (cosmetic, main thread, one per area every 20 s). Located lines are buttons that move the camera there, Backspace jumps to the latest one, and the minimap shows an expanding ring for each (decision 0041). The feed moved to the top right, off the resource bar. lint, typecheck, test (431), test:determinism, build and test:e2e (15, one new) pass.
- [x] Reachable building spots (owner request, 2026-11-28; same branch, not committed yet): placement refuses a spot that none of the side's citizens can walk to (`place.unreachable`, the ghost turns red with "Your citizens cannot walk there"), and builders choose a ring tile they can reach instead of the nearest one, which could be across water (decision 0042). Walkable regions are labelled from the nav grid and relabelled only after a footprint changes. 8 AI matches on seed 1, before and after: more sides reach Age 2 (97% against 88%) and Age 3 (75% against 63%), 0.44 ms per tick against 0.41. lint, typecheck, test (435), test:determinism (fixture unchanged), build, test:e2e (15) and test:determinism:browsers (3) pass.
- [x] Units no longer shove bystanders (owner report, 2026-11-28; same branch, not committed yet): a citizen sent through its own idle citizens pushed them aside. Separation now skips pairs of the same side where one unit is moving and the other stands still, so the walker passes through; two standing units, two moving units and enemies still push each other (`separation.test.ts`, regression test included). The golden hash and the determinism fixture were regenerated on purpose, so replays recorded before this change no longer verify. 8 AI matches on seed 1 finish, and sides reach Age 2 at minute 11.7 instead of 13.1. lint, typecheck, test (438), test:determinism, build, test:e2e (15) and test:determinism:browsers (3) pass.
- [x] Work highlight (owner request, 2026-11-28; same branch, not committed yet): with citizens selected, the own building under the cursor shows what a right click would do: a tinted plate and a pulsing ring (green: work there, gold: help build or repair, red: every place taken), a pointer cursor, and a hint by the cursor with the building, the action and its workers ("Woodcutter Camp · Right-click: work here · 2/5 workers"). It mirrors the simulation's choice (`taskFor`) and uses the same picking as the right click; the digest now lists `workPlaces` (workers and places per finished work building). Tests: `citizenTarget` in `selection.test.ts`, the digest list in `buildings.test.ts`, and the e2e economy test checks the hint on a new foundation. lint, typecheck, test (443), test:determinism, build, test:e2e (15) and test:determinism:browsers (3) pass.
- [x] Window and removal buttons (owner request, 2026-11-28; same branch, not committed yet): the tech tree, diplomacy, score and menu windows close with a round × in the corner (gold on hover, `ModalClose` in `packages/ui/src/modal.tsx`) and a gold-ruled header; research in progress is a card with a progress bar and a red "Stop" pill (refunds, as before); the building panel's Demolish and Cancel building are red-toned buttons with a line icon and the consequence underneath (no refund / price back). New line glyphs: `ActionIcon` in `icons.tsx`. Same test ids, plus `close-score`. test (443) and test:e2e (15) pass. Follow-up (owner request, same day): the Menu button shows three bars instead of the gear, which read as a flower at that size; the rally section shows one green line with a flag ("Rally point set") and a compact "Remove flag" pill with a ×, red on hover.
- [x] Resume after reload (owner request, 2026-11-29; branch `gameplay-polish`, not committed yet): a reload continues the match instead of starting it again (decision 0043). The Worker keeps a resume save per match in IndexedDB every 10 seconds, when pausing and when the page is hidden; the URL becomes `?resume=<id>`; the camera and the guided match's step come back too; the main menu offers Continue for the newest one. A finished match deletes its resume save. New tool `save-cost` measures save time and size (about 2 ms, 450 KB at minute 30). lint, typecheck, test (448), test:determinism and test:e2e (17, two new reload tests) pass.
- [x] City events (owner report, 2026-11-29; branch `gameplay-polish`, not committed yet): "You gained a city" came when a City Center foundation was placed, because the city count includes foundations. City events now read finished cities only (regression test). Every finished city flies its owner's flag, smaller (60%) than at a capital.
- [x] Parallel research (owner request, 2026-11-29; same branch, not committed yet): each finished Library researches one tech at a time, still one Library per city (owner's choice), so more cities research more at once (decision 0044, changes the brief's one-research rule). The AI builds a Library in every city. Snapshot version 8: older saves no longer load.
- [x] Academy (owner request, 2026-11-29; same branch, not committed yet): the University is shown as Academy (content id unchanged).
- [x] One farmer per Farm, places by city (owner request, 2026-11-29; same branch, not committed yet): a Farm takes one worker at twice the rate, and the resource bar counts the places the finished cities allow for Farms and the Academy (decision 0045). The determinism fixture and golden hash were regenerated. lint, typecheck, test (452), test:determinism, test:e2e (17) and test:determinism:browsers (3) pass.
- [x] Combat look and sound (owner request, 2026-11-29; branch `gameplay-polish`, not committed yet): guard, wind-up, swing and recovery timed to real blows, sparks at contact, arcing arrows from archers and buildings, musket flash and smoke, flinching, falling and sinking bodies; blade, steel, shield, bow, musket, arrow and fall sounds from what is on screen (decision 0048). The old tick sounds are gone; Kenney RPG Audio (CC0) is now used.
- [x] Box selection prefers soldiers (owner request, 2026-11-29; same branch): a box with soldiers in it selects only the soldiers, so citizens nearby do not join an army; without soldiers it selects as before (test).
- [x] Mine crags block (owner request, 2026-11-29; same branch): the rock face behind each mine is mountain in the simulation, so nothing is built on it and no unit or horse crosses it; renderer and simulation share its shape (decision 0046). Golden map regenerated.
- [x] The Fort trains soldiers (owner request, 2026-11-29; same branch): every unit of the Barracks and the Stable, under the same age rules (test).
- [x] Fog memory (owner request, 2026-11-29; same branch): enemy cities and borders seen once stay on the map and the minimap as last seen, faded, until seen again; the minimap now shows borders and marks cities; saves keep the memory (decision 0047). Determinism fixture regenerated. lint, typecheck, test (462), test:determinism, test:e2e (17) and test:determinism:browsers (3) pass.
- [x] Ages of the other sides (owner request, 2026-11-29; branch `gameplay-polish`, not committed yet): the relations list and the diplomacy window show each side's age as a coloured tag with its emblem.
- [x] Attack hover (owner request, 2026-11-29; same branch): with soldiers selected, an enemy unit or building of a side at war under the cursor shows a crossed-swords cursor and "Right-click: attack" with its name; enemy buildings also get the red highlight. Rebels count as hostile for right-click attacks (test).
- [x] Unit orders card (owner request, 2026-11-29; same branch): the selection panel lists units with their icons, and the orders (attack-move, stop, explore for scouts) are icon tiles with their shortcuts beside it.
- [x] Early unrest (owner report, 2026-11-29; same branch): starving now costs stability only after 60 seconds in a row, so spending the opening Food no longer brings Unrest in the first minute; Food turns red with a countdown and the feed warns (decision 0049, snapshot version 9, regression test).
- [x] Diplomacy icons (owner request, 2026-11-29; same branch): every diplomacy action and the answer buttons have their own icon and a tone (green offers, red war and betrayal); sides show their flag.
- [x] No "Select workers" (owner request, 2026-11-29; same branch): removed from the Academy and the Culture Center, the buildings whose workers go inside; citizens are sent in with a right click.
- [x] Score screen (owner request, 2026-11-29; same branch): rank with a trophy for the leader, flags, an emblem per column with a tooltip on how its points are earned, bars against the leader, the age by name with its points, the player's row marked; the end screen uses the same table. lint, typecheck, test (465), test:determinism, test:e2e (17) and test:determinism:browsers (3) pass.
- [x] Soldier upgrades (owner request, 2026-11-29; branch `gameplay-polish`, not committed yet): every military unit kind takes one level per age, bought with resources and worked out over time at a building that trains it; a level adds hit points, attack and armor (new: taken off each hit, at least 1 always lands) to every unit of the kind. A chip under each training tile shows the level, and its tooltip spells out the gains. Replaces the free bonus per age (decision 0050).
- [x] Tower paths (owner request, 2026-11-29; same branch): each tower takes one path, Archery (more damage, range, faster shots, volleys) or Bombard (slower shots that burst on the enemies around the target and break buildings), one level per age; gallery and pennant or a turning gun, gold bands per level; data-driven for future tower kinds (decision 0051). The AI buys both. Dock tooltips are now pinned to the screen, so the building panel no longer clips them (the training tooltip was hidden before). The selection panel stacks its orders under the units, clear of the build bar. Snapshot version 10; golden hash and fixture regenerated. lint, typecheck, test (474), test:determinism, test:e2e (17) and test:determinism:browsers (3) pass.
- [x] Build within borders (owner report, 2026-11-29; branch `gameplay-polish`, not committed yet): "Too far from a city" refused own land between 12 tiles and the border. Buildings that belong to a city may now stand anywhere on own land and count toward the nearest city; on allied land they still need an own city's border reach (decision 0052, regression test). lint, typecheck, test (474), test:determinism, test:e2e (17) and test:determinism:browsers (3) pass.
- [x] City watch (owner request, 2026-11-29; branch `gameplay-polish`, not committed yet): the Police Station is now the **Guardhouse** and its officers **City Guards** (names only; ids unchanged). In peace the guards keep a real round instead of walking circles: posts in front of the city's buildings and around the centre, about ten seconds at each post looking left and right, then on to the next; every few posts they walk into the Guardhouse through its open door and come out again. They find their way around buildings, defences, woods, rock and water. Guards are animated from their joints (legs and arms swing, the head turns on watch, the spear comes down on arrival; officers on duty lean and thrust). Guards and the Guardhouse change look with the age: spear and round shield, spear and tall shield, halberd and lantern, musket; timber watch post, columned stone house, stone with a watchtower, two-storey watch house. The tier defences take the age's material and leave the door open. `?scenario=watch` shows all four ages, one per side (decision 0053). Models grow to 2.12 MB. lint, typecheck, test (487), test:determinism, test:e2e (17) and test:determinism:browsers (3) pass.
- [x] Logo (owner request, 2026-11-29, approved the same day; branch `logo-revision`, not committed yet): a gold wordmark, TRUCE OR WAR, whose O is a ring with a sword thrust through it, cradled by olive branches tied with a red knot. It is the main menu's title. A small version on a dark tile is the browser tab icon, and the full O is the iOS home screen icon. The README and the social preview carry it. Lettering is Cinzel (OFL) turned into outlines; the emblem is our own drawing (decision 0054).
- [x] Terrain look, phase 1: light and atmosphere (owner request, 2026-11-29; branch `logo-revision`, not committed yet). Shadows, baked ambient light, ambient occlusion on High, neutral tone mapping, colour grade and vignette, distance haze. A graphics setting (Auto, Low, Medium, High): Auto picks by device and steps down while frames stay slow. Fixed: darker strips across lakes where see-through water quads overlapped at chunk edges (decision 0055). Next phases: water, mountains, ground, forests, map edge and unexplored land (`docs/design/terrain-look-plan.md`). Release notes collect in `docs/releases/v0.4.0.md`.
- [x] Terrain look, phase 2: water (2026-11-30; branch `logo-revision`, not committed yet). Lake colour by real depth (turquoise shallows to deep blue), shores that follow a smoothed shore field instead of the tile grid, with a sand beach and a wet band; waves from a scrolled slope map; on Medium and High also a sky reflection by viewing angle, sun glints and foam rolling in to the shore. Low keeps depth colour and one wave layer. About 0.1 ms a frame at any level (decision 0056). lint, typecheck, test (506), test:determinism, test:e2e (18) and test:e2e:webgpu (18) pass.
- [x] Terrain look, phase 3: mountains and rocks (2026-11-30; branch `logo-revision`, not committed yet). Mountains and mine crags are faceted low-poly rock meshes with crisp snow on high flat faces and gold ore seams on the crag faces; ore crystals on crags and mine sites; our own varied boulders at mountain feet, as scree and on hills replace the kit rocks. Crags are drawn as crags, no longer as mountains under a crag, so they stand lower. Faceted hills moved to phase 4. Up to about 1 ms a frame (decision 0057). lint, typecheck, test (518), test:determinism, test:e2e (18) and test:e2e:webgpu (18) pass.
- [x] Terrain look, phase 4: ground (2026-11-30; branch `logo-revision`, not committed yet). A finer heightfield (two points per tile edge, smoothed) with exactly flat building pads; layered ground where each layer has a reason (lush by woods and hollows, dry on hills, earth, gravel and rock by slope), no camouflage patches; rock read from three sides; a fine relief bump; gently faceted hills; soft trodden ground around buildings and faint paths between them; sparse clumps of grass, flowers and pebbles near the camera on Medium and High (toned down after the owner found the first version too busy). Low draws the ground at one point per tile corner, and software rasterisers skip the fine ground and its cover. Within about 0.4 ms of phase 3 (decision 0058). lint, typecheck, test (528), test:determinism, test:e2e (18) and test:e2e:webgpu (18) pass.
- [x] Terrain look, phase 5: forests (2026-11-30; branch `logo-revision`, not committed yet). Woods thick in the middle and thin at the edge, with small clearings; trees placed without rows; pines and broadleaf trees in clusters; crowns taller inside; bushes and young trees on the edge, logs and stumps on the floor; a gentle wind sway that stops when paused; from afar one faceted canopy per chunk instead of thousands of cones, built when first needed. Software rasterisers draw woods as canopies at any distance. About 40% more trees: up to about 1 ms a frame on Medium and High, and High loads about 0.9 s later (decision 0059). lint, typecheck, test (537), test:determinism, test:e2e (18) and test:e2e:webgpu (18) pass.
- [x] Terrain look, phase 6: map edge and unexplored land (2026-11-30; branch `logo-revision`, not committed yet). Owner's choices: clouds for unexplored land, hills and mountains past the edge. Past the edge, the edge's own land carries on for a few tiles, then hills and faceted ranges fade into a haze of the sky's colour. Lakes on the edge run on with their water. The land greys a little so the playable edge reads. Unexplored land lies under a drifting layer of stylised cloud, painted so that nothing under it shows, not even a silhouette. After the owner's review it is a faded grey mist with a soft edge, not bright white. Past the edge the clouds thin into scattered clouds, with the highest peaks above them. Nothing under the clouds is drawn, so the start of a match is about a third faster; other views are unchanged within the noise. Building the land past the edge adds about 0.14 s to loading (decision 0060). lint, typecheck, test (550), test:determinism, test:e2e (18) and test:e2e:webgpu (18) pass.
- [x] Terrain look, phase 7: ambient life (2026-11-30; branch `logo-revision`, not committed yet). The owner kept ambient life from the later ideas and dropped night, light moods, weather and tilt-shift. Ten building looks got a chimney from the town kit, with chimney smoke that drifts with the wind; a house fire burns low now and then, and city centres and buildings with someone working inside burn steadily (every level). Pale flocks wheel over woods, gulls over lakes, and now and then a flock passes across the map, under the clouds (Medium and High). Fish rings widen on deep water (Medium and High). Yellow and rust leaves fall near the camera at close zoom (High). All motion runs in the shader; frame times are unchanged within the noise (decision 0061). lint, typecheck, test (563), test:determinism, test:e2e (18) and test:e2e:webgpu (18) pass.
- [x] Owner's review of phase 7 (2026-12-01; branch `logo-revision`, not committed yet; decision 0062).
  - The city watch's defences stand inside the city centre's and the Guardhouse's own footprint, so they no longer reach into neighbours.
  - Towers have a model per path and level (archers on battlements; a gun platform with a field gun on a carriage).
  - Citizens are a rig with tools, and each work is acted out with eased strokes. Walking, working and standing blend, turns are smooth, and the jerky whole-body tilt is gone.
  - The city centre is a settlement with a look per age.
  - The age and research sounds are made in code: fuller and calmer.
  - Birds visit now and then instead of circling all match.
  - The Guardhouse panel has its own City Watch column with a tier ladder and an upgrade card.
  - The model set doubled to about 59 000 triangles (583 KB compressed); frame times are in line with before.
  - lint, typecheck, test (584), test:determinism, test:e2e (18) and test:e2e:webgpu (18) pass.
- [x] Formations (owner request, 2026-12-02; branch `logo-revision`, not committed yet; decision 0063). A group sent somewhere lines up there, facing the way it marched, instead of standing scattered. Three formations: Standard (a block about twice as wide as deep, the default), Line (up to 20 abreast) and Column (up to 3 abreast). Infantry in front, ranged behind, cavalry at the back; units keep their left-to-right order, so paths do not cross; spots on blocked ground move to open, reachable ground. With soldiers selected, a formation picker sits beside the orders; choosing one re-forms the selected soldiers at once and is used for later moves. Attack-moving soldiers return to their own spot after a fight; Shift-queued moves form at the last waypoint. Fixed on the way: re-ordering a group that was following a flow field lost the new flow field. Snapshot version 11; golden hash and fixture regenerated; saves and replays from before do not load. lint, typecheck, test (600), test:determinism, test:e2e (19) and test:determinism:browsers (3) pass.
- [x] Saved games window (owner request, 2026-12-03; branch `logo-revision`, not committed yet): on the main menu it is a fixed share of the screen (46% wide, 62% high, with a floor for small screens), centred, and the list scrolls inside it. Each save is a card; Load is a gold button with a play icon, Delete a red bin, and the window closes with the round × like the in-game windows. The in-game menu's save rows use the same buttons. An empty list shows a centred scroll and the message. lint, typecheck and the save and menu e2e tests pass.
- [x] Tech tree screen (owner request, 2026-12-03; branch `logo-revision`, not committed yet; decision 0064). The research fields have emblems on medallions in their own colours: a shield and crossed arms (Military), a sealed charter (Civic), a balance (Commerce), an armillary sphere (Science) and a lyre (Culture). The ages scroll as bands with a lane per field, and the current age is centred when the window opens and when the side advances. The gate to the next age sits right under the current age, with a bar per requirement, the price, what the age gives and a gold Advance button. Later gates preview their requirements. Cards glow when ready, show progress while researching, and have ticks and padlocks. Data driven for more ages. After the owner's review: the age medal strip on top is gone to save room, hover motion is 1 px, and the glows are softer. Completed ages fold into one-line summaries (the age's tally, a pill per field under its lane, lit where a tech is still ready); a click opens or folds them (owner request, same day). Release notes updated with a screenshot (`docs/media/tech-tree.jpg`). lint, typecheck, test (609) and test:e2e (19) pass.
- [x] Title screen (owner request, 2026-12-05; branch `logo-revision`, not committed yet; decision 0065). The main menu is a title screen over a scene of its own (`title-scene.tsx`): a valley at sunset with faceted mountains, a lake, a town at peace and a fortress at war; sparks rise and the layers drift with the pointer. Under the glowing logo is one menu on glass in a gold frame with a crest: Continue (when a match was left), Skirmish, Guided match, Saved games (with a count), Multiplayer (disabled, "Coming later") and Settings. Skirmish, Saved games and Settings are screens of their own, with Back and Escape. The player's own nation defaults to Random nation; the web app settles it from the match seed, so the match URL names a nation. The owner tried a wreath look and a plain panel look first and approved this one; the other looks were removed. The release notes show the menu before and after. Menu e2e tests follow the new screens.
- [x] Diplomacy window and fixed layouts (owner request, 2026-12-05; branch `logo-revision`, not committed yet; decision 0066). Diplomacy shows a card per other side, side by side. Each card has the flag in a gold frame, a stance seal, age, land share and score, a relation gauge with a mood word, a talks slot of fixed height, and three action tiles that never move (war or peace, alliance or its end, trade or its end). Each tile has its own emblem and the effect from content, or the reason it is not possible. War and betrayal still need a second click. The window's head sums up wars, allies and trade income. Helpers in `diplomacy-view.ts` are tested. The tech tree's research row now has a fixed height, with one slot per Library, busy or free, so starting research no longer pushes the tree down. Release notes have a diplomacy section with before and after images, and the tech tree images are retaken.
- [x] Browser tests in parallel shards (owner request, 2026-12-05; branch `new-look`; decision 0067). The `browsers` job hit its 15-minute limit on PR #16 (19 smoke tests, about 24 minutes software-rendered). CI now runs the smoke tests in four shards and the determinism check in its own job, side by side; `browsers` gathers their results, so the required check keeps its name. Expected about 10 minutes.
- [x] Long e2e tests in CI (2026-12-06; branch `e2e-slow-tests`; decision 0067). The graphics quality test failed on a CI run with "Test timeout of 120000ms exceeded": four long tests set a fixed 120 s, below CI's 180 s default, and software rendering needs about 200 s for this one. They now use `test.slow()` (180 s locally, 540 s in CI).
- [x] Social preview for the new look (owner request, 2026-12-06; branch `feature/sea-and-siege`, not committed yet). `docs/media/social-preview.jpg` (1280×640) is redrawn: the logo, the title screen's tagline, a Play button and the address over the title scene on the left, and a gold-framed in-game shot of a town at High quality on the right. The owner chose it over a poster of the title scene alone. It has to be uploaded again under Settings → General → Social preview. Work for `v0.5.0` collects on `feature/sea-and-siege`, and its release notes (with before and after images) in `docs/releases/v0.5.0.md`. The preview is not in them.
- [x] Ready research and readable prices (owner request, 2026-12-06; branch `feature/sea-and-siege`, not committed yet). The Tech tree button carries a gold badge with the number of techs that can start now (the sim's `ok`: in the age, prerequisites met, a Library free, the price in stock) and glows while there are any (no pulse under reduced motion). Resources have their own colours and new glyphs: Food a red apple, Timber a stack of logs, Metal steel ingots, Knowledge a blue book, Wealth a gold coin, Culture a violet mask (`packages/ui/src/icons.tsx`). Prices in the tech tree, the age gate, the quick advance button and the watch upgrade are chips with a larger icon and a bold amount, red when short; dock tiles keep plain amounts, since they have their own tooltip. Hovering a chip opens a styled tooltip at once (cost, stock, shortfall and the wait at the current income, such as "About 0:12 at 297/min"), and each cell of the resource bar opens one with stock, income, commerce limit, workers and warnings, in place of the browser's slow `title`. The tooltip floats in a portal, so scroll boxes never clip it (`hover-tip.tsx`, placement in `tip-place.ts`, tested). lint, typecheck, test (628), build and test:e2e (19) pass. Release notes: a section in `docs/releases/v0.5.0.md` with before and after images (`docs/media/research-ready.jpg`, `tech-tree-prices.jpg`, `resource-tooltip.jpg`).
- [x] Game menu redesign (owner request, 2026-12-06; branch `feature/sea-and-siege`, not committed yet). The owner found the in-game Menu window plain and out of step with the rest of the game. It is now a framed panel in the title menu's dress (gold frame, curled corners, the crest) over the match, which dims and softens behind it; a click outside or Escape closes it. On the left: a match card (flag, nation, age, clock, Paused and Guided match chips), a gold Back to the match row, Saved games with a count, Settings, and Main menu at the foot. On the right the chosen page: a dashed Save game slot above the saves in this browser; settings in Sound, Play and Display cards (the main menu's settings screen gets the same groups); and a leave page that says Continue picks the match up again, with Stay and a red Leave to main menu. The graphics choices in the window had fallen back to the window's plain grey left-aligned buttons; they now keep the track's look. New glyphs: `exit`, `quill`, `eye` (`menu-icons.tsx`); the window is `packages/ui/src/GameMenu.tsx`. Same test ids, plus `game-menu`, `game-menu-resume`, `game-menu-saves`, `game-menu-settings`, `game-menu-stay`; the graphics e2e test opens Settings first, and the main menu e2e test checks Stay. lint, typecheck, test (628), build and the six e2e tests that open the menu pass. Release notes: a section in `docs/releases/v0.5.0.md` with a before and after image (`docs/media/game-menu.jpg`).
- [x] Map types (owner request, 2026-12-06; branch `feature/sea-and-siege`, not committed yet; decision 0068). The brief listed more map types as out of scope; the owner asked for them now. There are four lands in `MAP_TYPES`, each a tuning of `MAP_GEN`:
  - **Heartland** is the old map and the default.
  - **Wildwood** has forest everywhere (about 44% of tiles), little water and 2 mine sites at home.
  - **Silver Sea** has a sea in the middle (a `sea` bowl) and lakes around it (about 21% water).
  - **Iron Ridges** has `ridged` elevation: mountain chains, with a 3-wide pass opened into every walled-in valley of 120 tiles or more. It has 4 mine sites at home, about twice the mine sites on the map, little forest and no lakes.

  Every map now has one start per side and a size by side count: 192, 224 and 256 tiles for 2, 3 and 4 sides. Duels start across the diagonal. Starts come from `START_LAYOUTS`. Heartland for four sides is the old `MAP_GEN`, and the golden map is unchanged. `map-stats` (now per land and side count, `--map`, `--players`): all 12 combinations give a valid map on the first attempt for 100 seeds, and about 99% of walkable land is reachable.

  Two generator edge cases are fixed: a mine hill reaching into the start clearing, and a hilly home without enough forest. The schema rejects a forest range wider than the fairness ratio.

  Stuck detection now measures progress along the route (the waypoint on a path, the field cost plus the next tile on a flow field), not in a straight line. Armies sent round a lake or ridge used to stop halfway (regression test in `nav.test.ts`).

  The skirmish screen has a Map card: the chosen land drawn large (`map-art.tsx`), the description, forest, water and metal against Heartland (`mapTraits`), and the size for the chosen format. Change opens a window (`MapPicker.tsx`) with every land as a card beside the focused one in full, so more lands fit without a new layout (owner request). Random land is first and the default; the app draws it from the seed when the match starts and puts it in the URL, so the sim never sees "random". The choice travels as `?map=`, `MatchSetup.map` and the start message. The game menu shows the land. `ai-matches` and `match` take `--map`, and `ai-matches` takes `--players`.

  8 AI matches per land, four sides, seed 1: all finish and replays verify. Age 2 is reached by 97%, 94%, 91% and 94% of sides, and age 3 by 78%, 59%, 75% and 72% (Heartland, Wildwood, Silver Sea, Iron Ridges). Metal gathered by minute 20 is 1470, 1091, 1446 and 1386. Iron Ridges ends by capital in 4 of 8 matches. Six duels each on Silver Sea and Iron Ridges also finish and verify.

  The content fingerprint changed, so older saves and replays are refused. The determinism fixture was regenerated. lint, typecheck, test (646), build, test:e2e (19) and test:determinism:browsers (3) pass. Release notes: a section in `docs/releases/v0.5.0.md` with `docs/media/map-types.jpg`.
- [x] The sea (owner request, 2026-12-08; branch `feature/sea-and-siege`, not committed yet; decision 0069). There is a Harbor on the shore, one per city. It earns 15 Wealth a minute (deliberately little, so wealth from the sea grows with the number of Harbors; owner, 2026-12-09) and trains fishing boats, transports, war galleys and gunships. Harbor Works has four levels (one per age). Each level raises corner towers (2, 3, 4, then 4 roofed), and the Harbor shoots only from them. Each level also adds boats (3 + 2 per level), trade (+3, +4, +5 and +6) and catch (+10% per level). Fishing boats work shoals near their Harbor and bring Food only while fishing, with a limit set by the Harbor. Transports carry 10 population (board and unload, with HUD commands). Ships sail on a sea grid. Every Harbor unit has one upgrade level per age. Sea Trade is learned once per side, at any Harbor, and raises every Harbor's trade (+75% at full; a Great harbor with all of it earns 57 a minute, under a Market's 60) and the Wealth commerce limit. The Harbor panel shows Works and Sea Trade as two tabs.
  - Two new lands: **Sapphire Isles** (an island per side) and **Sundered Realms** (straits split the land in two for a duel and in four for four sides). The validator checks that every start is on its own land, can place a Harbor from the first minute, and has the same number of shoals. `map-stats` passes 480 maps (80 seeds × 3 side counts × 2 lands). The land window now has four cards a row, so all seven fit.
  - AI: the Harbor comes in the opening on lands apart; the AI fishes, trains transports, ferries its waves overseas with warships, and buys Harbor Works and Sea Trade. Against a passive side on Sapphire Isles, Normal takes the capital between minutes 13 and 17.
  - Ship clicks (owner report, 2026-12-09): a ship in deep water could not be clicked, because clicks landed on the sea bed behind it. Picking now uses the water surface, and ships have a 1.6× pick reach.
  - Fixed on the way: trained units could appear in a pocket walled in by buildings and stay stuck (now they appear on the open side), and the AI sent builders who could not reach a site. Both have regression tests.
  - `?scenario=harbor` shows a Harbor per side at every level with its fleet.
  - Looks: code-built ships and Harbor levels (nine models, `models.bin` 6.07 MB), bobbing and sinking ships, deck volleys and broadsides, piers, and shoals with fish.
  - Snapshot version 12. The determinism fixture was regenerated (final hash unchanged).
  - Checks: lint, typecheck, test, test:determinism, build and test:e2e pass, the e2e suite including a new sea test.
  - Release notes: a section in `docs/releases/v0.5.0.md` with `sea-shore.jpg`, `harbor-fleet.jpg`, `harbor-levels.jpg`, `harbor-panel.jpg` and `sea-lands.jpg`.
- [x] Founding cities (owner request, 2026-12-09; not committed yet; decision 0070). A City Center may stand on unclaimed land up to 6 tiles past the border reach of a finished own city, but never on another side's land (`place.foreignLand`, `place.tooFarFromBorders`). Laying a new city's foundation clears the forest within 4 tiles (terrain and nav cost; saves keep it). The Worker sends the land as the player has seen it (`tiles` message). The view fells trees and bushes there, keeping stumps and logs, and the minimap recolours. The placement preview draws its plate and silhouette over trees. The cross-browser determinism fixture was regenerated for the rule. Checks: lint, typecheck, test, test:determinism, build and test:e2e pass. Release notes: "Room for new cities" with `city-founding.jpg` and `city-clearing.jpg`.
- [x] The side window, homecoming and a weaker Easy (owner request, 2026-12-09; not committed yet; decision 0071). A left click on another side's unit opens a window naming the unit and its nation, with that side's diplomacy card. After peace, opponents bring their soldiers and warships home from the land of sides they are not at war with: on the same land they march in column, across the sea a transport ferries them. A unit sent to a spot it cannot reach stops on the nearest shore instead of walking in place, and a unit boarding a ship walks to land in its own region. The army's share of the population cap is a difficulty value (Easy 10% at peace and 25% at war, Normal and Hard 20% and 45%), and queued soldiers count toward it. The determinism fixture was regenerated. Checks: lint, typecheck, test (705), test:determinism, build and test:e2e (20) pass. Release notes: "Know who you are facing" with `side-window.jpg`.
- [x] Siege: the Siege Workshop and its engines (owner request, 2026-12-11; built on `feature/sea-and-siege` at the owner's request, not committed; decision 0072). A Siege Workshop (one per city) opens in the Classical age. In the Ancient age its tile is greyed and locked in the Military tab. It trains the Ram (buildings only), the Catapult, the Trebuchet (buildings only; it sets up before it shoots) and, in the Gunpowder age, the Siege Cannon. Engines take 2 to 4 population each, with no other limit. Thrown and fired shots fly and can be dodged, and the shooters have a minimum reach. Engines take buildings first, are weak against riders and swords, and do not count toward capture.
  - Siege Works levels (one per age from the Classical age): faster training, then field repair, then lower prices and heavy shot. Engine levels add +0.5 tiles of reach.
  - AI: a Workshop at war, engines only at war and in proportion to the army, and enemy engines draw its defenders first. `ai-matches` with and without siege: little change (first capture at minute 24.3 against 24.2; 1.56 against 1.53 ms a tick).
  - Looks: Castle Kit engines with one crew figure each, a code-built Siege Cannon, and a Workshop look per level (`models.bin` 7.21 MB). Stones fly as long as the simulation's shot, rams strike, Trebuchets rock while setting up, and damaged buildings smoke. New siege sounds.
  - `?scenario=siege` shows a siege column bringing down an enemy town, with a level-3 Workshop at home. (A first version halted the column out of the engines' reach, so only the escort fought; its test now counts the engines' own shots.)
  - Fixed on the way: unit kinds after the first 14 were never drawn (no fallback shape, so no mesh); every kind now has one, with a test.
  - Snapshot version 13. The determinism fixture was regenerated.
  - Checks: lint, typecheck, test, test:determinism and build pass. The e2e tests pass with CI timeouts; locally, the two "renders with" tests take 1.1 min against a 60 s limit under software rendering, with or without engines in the stress spawn.
  - Release notes: "Bring down their walls" in `docs/releases/v0.5.0.md`, with `siege-assault.jpg` and `siege-workshop.jpg`.
- [x] Cover and README for 0.5.0 (owner request, 2026-12-13; branch `feature/sea-and-siege`, not committed yet). `docs/media/social-preview.jpg` (1280×640) is redrawn: one coastal city at peace on the left and under siege on the right, split by a gold seam through the logo's sword. It has to be uploaded again under Settings → General → Social preview. The README opens with a siege clip (`gameplay-siege.webp`), shows a sea battle (`gameplay-sea.webp`) and four stills, and its text now covers the six lands, siege and the sea. The towns come from computer-only matches played headless to minute 24; the two battles were staged by placing units into those saves, and the clips are the real game. GitHub shows no video files from a repository in a README, so the clips are animated WebP.

## M5 plan

1. [x] `relations`: relation scores (-100 to +100), Alliance state, trade flag, cooldowns, and commands for peace, alliance and trade.
2. [x] `alliance-and-trade`: shared vision, no attrition between allies, building on allied land, trade Wealth, trade ending at war.
3. [x] `diplomacy-ui`: diplomacy panel, proposals, responses with reasons, event feed.
4. [x] `ai-managers`: utility AI with economy, expansion, research, military, stability and police managers; replaces the M3 script; state kept in snapshots.
5. [x] `ai-diplomacy`: the AI proposes and answers, by balance of power and past behaviour, with reason codes.
6. [x] `difficulty`: Easy, Normal, Hard on the same code (decision frequency, scouting, resource advantage).
7. [x] `match-runner`: parallel headless matches, metrics report, 100 matches, Hard vs Normal, tuning, gate report.

## M4 plan

1. [x] `culture-center`: Culture Center with artists; one per city.
2. [x] `stability`: per-city stability, thresholds, production effects, culture, research, conquest, starvation and war pressure.
3. [x] `revolt`: revolts, the rebel faction, independent cities.
4. [x] `police`: Police Station, 3 tiers, autonomous officers.
5. [x] `render`: modular police props and cosmetic patrols.
6. [x] `hud`: stability display, police panel, warnings and events.
7. [x] `scenario-and-opponents`: the owner's scenario, scripted opponents using the new systems, gate report.

## M3 plan

1. [x] `research-and-ages`: four ages, five fields, 20-25 techs with prerequisites and typed effects (pop cap, commerce limits, city limit, border range, stat modifiers, unlocks); Library; one research at a time per side; age advancement from techs plus resources. (decision 0021)
2. [x] `military-and-nations`: Spearman, Swordsman, Archer, Light Cavalry, Heavy Cavalry, Musketeer with age gating and age upgrades; Barracks, Stable, Tower; Türkiye and England data with soldiers per production (1-3) and its cost and time trade-off. (decision 0022)
3. [x] `combat`: health, damage, original counter table; attack, attack-move, waypoint queue, stop; auto-targeting; towers and forts shoot; buildings take damage and citizens repair; per-pair Neutral/War state with a `declareWar` command (decision below). (decision 0023)
4. [x] `attrition-and-capture`: attrition on non-allied territory; city capture (city center at zero health plus superior strength in its radius), assimilation timer, territory transfer. (decision 0024)
5. [x] `victory`: capital, territory and score victories, match time limit, match-end state. (decision 0025)
6. [x] `scripted-opponents`: a fixed script in `packages/ai` (build order, research, army, attack waves, war declaration after a set time). (decision 0026)
7. [x] `protocol-and-render`: health bars, attack feedback, unit looks per kind and age, scout auto-explore. (decision 0027)
8. [x] `war-ui`: command palette (attack-move, stop, waypoints), tech tree with age advancement, declare-war button, score view, end screen. (decision 0028)
9. [x] `match-run`: headless full matches against the scripted opponents, pacing metrics, gate report.

**Owner choices for M3** (2026-11-08):
- Minimal war state now: each pair of sides is Neutral or War, matches start Neutral, `declareWar` is a command, and units auto-target only sides at war. Peace, alliance, trade, relation scores and AI reactions come in M5 on this model.
- M3 opponents follow a fixed script: build order, research, army and attack waves at the player's nearest city.

**Defaults I chose** (stop me if wrong): match time limit 30 minutes; territory victory at 40% of land tiles held for 2 minutes; capital victory after holding an enemy capital for 90 seconds. All are content values to tune in the match run.

**Gate feedback from the owner** (2026-11-08):
- An "Advance to the ..." button now sits in the match panel. One click advances the age; its tooltip lists what is still missing.
- The opponents attacked before the owner could train an army. They now each fight every other side, not three against the player, and they declare war one after another at minutes 10, 14 and 18. Waves come every 3 minutes (decision 0026).

**Next step:** the owner verifies the M6 gate (below) and publishes the `v0.1.0` release.

## Known issues

- WebGPU cannot be tested in CI. Headless bundled Chromium has no WebGPU device, so CI covers WebGL2 and the fallback. Use `pnpm test:e2e:webgpu` locally (decision 0004).
- The in-browser tick time is coarse (about 0.1 ms resolution in Workers). Use `pnpm bench` for precise numbers.
- `pnpm matches` still drives matches with random scripted orders (a stress test). `pnpm match` plays a real match against the M3 scripted opponents.
- Command latency is about 150 ms: the 2-tick input delay plus one tick of interpolation. There is no instant click feedback (such as a move marker) yet.
- Enemy buildings are shown only while in sight (no "last seen" memory yet).
- Flow-field builds cost about 8 ms each and cause single-tick spikes of up to about 18 ms (decision 0009). Average is far below budget.
- The `gh` CLI is not installed on the development machine, so PRs and CI runs have to be opened and checked by the owner, or `gh` installed.
- Placement checks that some citizen of the side can walk to the spot, not that the citizens sent there can (decision 0042). Builders who cannot get there still give up after a few failed walks, and a foundation can be demolished for a full refund.
- In headless matches no side has won by territory yet: 40% is hard to reach in 30 minutes. Unit tests cover the rule; tune it in M5 with real AI.
- Safari before 18.4 cannot decode Ogg sounds, so the game is silent there. The packs ship only Ogg.
- The AI sometimes demolishes a stalled construction site and places it again (seen on seed 1); check this in the M5 match runs.
- Most AI matches run to the 30-minute limit and end by score (84 of 100). See the M5 gate report.
- Long tests hit the 5 s default timeout on CI and on a machine under load (seen in M5). The limit is now 60 s in `vitest.config.ts`.
- City rows in the match panel are not clickable yet: select a city on the map to see its stability details.
- The ground stays levelled where a building stood after it is gone, and the levelling of an enemy building is kept after it leaves sight (decision 0036).
- Adaptive scenery detail only goes down during a match, never back up (decision 0036).
- A farmer is drawn inside its field but picked at its simulated spot on the edge, up to about a tile away, so clicking it in the field can miss.

## M6 gate report

### 1. What was completed

All six planned pieces on `m6/demo-and-launch`. Decisions 0034 and 0035 record the design.
- **Saves:** versioned saves in IndexedDB, manual save and autosave every 2 minutes, AI memory and the replay log included.
- **Menus:** main menu with nation and difficulty, settings kept in the browser, in-game menu, pause.
- **Assets and sound:** five CC0 packs built into one small model file by a repeatable tool, team colours, 13 sounds with a volume setting.
- **Guided first match:** 15 steps over a real match.
- **Polish:** loading and failure screens, a fallback when models cannot load, a dark map edge. The temporary resource button is gone.
- **Launch files:** `README.md`, `CONTRIBUTING.md`, `LICENSE` (AGPL-3.0, text from gnu.org), `assets/LICENSE.md`, `THIRD_PARTY_NOTICES.md` (generated).

### 2. Evidence (development machine, 2026-11-08)

- `pnpm lint`, `pnpm typecheck`, `pnpm build`: pass. The build is 3.2 MB.
- `pnpm test`: 394 tests in 34 files pass. `pnpm test:determinism`: 21 tests pass.
- `pnpm test:e2e` (bundled Chromium, WebGL2): 14/14. `pnpm test:e2e:webgpu` (Chrome, GPU): 14/14.

**Section 9, definition of done:**

| Item | Status | Evidence |
|---|---|---|
| 60 FPS on a mid-range laptop, 500 units | **Open: owner** | 140 FPS average in Chrome with WebGPU at 1600×900, close to the 144 Hz display cap, on this fast machine |
| Same hash on Chrome, Firefox, Safari | Done | `pnpm test:determinism:browsers` 3/3 in Chromium, Firefox and WebKit. WebKit stands in for Safari |
| 100 AI matches, no crash or lockup | Done | 100 of 100 finished; 10 replays re-verified, no mismatch |
| Hard beats Normal at least 70% | Done | 83 of 100 mirrored 1v1 games |
| Save gives the same hash as uninterrupted | Done | `save.test.ts`: state hash and AI commands, through a revolt and repeated save and load |
| Demo match ends in 20-30 minutes | Done, see risk | 22.5 to 30.0, average 29.6; 84 of 100 stop at the limit |
| New player completes the guide unaided | **Open: owner** | A bot finishes all steps in a real match in under 12 game minutes. That shows the steps can be done, not that the text is clear |
| Assets recorded in `ASSETS.md` | Done | Five packs, with sources and CC0 read from each pack |
| All UI text from the catalog | Done | Lint rule against hard-coded JSX text, catalog test |
| No original Rise of Nations material | Done | No such assets, names or tables in code or data |

**Open-source checklist:**
- Dependency audit: all 151 packages are MIT, Apache-2.0, BSD, ISC, MPL-2.0 or BlueOak-1.0.0, and compatible with the AGPL. The 7 that ship in the game are MIT.
- Secrets: pattern search of the tree and the history found none, and no key files are tracked.
- References: "Rise of Nations" appears only in `docs/design/` and `CLAUDE.md`. No personal paths or email in tracked files.
- Repository: private at the time of this report. Update 2026-11-28: the owner made it public and the game is deployed to GitHub Pages (decision 0040). The `private: true` in `package.json` stays; it only stops publishing to npm.

### 3. How to try it

```
pnpm install
pnpm dev                     # open the printed URL: the main menu
```

1. Play **Start guided match** to the end. Better still, ask someone who has never seen the game to try it without help.
2. Start a match, save from **Menu**, return to the main menu and load it.
3. On a mid-range laptop: `pnpm build && pnpm --filter @truce-or-war/web preview`, then open `/?bench` in the preview address and read the result after a minute.

### 4. What the owner must verify

- [ ] 60 FPS with 500 units on a mid-range laptop.
- [ ] A new player can finish the guided match without help.
- [ ] CI passes on the PR.
- [ ] You approve the demo.

These remain yours: legal review, a trademark check of the title, and whether `docs/design/` and `CLAUDE.md` should stay in the repository now that it is public, since they name the inspiration.

### 5. Usage

Usage on Pro: please add what `/usage` showed for M6 to `docs/budget.md`.

### 6. Deviations, risks, decisions

- **Static deployment is done** (2026-11-28, PR #9): GitHub Pages through GitHub Actions, released from `main` once CI passes there (decision 0040).
- **Match tempo is untouched,** waiting for your comments: most matches end by score at the limit.
- **Horses are built from boxes:** the packs have no mounts. They are the weakest-looking models.
- **Sounds were not heard during development;** they are checked only by the tests that the game keeps running.
- **Safari before 18.4 has no sound,** because the packs ship only Ogg.
- **Packs were downloaded by the owner:** the pack site refuses automated downloads. An early attempt here reached a signed link by repeating the browser flow; it was not used.

### 7. Proposed next step

After approval: the `v0.1.0` release and your playtest notes on tempo. Stage 2 starts from section 10 of the brief.

## M5 gate report

### 1. What was completed

All seven planned pieces, one commit each, on `m5/diplomacy-and-ai`. Decisions 0032 and 0033 record the design.
- **Relations:** scores from -100 to +100, Neutral, War and Alliance, trade pacts, offers that lapse, and cooldowns against spam.
- **Alliance and trade:** shared vision, no attrition between allies, building on allied land, Wealth from trade, trade ending at war.
- **Diplomacy UI:** a panel on **O**, offers with Accept and Decline in the match panel, answers with reasons, event messages.
- **AI managers:** economy, building and expansion, research, military, police and diplomacy, scoring their options. The M3 script is gone.
- **AI diplomacy:** answers by balance of power and past behaviour, with a stated reason; makes offers; chooses its own wars. Minutes 10, 14 and 18 are now the earliest it may choose war.
- **Difficulty:** Easy, Normal and Hard on the same code, by decision frequency, scouts and income. `?difficulty=` until the M6 menu.
- **Match runner:** `pnpm ai-matches`, parallel, with a metrics report.

### 2. Evidence (development machine, 2026-11-08)

- `pnpm lint`, `pnpm typecheck`, `pnpm build`: pass.
- `pnpm test`: 379 tests in 32 files pass. `pnpm test:determinism`: 21 tests pass. `pnpm test:e2e`: 7/7. `pnpm test:determinism:browsers`: 3/3 (Chromium, Firefox, WebKit).
- `pnpm bench` (500 units): 1.34 ms average tick, max 13.2 ms.
- **100 AI versus AI matches** (`pnpm ai-matches -- --n 100 --seed 1`): 100 finished, 0 crashes or lockups; 10 replays re-verified with no mismatch.
- **Hard versus Normal, mirrored 1v1** (`--n 50 --seed 1000 --mirror`, 100 games, sides swapped on each map): Hard won 83 (83%).
- **The AI plays every system**, per four-side match on average:
  - culture: 6.1 Culture Centers and 2,523 Culture gathered;
  - police: 4.8 stations and 0.5 upgrades;
  - diplomacy: 6.8 trade pacts, 3.0 alliances, 1.7 peaces, 2.7 war declarations, and refusals with reasons.
- **Length:** 29.6 minutes on average, shortest 22.5, longest 30.0. 84 matches ended by score and 16 by capital.
- **Ages:** Classical at minute 6.4 by 100% of sides, Medieval at 13.3 by 95%, Gunpowder at 23.6 by 70%. The targets are 5, 12 and 20.
- **Speed:** 0.69 ms average per tick, simulation and AI together, with 21 matches running at once.

### 3. How to try it

```
pnpm dev                     # open the printed URL
```

1. Play a normal match. From minute 2, offers arrive in the top-left list. Press **O** for the diplomacy panel.
2. Accept a trade, then offer an alliance a while later. Trade raises trust, and trust opens the alliance.
3. Offer an alliance too early, or after declaring war, and read the reason you get back.
4. Break an alliance and watch the other sides' relation scores drop.
5. Compare levels: `?difficulty=easy` and `?difficulty=hard`.
6. Headless: `pnpm ai-matches -- --n 20 --seed 1`, and `--mirror` for Hard versus Normal.

### 4. What the owner must verify

- [x] Diplomacy decisions matter in a 4-side match (owner approved and merged PR #6, 2026-11-08).
- [x] CI passes on the PR.

### 5. Usage

Usage on Pro: please add what `/usage` showed for M5 to `docs/budget.md`.

### 6. Deviations, risks, decisions

- **Most matches end by score at the time limit** (84 of 100). The average length meets the gate only because the limit stops the match; sides rarely finish each other off. Limiting each AI to one ally raised wars from 1.9 to 2.7 per match but did not change this. Mirrored 1v1 games all end by score, so Hard's 83% mostly reflects its economy. This is the main balance question for your playtest.
- **Revolts are rare in AI matches:** 4 of 100 matches had one, and no city went independent, because the AI seldom holds conquered cities under pressure.
- **Ages are about 1-3 minutes behind their targets.**
- **Balance of power uses the public score,** so the AI obeys fog.
- **Hard's better scouting is more scouts,** and it still obeys fog.
- **All numbers** are first guesses to tune with your playtest.

### 7. Proposed next step

After approval: M6, demo and launch preparation, starting with save and load and the main menu. If matches feel too passive, tune AI aggression first.

## M4 gate report

### 1. What was completed

All seven planned pieces, one commit each, on `m4/culture-stability-police`. Decisions 0029-0031 record the design.
- **Culture Center:** one per city, up to 5 artists, and Culture only comes from artists.
- **Stability** (0029):
  - each city moves one point per second toward a target;
  - artists, research and police raise it; recent conquest, starvation, enemy soldiers, nearby war and an ongoing revolt lower it;
  - Calm 60+, Unrest 30-59 (75% output and training), Revolt below 30 (40%).
- **Revolts** (0030):
  - rebels arrive in waves and march on the city centre; they are hostile to every side;
  - a revolt unresolved for 3 minutes makes the city independent, and it can be retaken like an enemy city;
  - a capital that breaks away does not end the match.
- **Police** (0031):
  - one station per city, three tiers: 2 / 4 / 6 officers and +5 / +10 / +15 stability;
  - officers exist only during a revolt or attack, fight on their own within the city, cannot be selected or ordered, are about half as strong as same-age infantry, and return 30 s after dying.
- **Looks:** the city centre and the station gain barricades, then walls, then watch posts with each tier. Officers walk cosmetic patrols in normal times.
- **HUD:** a city list with stability bars, a stability breakdown in the building panel, a police panel with the upgrade button, and event messages.
- **Scenario and opponents:** `?scenario=unrest`; the scripted opponents now build a Culture Center and a Police Station, assign artists, and upgrade police in unsettled cities.

### 2. Evidence (development machine, 2026-11-08)

- `pnpm lint`, `pnpm typecheck`, `pnpm build`: pass.
- `pnpm test`: 322 tests in 31 files pass. `pnpm test:determinism`: 21 tests pass.
- **Tests cover all stability thresholds, officer activation, despawn, non-selectability and revolt paths:**
  - `stability.test.ts` (13): exact threshold boundaries, output and training effects, every term that raises or lowers stability, the scenario;
  - `revolt.test.ts` (11): waves, cap, recovery, independence, capitals, retaking, determinism;
  - `police.test.ts` (18): tiers, upgrades, activation on revolt and attack, despawn, staying in the city, no commands, 40-50% strength in every age, return after death, losing the station;
  - `selection.test.ts`: officers cannot be clicked or box-selected.
- **Cosmetic patrols have no gameplay state:** they exist only in `render`, no officer entity exists in peace (tested), and reading the render snapshot and digest leaves the hash unchanged (tested).
- **Determinism still passes:** `pnpm test:determinism:browsers` 3/3 on the re-recorded fixture (Chromium, Firefox, WebKit), restore tests mid-revolt and with officers out, and every `pnpm match` replay verifies.
- e2e: `pnpm test:e2e` 7/7. The new test opens the scenario and checks the unsettled city and the new buildings. A browser screenshot showed tier-3 props and patrols drawn correctly (WebGL2).
- **Performance** (`pnpm bench`, 500 units): moving 1.37 ms average, max 12.9 ms; at war 0.63 ms average, max 13.5 ms.
- **Full matches** (`pnpm match`, seeds 1-4):

  | Side 0 | Result |
  |---|---|
  | passive | an opponent wins by capital at minutes 15.4-17.3 |
  | scripted | score wins at 30:00 |

  Revolts are rare in these matches: only one city-minute of revolt in eight matches, and the lowest stability was 15. The script rarely conquers and holds cities, so the scenario is the better test of this system for now.

### 3. How to try it

```
pnpm install
pnpm dev                     # open the printed URL, then add ?scenario=unrest&noai
```

1. **The scenario** (`http://localhost:5173/?scenario=unrest&noai`): you have just conquered a city (City 2 in the top-left list). It starts at 35 and is sliding toward Revolt, and ten enemy spearmen are marching on it. Your army is at the capital. You have resources for one or two choices.
2. Select the citizens in City 2 and build a **Police Station** (one per city), then a **Culture Center**, and send citizens to work in it as artists. Or march your army over instead. Try each and compare.
3. Click a city centre to see **why** its stability moves. Click a Police Station to upgrade it and watch barricades, then walls, then watch posts appear around the city.
4. Do nothing in City 2 and watch it fall into Revolt: rebels appear, officers come out on their own, and after 3 minutes the city breaks away.
5. Try to click an officer: you can't. In peace they walk around the station as a patrol.
6. A normal match still works: `http://localhost:5173/`.

### 4. What the owner must verify

- [x] Police and army create a real strategic choice (owner approved and merged PR #5, 2026-11-08).
- [x] CI passes on the PR.

### 5. Usage

Usage on Pro: please add what `/usage` showed for M4 to `docs/budget.md`.

### 6. Deviations, risks, decisions

- **The rebel side is an extra row in the side tables** (0030). It keeps combat free of special cases.
- **Rebels have flat stats**; later ages send more of them instead of stronger ones.
- **Officers are 50% of infantry before bonuses,** the top of the brief's 40-50% range, because rounding pulls low attack values down.
- **Starvation needs both low stock and low income** (0029), since the game has no food upkeep.
- **Upgrade times and all values** are first guesses to tune with your playtest.
- **Opponent build order:** the Culture Center and Police Station now come before the Barracks. This delays their first soldiers a little.
- **Opponent workers:** while saving for an age, the script now moves workers only to what the price still lacks. Without this, the Culture Center drew workers away and metal income stopped.

### 7. Proposed next step

After approval: M5, diplomacy and AI. Start with relations, trade pacts and alliances on the existing war model, then the AI managers and the headless match runner.

## M3 gate report

### 1. What was completed

All nine planned pieces, one commit each, on `m3/ages-and-war`. Decisions 0020–0028 record the design.
- **Research and ages** (0021):
  - four ages and a five-field tree of 23 techs, with prerequisites and typed effects;
  - the Library; one research at a time;
  - advancing an age needs techs spread over fields, some from the age before, plus a price.
- **Soldiers and nations** (0022):
  - six soldier roles over four ages, with an original counter cycle (spears beat cavalry, cavalry beats ranged, ranged beats infantry);
  - upgrades from age and research;
  - Barracks, Stable and Tower;
  - Türkiye and England produce 1–3 soldiers per production, by unit and age, with a cost and time trade-off.
- **Combat** (0020, 0023):
  - every pair of sides is Neutral or at War; matches start Neutral and attacks need a declaration;
  - orders: move, attack, attack-move, queued waypoints, stop;
  - soldiers find targets on their own; towers, forts and city centres shoot;
  - buildings can be destroyed, and citizens repair them.
- **Attrition, capture and assimilation** (0024):
  - units lose health on another side's territory;
  - a city centre at zero hit points falls to the strongest side at war with its owner nearby, if that side outnumbers the owner's soldiers there;
  - the whole city changes hands and produces nothing for a minute.
- **Victory** (0025):
  - capital victory: hold an enemy capital for 90 s;
  - territory victory: hold 40% of the land for 2 minutes;
  - score victory: the highest score at the 30-minute limit;
  - a finished match stops.
- **Scripted opponents** (0026):
  - a fixed script plays through the same commands as you and sees only what its side sees;
  - it builds an economy, researches, ages up and trains an army, then declares war at minute 9 and sends attack waves.
  - The script exposed movement and task bugs, now fixed (units re-plan or give up when stuck), and led to a new `demolish` command.
- **Rendering** (0027):
  - health bars; strike animation; soldiers grow and gain a crest with each age; fallen city centres sink;
  - scouts explore on their own.
- **War HUD** (0028):
  - a match panel with clock, age, research, relations with Declare war, and victory progress;
  - command palette, tech tree, score view, event feed and end screen;
  - right-click attacks, Shift queues waypoints, Ctrl attack-moves.

### 2. Evidence (development machine, 2026-11-08)

- `pnpm lint`, `pnpm typecheck`, `pnpm build`: pass.
- `pnpm test`: 275 tests in 28 files pass. `pnpm test:determinism`: 21 tests pass.
- **Tests cover research prerequisites, age advancement, counters, attrition, capture and every victory path:**
  - `research.test.ts` (16): prerequisites and age gates; one research at a time; price, refunds and a lost Library; every kind of effect; the age requirements (techs, fields, previous age); reaching the final age through the whole tree; snapshot mid-research.
  - `military.test.ts` (11): roster and counter cycle; age gating; soldiers per production by nation and age, with its trade-off; refunds; population; nation assignment; upgrades reaching existing units.
  - `combat.test.ts` (16): Neutral start and declarations; no fighting without war; duels follow the counter cycle; counter damage; move versus attack-move; waypoints; chasing and stop; civilians; towers; destroyed buildings and fallen city centres; determinism mid-battle; command encoding; scout exploring.
  - `capture.test.ts` (7): attrition rate and safe land; capture needs zero hit points, war and superior strength; the city transfers and assimilates; capital ownership; capture by fighting.
  - `victory.test.ts` (8): capital (and its reset), territory (and its reset), score at the limit with ties, score parts, kill credit, the finished match stops.
  - `movement-recovery.test.ts` (5) and `scripted.test.ts` (4): stuck units, unreachable tasks, demolish; the opponent progresses, declares war on time, is deterministic, and wins a full match.
- **Determinism tests still pass:**
  - `pnpm test:determinism:browsers`: 3/3; Chromium, Firefox and WebKit match Node on the re-recorded fixture;
  - every `pnpm match` replay re-verifies from scratch, and `pnpm matches` replays verify.
- e2e: `pnpm test:e2e` 6/6. The new "ages and war HUD" test checks the tech tree, declaring war, the score view and the command palette.
- **Performance** (`pnpm bench`, 500 units):
  - moving: 1.59 ms average tick, max 17.9 ms;
  - at war and fighting (`--war`): 0.84 ms average, max 12.4 ms;
  - a full match against three opponents: 0.12–0.36 ms per tick.
- **Full matches** (`pnpm match`, seeds 1–6). Every match ended, and every replay verified:

  | Side 0 | Result |
  |---|---|
  | passive (absent player) | an opponent wins by capital at minutes 13.9–17.1 |
  | scripted (fights back) | 2 capital wins (minutes 24.2 and 29.0), 4 score wins at 30:00 |

  Ages entered, all sides: Classical at minutes 5.5–8.1, Medieval at 11.3–16.6, Gunpowder at 20.4–29.9. The targets are 5, 12 and 20.
- Screenshots checked in a real browser: match panel, event feed, tech tree with effects and age requirements, score view; no console errors.

### 3. How to try it

```
pnpm install
pnpm dev                     # open the printed URL
```

1. Build your economy as in M2, then a Library. Press **T** for the tech tree; click a green tech to research it. After two techs in two fields, advance to the Classical age at the bottom of the tree.
2. Build a Barracks (and a Stable from the Classical age). A tag such as ×2 means one production yields two soldiers for your nation in this age.
3. The opponents declare war one after another, at minutes 10, 14 and 18, on every other side. Each one attacks its nearest enemy every 3 minutes. Health bars appear on damaged units, and the event feed tells you about wars and ages.
4. Fighting:
   - right-click an enemy to attack it;
   - Ctrl + right click (or the Attack-move button, then a left click) to attack-move;
   - Shift + right click to queue waypoints;
   - H to stop; X sends scouts exploring.
5. Declare war yourself in the Relations list (top left; it needs a second click to confirm). Take an enemy capital: bring its City Centre to zero (it sinks and darkens), keep more soldiers near it than the defender, then hold it for 90 s.
6. Press **P** for the score. The match ends by capital, by territory, or at 30:00 by score. The end screen offers the replay download and Play again.
7. Useful flags:
   - `?war=3`: the first opponent declares war at minute 3 (the others 4 and 8 minutes later);
   - `?noai`: no opponents;
   - `?nation=england`: play England;
   - `?reveal`: no fog.
8. Headless: `pnpm match -- --seed 1` (side 0 passive) or `pnpm match -- --seed 1 --side0 scripted`.

### 4. What the owner must verify

- [x] A hand-played match reaches an end (owner merged PR #4, 2026-11-08).
- [x] CI passes on the PR. It now also runs `pnpm match -- --seed 2`, a full match.

### 5. Usage

Usage on Pro: please add what `/usage` showed for M3 to `docs/budget.md`.

### 6. Deviations, risks, decisions

- **War state ahead of diplomacy** (your choice, decision 0020): Neutral and War now; alliance, peace and trade come in M5 on the same model.
- **Opponents are a fixed script** (your choice, decision 0026). They are weaker than a good player. After your feedback they fight every side and declare war at minutes 10, 14 and 18. A player who never trains soldiers still loses around minute 14–17. `warAtTick`, `WAR_STAGGER_TICKS` and the wave settings are easy to tune.
- **Pacing changes:**
  - Market income doubled to 60 Wealth per minute, because Wealth was too scarce for Classical techs and the Medieval price;
  - Fort hit points rose to 2,500, and the archer's bonus against infantry to ×2.0, so the counter cycle holds in duels.
- **Sim fixes from M1/M2 behaviour:**
  - paths were never re-planned around newly placed buildings, so units could walk forever; they now re-plan or give up;
  - citizens now drop tasks they cannot reach.
- **New command `demolish`**: a foundation refunds its price, a finished building refunds nothing, and city centres cannot be demolished.
- **Score and ages of all sides are public** in the score view.
- **The territory threshold (40%)** was never reached in headless matches. It is tested, but may be too high; review it with the M5 AI.
- **Stability effects** of Culture techs are stored but unused until M4.

### 7. Proposed next step

After approval: M4, culture, stability and police. Start with the Culture Center and artists, then per-city stability (using the stored tech bonuses and the low stability after capture), unrest and revolt with rebels, and the Police Station with three visible tiers.

## M2 gate report

### 1. What was completed

All seven planned pieces. Pieces 2 and 3 landed as one commit because they were intertwined. Decisions 0014–0017 record the design.
- **Economy content:**
  - six resources;
  - unit roles and costs, and a building table (City Center, Farm, Woodcutter Camp, Mine, University, Market, Fort) with Zod validation;
  - per-side state, included in the hash: stock in milli units, commerce limits, population cap, city limit, farms per city, smart-citizen flag, border bonus and exact income remainders.
- **Buildings:**
  - footprints block movement, with flow fields rebuilt when they change;
  - placement rules return codes (bounds, terrain, own territory, forest nearby, mine site, economic radius, one per city, farm limit, city limit, city spacing, affordability);
  - construction by up to 6 citizens, repair, and terraced prices.
- **Cities and territory:**
  - each side starts with a capital, territory, 6 citizens and a scout;
  - a per-tile territory grid from finished cities (16 tiles) and forts (8), where a contested tile keeps its current owner while that owner still covers it.
- **Gathering and production:**
  - worker buildings and market income;
  - the commerce limit on each resource rate;
  - training queues with terraced prices, a population cap and cancel;
  - smart citizens, with a per-side toggle.
- **Protocol and rendering:** territory, digest and placement messages; buildings drawn per kind; the real border overlay; building selection and right-click work orders.
- **HUD:**
  - a resource bar with income and a commerce-limit marker;
  - the idle-citizen button and smart-citizen toggle;
  - a build menu with prices, and a placement ghost that shows the simulation's reason when a spot is invalid;
  - a building and city panel with training and a queue you can cancel from.
- **Pacing:** `pnpm economy` runs a scripted four-side build order and reports metrics every minute.

### 2. Evidence (development machine, 2026-11-07)

- `pnpm lint`, `pnpm typecheck`, `pnpm build`: pass.
- `pnpm test`: 202 tests in 21 files pass. `pnpm test:determinism`: 21 tests pass.
- **Rule tests cover limits, placement and gathering:**
  - `buildings.test.ts`, 18 tests: every placement code, construction speed and builder cap, repair, work orders, territory growth and the contested-tile rule, the standard start, and a regression test that on generated maps each side can mine its 3 home sites, place a camp and found a second city;
  - `economy.test.ts`, 11 tests: exact per-minute gathering, worker slot caps, commerce limit, market income, builders switching to work, smart citizens and their toggle, training, queue length, population cap, trainable kinds, cancel refunds, and snapshot and restore with queues and remainders;
  - `sides.test.ts`: stock, prices, terraced cost and hash coverage.
- **Determinism tests still pass:**
  - `pnpm test:determinism` passes;
  - `pnpm test:determinism:browsers` passes 3/3: Chromium, Firefox and WebKit match Node on the re-recorded fixture;
  - `pnpm matches` replays verify.
- e2e: `pnpm test:e2e` passes 5/5, including "economy by hand": select idle citizens, place a farm where the Worker allows it, timber is charged, select the capital and train a citizen.
- `pnpm bench` (500 units, heavy orders): 1.28 ms average tick, max 15.9 ms.
- Map generation over 100 seeds: no failures; worst start-to-start ratio 1.28 for both open ground and forest.
- `pnpm economy -- --seed 1 --minutes 12`, all four sides on the same scripted build order:
  - by minute: population 11 → 20 → 30 at minutes 1, 3 and 5;
  - food reaches its 400/min limit by minute 5, and timber 330/min by minute 7;
  - Market and University placed at minutes 3.5–4.2;
  - second city placed at minute 5.2–5.3 on every side.

### 3. How to try it

```
pnpm install
pnpm dev                     # open the printed URL
```

1. Click "6 idle citizens" with Shift to select them all, then pick Farm in the build menu (bottom right).
2. Move the mouse: the ghost turns green where you can build, and the panel at the top explains why it can't elsewhere. Left-click to build, Shift-click to place several, right-click or Esc to cancel.
3. Click your City Center to see its panel and train citizens. Click a queue entry to cancel it.
4. Build a Woodcutter Camp next to forest, a Mine on a gold hill, and a Market and a University. Watch the income per minute in the resource bar; it turns yellow at a commerce limit.
5. Untick "Smart citizens" to stop idle citizens finding work on their own.
6. Found a second city near your border once you can afford it. The cities counter shows the limit (2).
7. Right-click one of your buildings with citizens selected to send them to work there.
8. Headless: `pnpm economy -- --seed 1 --minutes 12`.

### 4. What the owner must verify

- [x] An economy can be built by hand (owner, 2026-11-08).
- [x] The pacing feels promising. Keep in mind the population cap of 30 stops growth around minute 5–6 until research arrives in M3.
- [x] CI passes on the PR (PR #3 merged into `develop`).

### 5. Usage

Usage on Pro: please add what `/usage` showed for M2 to `docs/budget.md`. Lines of code are no longer tracked (decision 0019).

### 6. Deviations, risks, decisions

- **Home-area retune** (decision 0016). The first values made the start unplayable: mines and forest lay outside the borders, and a second city could never fit. New values: mine sites 9–11 tiles out, city border 16 tiles, city spacing at least 12, city sight 16. A regression test now guards this.
- **Fort is in M2 for border growth only** (built and claiming 8 tiles). Its combat role comes in M3.
- **All buildings need own territory,** including new cities, so you expand from your border outward.
- **Cancelling training refunds the base price,** not the terraced price, so cancelling never returns more than was paid.
- **Enemy buildings are visible only while in sight.** "Last seen" memory can come later.
- **Commerce limits** start at Food 400, Timber 350, Metal 250, Knowledge 200, Wealth 200 and Culture 150 per minute. Food reaches its limit quickly, which leaves room for the commerce research in M3.
- **Smart-citizens toggle placement:** it sits on the HUD instead of a settings menu, until the settings menu arrives in M6.

### 7. Proposed next step

After approval, M3: ages and war. Start with the Library, tree-based research and age advancement, which also lift the population cap and commerce limits. Then military buildings, unit production by nation, combat and counters, attrition, capture, and the three victory conditions.

## M1 gate report

### 1. What was completed

All seven planned pieces, one commit each, on `m1/simulation-core`. Decisions 0006-0012 record the design.
- **Math:** Q16.16 fixed point that never exceeds 2^53, integer square root, checked-in trig tables, named RNG streams.
- **ECS:** typed-array columns with generation-checked handles. The command queue orders commands by tick, player and sequence, with a 2-tick input delay. A fixed tick drives everything.
- **State:** a single walk over all gameplay state feeds both `hashState()` and versioned binary snapshots.
- **Map:** a seeded 256×256 map (open ground, forest, hills with mine sites, mountains, lakes) with four starts normalised to identical resource targets, plus a validator.
- **Movement:**
  - A* with path smoothing for small groups;
  - shared flow fields for groups of 6 or more;
  - formation spots, separation, and no entry into blocked tiles.
- **Fog:** visible and explored fog per side (hashed). Enemy units outside the human's sight are stripped in the Worker.
- **Worker and renderer:** the Worker runs the real match. The renderer draws sim tiles, trees, mine sites and fog in TSL, and interpolates by handle.
- **Controls:**
  - click, Shift-click, box and double-click selection with rings;
  - right-click move;
  - control groups (Ctrl/Alt+digit to assign, digit to recall, double-tap to focus);
  - a minimap with fog, units and the camera outline, plus a selection panel.
- **Content and i18n:** Zod schemas validate all content at Worker startup. A lint rule rejects hardcoded JSX text, and a test checks that every translation key exists in the catalog.
- **Replays:** a replay log records the setup, content fingerprint, commands with issue tick, and checkpoints. The game can download one, and `pnpm replay` verifies it. `pnpm matches` records and re-verifies replays.
- **Cross-browser:** a checked-in fixture is replayed in Chromium, Firefox and WebKit.

### 2. Evidence (development machine, 2026-11-06)

- `pnpm lint`, `pnpm typecheck`, `pnpm build`: pass.
- `pnpm test`: 167 tests in 17 files pass. `pnpm test:determinism`: 21 tests pass.
- **Same seed and commands give identical hashes across repeated runs in Node:** `state.determinism.test.ts` runs 500 units and 1,200 ticks of scripted input four times, and the replay tests confirm it.
- **Hashes match in Chromium, Firefox and WebKit:** `pnpm test:determinism:browsers` passes 3/3. Every checkpoint and the final hash equal the Node recording.
- **Restoring a snapshot and continuing gives the same hash as an uninterrupted run:** covered on open ground, on a generated map with active paths and flow fields, and mid-replay.
- **Banned APIs fail lint inside `sim` and `ai`:** `tools/src/lint-boundaries.test.ts` passes 25 cases.
- **Average tick is within budget with 500 units:**
  - `pnpm bench` in Node, with a group order every 5 ticks: 1.16 ms average, p99 8.9 ms, max 15 ms, against the 10 ms budget.
  - In the browser Worker: about 0.13 ms average during normal play.
- `pnpm matches -- --n 3 --ticks 600`: all replays verify, at about 0.6 ms per tick.
- Rendering on WebGPU (Chrome, 1400×800, 500 units, whole map in view): 144 FPS, at the display cap.
- e2e: `pnpm test:e2e` 4/4 and `pnpm test:e2e:webgpu` 4/4, including a selection and move test.
- Map generation over 100 seeds: no failures. The worst within-map start ratios are 1.26 for open ground and 1.20 for forest.

### 3. How to try it

```
pnpm install
pnpm exec playwright install chromium firefox webkit   # once, for browser tests
pnpm dev                                               # open the printed URL
```

- Your red side starts at the top left. Everything else is black (unexplored) or dimmed (explored, not in sight).
- Drag a box over your units and right-click somewhere: groups of 6 or more share a flow field and fan out into spots.
- Try Shift-click and double-click (selects all of one kind on screen), Esc, Ctrl+1 or Alt+1 then 1, and press 1 twice quickly.
- Click or drag on the minimap to look, and right-click it to send the selection there.
- Pan with WASD, the arrows or the screen edges, and zoom with the wheel.
- `?reveal` shows the whole map, `?seed=7` gives a different map, and `?units=50` changes the starting units per side.
- "Download replay" (top-right overlay) saves your session. Check it with `pnpm replay -- <file>`.
- Headless: `pnpm bench`, `pnpm matches -- --n 4 --seed 1`, `pnpm --filter @truce-or-war/tools map-stats -- --n 100 --seed 1`.

### 4. What the owner must verify

- [x] Moving units feels responsive: selection, right-click moves, group movement and control groups (owner, 2026-11-07: "flows well").
- [ ] CI passes on the PR. It now also runs the Firefox and WebKit determinism checks and `pnpm matches`.

### 5. Lines of code

M1 adds 4,680 non-blank lines (repository total 6,085) against about 7,000 estimated, which is 67% of the estimate. That includes about 1,214 lines of new tests and 137 generated lines of trig tables. Usage on Pro: please add what `/usage` showed for M1 to `docs/budget.md`.

### 6. Deviations, risks, decisions

- **Fog factor:** unexplored terrain renders fully black. It was dimmed at first, but that leaked lake and forest shapes.
- **Command latency:** about 150 ms (input delay plus interpolation), with no instant click feedback yet. If movement feels laggy, the cheapest fix is a cosmetic move marker on right-click. Reducing the input delay to 1 tick is also possible.
- **Tidy home areas:** start areas have no lakes or mountains within 22 tiles (decision 0008), chosen for fairness. This can be relaxed if starts feel samey.
- **Flow-field spikes:** flow-field builds cause single-tick spikes of up to about 15 ms. This is harmless at 20 Hz in the Worker, and can be optimised if AI order volume grows.
- **Control group keys:** Chrome reserves Ctrl+1..8 for tabs, so Alt+digit also assigns a group.
- **Content format:** content stays as typed TS objects validated by Zod at runtime, not JSON files (decision 0011).
- **No decisions needed** unless the movement feel is off.

### 7. Proposed next step

After approval: M2, economy and cities. Start with resources and citizen work, then building placement and construction, then cities, territory and the borders overlay, which replaces the stub.

## M0 gate report

### 1. What was completed

- pnpm monorepo (`apps/web`, `packages/{sim,ai,content,protocol,render,ui}`, `tools`), strict TypeScript, `AGPL-3.0-only`, `private: true`.
- ESLint banned-API and dependency-direction rules, proven by tests. `sim`/`ai`/`content`/`protocol` compile without DOM or Node types.
- Vitest, Playwright smoke tests, GitHub Actions CI, and all required root scripts.
- A benchmark scene:
  - A Worker ticks 500 entities at 20 Hz using integer/Q16.16 math.
  - Snapshots are transferable `Int32Array`s and the buffers are reused.
  - Rendering uses Three.js `WebGPURenderer`, with 5 instanced low-poly kinds and 4 team colours.
  - Terrain is 64 chunks of 32×32 tiles over 256×256.
  - The territory overlay is a TSL data texture with border tiles.
  - Fixed-angle camera with WASD/arrow keys, edge pan and wheel zoom.
  - The renderer interpolates between the last two snapshots.
- A React/Zustand debug overlay. All text comes from `en.json` via `t()`, with `Intl` number formatting. It shows backend, FPS, frame time, tick time, tick and entity count.
- `?webgl2` forces WebGL2. `?bench[=60]` runs a 60 s benchmark after a 3 s warm-up, at full-map zoom, and produces JSON: overlay summary, a "Download JSON" button, `window.__towBench`, and the console.
- `CLAUDE.md`, this file, decisions 0001-0004, `docs/budget.md`, `ASSETS.md`.

### 2. Evidence (development machine, 2026-11-06)

- `pnpm lint`, `pnpm typecheck`, `pnpm test` (31 tests), `pnpm test:determinism` (4 tests) and `pnpm build` pass locally.
- `pnpm test:e2e` (bundled Chromium, WebGL2): 3/3 pass. `pnpm test:e2e:webgpu` (Chrome, GPU): 3/3 pass, with the default backend reported as WebGPU.
- 10 s benchmark at 1600×900, 500 entities, through Playwright with the GPU enabled:
  - WebGPU, Chrome and Edge: average 144 FPS, 1% low 140.8 FPS, p99 frame 7.1 ms. Capped by the 144 Hz display.
  - WebGL2: average 60 FPS, 1% low 59.5 FPS, p99 frame 16.8 ms. Bundled headless Chromium caps animation frames at 60 Hz, so this shows only that 60 is reached.
- `pnpm bench` (Node, 500 entities, 2,400 ticks): average 0.003 ms per tick against the 10 ms budget. The bench mover is trivial, so this only proves the harness.
- Determinism: same seed gives the same hash. Golden hashes for the bench world and PRNG are recorded in the tests.
- Owner's 60 s runs ([docs/bench/m0/](bench/m0/)), in the VS Code built-in browser (Electron, Chrome 150) at an 817×548 viewport, pixel ratio 1:

  | Backend | Avg FPS | 1% low | p99 frame | Max frame | Avg tick |
  |---|---|---|---|---|---|
  | WebGPU | 143.9 | 134.6 | 7.1 ms | 13.9 ms | 0.008 ms |
  | WebGL2 | 143.8 | 127.5 | 7.1 ms | 20.9 ms | 0.011 ms |

  Both backends render 500 units at the display cap. These runs were in a small viewport on a fast machine with a 144 Hz display, not a full-screen mid-range laptop, so the laptop check below is still open.

### 3. How to try it

```
pnpm install
pnpm dev                     # open the printed URL
```

- `http://localhost:5173/`: the overlay shows "Backend WebGPU" in Chrome/Edge. Pan with WASD, arrows or the screen edges; zoom with the wheel.
- `http://localhost:5173/?webgl2`: the overlay shows "Backend WebGL2".
- `http://localhost:5173/?bench`: wait 63 s, then click "Download JSON". Repeat with `?webgl2&bench`.
- For production-like numbers: `pnpm build && pnpm --filter @truce-or-war/web preview`, then the same URLs on port 4173.

### 4. What the owner must verify

- [ ] CI passes on GitHub after the branch is pushed.
- [x] The scene renders on WebGPU and on forced WebGL2 on your machine (owner runs, 2026-11-06).
- [ ] About 60 FPS with 500 units on a mid-range laptop, in a full-screen browser window.

### 5. Lines of code

1,405 non-blank lines (168 of them tests) against about 1,000 estimated: +40%. Token and cost figures are unknown from inside the session.

### 6. Deviations, risks, decisions

- TypeScript is pinned to 6.0.3, because typescript-eslint does not support 7.x yet (decision 0002).
- `pnpm bench` is a Node sim benchmark. The browser benchmark is `?bench`. The brief does not say which one `pnpm bench` should run.
- Owner decisions: PRs target `develop`; pushing branches is allowed; budget is a soft ceiling per milestone, with a pause at 1.5× (decision 0005).

### 7. Proposed next step

After approval: M1, simulation core. Start with fixed-point math, trig tables, PRNG streams, the ECS and `hashState()`, then the cross-browser hash check in Playwright (Chromium, Firefox, WebKit).

**Release v0.6.0** (started 2026-12-13, branch `feature/heroes-and-trades`, nothing committed until the owner says so). Release notes: `docs/releases/v0.6.0.md`.
- [x] New Academy, one look per age (`tools/src/academy-recipes.ts`).
- [x] City works (decision 0073): six additions to a City Center from the Gunpowder Age, a panel on the city, a 5 × 5 City Center with a lot for each, AI use, `?scenario=works`. One level each today; every later age adds one.
- [x] Battle sounds and music (decision 0075). Levels and tuning are measured; **the owner has to judge it by ear**.
- [x] Average city calm as a foldable line in the match panel.
- [x] AI trade offers by nation and difficulty, never two at once; AIs grow restless in a long peace (decision 0074).
- [x] Fixed: tooltips running off the right edge; long names in Relations.
- [x] Main menu icons redrawn (owner feedback: the Settings cogwheel looked like a flower).
- [x] Match panel: age and next age in one row; new Tech tree, Score and Menu icons (owner request).
- [x] Result screen redesigned, with a Main menu button; Tech tree (armillary sphere) and Score (victor laurel) icons as the owner chose.
- [x] Sound settings as a compact mixer, with a switch for sound effects.
- [x] `?scenario=victory` and `?scenario=defeat` to see the result screen.
- [x] "Star us on GitHub" banner on the title screen only.
- [x] Fixed: a unit standing under a newly founded building could not be ordered anywhere (path planning started from a blocked tile). Regression test in `systems/trapped-unit.test.ts`; determinism fixture regenerated on purpose.
- [x] City works rebalanced (decision 0073, "Balance"): cheaper, smaller commerce limits, gentler later levels. New `works-gain` tool; `?scenario=works` now shows before and after; release note rewritten around it.
- [x] Music in one folder (`apps/web/src/music/`) with a list in [music.md](music.md), `?song=<number>`, and song 2, "Candlelit Court". **The owner has to judge it by ear.**
- [x] Library and Culture Center redrawn like the Academy, one look per age (`tools/src/library-recipes.ts`, `culture-recipes.ts`); "Building updates" with before and after in the release note (owner request).
- [x] P pauses (Space still does); Score moved to L (owner request).
- [x] Heroes (decision 0076, owner request): a Hall of Heroes in the capital alone, one hero at a time with a small aura, 8 nations × 4 ages of looks for both, hero button and panel, AI use, `?scenario=heroes`. Determinism fixture and golden hash regenerated on purpose. The resource bar now keeps clear of the match panel on narrow screens.
- [x] README: a call to star the project, and a "What's new" section with the last three releases (owner request). v0.6.0 is already listed, so its link works only once the release is published with the tag `v0.6.0`.
- [x] Cursors (decision 0077, owner request): eight of the game's own in the logo's look; the canvas shows what a click would do, attack-move and placing included.
- [x] Fixed: bases and selection rings half buried on slopes (owner report, seen on the hero). Every figure now follows the ground under it (`packages/render/src/footing.ts`); drawing only, the simulation is untouched.
- [ ] Owner review, then commit and release. Once v0.6.0 is published, put it first in the README's "What's new" and drop v0.3.0.

**Release v0.7.0** (started 2026-12-20, branch `feature/v0.7.0` from `develop`, nothing committed until the owner says so). Release notes: `docs/releases/v0.7.0.md`; every change goes there with a before and after (owner request).
- [x] Citizens dressed by nation and age (decision 0078, owner request): 8 nations × 4 ages, men and women, tools per age; no more hard hats. Drawing only: this change alone keeps replays and saves valid.
- [x] Owner review of the citizens' looks (approved 2026-12-20).
- [x] Population limit up by 10 (decision 0080, owner request): 40 at the start, 135 at most. Saves and replays of v0.6.0 no longer load; determinism fixture and golden hash regenerated on purpose.
- [x] Fixed: music started over after Alt+Tab (owner report). It now keeps its place there, after a fight, and between the menu and a match (decision 0079).
- [x] Song 3, "Autumn Orchard" ([music.md](music.md)). Measured to the loudness of the others; **the owner has to judge it by ear**.
- [x] Song list in Settings (decision 0079, owner request), the first personalization: turn songs off, change their order, listen to one at once.
- [ ] Owner review of the music and the song list.
- [x] Cities that pay (decision 0081, owner report): every city beyond the capital brings an income and raises the commerce limits, and its panel shows it. The AI founds its second city sooner. New `cities-gain` tool.
- [x] Languages (decision 0082, owner request): a game language at the top of Settings, changed at once and remembered. English is the main language; Turkish is complete. `docs/localization.md` says how to add one. Waiting for the owner to read the Turkish in play.
- [x] Fixed: AI sides that stopped building for the whole match (a blocked opening step, a gap between buildings taken for an island, saving for an age they could not pay).
- [ ] Owner review of the city economy.
- [x] Nation powers and special units (decision 0083, owner request), all eight: England (trade, cheap ships, Longbowman), Türkiye (taken cities settle sooner, fast cavalry, Janissary), Mongolia (loot, less attrition, Horse Archer), France (Culture, wider hero aura, Gendarme), Germany (cheaper and earlier city works, sturdier buildings, Landsknecht), China (higher population limit, cheaper research, Repeating Crossbow), Japan (calm in war, better fishing, Warrior Monk), Russia (wider borders, hard winter for enemies, Strelets). Each special unit has an age of its own and soldiers in the field become it. Cards in the menu, the game menu and Diplomacy; the AI plays to its nation; `ai-matches --nations` measures win rates; `?scenario=nations` shows the change.
- [x] Nation list: pointing at a nation (or moving to it with the keys) shows its powers and special unit in a panel beside the list, on whichever side has room (owner request; `Dropdown` `aside`, `NationPicker`).
- [ ] Owner review of the eight nations in play: powers, special units, their looks, and the balance (decision 0083).
- [ ] Religion (decision 0084, owner request, planned 2026-12-21; built, awaiting the owner's review), in four steps:
  - [x] 1. Faith and the temple (built 2026-12-22): the new resource, one temple per city with 4 workers and 4 paid levels, a look per religion and level, a little calm, the highest population limit to 160.
  - [x] 2. Clergy (built 2026-12-22): heal and steady nearby soldiers, stronger with the best temple.
  - [x] 3. Missionaries (built 2026-12-22): gather intelligence and win over, opened by temple levels 2 and 3.
  - [x] 4. Balance, release note, scenario and checks (done 2026-12-22): back in range after the AI's missions were limited to sides at war.
- [ ] Soldiers redrawn (decision 0085, owner request, approved 2026-12-23), in eight phases, each shown to the owner before the next; from phase 4 on, reviewed together when all are done (owner, 2026-12-24):
  - [x] 1. Rig, movement and `?scenario=army` (built 2026-12-23): soldiers, scouts, clergy and missionaries walk, stand at ease, fight with their weapon and fall; posed on the graphics card, one draw call per look. Faster than before.
  - [x] 2. Infantry by nation and level (built and approved 2026-12-23): 119 looks for the Spearman, Archer, Swordsman, Musketeer and Rebel; the nation in the shapes, the level bought in the metal. `?scenario=army` gives the player the most levels.
  - [x] 3. Cavalry and the Scout (built and approved 2026-12-23): a new horse that gallops, rears and folds its legs; 59 looks for Light Cavalry, Heavy Cavalry and the Scout, who now rides. To look into in phase 7: the slowest 1% of frames are slower than in the old build.
  - [x] 4. Special units (built 2026-12-24, for the owner's review): 29 looks, one per level for each of the eight, in the side's colour.
  - [x] 5. Siege engines, and the Mongol heroes on the new horse (built 2026-12-24, for the owner's review): 13 engine looks with moving parts and crews in their nation's dress; every hero now moves with the soldiers' rig.
  - [x] 6. Ships (built 2026-12-24, for the owner's review): curved hulls, sails, oars and nets for 8 nations at every level; archers shoot from the deck, gunships fire broadsides, lost ships sink.
  - [x] 7. Performance (2026-12-24, for the owner's review): the slow frames came from uploading 20 to 30 MB of unused instance data every frame, not from the soldiers; now about 0.3 MB. 28.8 to 72.8 FPS with 528 units, and the slowest 1% better than in the old build too. `models.bin` 29.8 to 8.3 MB. Before and after pictures are in the release note.
  - [x] 8. A battle film to present the game (built 2026-12-24, for the owner's review): 9.7 seconds at 1080p60, France against Türkiye before a Turkish city, made with the game's own simulation and renderer. Smoke from shells and guns looks better in the game too.
- [x] Clergy and missionaries are selected with the soldiers, go along when the army attacks and stay behind the fighting (decision 0084, owner request, 2026-12-26).
- [x] City additions can be queued (decision 0073, owner request, 2026-12-26). Snapshot version 16: saves made earlier in this version no longer load; determinism fixture and golden hash regenerated on purpose. `?scenario=march` tries both changes at once.

**Release v0.8.0** (started 2026-12-27, branch `feature/v0.8.0` from `develop`, nothing committed until the owner says so). Release notes: `docs/releases/v0.8.0.md`; every change goes there with a before and after (owner request).
- [x] Tech tree: an age stays open until all its techs are researched (decision 0064, owner request). Screen only: rules, saves and replays are untouched.
- [ ] Owner review of the tech tree change.
- [ ] The fifth age, the Age of Discovery (decision 0086, owner request). Direction settled with the owner on 2026-12-27: 35-minute matches, soldiers that change form with every age, the Explorers' Guild and the Field Gun. In phases:
  - [x] 1. The age: gate, 5 techs, levels, match length, population limit, texts, icon; with today's looks.
  - [x] 2. New rules: soldier forms for every age, the Explorers' Guild, the Field Gun, and the AI's use of them. New showcase `?scenario=discovery`.
  - [x] 3. The city's looks (built 2026-12-27): every building in the new age, the Explorers' Guild, second levels of the city works, fifth level of towers and Harbor, fourth of the Siege Workshop.
  - [x] 4. Citizens, guards, heroes and their Halls (built 2026-12-28).
  - [x] 5. The army (built 2026-12-28): every soldier of the five ages drawn anew; the age is the dress, each level bought adds a piece. lint, typecheck, test (1017), test:determinism, build, test:e2e (26), test:determinism:browsers (3) pass; test:e2e:webgpu passed after its searching tests got a pause between clicks (two of them raced on a fast machine, one already in v0.7.0).
  - [x] 6. Guns and ships (built 2026-12-28): last levels of the wall engines, fishing boat and transport; the Field Gun, Heavy Cannon, Sloop and Frigate drawn for each of the eight nations. The model file is gzipped now: 14.0 MB became a 2.9 MB download (8.7 MB in v0.7.0).
  - [x] 7. Balance, performance and texts (2026-12-28). 160 AI matches: every nation wins 16 to 33% (fair share 25%, within chance), no power changed; 54% end on score, against about 73% in v0.7.0. Meshes without copies are hidden now, which makes the game 17 to 24% faster than v0.7.0 in the four scenes measured. README, guided match, release note and its pictures are ready. typecheck, lint, test (1023), test:determinism (21), build, test:determinism:browsers (3), test:e2e (26), test:e2e:webgpu (26) pass. The release itself (commit, PR, tag, itch.io upload) waits for the owner.
  - [ ] Owner review of all phases together (the owner asked for the remaining phases in one go, 2026-12-27); settled on 2026-12-28: the 15% risk of the 2-minute expedition stays; the four western armies get hats of their own (done the same day); phases 6 and 7 follow without a stop, then one review.
- [x] Two new songs (owner request, 2026-12-28): "Fair Winds", calm, for the open sea, and "Banners at Dawn", a third battle tune ([docs/music.md](music.md), decision 0075). Measured against the first three songs; the owner still has to hear them (`?song=4`, `?song=5`).
- [x] The game's version at the foot of the main menu (owner request, 2026-12-28; not in the release note, as the owner asked). It comes from `apps/web/package.json`; a test keeps it equal to the newest release note.
- [x] Faster tests and CI (decision 0087, owner request, 2026-12-28): browser tests draw only where a test looks at the scene, long AI tests are split and stop early, the same code is tested once, a deploy starts from the push to `main`. Fixed on the way: the picture test passed with an empty scene. Unit tests 131 to 42 s, browser tests 648 to 216 s on the development machine. The new workflows run for the first time with the next pull request. typecheck, lint, test (1026), test:determinism (21), build, test:determinism:browsers (3), test:e2e (26), test:e2e:webgpu (26) pass.
- [x] Conquest, a fourth difficulty, and controls (owner request, 2026-12-28; built 2026-12-29; all of it in v0.8.0, reviewed with the rest; the owner commits). Settled the same day: no territory victory; an enemy capital held for 2 minutes wins; the keys of today stay the default, with the camera on WASD, and a classic layout can be chosen in the settings (the owner changed this from classic by default, 2026-12-29); saves may keep breaking between releases until 1.0. In phases:
  - [x] 1. Conquest (built 2026-12-29, decision 0088): no territory victory (land still counts for score); a capital is held for 2 minutes instead of 90 seconds; every side sees and is warned of every captured capital, with who holds whose and the time left. Snapshot version 18, fixture and golden hash regenerated. typecheck, lint, test (1028), test:determinism (21) pass.
  - [x] 2. Difficulty (built 2026-12-29, decision 0089): Easy, Normal, Hard, Expert. Expert is the old Hard, unchanged; the new Hard sits between (income +10%, 2 scouts, a decision every 15 ticks). Over 50 mirrored matches each, Hard beat Normal in 86% and Expert beat Hard in 88% (target 70 to 90%), all on score because two AIs ally in a 1 v 1; with war forced, 83% and 85% of 40.
  - [x] 3. Keys, WASD layout, the default (built 2026-12-29, decision 0090): one table for every key; nothing of before moved. New: G attack-move; Q E R F Z C V for the tiles of the open build tab or training building; Tab for the next build tab; `.` and `,` for idle citizens and soldiers; Ctrl+A and Ctrl+Shift+A for soldiers on screen and all; the camera also drags with the middle button. Each key shows on its button.
  - [x] 4. New orders (built 2026-12-29, decision 0091): hold position (B; classic H) and patrol (N; classic P), for soldiers, engines, heroes and warships, in saves and replays too.
  - [x] 5. Keys in the settings (built 2026-12-29, decision 0090): the list of keys; the classic layout (A, S, H, P; Q W E R Z C V for tiles; camera on arrows, edges and middle button); changing a key (a taken key is refused by name); back to the defaults; a warning before a running match's tab closes.
  - [x] 6. Finish (2026-12-29): guided match texts, README, both languages, release note with before and after, decisions 0088 to 0091. typecheck, lint, test (1057), test:determinism (21), build, test:determinism:browsers (3), test:e2e (29), test:e2e:webgpu (29) pass.
- [x] Victory types and the Great Work (owner request, 2026-12-29; built the same day; decision 0092; plan approved the same day, all phases in one go, no commit): Conquest and Culture with a check mark each at match setup, room for a third; Culture is won by finishing a Great Work and keeping it for 4 minutes. Settled the same day: three works per nation, the player builds one; a team wins together; part of v0.8.0, with before and after in its release note. In phases:
  - [x] 1. The choice (menu, match setup, `?victory=`, saves, replays), and teams that win together: by capital, Great Work or points added up; freeing a teammate's capital starts no count (built 2026-12-29).
  - [x] 2. The Great Work (built 2026-12-29): one at a time, 90 s with 6 builders, 4 minutes of standing to win; told to every side; the window with three works; `?scenario=greatwork`.
  - [x] 3. The computer players (built 2026-12-29): they gather outside the holder's land and storm the capital or the work together before the count ends; they save for, build and guard one of their own. Found on the way: soldiers fighting on their own kept at a building while enemy soldiers cut them down; fixed with regression tests.
  - [x] 4. The first work of every nation (8) (built 2026-12-29).
  - [x] 5. The second work of every nation (8) (built 2026-12-29).
  - [x] 6. The third work of every nation (8), and the pictures of all 24 (built 2026-12-29).
  - [x] 7. The show (built 2026-12-29): walls that rise in scaffolding with a crane, rockets and dancing when finished, a fall into dust, the winning work on the end screen. Seen at low, medium, high and on WebGL2.
  - [x] 8. Balance, texts, release note, checks (2026-12-29). Over 320 matches on Normal: Culture 24%, a capital 47%, score 29% (54% before); 56% of finished Great Works are stopped. Price 1,500 Culture, 300 Faith, 400 Timber, 300 Metal, 400 Wealth; 7,500 hit points. On the way the AI learned to turn on the one who would win first, to arrive together, and to begin no Great Work while another stands. typecheck, lint, test (1121), test:determinism (21), build, test:determinism:browsers (3), test:e2e (31), test:e2e:webgpu (31) pass; after these the showcase alone changed (its column now stands on the Great Work's side of the water), and its tests and the two browser tests of decision 0092 passed again.
  - [ ] Open for the owner: China wins 41% and Japan 13% of its matches (fair share 25%), the one goal of phase 8 that is not met. The powers are unchanged; proposal in decision 0092.
  - [ ] Open, older than this release: a large army sent to a place closed in by buildings can hold the simulation up for up to 0.4 seconds, a few times a match.
- [x] City-states (owner request, 2026-12-30; decision 0093; part of v0.8.0): choices settled and plan approved the same day; all phases in one go, no commit, reviewed together.
  - [x] 1. The choice on the menu, and equal places on every land (built 2026-12-30).
  - [x] 2. The living city: garrison, growth, war and calm, capture (built 2026-12-30).
  - [x] 3. Friendship and the eight powers (built 2026-12-30).
  - [x] 4. The computer players (built 2026-12-30; their balance is part of 7).
  - [x] 5. Looks of Carthage, Palmyra, Venice and Ragusa (built 2026-12-30).
  - [x] 6. Looks of Samarkand, Malacca, Kilwa and Kano, and the guards' dress (built 2026-12-30).
  - [x] 7. Balance, speed, texts, release note, checks (2026-12-31). 160 matches with and 160 without on Normal, 32 each with 2 per player, on Hard and on Expert: numbers and goals in decision 0093. On the way: a friend from 50 (three gifts), no points for a city-state's losses, computer players that rest after a storm and go on saving for the next age, a window that fits short screens. lint, typecheck, test (1186), build, test:determinism:browsers (3), test:e2e (32), test:e2e:webgpu (32) pass.
  - [ ] Open for the owner: with city-states on, Culture wins 18% on Normal (goal of decision 0092: 20 to 35%; Hard 28%, Expert 38%), and Japan stays the weakest nation (13%, 21% without). China won 41% without them, and 35 and 25% in two sets with them.
  - [ ] For later, as settled with the owner: ruling a taken city or having it pay tribute; city-states on Sapphire Isles.
- [x] A new cover film for the README (owner request, 2027-01-01; decision 0094): two nations in battle for every age, Great Works, city-states, 31 seconds, revised the same day (no people beside buildings, no number of ages in the text), with the game's own music and sounds in the full version. Not committed.
- [ ] Bugs found in the owner's review of v0.8.0, not committed:
  - [x] The names in the city panel's list of buildings lay over each other: the city-states' names on the map had taken the same CSS class. They have their own now, `tow-cs-name` (2027-01-02).
  - [x] Escape closed no window in VS Code's built-in browser, which prevents every Escape before the page hears it; the new key table skipped prevented keys. Escape now always closes the open window, also with a slider or switch in focus, and steps back in the main menu (2027-01-02).
- [ ] Owner review of everything in v0.8.0 at the weekend (settled 2026-12-28); commit, PR and release wait for it.
