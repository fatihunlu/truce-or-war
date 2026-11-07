# 0019: Lines of code are no longer tracked

Status: accepted (2026-11-08, owner)

Lines of code were never the goal, so we stop measuring progress by them.

- The brief and the design document no longer give line estimates per milestone or for Stage 1.
- The gate report's point 5 now covers only usage (tokens or cost, if known).
- `docs/budget.md` keeps the token shares and the usage the owner observes, but no line counts.
- The rule to pause when a milestone runs more than 50% over its line estimate is dropped.

The 1.5× usage pause from decision 0005 stays. The token shares keep their current values. Earlier gate reports in `docs/progress.md` keep their line counts as history.
