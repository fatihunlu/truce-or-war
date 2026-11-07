# 0020: Minimal war state before diplomacy

Status: accepted (owner, 2026-11-08).

**Problem.** M3 adds combat, but the brief says matches start Neutral and attacks need a declaration of war. Diplomacy is scheduled for M5.

**Decision.** M3 adds the real relation model with only two states:
- every pair of sides is `neutral` or `war`; matches start `neutral`;
- `declareWar` is a command, so it is deterministic and replayable;
- units, towers and forts auto-target only sides at war, and explicit attack orders on a non-war side are rejected with a code;
- rebels (M4) will be hostile to everyone without diplomacy rules.

The state is a symmetric per-pair table in the side state, covered by the hash and snapshots.

**M5 builds on this.** It adds `alliance`, the trade-pact flag, relation scores, peace and alliance proposals, cooldowns and AI reactions. Targeting already asks "is this pair at war?", so it does not change.

**M3 opponents** are a fixed script in `packages/ai`. It declares war after a set time and then sends attack waves. The utility AI replaces it in M5.
