# 0080: Ten more people

Status: **built, for the owner's review** (2026-12-20, `feature/v0.7.0`, not committed).

Owner's request: the population limit feels tight; raise the one at the start by 10.

- `startingPopCap` 30 → 40.
- `maxPopCap` 125 → 135. Research adds 95 in all. With the old maximum the last one, Civil Service, would have given 15 of its 25. A test now keeps every point of research worth its price. The brief's "about 125" is changed to match.
- It holds for every side, the AI included.

Forty AI matches, seeds from 1, before and after:

| | 30 / 125 | 40 / 135 |
|---|---|---|
| Average length | 29.4 min | 29.6 min |
| Ages reached, minutes | 5.2, 9.4, 17.3 | 5.9, 9.9, 16.7 |
| Food gathered per side by minute 30 | 14,971 | 15,582 |
| Won by capital | 6 | 4 |
| Average time per tick | 1.43 ms | 1.47 ms |

The AI trains more people first, so it advances a little later at the start and catches up by the last age.

The rules' fingerprint changes: saves and replays from v0.6.0 are refused, and the determinism fixture and golden hash were regenerated on purpose.

Later: decision 0084 raises the highest limit to 160, to leave room for temple worshippers and clergy. The ages now add 15 each and Civil Service 35, so research still reaches the limit exactly.
