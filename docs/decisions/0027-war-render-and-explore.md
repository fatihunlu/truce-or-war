# 0027: Opponents in the Worker, war rendering and scout auto-explore

Status: accepted (M3).

**Worker.**
- The Worker runs the scripted opponents (decision 0026) for sides 1–3, against side 0. Their commands are recorded in the replay like the human's, so replays need no AI.
- New start options:
  - `opponents` (on; `?noai` turns them off, and benchmarks turn them off);
  - `nation` (`?nation=england`; default Türkiye);
  - `warMinute` (`?war=3` for testing; default minute 9).

**Render snapshot.** Each entry grew from 4 to 5 ints.
- The new `extra` int holds:
  - hit points per mille of full;
  - the owner's age (3 bits);
  - an "attacking" bit, set for 6 ticks after a hit.
- While attacking, the facing bits point at the target.
- The data is cosmetic and derived from sim state, and is still filtered by fog like the rest of the snapshot.

**Rendering.**
- **Health bars** for damaged or selected units and buildings. They are tilted to face the fixed camera, and their colour goes from green through yellow to red.
- **Strikes:** a unit turns toward its target and lunges briefly.
- **Ages:** soldiers grow 6% per age and wear a crest from the Classical age on (bronze, iron, steel). This is the "colour and attachments first" approach until the M6 assets.
- **Fallen City Centre** (0 hit points, waiting for capture): drawn lower and darkened.
- Shapes for the new unit kinds are placeholders.

**Scout auto-explore** (sim rule, `ORDER_EXPLORE`).
- Starting and newly trained scouts explore on their own. The `explore` command switches any unit into it, and any other order ends it.
- When not moving, an exploring unit walks to the nearest unexplored passable tile, sampled on square rings 4 tiles apart. Ties go to ring order, which keeps it deterministic. It retries every second, and goes idle when nothing is left to explore.
- Exploration reads the side's own explored bits, which are hashed.
