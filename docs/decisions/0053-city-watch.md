# 0053: The city watch: Guardhouse, rounds and age looks

Date: 2026-11-29. Status: proposed, waiting for the owner.

## Context

In peace the Police Station's officers were drawn walking in circles around their city: simple, and it looked cheap. The owner asked for a proper round, as a watch keeps it: stand at a place for about ten seconds, walk on to the next, and now and then go into the station and come out again. Guards and the building should change look with the age, with a spear guard in the first ages, and the building should get a better name than Police Station.

## Decision

- **Names.** The building is shown as **Guardhouse**, its units as **City Guard**, the panel as **City Watch** (`en.json` only). Content ids stay `police_station` and `officer`, so saves, replays and the determinism fixture are unchanged.
- **The round** (`packages/render/src/watch-beat.ts`) stays cosmetic: no simulation state, worked out by the renderer on the animation clock. Each Guardhouse picks up to nine posts: in front of the city's buildings first (facing the street), then on two rings around the city centre (facing out), only where guards can walk to from the door. Guards walk the posts in order (neighbours in opposite directions), stand each post 10 ± 1 seconds looking left and right and turning to look along the street, and every two to four posts walk to the Guardhouse door, go in, stay five to eight seconds, and come out. Paths are found on a small tile grid around the city that keeps off buildings, the watch's defences, woods, rock and water. A rise in tier sends the new guards out of the door; guards called out on duty become real units as before, and come back out of the Guardhouse afterwards.
- **The rig** (`packages/render/src/watch.ts`). The asset builder can now cut a skinned character at its joints (`joints` on a part, `pivot` on a recipe). Each age's guard is seven parts: base, torso, head, both arms (holding the weapon and shield or lantern) and both legs, turned about their joints every frame: legs and arms swing as they walk, the body bobs and rocks, the head looks about on watch, the spear comes up and down when a guard reaches a post, and an officer on duty leans and thrusts as it fights. Officers on duty and fallen officers are drawn with the same rig.
- **Looks by age.** Guards: Ancient, spear and round shield; Classical, spear and tall shield; Medieval, halberd and lantern; Gunpowder, musket with bayonet. Guardhouse: Ancient, a timber watch post with a spear rack and a fire bowl; Classical, stone with columns at the door; Medieval, stone with a watchtower and lanterns; Gunpowder, a two-storey watch house with a flag. The door faces the camera and stays open, so guards are seen going in. The tier defences take the age's material (timber, pale stone, grey stone, brick) and leave the door side open. Buildings carry the owner's age in the render snapshot already; officers now do too (`view.ts`, render only).
- **A showcase scenario**, `?scenario=watch`: side p starts in age p with a top-tier Guardhouse and a few buildings around its capital, to see every look side by side.

## Effect

- `assets/game/models.bin` grows from 1.58 MB to 2.12 MB (four guard rigs and four Guardhouses).
- The known issue "cosmetic police patrols can cross trees or water" is fixed.
- No change to rules, saves or replays.
