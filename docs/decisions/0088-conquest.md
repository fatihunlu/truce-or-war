# 0088: Conquest instead of a share of the land

Status: **built, waiting for the owner's review** (2026-12-29, `feature/v0.8.0`, not committed). Changes decision [0025](0025-victory-and-score.md).

Owner's request: the territory victory cannot be reached; turn it into a rule about taking the capital, held for 2 minutes.

## What was wrong

- **Out of reach:** a side had to own 40% of the land for 2 minutes. In 160 AI matches the best side ever owned 9.8%, and all four together about a quarter. Nobody won that way, yet the match panel showed a bar for it.
- **A silent defeat:** a side holding another's capital for 90 seconds won the match, which ended it for everyone. Only the two sides concerned saw the countdown. With four sides, two others could lose without a word. In 70 AI matches with four sides, 48 ended through a capital.

## Decision

1. **The territory victory is gone.** Land still counts for the score, and the diplomacy window still shows each side's share.
2. **A capital must be held for 2 minutes**, up from 90 seconds. The time starts again when the city changes hands.
3. **Every side is told of every captured capital.** The match panel names who holds whose, with the time left and a bar; a line in the feed says it when it happens, with the alarm, and again when the capital is free. The line leads to the place only if the side has explored it.
4. **With no capital taken, the panel says how to win** in one line.

Two ways to win remain: a capital, or the best score when time runs out.

## Considered

**Two cities founded by others, held for 2 minutes**, as a second way. In 70 AI matches a side held two such cities for a minute in 31, but for 2 minutes in 1: one of the two is mostly the capital, which wins first. The owner chose the capital alone.

## Consequences

- Snapshot version 18: `territoryHold` left the state. Saves from v0.7.0 were already refused by v0.8.0.
- The AI does not yet march to free a capital that threatens it; it fights its own wars as before.
