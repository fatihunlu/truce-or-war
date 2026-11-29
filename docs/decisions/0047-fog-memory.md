# 0047: The map remembers what the player saw

Date: 2026-11-29. Status: proposed, waiting for the owner.

## Context

Enemy buildings vanished as soon as they left sight, so a city found once could not be found again. Borders, on the other hand, were sent whole and only darkened under fog, which also showed land never explored. The minimap drew no borders at all. The owner asked that cities and borders seen once stay on the map and the minimap as they were last seen, and that unseen ones stay unknown.

## Decision

- **A fog memory beside the simulation** (`apps/web/src/sight.ts`, in the Worker). It keeps the owner last seen on every tile and other sides' buildings as they were last seen (their render records). It is presentation only: the simulation never reads it and it is not in the state hash.
- **Borders** sent to the main thread are the ones the player knows: the truth in sight and on their own land, the last owner seen elsewhere, nobody where they never looked.
- **Remembered buildings** are written into the render snapshot's empty slots with a `remembered` bit (protocol `rememberedExtra`). They fade toward grey with the owner's colour kept strong, show no health bar or patrol, and cannot be picked (a right click there is a move). A remembered city keeps its flag. A remembered building is dropped when its place is in sight without it, or when its slot holds another entity.
- **The minimap** tints land by its known owner, draws borders strongly, keeps them readable under fog, and marks cities as larger blocks with a dark rim.
- **Saves** carry the memory (`SaveGame.sight`), so a reload, Continue or a loaded save keep what the player knew.
