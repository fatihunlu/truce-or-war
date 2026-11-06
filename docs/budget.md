# Budget

Stage 1 estimate: about 35,000 lines and 0.3 billion tokens (assumptions). Budget ceiling: a soft limit per milestone. I pause and explain at 1.5× a milestone's share ([decision 0005](decisions/0005-budget-ceiling.md); the owner uses a Claude Pro subscription).

Lines are non-blank lines of `.ts`, `.tsx`, `.js`, `.css` and `.html` files tracked in git, excluding the lockfile:

```
git ls-files -- '*.ts' '*.tsx' '*.js' '*.css' '*.html' | xargs cat | grep -cvE '^\s*$'
```

| Milestone | Est. lines | Actual lines | Of which tests | Token share (pause at) | Usage observed (owner, `/usage`) | Notes |
|---|---|---|---|---|---|---|
| M0 | ~1,000 | 1,405 | 168 | not set (ceiling decided after M0) | | +40%, below the 50% pause threshold. The extra lines are mostly e2e and lint-proof tests, the benchmark recorder and Playwright config |
| M1 | ~7,000 | 4,680 | ~1,214 | ~60M (~90M) | | 67% of the estimate. Includes 137 generated lines of trig tables. Repository total is 6,085 |
| M2 | ~6,000 | 2,783 | 521 | ~52M (~78M) | | 46% of the estimate. Repository total is 8,884 |
| M3 | ~6,000 | | | ~52M (~78M) | | |
| M4 | ~4,000 | | | ~34M (~52M) | | |
| M5 | ~7,000 | | | ~60M (~90M) | | |
| M6 | ~4,000 | | | ~34M (~52M) | | |

Pro shows usage as a share of usage windows, not as tokens. At each gate the owner reports how many windows the milestone took and how often limits were hit; I record it here.
