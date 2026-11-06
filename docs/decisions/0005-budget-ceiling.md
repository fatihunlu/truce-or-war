# 0005: Budget ceiling, a soft limit per milestone

Status: accepted (2026-11-06, owner)

The owner uses a Claude Pro subscription. Overruns cost time and usage windows, not money, so there is no dollar ceiling.

Decision: each milestone gets a soft ceiling equal to its share of the Stage 1 estimate (about 8,600 tokens per estimated line, from 0.3 billion tokens for 35,000 lines). If a milestone reaches **1.5×** its share, I pause and explain why to the owner, the same rule the brief uses for lines of code.

| Milestone | Est. lines | Token share | Pause at |
|---|---|---|---|
| M1 | 7,000 | ~60M | ~90M |
| M2 | 6,000 | ~52M | ~78M |
| M3 | 6,000 | ~52M | ~78M |
| M4 | 4,000 | ~34M | ~52M |
| M5 | 7,000 | ~60M | ~90M |
| M6 | 4,000 | ~34M | ~52M |

## Measurement

I cannot see token use from inside a session, and Pro shows usage as a share of usage windows, not as token counts. So we track:

1. Lines of code against the estimate (I measure this; the 1.5× pause rule already applies).
2. Usage the owner observes with `/usage`: how many usage windows a milestone took and how often limits were hit. The owner shares this at each gate and I record it in `docs/budget.md`.

If the owner sees usage running well ahead of progress before a gate, they tell me and we treat it as a pause.

## Working style that follows from this

- Keep context lean: short command output, targeted file reads, no sub-agents unless the owner asks.
- Keep `docs/progress.md` current within a milestone, so work can resume in a fresh session after a usage limit.
