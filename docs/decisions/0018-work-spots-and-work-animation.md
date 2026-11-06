# 0018: Work spots and cosmetic work animation

Status: accepted (M2, owner request)

**Problem.** Workers picked the same nearest tile next to their building, and separation kept pushing them apart, so they drifted and jittered instead of standing at their work.

**Rule change (sim, hashed, tested):**
- Each citizen claims its own **work spot** (`workSpot` column): the nearest open tile on the building's ring that no other citizen working there holds. It falls back to the nearest tile when every ring tile is taken.
- The spot belongs to one building. It is dropped when the target changes or the task ends, and re-claimed if it becomes blocked.
- Citizens walk all the way to their spot. Construction, repair and gathering count only once they have stopped.
- Separation never pushes a citizen who is at work (has a task and is not moving). A unit walking past takes the whole push instead.

Regression tests: five woodcutters at one camp end on five different tiles and hold them for 300 ticks; a walker crossing a work site does not move the worker.

**Cosmetic animation (render only, not hashed):**
- The render snapshot gains, for a citizen at work:
  - a `working` flag;
  - the work type: build/repair, farm, chop, mine or study;
  - a facing byte pointing at its building.
- These use spare flag bits in `meta`, so the snapshot layout is unchanged.
- `render/src/units.ts` turns the citizen toward the building and applies a procedural pose per type:

| Work | Pose |
|---|---|
| Build or repair | quick hammering lean |
| Farm | slow side-to-side walk along the field edge, slightly bent |
| Chop | deeper, slower swings |
| Mine | pick strokes with a small bob |
| Study | gentle sway |

- The phase differs per unit, so groups do not move in lockstep.

This is the "simple readable animation" the brief asks for at this stage. In M6 the CC0 low-poly models with real animation clips replace the procedural poses, driven by the same flags.
