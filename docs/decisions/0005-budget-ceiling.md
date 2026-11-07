# 0005: Budget ceiling, a soft limit per milestone

Status: accepted (2026-11-06, owner). Line-count tracking removed by decision 0019 (2026-11-08).

The owner uses a Claude Pro subscription. Overruns cost time and usage windows, not money, so there is no dollar ceiling.

Decision: each milestone gets a soft ceiling equal to its share of the 0.3 billion token Stage 1 estimate (the shares below). If a milestone reaches **1.5×** its share, I pause and explain why to the owner.

| Milestone | Token share | Pause at |
|---|---|---|
| M1 | ~60M | ~90M |
| M2 | ~52M | ~78M |
| M3 | ~52M | ~78M |
| M4 | ~34M | ~52M |
| M5 | ~60M | ~90M |
| M6 | ~34M | ~52M |

## Measurement

I cannot see token use from inside a session, and Pro shows usage as a share of usage windows, not as token counts. So we track the usage the owner observes with `/usage`: how many usage windows a milestone took and how often limits were hit. The owner shares this at each gate and I record it in `docs/budget.md`.

If the owner sees usage running well ahead of progress before a gate, they tell me and we treat it as a pause.

## Working style that follows from this

- Keep context lean: short command output, targeted file reads, no sub-agents unless the owner asks.
- Keep `docs/progress.md` current within a milestone, so work can resume in a fresh session after a usage limit.
