# 0034: Saved games

Status: accepted (M6). Code is in `packages/ai/src/save.ts` and `apps/web/src/saves.ts`.

**A save holds** the binary world snapshot, each AI's options and memory, the match setup and the replay log so far. The AI's memory is not simulation state, because replays do not run the AI, so it travels beside the snapshot. The replay log is included so that a replay recorded across a save still verifies from the start of the match.

**The save code lives in `ai`**, the lowest package that can see both the simulation and the AI players. That keeps the Worker thin and lets tests cover it in Node.

**Saves are taken between ticks,** because the Worker handles messages between steps. A loaded match goes on through the same AI, checkpoint and step order as an uninterrupted one. Tests compare state hashes and the AI's commands, including through a revolt and through repeated save and load.

**Refused saves return a code.** Another save format or snapshot format gives `save.version`, different game rules (content fingerprint) give `save.content`, and damaged data gives `save.corrupt`. A save never loads into rules it was not made under, because the match would silently play differently.

**Storage.** IndexedDB on the main thread, with summaries and data in separate stores so that listing saves does not read every snapshot. Autosave runs every 2 minutes of game time into one slot that is overwritten.

**Loading reloads the page** with `?load=<id>`, so no state from the previous match can leak into the new one. The cosmetic terrain seed now comes from the Worker, so a loaded match looks the same.
