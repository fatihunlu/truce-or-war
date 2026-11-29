/** Research manager: the highest-scoring tech for what the side needs now. */
import { AGES, TECHS, type TechEffect } from '@truce-or-war/content';
import { activeResearch, libraries, popCap, popUsed, techStatus } from '@truce-or-war/sim';
import type { Ctx } from './context.js';

function effectScore(c: Ctx, e: TechEffect): number {
  const { w, p } = c;
  switch (e.kind) {
    case 'popCap':
      return popUsed(w, p) * 10 >= popCap(w, p) * 8 ? 60 : 20;
    case 'stability':
      return c.unsettled.length > 0 ? 55 : 12;
    case 'unitStat':
    case 'buildingHp':
      return c.warFooting ? 30 : 8;
    case 'cityLimit':
    case 'borderRange':
    case 'farmsPerCity':
      return 18;
    case 'commerce':
    case 'commerceAll':
    case 'gatherRate':
      return 25;
  }
}

/**
 * Starts the best affordable tech at every idle Library (each researches one
 * at a time, decision 0044). Techs of the current age count most: they
 * unlock the next age.
 */
export function researchManager(c: Ctx): void {
  const { w, p, out } = c;
  if (c.saving) return;
  const busy = new Set(activeResearch(w, p).map((r) => r.library));
  const idle = libraries(w, p).filter((h) => !busy.has(h));
  if (idle.length === 0) return;
  const age = AGES[w.sides.age[p]!]!.id;
  const taken = new Set<number>();
  for (const library of idle) {
    let best = -1;
    let bestScore = 0;
    for (let t = 0; t < TECHS.length; t++) {
      if (taken.has(t) || techStatus(w, p, t, library) !== 'ok') continue;
      const tech = TECHS[t]!;
      let score = tech.age === age ? 50 : 0;
      for (const e of tech.effects) score += effectScore(c, e);
      if (best < 0 || score > bestScore) {
        best = t;
        bestScore = score;
      }
    }
    if (best < 0) return;
    taken.add(best);
    out.push({ kind: 'research', units: [], building: library, tech: best });
  }
}
