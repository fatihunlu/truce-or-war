# 0043: A reload continues the match

Date: 2026-11-29. Status: proposed, waiting for the owner.

## Context

Reloading the page during a match started it again from the beginning. The menu's URL (`?play&nation=…&seed=N`) ran again, so the same map came back with nothing built. The autosave (decision 0034) was taken only every 2 minutes of game time and was never read on opening. Reloading after loading a save went back to that save, and the guided match kept no autosave at all.

## Decision

- **A resume save per match.** Matches started from the menu, the guided match and loaded saves keep a resume save under a random match id. URL-flag matches (tests, benchmarks, `?seed`, `?noai` …) do not. Resume saves live in their own IndexedDB stores (`resume`, `resumeData`, database version 2). They are not listed among the player's saves, and only the newest 3 are kept, for matches in other tabs.
- **The URL becomes `?resume=<id>`** (`history.replaceState`) once the first resume save is stored, so a reload opens it. Until then a reload starts the same new match again, which loses nothing. `apps/web/src/boot.ts` decides between the menu, a new match, a saved game and a resume save (tested).
- **The Worker writes them, every 10 seconds of wall-clock time** while the tick moves, and right away when the match starts or loads, when the player pauses, and when the page is hidden or closed (`visibilitychange`, `pagehide`). Writing from the Worker skips a round trip to the main thread, which matters while the page is closing. The writes on hiding and closing are best effort; the regular writes bound the loss to about 10 seconds (owner's choice). Writes run in a queue, and each takes its snapshot when it runs, between ticks, as every save does.
- **The view travels with it**, outside simulation state: the camera focus and distance, and the guided match's step (moved from the panel into the UI store). The main thread sends them every 2 seconds when they change.
- **The menu offers Continue** for the newest resume save, with nation, game time and when it was saved.
- **A finished match deletes its resume save,** so a reload on the end screen goes to the menu. A resume save that no longer loads (a newer version of the game changed the rules) is deleted and the menu shows the reason.

## Cost

`pnpm --filter @truce-or-war/tools save-cost` (seed 1, four scripted sides, 30 minutes): `createSave` takes about 1.7 ms, a structured clone about 2.2 ms, and the save grows from 260 KB at minute 5 to 450 KB at minute 30 (the replay log grows; the snapshot stays near 300 KB). One write every 10 seconds is well inside a 50 ms tick.

## Alternatives considered

- **Reading the 2-minute autosave on reload:** up to 2 minutes lost, and the guided match has none.
- **`sessionStorage` for the view:** survives a reload but not Continue from the menu in a new tab. Keeping the view with the resume save covers both.
- **Saving only on `beforeunload`/`pagehide`:** browsers do not wait for IndexedDB while a page unloads, so this alone loses whole matches.
