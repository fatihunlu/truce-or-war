# 0044: One research per Library

Date: 2026-11-29. Status: proposed, waiting for the owner.

## Context

Stage 1 allowed one research at a time per side (brief, section on research), so a second Library did nothing. The owner asked that more Libraries mean more research at once, and chose to keep one Library per city.

This changes a Stage 1 rule of the brief at the owner's request (2026-11-29). The brief text is left as it is; this record is the change.

## Decision

- **Each finished Library researches one tech at a time.** A side's parallel research is its number of finished Libraries, so at most its number of cities. Two Libraries never research the same tech (`research.underway`). A busy Library refuses another tech (`research.busy`).
- **State stays on the side,** in slots (`RESEARCH.slots = 16`, widths of `research`, `researchProgress`, `researchAt`), so a destroyed or captured Library still finds its slot: its research is cancelled and the price refunded to the side that paid, as before. Slots are walked in ascending order, which keeps the step deterministic. Snapshot version 8.
- **`cancelResearch` names the Library** (building 0 cancels all of the side's research).
- **Digest:** `research.active` lists each tech in progress with its Library; `research.library` is the first idle Library (the tech tree starts the next tech there); `research.libraries` counts them. `techStatus` is 'ok' only when an idle Library exists.
- **UI:** the match panel and the tech tree show every research in progress, each with its own Stop; the tree says how many Libraries are researching.
- **AI:** builds a Library in every city and starts the best tech at each idle one.
- **Name:** the University is shown as Academy (content id stays `university`), since the first age has no universities.

## Effect

40 AI matches on seed 1, before and after this change together with decision 0045: Age 2 at minute 9.9 instead of 11.4 (93% of sides against 98%), Age 3 at 19.1 instead of 20.8 (74% against 78%). Capital wins rose from 9 to 20 of 40; 4 matches had a revolt (none before). Tick 0.90 ms against 0.83 ms.
