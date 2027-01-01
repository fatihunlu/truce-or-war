# 0091: Hold position and patrol

Status: **built, waiting for the owner's review** (2026-12-29, `feature/v0.8.0`, not committed). Part of the request in decision [0090](0090-keys.md).

## What was wrong

A soldier with nothing to do runs after any enemy it sees. A line in front of a gate, or guns behind it, could not be told to stay, and a border could only be watched by hand.

## Decision

1. **Hold position:** the unit stops where it is and stays. It strikes what comes within its reach and never steps after it.
2. **Patrol:** the unit goes back and forth between where it stood and the point clicked. It fights what it meets, as on an attack-move, then goes on.
3. **Who:** soldiers, siege engines, heroes and warships. Citizens and other unarmed units among them only stop on Hold, and stay out of a patrol.
4. **Until the next order.** Any order ends them, a queued one too; so does Stop.
5. **The order shows** as a lit tile on the command card while every selected soldier keeps to it.
6. **Holding or patrolling is not idle**, so the key for idle soldiers passes these units by.

## Consequences

- Two new commands in the protocol, `hold` and `patrol`, saved and replayed like the others. The two order codes were added at the end of the list.
- A patrol uses the place of the first queued waypoint for the far end of its beat, so no new state was needed.
- The AI does not use either order.
- Changing the formation leaves holding and patrolling units alone.
