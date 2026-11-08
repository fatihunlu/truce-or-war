# 0030: Revolts and the rebel side

Status: accepted (M4). Code is in `packages/sim/src/systems/revolt.ts`.

**Rebels are a real extra side**, at index `playerCount`. The side tables have one more row and `RELATION_WIDTH` is 9. The rebels are at war with every player from the start, so targeting, damage and towers need no special cases. They issue no commands, have no fog, suffer no attrition and never win.

**Revolt.** While a city is below 30, a wave comes at once and then every 30 s: 3 rebels plus 1 per age its owner has reached, at most 12 alive per city. They appear within 9 tiles and attack-move to the city centre. Rebels have flat stats (90 hit points, 7 attack), so later ages send more of them rather than stronger ones. That needs no per-unit age state.

**Ending.** When stability is back at 30 or more, the revolt timer resets and no more waves come. Rebels still alive keep fighting.

**Unresolved revolts.** After 3 minutes in revolt the city becomes independent: `captureCity` gives it to the rebel side. Any side at war with the rebels (all of them) can retake it by the normal capture rule, and must outnumber any rebels standing there.

**A capital that breaks away does not end the match.** Capital victory counts only a player holding the capital, so the hold timer stays at 0 under rebel ownership. The original owner can retake it.

**Stress spawns exclude rebels and officers.** `spawnStartingUnits` picks only trainable kinds.
