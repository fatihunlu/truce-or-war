/**
 * The Explorers' Guild (decision 0086): the AI keeps its parties on the road
 * while its Wealth lasts, for soldiers when at war, for Knowledge while there
 * is something left to research, and for raw materials when it runs short.
 */
import { EXPEDITION_GOALS, GUILD_KIND, RESOURCES, TECHS } from '@truce-or-war/content';
import { C_BUILDING, C_COMPLETE, checkExpedition, expeditionWealth, handleOf, stockOf } from '@truce-or-war/sim';
import type { Ctx } from './context.js';
import { ownSoldiers } from './military.js';

/** Wealth left in the treasury for soldiers and levels when a party leaves. */
const KEEP_WEALTH = 120;
/** Below this much Food, Timber or Metal the side is short of it. */
const SHORT_STOCK = 250;
/** Knowledge past this is enough for the next tech or two. */
const ENOUGH_KNOWLEDGE = 400;
const [KNOWLEDGE, SOLDIERS, MATERIALS] = [EXPEDITION_GOALS.indexOf('knowledge'), EXPEDITION_GOALS.indexOf('soldiers'), EXPEDITION_GOALS.indexOf('materials')];
const SHORT_TRIP = 0;
const LONG_TRIP = 1;

/** What the side needs most, best first. */
function goals(c: Ctx): number[] {
  const { w, p } = c;
  const have = (id: (typeof RESOURCES)[number]): number => stockOf(w.sides, p, RESOURCES.indexOf(id));
  const out: number[] = [];
  const short = have('food') < SHORT_STOCK || have('timber') < SHORT_STOCK || have('metal') < SHORT_STOCK;
  const learning = TECHS.some((_, i) => w.sides.techs[p * TECHS.length + i] !== 1) && have('knowledge') < ENOUGH_KNOWLEDGE;
  if (c.warFooting && ownSoldiers(c) < c.options.waveMin * 2) out.push(SOLDIERS);
  if (learning) out.push(KNOWLEDGE);
  if (short) out.push(MATERIALS);
  if (c.warFooting) out.push(SOLDIERS);
  out.push(MATERIALS);
  return out;
}

export function guildManager(c: Ctx): void {
  const { w, p, out } = c;
  const cols = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || cols.kind[s] !== GUILD_KIND || cols.owner[s] !== p || (cols.mask[s]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE)) continue;
    const h = handleOf(w.entities, s);
    const wealth = stockOf(w.sides, p, RESOURCES.indexOf('wealth'));
    for (const goal of goals(c)) {
      // Soldiers are wanted soon, so they take the short road; the rest pays better the long way.
      const trip = goal === SOLDIERS ? SHORT_TRIP : LONG_TRIP;
      if (wealth < expeditionWealth(w, p, trip) + KEEP_WEALTH || checkExpedition(w, p, h, goal, trip) !== 'ok') continue;
      out.push({ kind: 'sendExpedition', units: [], building: h, goal, trip });
      // One a think: the next one's price depends on this one being away.
      return;
    }
  }
}
