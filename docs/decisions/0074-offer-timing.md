# 0074: When AIs make offers

Status: **built, for the owner's review** (2026-12-13, `feature/heroes-and-trades`, not committed).

Owner's request: all AIs offered trade at the same moment. The wish to trade should differ by nation and difficulty.

Before, every AI offered trade from minute 2, and all asked the side with the lowest number first, which is the player.

- **Difficulty** sets the time of the first trade offer and the least wait between two: Easy 5:00 and 3:00, Normal 3:30 and 2:00, Hard 2:30 and 1:15 (`tradeFromTicks`, `tradeGapTicks`).
- **The nation** scales both (`tradePaceMilli`): Mongolia 0.7, Türkiye 0.75, England 0.8, China 0.9, France 1.0, Germany 1.15, Russia 1.25, Japan 1.4. These are our own values and the only nation trait besides training batches.
- **Chance**, from the match seed and the side, adds up to a minute, so two AIs of one nation differ too.
- **Turns.** Sides take turns of 20 seconds for trade and alliance offers and only use the first half, so two sides' offers are always more than 10 seconds apart. Peace offers are not held back.
- With equal trust, each AI has its own order of whom to ask first.

The waits live in the AI's existing memory, so saved games keep them.

## Restless

Fairer starts (decision 0073) made sides more even, and the AI only declares war on a side clearly weaker than itself. A side now grows restless after its war time: one point of war score each 30 seconds, up to 15. In 60 AI matches: 3.0 wars per match in v0.5.0, 1.0 without this, 2.6 with it (2.1 on a second set of seeds).
