# 0063: Formations

Date: 2026-12-02. Status: proposed, waiting for the owner.

## Context

The owner asked for orderly groups (2026-12-02): soldiers sent somewhere together should line up there instead of standing scattered, with three standard formations to choose from, the standard one by default, and proper buttons to switch between them.

Before, a group's units took the open tiles of a square spiral around the target, in slot order: a blob with no front, and units crossed each other's paths to reach their tiles.

## Decision

- **Three formations, as content** (`FORMATIONS` in `packages/content/src/map.ts`; index 0 is the default):
  - **Standard**: a block about twice as wide as deep (ceil(sqrt(2n)) wide, at most 16), gaps of 0.9 tiles.
  - **Line**: one rank up to 20 abreast, more ranks beyond that; 0.9 tiles across, 1.0 between ranks.
  - **Column**: a sixth of the group per file, at most 3 files (12 soldiers: 2 abreast, 6 deep), so it never looks like the block; 0.85 tiles across, 0.9 between ranks.
  Ranks are made as even as the count allows (the fewest ranks that fit, then the narrowest width for them); a short last rank is centred.
- **Placement** (`packages/sim/src/nav/formation.ts`). The formation is centred on the target and faces the way the group marches, from its centroid to the target. Ranks fill front to back by class: infantry, ranged, cavalry, then everyone else (`FORMATION_CLASS_ORDER`), and within a class the units already furthest forward go first. Inside a rank units keep their left-to-right order, so their paths do not cross. A spot on blocked ground, or cut off from the target, moves to the nearest open, reachable tile no other spot uses (within 6 tiles, else the target tile). All integer and Q16.16.
- **Every unit has its own spot**, which becomes its move destination and its waypoint. After a fight on an attack-move, a soldier returns to its own spot rather than to the group's centre. Shift-queued moves plan the formation from where each unit's orders end and face along the last leg. A lone unit still goes to the exact point clicked.
- **Facing.** Units remember their formation's facing (`face` column, snapshot version 11). The render snapshot marks a unit standing in formation (work type 7 without the working flag, `WORK_FORMATION`), and the renderer turns it to face that way. Any other order clears the facing.
- **Commands.** `move` and `attackMove` carry an optional `formation` (missing = standard, so the AI and scripted orders form the standard block). It is encoded in the queue word (bit 0 queue, formation above), so a default move encodes exactly as before. A new `formation` command re-forms the soldiers among the units: a marching group re-forms on the way to where its orders end (queued waypoints give way to the last one), a standing group where it stands, keeping its facing. Citizens and scouts are left alone.
- **Flow fields.** Flow-field units leave the shared field for a straight walk to their own spot once it is within 12 tiles (`flowLeaveTiles`) and in clear line of sight, checked every 4 ticks; they keep stuck detection on the way. Formation spots spread wider than the old 3-tile arrival.
- **UI.** With soldiers selected, the orders card shows a formation picker beside the orders: three segments with our own icons (dots under an arrow for the facing), the chosen one lit in gold and named in the header. Tooltips say what each is for. The choice applies to every later group move and, when chosen, re-forms the selected soldiers at once. It is kept for the session, Standard at the start.

## Fixed on the way

Ordering a group that was already following a flow field lost the new flow field: releasing the first unit's old flow dropped every flow without references, the new one included, so the group walked straight and leaned on stuck re-planning. The group's old navigation is now released before the new flow field is taken (regression test).

## Effect

- Rules changed: the golden hash and the determinism fixture were regenerated. Saves and replays from before this change do not load (content fingerprint and snapshot version 11).
- `pnpm bench` (500 units, an order every 5 ticks): average tick 1.43 ms against 1.57 ms before, p99 13.0 ms against 15.0 ms. Flow fields now stay alive for the groups that use them (41 active at the end instead of 4). The single slow tick of about 95 ms is the same as before: a target in a closed-off pocket makes each of 20 units run a full A* search. Not changed here.
- AI matches (24): all finish, replays re-verify, ms per tick unchanged.
