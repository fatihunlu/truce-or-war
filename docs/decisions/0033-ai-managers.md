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
| `diplomacy` | answers offers with a reason, makes offers, chooses wars |

**Diplomacy.** The AI judges by balance of power (the public score) and past behaviour (the relation score).
- Offers: peace when clearly losing, an alliance with a trusted side after minute 7, trade from minute 2.
- Answers: alliance needs trust or a common enemy and a partner not far weaker; peace is refused while clearly winning; each refusal states its reason.
- War: from its war time, one war of its own choosing at a time, against a side it is not much weaker than. Trust and trade lower the score, grudges and an ally's war raise it, and distance lowers it.

**Scores are integers** and ties break on the lower index, so decisions are deterministic.

**The AI obeys fog** and acts only through player commands.

**Memory is not simulation state.** Replays re-issue recorded commands and do not run the AI, so AI memory must stay out of the state hash. `saveMemory` and `loadMemory` turn it into integers for a saved game. A test restores a world and the memory and checks that the commands continue identically.

**Saving for an age** stops new buildings and research, unless a city is unsettled or there is an invader.

**War timing.** The staggered times from the M4 feedback (minutes 10, 14, 18) are now the earliest a side may choose war, not a fixed declaration.
