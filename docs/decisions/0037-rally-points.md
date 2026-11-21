# 0037: Rally points and smart citizens off by default

Status: accepted (after the M6 gate, owner's request on 2026-11-10: "units leaving a building must know where to go"; "smart citizens off by default").

**Rally points are simulation state.** Each building that trains units has `rallyX`, `rallyY` (Q16.16, both 0 = none) and `rallyTarget` columns, set by a `setRally` command (code 23), so replays, saves and the hash carry them. Only the owner can set one, only on a building that trains. x = y = 0 clears it. The snapshot format is now version 7, and older saves are refused with `save.version` (decision 0034). The golden hash and the cross-browser fixture were regenerated for the new columns.

**What new units do.** A unit coming out of a building with a rally point walks there. If the point is on an own building, citizens start the task that building needs: build, repair, or work while it has free places. Once it is full, they walk to the point and wait. Without a rally point, units stay by the building as before, and scouts still explore on their own. Soldiers move and do not attack-move.

**Controls.** With a training building selected and no units, right-click sets the flag. Right-clicking an own building ties the flag to it, and right-clicking the selected building removes the flag. The building panel shows the flag's state, a Remove flag button and a hint. The renderer draws the selected building's flag in the side's colour, with a dotted trail along the ground from the building.

**Smart citizens start off for the player.** The simulation still starts every side with them on: the AI turns them off itself, and the app sends the player's setting as a command at the start of a match, so replays record it. The setting's default is now off. Stored settings carry a version: a record from before version 2 forgets its smart-citizens value once, so the new default applies to players who never chose it.
