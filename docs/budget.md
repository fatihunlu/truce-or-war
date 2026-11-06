# Budget

Stage 1 estimate: about 35,000 lines and 0.3 billion tokens (assumptions). Budget ceiling: not set; the owner decides before M1.

Lines are non-blank lines of `.ts`, `.tsx`, `.js`, `.css` and `.html` files tracked in git, excluding the lockfile:

```
git ls-files -- '*.ts' '*.tsx' '*.js' '*.css' '*.html' | xargs cat | grep -cvE '^\s*$'
```

| Milestone | Estimate | Actual lines | Of which tests | Tokens | Cost | Notes |
|---|---|---|---|---|---|---|
| M0 | ~1,000 | 1,405 | 168 | not measurable from inside the session | unknown | +40%, below the 50% pause threshold. The extra lines are mostly e2e and lint-proof tests, the benchmark recorder and Playwright config |
| M1 | ~7,000 | | | | | |
| M2 | ~6,000 | | | | | |
| M3 | ~6,000 | | | | | |
| M4 | ~4,000 | | | | | |
| M5 | ~7,000 | | | | | |
| M6 | ~4,000 | | | | | |

Token and cost figures need the owner's usage dashboard; please add them at each gate if available.
