# 0066: The diplomacy window

Date: 2026-12-05. Status: proposed, waiting for the owner.

## Context

The owner asked for a diplomacy window as good as the new tech tree (2026-12-05). They found the window too basic and asked for buttons that suit the game. The old window was a plain list. Each side had a name, tags, a thin relation bar, an offer line and a row of small text buttons. Which buttons it showed depended on the relation, so the rows changed shape as offers came and went. The same review asked that windows never shift their content (see "Fixed layouts" below).

## Decision

- **One card per other side, side by side** (`packages/ui/src/Diplomacy.tsx`). The window is as wide as the cards need: three across in a four-side match, one in a duel. It has a fixed height, in the tech tree's dark and gold dress.
- **The card, top to bottom:**
  - The side's flag in a gold frame, its nation and side number, and a trade pact badge with its Wealth per minute when there is one.
  - A seal for its stance: crossed swords for At war, linked rings for Allied or Teammate, a plain shield for Neutral. The top of the card takes the stance's colour: red, blue or grey.
  - Three facts: the side's age, its share of the map's land, and its score.
  - The relation gauge: red (hostile) on the left, green (friendly) on the right, a mark at 0 and a diamond at the score. A mood word sits beside it: Hostile at -50 or below, Cold, Indifferent from -10 to 10, Warm, and Friendly at 50 or above.
  - The talks, a slot of fixed height. It shows an offer to answer (gold, with Accept and Decline), your offer waiting, the last answer (green if accepted, else red), or "No talks under way".
  - **Three action slots that never move:** war or peace, alliance or its end, trade or its end.
    - Each slot is a tile with its own emblem on a medallion: crossed swords, an olive branch, linked rings, rings pulled apart by a crack, two coins changing hands, a coin struck through.
    - Under the action's name, the tile says what it does, taken from the diplomacy content. For example, Declare war shows "Relation −30 · others −5", and Propose trade shows "+40 Wealth/min · Relation +10".
    - An action not possible now stays in its place, greyed, with the reason in place of the effect, such as "Not while at war" or "Too soon: wait a moment".
    - War and betrayal still take a second click: the tile turns red and pulses as "Confirm war" or "Confirm betrayal". Moving the pointer off the card disarms it.
- **The window's head** sums up your standing: at war with n sides (or at peace), allies, and trade pacts with their Wealth per minute.
- **Helpers** (`packages/ui/src/diplomacy-view.ts`, tested): `moodOf`, `gaugePercent`, `landShare`, `stanceOf`, `actionSlots`, `actionEffect` and `standing`. Effects come from `DIPLOMACY` in content, so a tuning change shows up in the window by itself.
- **Emblems** (`packages/ui/src/diplomacy-icons.tsx`) are our own drawings on the shared 48x48 grid, in the field emblems' classes and medallion.
- **Test ids:** `diplomacy`, `close-diplomacy`, `side-<p>`, `score-<p>`, `offer-<p>`, `accept-<p>`, `decline-<p>`, `answer-<p>`, `declare-war-<p>`, `confirm-war-<p>`, `propose-peace-<p>`, `propose-alliance-<p>`, `break-alliance-<p>`, `confirm-break-<p>`, `propose-trade-<p>` and `cancel-trade-<p>` are kept. Actions that are not possible are now present but disabled, instead of missing.
- **Reduced motion:** the offer glow and the armed pulse stop under `prefers-reduced-motion`.

## Fixed layouts

The owner noticed that starting research pushed the tech tree down: the research under way was stacked above the field headers, so each new card moved everything below. Windows should keep their layout. So:
- **Tech tree:** the research row now has a fixed height. It holds one slot per Library, side by side: a busy Library shows its research, and a free one shows a dashed "A Library is free" slot (decision 0064).
- **Diplomacy:** the window, the talks slot and the action slots have fixed sizes.

## Effect

UI only. There are no rule, snapshot or replay changes.
