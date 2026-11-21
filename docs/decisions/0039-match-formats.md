# 0039: Match formats and teams

Status: accepted (after the M6 gate, owner's request on 2026-11-12: "let us choose 1v1, 2v2 and so on, without breaking the infrastructure for now").

**Formats are content.** `MATCH_FORMATS` lists what the menu offers: 1 v 1 (two sides), free for all with three or four sides, and 2 v 2. Each format names its side count and, for team play, a team id per side. The map has four start areas, so four sides is the most a format can ask for; 3 v 3 waits for a larger map. The chosen format travels in the start URL (`?format=duel`) and the Worker builds the match with that many sides; a missing or unknown id gives the standard four-side free-for-all, so old links and tests behave as before.

**Teams are fixed alliances.** A team match starts with teammates allied at a warm relation score. Teammates cannot declare war on each other or break the alliance (`diplomacy.team`), and nobody may propose an alliance across teams (`diplomacy.teams`); trade and peace work as usual. The team table lives on the world as setup, not as hashed state: replays and saves already carry the match setup, so a save restores its teams from there and the snapshot format did not change.

**The AI respects teams.** Opponents never count a teammate among their possible enemies, and the usual checks stop them from allying across teams. Their existing peace, trade and war choices are unchanged otherwise.

**What stays per side for now.** Victory is still judged per side (capital, territory, score), so in 2 v 2 a teammate can win alone. Team victory, team scores and team colours in the HUD are left for the later nations and multiplayer work.
