/**
 * Diplomacy manager: answers offers with a stated reason, makes offers, and
 * decides when to go to war. It judges others by balance of power (the score
 * every side can see) and past behaviour (the relation score).
 */
import { PROPOSALS, type AnswerReason, type ProposalKind } from '@truce-or-war/content';
import {
  allied, atWar, checkBreakAlliance, checkCancelTrade, checkDeclareWar, checkProposal, lastAnswer, pendingProposal, relationScore, scoreOf, territoryCounts, trading, type World,
} from '@truce-or-war/sim';
import type { Ctx } from './context.js';
import { ownSoldiers } from './military.js';

const MIN = 20 * 60;
/** Added to every side's score, so ratios stay sane at the start of a match. */
const POWER_FLOOR = 50;
const TRADE_FROM = 2 * MIN;
const ALLIANCE_FROM = 5 * MIN;
const ALLIANCE_OFFER_FROM = 7 * MIN;
const BETRAY_FROM = 15 * MIN;
const MAX_ALLIES = 1;
const MAX_TRADES = 3;
const WAR_CHECK_TICKS = 600;
/** A war candidate needs at least this score (see `warScore`). */
const WAR_SCORE_MIN = 80;

/** After a refusal it waits this long, doubling with each refusal in a row, up to the cap. */
const OFFER_HOLD_TICKS = 3 * MIN;
const OFFER_HOLD_MAX_TICKS = 12 * MIN;
/** Up to this much is added, differently per side and refusal, so the timing is not mechanical. */
const OFFER_HOLD_VARY_TICKS = 90 * 20;

interface View {
  readonly c: Ctx;
  readonly power: readonly number[];
  readonly others: readonly number[];
  readonly allies: number;
  readonly trades: number;
}

function view(c: Ctx): View {
  const { w, p } = c;
  const tiles = territoryCounts(w);
  const power = Array.from({ length: w.playerCount }, (_, q) => scoreOf(w, q, tiles[q]).total + POWER_FLOOR);
  const others = power.map((_, q) => q).filter((q) => q !== p);
  return { c, power, others, allies: others.filter((q) => allied(w.sides, p, q)).length, trades: others.filter((q) => trading(w.sides, p, q)).length };
}

/** Someone at war with both sides gives them a reason to stand together. */
function commonEnemy(w: World, a: number, b: number): boolean {
  for (let e = 0; e < w.playerCount; e++) if (e !== a && e !== b && atWar(w.sides, a, e) && atWar(w.sides, b, e)) return true;
  return false;
}

/** The answer to an offer: null means accept, otherwise why not. */
function verdict(v: View, q: number, kind: ProposalKind): AnswerReason | null {
  const { w, p } = v.c;
  const trust = relationScore(w.sides, p, q);
  const mine = v.power[p]!;
  const theirs = v.power[q]!;
  if (kind === 'peace') {
    if (trust < -80) return 'lowTrust';
    return mine * 1000 > theirs * 1500 ? 'tooStrong' : null;
  }
  if (kind === 'alliance') {
    if (trust < -10) return 'lowTrust';
    if (theirs * 2 < mine) return 'tooWeak';
    if (v.allies >= MAX_ALLIES || w.tick < ALLIANCE_FROM) return 'noBenefit';
    return trust >= 5 || commonEnemy(w, p, q) ? null : 'noBenefit';
  }
  if (trust < -30) return 'lowTrust';
  return v.trades >= MAX_TRADES ? 'noBenefit' : null;
}

const offerKey = (q: number, kind: ProposalKind): number => q * PROPOSALS.length + PROPOSALS.indexOf(kind);

/** Learns how its offers ended: a refusal, or silence, makes it hold back; acceptance clears the slate. */
function noteAnswers(v: View): void {
  const { w, p, memory } = v.c;
  for (const q of v.others) {
    const answer = lastAnswer(w.sides, p, q);
    if (!answer || memory.answerSeen.get(q) === answer.seq) continue;
    memory.answerSeen.set(q, answer.seq);
    const key = offerKey(q, answer.proposal);
    if (answer.reason === 'accepted') {
      memory.offerRefusals.delete(key);
      memory.offerHold.delete(key);
      continue;
    }
    const n = (memory.offerRefusals.get(key) ?? 0) + 1;
    memory.offerRefusals.set(key, n);
    const hold = Math.min(OFFER_HOLD_MAX_TICKS, OFFER_HOLD_TICKS << Math.min(n - 1, 4));
    const vary = ((w.seed >>> 0) % 1009 + p * 211 + q * 97 + n * 373) * 20 % OFFER_HOLD_VARY_TICKS;
    memory.offerHold.set(key, w.tick + hold + vary);
  }
}

function answerOffers(v: View): void {
  const { w, p, out } = v.c;
  for (const q of v.others) {
    const kind = pendingProposal(w.sides, q, p);
    if (!kind) continue;
    const no = verdict(v, q, kind);
    out.push(no ? { kind: 'respondProposal', units: [], target: q, accept: false, reason: no } : { kind: 'respondProposal', units: [], target: q, accept: true });
  }
}

/** Makes at most one offer: peace when losing, then an alliance, then trade. */
function makeOffer(v: View): void {
  const { w, p, out, memory } = v.c;
  const offer = (target: number, proposal: ProposalKind): boolean => {
    if (w.tick < (memory.offerHold.get(offerKey(target, proposal)) ?? 0) || checkProposal(w, p, target, proposal) !== 'ok') return false;
    out.push({ kind: 'propose', units: [], target, proposal });
    return true;
  };
  const mine = v.power[p]!;
  const byTrust = [...v.others].sort((a, b) => relationScore(w.sides, p, b) - relationScore(w.sides, p, a) || a - b);
  for (const q of byTrust) {
    if (atWar(w.sides, p, q) && mine * 1000 < v.power[q]! * 800 && relationScore(w.sides, p, q) > -80 && offer(q, 'peace')) return;
  }
  if (w.tick >= ALLIANCE_OFFER_FROM && v.allies === 0) {
    for (const q of byTrust) {
      const friendly = relationScore(w.sides, p, q) >= 10 || commonEnemy(w, p, q);
      if (friendly && v.power[q]! * 2 >= mine && offer(q, 'alliance')) return;
    }
  }
  if (w.tick >= TRADE_FROM && v.trades < MAX_TRADES) {
    for (const q of byTrust) if (relationScore(w.sides, p, q) >= -10 && offer(q, 'trade')) return;
  }
}

/** Drops a pact with a side it no longer trusts, and betrays an ally that has become prey. */
function reviewPacts(v: View): void {
  const { w, p, out } = v.c;
  for (const q of v.others) {
    const trust = relationScore(w.sides, p, q);
    if (trust < -40 && checkCancelTrade(w, p, q) === 'ok') out.push({ kind: 'cancelTrade', units: [], target: q });
    if (w.tick >= BETRAY_FROM && trust < 15 && v.power[q]! * 5 < v.power[p]! * 2 && checkBreakAlliance(w, p, q) === 'ok') out.push({ kind: 'breakAlliance', units: [], target: q });
  }
}

/** Relative strength, grudges and helping an ally raise the score; trade and distance lower it. */
function warScore(v: View, q: number): number {
  const { w, p } = v.c;
  let score = Math.floor((v.power[p]! * 100) / v.power[q]!) - relationScore(w.sides, p, q);
  if (trading(w.sides, p, q)) score -= 20;
  if (v.others.some((a) => allied(w.sides, p, a) && atWar(w.sides, a, q))) score += 30;
  const a = w.terrain.starts[p];
  const b = w.terrain.starts[q];
  if (a && b) score -= Math.floor((Math.abs(a.x - b.x) + Math.abs(a.y - b.y)) / 8);
  return score;
}

/** After the war time, at most one war of its own choosing at a time, if a good target exists. */
function considerWar(v: View): void {
  const c = v.c;
  const { w, p, out, options } = c;
  if (w.tick < options.warAtTick || (w.tick + p * 97) % WAR_CHECK_TICKS >= options.thinkEveryTicks) return;
  if (v.others.some((q) => atWar(w.sides, p, q)) || ownSoldiers(c) < options.waveMin) return;
  let best = -1;
  let bestScore = 0;
  for (const q of options.enemies) {
    if (q >= w.playerCount || checkDeclareWar(w, p, q) !== 'ok' || v.power[p]! * 1000 < v.power[q]! * 900) continue;
    const score = warScore(v, q);
    if (score >= WAR_SCORE_MIN && (best < 0 || score > bestScore)) {
      best = q;
      bestScore = score;
    }
  }
  if (best >= 0) out.push({ kind: 'declareWar', units: [], target: best });
}

export function diplomacyManager(c: Ctx): void {
  const v = view(c);
  noteAnswers(v);
  answerOffers(v);
  makeOffer(v);
  reviewPacts(v);
  considerWar(v);
}
