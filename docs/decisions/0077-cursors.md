# 0077: The game draws its own cursors

Status: **built, for the owner's review** (2026-12-19, `feature/heroes-and-trades`, not committed).

Owner's request: the cursor had never been worked on and should suit the look of the game.

## Decision

Eight cursors in the look of the logo: steel, gold, a red gem and the same dark outline.

| Cursor | Where |
|---|---|
| Arrow (a steel arrowhead) | everywhere else |
| Glove | buttons, links, switches and sliders |
| Arrow with a red sign | what cannot be pressed for now; a building whose places are all taken |
| Arrow with a question mark | what explains itself in a tooltip |
| Hammer | placing a building; an own building the selected citizens can build, repair or work in |
| Crossed swords | an enemy the selected soldiers would attack |
| Red ring | attack-move: the next click sends the army |
| Gold ring | the minimap |

- **CSS cursors, not a picture that follows the mouse.** The system draws them, so they stay under the hand at any frame rate.
- **SVG files** in `packages/ui/src/cursors/`, declared once as `--cursor-*` at the top of `ui.css` with their hot spots. Each has a system cursor behind it, for a browser that cannot show it.
- **32 px.** Browsers drop larger cursors near the window's edge. Each file is under 4 KiB, so Vite builds it into the stylesheet and there is nothing to load.
- **The canvas says what a click would do** in `data-cursor`, from one pure function (`apps/web/src/scene-cursor.ts`). A mode (placing, attack-move) wins over what lies under the cursor, as its click does.
- Text fields keep the system's text cursor.

## Consequences

- New CSS uses `var(--cursor-*)`; `tools/src/cursors.test.ts` fails on a bare system cursor.
- A cursor enlarged in the system's settings does not enlarge the game's. If players ask, a setting can give the system cursor back.
