/**
 * Diplomacy manager: answers offers with a stated reason, makes offers, and
 * decides when to go to war. It judges others by balance of power (the score
 * every side can see) and past behaviour (the relation score).
 *
 * Offers (decision 0074): when a side starts to offer trade depends on the
 * difficulty and its nation, and no two sides make offers at the same time.
 */
import { NATIONS, PROPOSALS, type AnswerReason, type ProposalKind } from '@truce-or-war/content';
import {
  allied, atWar, checkBreakAlliance, checkCancelTrade, checkDeclareWar, checkProposal, lastAnswer, pendingProposal, relationScore, sameTeam, scoreOf, territoryCounts, trading, type World,
} from '@truce-or-war/sim';
import type { Ctx } from './context.js';
import { countdowns, frontRunner, hostileCounts, noticed, rivalBuilders } from './great-work.js';
import { hasHandsFull } from './city-states.js';
import { ownSoldiers } from './military.js';

const MIN = 20 * 60;
/** Added to every side's score, so ratios stay sane at the start of a match. */
const POWER_FLOOR = 50;
const ALLIANCE_FROM = 5 * MIN;
const ALLIANCE_OFFER_FROM = 7 * MIN;
const BETRAY_FROM = 15 * MIN;
const MAX_ALLIES = 1;
const MAX_TRADES = 3;
const WAR_CHECK_TICKS = 600;
/** A war candidate needs at least this score (see `warScore`). */
const WAR_SCORE_MIN = 80;
/** A side grows restless after its war time: one point each this many ticks, up to the most. Even neighbours may then fight too. */
const RESTLESS_TICKS = 30 * 20;
const RESTLESS_MAX = 15;

/** After a refusal it waits this long, doubling with each refusal in a row, up to the cap. */
const OFFER_HOLD_TICKS = 3 * MIN;
const OFFER_HOLD_MAX_TICKS = 12 * MIN;
/** Up to this much is added, differently per side and refusal, so the timing is not mechanical. */
const OFFER_HOLD_VARY_TICKS = 90 * 20;

/** Sides take turns of this length to make friendly offers, in its first half, so two sides' offers are always some way apart. */
export const OFFER_TURN_TICKS = 20 * 20;
/** Up to this much is added to the first trade and alliance offers, differently per side and match. */
const FIRST_TRADE_VARY_TICKS = 60 * 20;
const FIRST_ALLIANCE_VARY_TICKS = 3 * MIN;

export interface View {
  readonly c: Ctx;
  readonly power: readonly number[];
  readonly others: readonly number[];
  readonly allies: number;
  readonly trades: number;
  /** Sides counting down to victory, or building their Great Work (decision 0092). */
  readonly winning: readonly number[];
  /** The one of them who would win first, against whom the others put their own wars aside; -1 for none. */
  readonly leader: number;
}

function view(c: Ctx): View {
  const { w, p } = c;
  const tiles = territoryCounts(w);
  const power = Array.from({ length: w.playerCount }, (_, q) => scoreOf(w, q, tiles[q]).total + POWER_FLOOR);
  const others = power.map((_, q) => q).filter((q) => q !== p);
  return { c, power, others, allies: others.filter((q) => allied(w.sides, p, q)).length, trades: others.filter((q) => trading(w.sides, p, q)).length, winning: [...rivalBuilders(c), ...hostileCounts(c).map((x) => x.holder)], leader: frontRunner(c)?.holder ?? -1 };
}

/** Whether `q` would win by the leader's count: the leader itself, or its teammate. */
const leads = (v: View, q: number): boolean => v.leader >= 0 && (q === v.leader || sameTeam(v.c.w, q, v.leader));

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
  // No alliance with a side on its way to victory, and no peace with the first of them; peace with all others until it is stopped (decision 0092).
  if (kind === 'alliance' ? v.winning.includes(q) : kind === 'peace' && leads(v, q)) return 'noBenefit';
  if (kind === 'peace' && v.leader >= 0) return null;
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

/** A number below `range` that differs per match, side and `salt`. */
function vary(w: World, p: number, salt: number, range: number): number {
  let h = (w.seed ^ Math.imul(p + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b)) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) % range;
}

/** The tick from which side `p` offers trade: the difficulty's time at its nation's pace, and a little chance. */
export function firstTradeOffer(w: World, p: number, tradeFromTicks: number): number {
  return atPace(w, p, tradeFromTicks) + vary(w, p, 1, FIRST_TRADE_VARY_TICKS);
}

function atPace(w: World, p: number, ticks: number): number {
  return Math.floor((ticks * (NATIONS[w.sides.nation[p]!]?.tradePaceMilli ?? 1000)) / 1000);
}

/** Makes at most one offer: peace to turn on whoever is about to win, peace when losing, then an alliance, then trade. */
function makeOffer(v: View): void {
  const { w, p, out, memory, options } = v.c;
  const offer = (target: number, proposal: ProposalKind): boolean => {
    if (proposal === 'alliance' && v.winning.includes(target)) return false;
    if ((proposal === 'peace' && leads(v, target)) || w.tick < (memory.offerHold.get(offerKey(target, proposal)) ?? 0) || checkProposal(w, p, target, proposal) !== 'ok') return false;
    out.push({ kind: 'propose', units: [], target, proposal });
    return true;
  };
  const mine = v.power[p]!;
  // Equal trust: each side has its own order, so they do not all ask the same one first.
  const chance = v.power.map((_, q) => vary(w, p, 16 + q, 4096));
  const byTrust = [...v.others].sort((a, b) => relationScore(w.sides, p, b) - relationScore(w.sides, p, a) || chance[a]! - chance[b]! || a - b);
  if (v.leader >= 0) for (const q of byTrust) if (atWar(w.sides, p, q) && offer(q, 'peace')) return;
  for (const q of byTrust) {
    if (atWar(w.sides, p, q) && mine * 1000 < v.power[q]! * 800 && relationScore(w.sides, p, q) > -80 && offer(q, 'peace')) return;
  }
  // One friendly offer in each of its turns.
  const turn = offerKey(p, 'alliance');
  if (Math.floor(w.tick / OFFER_TURN_TICKS) % w.playerCount !== p || w.tick % OFFER_TURN_TICKS >= OFFER_TURN_TICKS / 2 || w.tick < (memory.offerHold.get(turn) ?? 0)) return;
  if (w.tick >= ALLIANCE_OFFER_FROM + vary(w, p, 2, FIRST_ALLIANCE_VARY_TICKS) && v.allies === 0) {
    for (const q of byTrust) {
      const friendly = relationScore(w.sides, p, q) >= 10 || commonEnemy(w, p, q);
      if (friendly && v.power[q]! * 2 >= mine && offer(q, 'alliance')) {
        memory.offerHold.set(turn, w.tick + OFFER_TURN_TICKS);
        return;
      }
    }
  }
  const gap = offerKey(p, 'trade');
  if (v.trades < MAX_TRADES && w.tick >= firstTradeOffer(w, p, options.tradeFromTicks) && w.tick >= (memory.offerHold.get(gap) ?? 0)) {
    for (const q of byTrust) {
      if (relationScore(w.sides, p, q) < -10 || !offer(q, 'trade')) continue;
      memory.offerHold.set(turn, w.tick + OFFER_TURN_TICKS);
      memory.offerHold.set(gap, w.tick + atPace(w, p, options.tradeGapTicks) + vary(w, p, w.tick, options.tradeGapTicks >> 1));
      return;
    }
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

/** Relative strength, grudges, helping an ally and a long peace raise the score; trade and distance lower it. */
export function warScore(v: View, q: number): number {
  const { w, p } = v.c;
  let score = Math.floor((v.power[p]! * 100) / v.power[q]!) - relationScore(w.sides, p, q);
  if (trading(w.sides, p, q)) score -= 20;
  if (v.others.some((a) => allied(w.sides, p, a) && atWar(w.sides, a, q))) score += 30;
  const a = w.terrain.starts[p];
  const b = w.terrain.starts[q];
  score += Math.min(RESTLESS_MAX, Math.max(0, Math.floor((w.tick - v.c.options.warAtTick) / RESTLESS_TICKS)));
  if (a && b) score -= Math.floor((Math.abs(a.x - b.x) + Math.abs(a.y - b.y)) / 8);
  return score;
}

/** After the war time, at most one war of its own choosing at a time, if a good target exists. */
function considerWar(v: View): void {
  const c = v.c;
  const { w, p, out, options } = c;
  if (w.tick < options.warAtTick || (w.tick + p * 97) % WAR_CHECK_TICKS >= options.thinkEveryTicks) return;
  // While anyone counts down to victory there is no time for a war of choice.
  if (v.others.some((q) => atWar(w.sides, p, q)) || ownSoldiers(c) < options.waveMin || countdowns(w).length > 0 || hasHandsFull(c)) return;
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

/** Fewest soldiers with which a side goes to war to stop a count: with none it could only lose the more. */
const ANSWER_SOLDIERS = 4;

/**
 * Stops other sides' counts to victory (decision 0092): ends the alliances in
 * the way as soon as a Great Work is begun, for that takes a minute, and goes to war with the one who would win first, whatever its
 * other wars. The next in line follow when that one is stopped: against all of
 * them at once every side fought every other, and nobody was stopped.
 */
function answerCounts(v: View): void {
  const { c } = v;
  const { w, p, out, options } = c;
  for (const q of new Set(v.winning)) if (checkBreakAlliance(w, p, q) === 'ok') out.push({ kind: 'breakAlliance', units: [], target: q });
  const first = frontRunner(c);
  if (!first || !noticed(options, first) || atWar(w.sides, p, first.holder)) return;
  if (ownSoldiers(c) >= ANSWER_SOLDIERS && checkDeclareWar(w, p, first.holder) === 'ok') out.push({ kind: 'declareWar', units: [], target: first.holder });
}

export function diplomacyManager(c: Ctx): void {
  const v = view(c);
  noteAnswers(v);
  answerOffers(v);
  makeOffer(v);
  reviewPacts(v);
  answerCounts(v);
  considerWar(v);
}
