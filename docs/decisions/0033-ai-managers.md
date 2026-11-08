# 0033: AI managers

Status: accepted (M5). Code is in `packages/ai/src`. Replaces the M3 script of decision 0026.

**One AI, built from managers.** `AiPlayer.think` runs them in a fixed order once per second:

| Manager | Decides |
|---|---|
| `economy` | how many citizens to train, and who works where |
| `build` | a fixed opening, then the highest-scoring building or new city |
| `research` | the highest-scoring tech for present needs |
| `military` | which soldier counters what has been seen; defence; attack waves |
| police (in `ai.ts`) | tier upgrades for cities that are not Calm |

The diplomacy manager comes next (piece 5).

**Scores are integers** and ties break on the lower index, so decisions are deterministic.

**The AI obeys fog** and acts only through player commands.

**Memory is not simulation state.** Replays re-issue recorded commands and do not run the AI, so AI memory must stay out of the state hash. `saveMemory` and `loadMemory` turn it into integers for a saved game. A test restores a world and the memory and checks that the commands continue identically.

**Saving for an age** stops new buildings and research, unless a city is unsettled or there is an invader.

**War timing** is still the staggered timer from the M4 feedback, until the diplomacy manager decides when to fight.
