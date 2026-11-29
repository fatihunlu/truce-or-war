# 0049: Starving costs stability only after a grace time

Date: 2026-11-29. Status: proposed, waiting for the owner.

## Context

The owner saw cities fall into Unrest in the first minute, right after giving the citizens their first jobs. Cause: a side counted as starving the moment its Food stock was under 10 and its Food income under 40 per minute, and starving takes 20 off every city's stability target (65 becomes 45, under Calm at 60). At the start Food income is 0 until the first farms are built and worked, so spending the opening Food (citizens, a Mine) brought Unrest within about ten seconds.

## Decision

- **Starving costs stability only after `starvationGraceSeconds` (60) in a row.** The side counts its starving seconds (`hungrySeconds`, side state, snapshot version 9); Food coming in resets it. A short dip, as at the start, costs nothing; a real famine still does.
- **The player is told in time.** The digest carries `hungerSeconds` (seconds left, 0 once it costs stability, -1 when fed). Food in the resource bar turns red and pulses with a tooltip saying what to do, and the event feed warns once when it starts.

## Effect

A regression test covers the opening case. The golden hash and the determinism fixture were regenerated.
