# 0026: M3 scripted opponents, and fixes they exposed

Status: accepted (M3). Code is in `packages/ai/src/scripted.ts`; the headless runner is `pnpm match`.

**What the opponent is.** A fixed script, not the M5 utility AI.
- It plays only through player commands, so it cannot bypass rules.
- It reads only its own entities, enemy entities in its sight, and the public map (start positions).
- It keeps a little memory: the tick each stalled construction site was first seen, and its last wave. That memory is deterministic, but it is not in snapshots. Save and load arrive in M6, and the M5 AI replaces this script before then.

**Script:**
- **Labor:** turns smart citizens off for its own side and assigns idle citizens to the resource furthest below a target share. Ancient age: Food 45%, Timber 35%, Metal 10%, Knowledge 10%. Later ages: Food 38%, Timber 27%, Metal 15%, Knowledge 20%. When one stock is above 700 while another with free slots is below 100, it moves one worker across.
- **Citizens:** trains citizens up to 70% of the population cap, at least 24 and at most 48.
- **Building:**
  - follows a build order with at most two open sites;
  - saves up for the next step instead of skipping to cheaper ones;
  - picks spots whose edge touches ground its citizens can reach;
  - re-sends builders to unattended sites, and demolishes a site that has made no progress for 60 s.
- **Research:** the first affordable tech in its preference order, current-age techs first.
- **Ages:** advances as soon as allowed. Once the techs are met it saves for the age price: no buildings or research, and soldiers only if the age price stays covered.
- **Army:** trains the best available soldier at each Barracks and Stable.
- **War:** declares war on its enemies at its war time. Every 3 minutes, it sends idle soldiers (at least 10) to attack-move to the nearest visible enemy city, or else the nearest enemy start. Idle soldiers attack-move to visible intruders on its territory.
- **Match setup** (`createOpponents`, used by the Worker and `pnpm match`; owner feedback at the M3 gate, 2026-11-08): each opponent is an enemy of every other side, not only of the player, and they declare war one after another at minutes 10, 14 and 18. Before this, all three targeted the player at minute 9, and a player could not train an army in time.

**Results** (`pnpm match`, seeds 1–4):

| Side 0 | Result |
|---|---|
| passive | an opponent takes its capital and wins by capital at minutes 13.5–17.3 |
| scripted | matches end by capital (minutes 23.8–29.4) or by score at 30:00 |

- After the match setup change (seeds 1–3): a passive side 0 still falls at minutes 13.9–17.4 to the first opponent at war, since it never trains a soldier. With side 0 scripted, all three matches go to 30:00 and end by score, and the opponents also capture each other's cities.
- With seed 1 and every side scripted: Classical at minutes 5.8–6.8, Medieval at 12.4–14.7, and Gunpowder by about minute 26 when a side survives that long.
- Every replay re-verifies.

**Simulation fixes the script exposed** (each with tests in `movement-recovery.test.ts`):
- **Stuck movement.** A* paths were never re-planned when a building was placed across them, and a unit could hover just short of its spot. A unit on a path or flow that has not got closer for 1 s now re-plans. It stops when it is within 0.75 tiles of its destination, and gives up after 6 s. Two new columns track this, `stuck` and `bestDist`.
- **Unreachable tasks.** A citizen that has stood short of its task building through four walking retries drops the task. Its retry counter now counts only ticks standing still.
- **Demolish.** A new `demolish` command removes an own building. An unfinished one refunds its base price; a finished one refunds nothing. City centres cannot be demolished.

**Pacing change.** Market income rose from 30 to 60 Wealth per minute. Wealth was too scarce for Classical techs and the Medieval price.
