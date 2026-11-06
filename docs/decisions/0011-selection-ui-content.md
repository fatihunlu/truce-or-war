# 0011: Selection, HUD, content schemas and i18n enforcement

Status: accepted (M1)

**Picking without raycasts.** Screen-to-ground casts a camera ray against the cosmetic heightfield, refining the plane height four times. Click picking builds a CPU tile-bucket grid (`UnitGrid`) from the current render snapshot and takes the nearest own unit within 0.9 tiles. Box selection projects own units' snapshot positions to the screen. Selection rules are pure functions in `apps/web/src/selection.ts`, with unit tests. Only the local side's units are selectable.

**Controls** (`apps/web/src/input.ts`):

| Input | Action |
|---|---|
| Left click | Select a unit |
| Shift + left click | Toggle a unit in the selection |
| Drag | Box select |
| Shift + drag | Add the box to the selection |
| Double-click | Select all own units of that kind on screen |
| Right-click | Move the selection |
| Ctrl+0..9 or Alt+0..9 | Assign a control group (Alt is the fallback because Chrome reserves Ctrl+1..8 for tab switching) |
| 0..9 | Recall a control group |
| 0..9 twice within 350 ms | Centre the camera on that group |
| Esc | Clear the selection |

Dead units are pruned from the selection and from groups on every UI refresh (4 Hz). The renderer draws instanced rings under selected units. Camera controls are unchanged: arrows, WASD, edge pan and wheel zoom.

**HUD** (`packages/ui`).
- The drag rectangle and a selection panel that counts by kind, using `t()` names from content keys.
- The minimap is a 2D canvas with one pixel per tile. It shows tile colours, fog (black when unexplored), team dots and the camera outline. Left-click or drag moves the camera, and right-click orders the selection.
- UI state lives in a Zustand store fed by a throttled digest from the app.

**Palette.** Team and tile colours moved to `content/src/palette.ts`, so `render` and `ui` share them without depending on each other.

**Content schemas.** Zod (MIT) validates every content table in `validateContent()`:
- ids are lower_snake_case and translation keys are well-formed;
- numbers are integers in range, and ids are unique;
- tile codes match their indices;
- cross-field rules hold for map thresholds and radii.

The Worker calls it at startup, and tests call it as well. Content stays as typed TS data objects validated at runtime. JSON files can come later if non-engineers edit data.

**i18n enforcement.**
- ESLint rejects literal JSX text and literal `title`, `placeholder`, `alt` and `aria-label` attributes in `ui` and `apps/web`. The lint-boundary tests prove the rule fires.
- `tools/src/i18n-catalog.test.ts` checks that every literal `t('…')` key and every content translation key exists in `en.json`, including plural forms (`_one`/`_other`).

**Fog colour fix.** Unexplored ground uses a fog factor of 0. Even 0.03 linear came out around 19% brightness after sRGB output and leaked lake and forest shapes.
