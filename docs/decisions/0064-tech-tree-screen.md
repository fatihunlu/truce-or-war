# 0064: The tech tree screen

Date: 2026-12-03. Status: proposed, waiting for the owner.

## Context

The owner asked for a better tech tree (2026-12-03). It is the heart of the game, because advancing through the ages matters most, so the screen should draw the player in. Each research field should have an emblem that suits the game. More ages may come later (four or five more), so the screen should scroll and centre on the current age.

Before, the screen was a flat grid with every age in one window, one text column per field and the advance panel at the bottom. It had no emblems and showed nothing about where the player stood on the road.

## Decision

- **Field emblems** (`packages/ui/src/field-icons.tsx`), our own drawings on the shared 48x48 grid. Military is a round shield over a crossed sword and spear, Civic a charter with a wax seal, Commerce a merchant's balance, Science an armillary sphere with a star, Culture a lyre. Each sits on a medallion in its field's colour (`--field` and `--field-deep` per `.tow-field-<field>`).
- **Layout** (`packages/ui/src/TechTree.tsx`, top to bottom):
  - The Libraries as pips, and a row of fixed height with one slot per Library: the research under way, or a dashed slot saying the Library is free. The owner found that research stacked above the tree pushed it down whenever research started (2026-12-05); the row never changes height now (decision 0066).
  - A scroll area with a sticky header for the field lanes, showing each field's emblem and its researched count, with a bar.
  - One band per age, each with a rail holding the age's emblem, name and state, and a lane per field. Faint lines run each lane through the ages.
  - *(Changed 2026-12-27, owner request: only an age whose techs are all researched folds, `ageFolds`. One with techs still open stays unfolded, has no fold button, and says how many are done instead of "Completed".)* Completed ages fold into a one-line summary (`AgeSummary`, `ageProgress` in `tech-tree.ts`, tested): the age's short name and "n of m techs" (gold with a tick when all are done), then per field a pill with the field's medal and its tally. The pills sit in the same grid columns as the lanes, so they line up under the field headers. A field with a tech still ready lights up and shows how many, so older techs are not forgotten. A click opens the age's band (and its "Entered the …" line) under the summary; another click folds it. Which ages are open is kept while the window is open. Each time the window opens, every completed age is folded.
  - Under the current age, the live gate to the next age: each requirement with its own bar, the price, what the new age gives, and the Advance button, gold when ready. Crossed gates are a thin "Entered the …" line. Later gates show their requirements and price from content.
- **Centring.** The current age's section (its band plus the gate after it) is centred in the space under the sticky header (`centredScrollTop` in `packages/ui/src/tech-tree.ts`, tested). It is centred instantly when the window opens and scrolls smoothly when the side advances. A section taller than the view is shown from its top. Smooth scrolling and all animations stop under `prefers-reduced-motion`.
- **Data driven.** Bands and gates come from `AGES`, `TECHS` and `RESEARCH_FIELDS`, so new ages and techs need no UI change (test). The window takes most of the screen. On screens under 780 px tall the gate is smaller, and under 1100 px wide the rail narrows and the gate's action drops below its text.
- **Calm motion.** The owner's review (2026-12-03) asked for less: a hover lifts a card by 1 px and glows softly, and the pulses on ready cards, the current age and the Advance button are faint. A first version also had a strip of age medals on top. The owner removed it to save room, because the current age's band already shows where the side stands.
- Research and age text helpers moved from `WarHud.tsx` to `packages/ui/src/research-text.ts`, shared by the match panel and the tech tree. Test ids `tech-tree`, `tech-<id>`, `advance-age`, `age-advance`, `research-slots` and `cancel-research-<id>` are kept. New ones: `age-summary-<age>`, `field-<field>`, `tech-scroll`, `gate-<age>` and `age-band-<age>`.

## Effect

UI only: no rule, snapshot or replay changes.
