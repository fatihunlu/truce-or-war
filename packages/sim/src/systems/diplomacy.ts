/**
 * Diplomacy: per-pair relation scores, states and trade pacts, proposals and
 * cooldowns. Every action returns a code through its check function, so the
 * UI and the AI can show why something is not possible. Actions are plain
 * commands, so adding one later means adding a check and an effect.
 */
import { ANSWER_REASONS, DIPLOMACY, PROPOSALS, type AnswerReason, type ProposalKind } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { RELATION_ALLIANCE, RELATION_NEUTRAL, RELATION_WAR, RELATION_WIDTH, atWar, setRelation, type Sides } from '../sides.js';
import { NO_TEAM, isStateSide, type World } from '../world.js';
import { offend } from './city-states.js';
import { isFreeState } from './state-powers.js';

export const DIPLOMACY_CODES = [
  'ok', 'diplomacy.invalid', 'diplomacy.cooldown', 'diplomacy.pending', 'diplomacy.notAtWar', 'diplomacy.atWar', 'diplomacy.alreadyAllied',
  'diplomacy.alreadyTrading', 'diplomacy.allied', 'diplomacy.alreadyAtWar', 'diplomacy.notAllied', 'diplomacy.notTrading', 'diplomacy.team', 'diplomacy.teams',
] as const;
export type DiplomacyCode = (typeof DIPLOMACY_CODES)[number];

/** Both sides belong to the same team (a fixed alliance for the whole match). */
export function sameTeam(w: World, a: number, b: number): boolean {
  return a !== b && a < w.playerCount && b < w.playerCount && w.teams[a] !== NO_TEAM && w.teams[a] === w.teams[b];
}

/** Allies teammates at the start of a team match, with a warm relation. */
export function formTeams(w: World): void {
  for (let a = 0; a < w.playerCount; a++) {
    for (let b = a + 1; b < w.playerCount; b++) {
      if (!sameTeam(w, a, b)) continue;
      setRelation(w.sides, a, b, RELATION_ALLIANCE);
      w.sides.relationScore[pair(a, b)] = DIPLOMACY.teamScore;
      w.sides.relationScore[pair(b, a)] = DIPLOMACY.teamScore;
    }
  }
}

function pair(a: number, b: number): number {
  return a * RELATION_WIDTH + b;
}

function validPair(w: World, a: number, b: number): boolean {
  return Number.isInteger(b) && b >= 0 && b < w.playerCount && a !== b;
}

export function allied(sides: Sides, a: number, b: number): boolean {
  return a !== b && sides.relation[pair(a, b)] === RELATION_ALLIANCE;
}

export function trading(sides: Sides, a: number, b: number): boolean {
  return a !== b && sides.tradePact[pair(a, b)] === 1;
}

export function relationScore(sides: Sides, a: number, b: number): number {
  return sides.relationScore[pair(a, b)]!;
}

/** Changes a pair's score on both sides of the table, within -100..100. */
export function adjust(sides: Sides, a: number, b: number, delta: number): void {
  const v = Math.min(100, Math.max(-100, sides.relationScore[pair(a, b)]! + delta));
  sides.relationScore[pair(a, b)] = v;
  sides.relationScore[pair(b, a)] = v;
}


function clearProposals(sides: Sides, a: number, b: number): void {
  for (const i of [pair(a, b), pair(b, a)]) {
    sides.proposal[i] = 0;
    sides.proposalTimer[i] = 0;
  }
}

/** A change of state: stale offers go, and the pair must wait before the next step. */
function changeState(sides: Sides, a: number, b: number, state: number): void {
  setRelation(sides, a, b, state);
  clearProposals(sides, a, b);
  sides.stateCooldown[pair(a, b)] = DIPLOMACY.stateCooldownTicks;
  sides.stateCooldown[pair(b, a)] = DIPLOMACY.stateCooldownTicks;
}

function endTrade(sides: Sides, a: number, b: number): void {
  sides.tradePact[pair(a, b)] = 0;
  sides.tradePact[pair(b, a)] = 0;
}

/* ------------------------------------------------------------------ checks */

export function checkDeclareWar(w: World, from: number, to: number): DiplomacyCode {
  // War on a city-state is between it and the attacker alone, and only while it is free (decision 0093).
  if (isStateSide(w, to)) return !isFreeState(w, to) ? 'diplomacy.invalid' : atWar(w.sides, from, to) ? 'diplomacy.alreadyAtWar' : 'ok';
  if (!validPair(w, from, to)) return 'diplomacy.invalid';
  if (sameTeam(w, from, to)) return 'diplomacy.team';
  if (atWar(w.sides, from, to)) return 'diplomacy.alreadyAtWar';
  if (allied(w.sides, from, to)) return 'diplomacy.allied';
  // Only a recent change of state holds back a war: an offer of trade does not.
  return w.sides.stateCooldown[pair(from, to)]! > 0 ? 'diplomacy.cooldown' : 'ok';
}

export function checkProposal(w: World, from: number, to: number, kind: ProposalKind): DiplomacyCode {
  if (!validPair(w, from, to) || !PROPOSALS.includes(kind)) return 'diplomacy.invalid';
  const s = w.sides;
  if (s.proposal[pair(from, to)] !== 0 || s.proposal[pair(to, from)] !== 0) return 'diplomacy.pending';
  if (s.dipCooldown[pair(from, to)]! > 0 || (kind !== 'trade' && s.stateCooldown[pair(from, to)]! > 0)) return 'diplomacy.cooldown';
  const war = atWar(s, from, to);
  if (kind === 'peace') return war ? 'ok' : 'diplomacy.notAtWar';
  if (war) return 'diplomacy.atWar';
  // In a team match alliances are the teams: no pacts across them.
  if (kind === 'alliance' && w.teams[from] !== NO_TEAM && w.teams[to] !== NO_TEAM && !sameTeam(w, from, to)) return 'diplomacy.teams';
  if (kind === 'alliance') return allied(s, from, to) ? 'diplomacy.alreadyAllied' : 'ok';
  return trading(s, from, to) ? 'diplomacy.alreadyTrading' : 'ok';
}

export function checkBreakAlliance(w: World, from: number, to: number): DiplomacyCode {
  if (!validPair(w, from, to)) return 'diplomacy.invalid';
  if (sameTeam(w, from, to)) return 'diplomacy.team';
  return allied(w.sides, from, to) ? 'ok' : 'diplomacy.notAllied';
}

export function checkCancelTrade(w: World, from: number, to: number): DiplomacyCode {
  if (!validPair(w, from, to)) return 'diplomacy.invalid';
  return trading(w.sides, from, to) ? 'ok' : 'diplomacy.notTrading';
}

/** The offer `from` has waiting for `to`, or null. */
export function pendingProposal(sides: Sides, from: number, to: number): ProposalKind | null {
  return PROPOSALS[sides.proposal[pair(from, to)]! - 1] ?? null;
}

/* ----------------------------------------------------------------- actions */

export function declareWar(w: World, from: number, to: number): void {
  if (checkDeclareWar(w, from, to) !== 'ok') return;
  const s = w.sides;
  if (isStateSide(w, to)) {
    setRelation(s, from, to, RELATION_WAR);
    offend(w, from, to);
    return;
  }
  changeState(s, from, to, RELATION_WAR);
  endTrade(s, from, to);
  adjust(s, from, to, DIPLOMACY.warScore);
  for (let c = 0; c < w.playerCount; c++) {
    if (c !== from && c !== to) adjust(s, from, c, allied(s, c, to) ? DIPLOMACY.warAllyOfTargetScore : DIPLOMACY.warOthersScore);
  }
}

export function propose(w: World, from: number, to: number, kind: ProposalKind): void {
  if (checkProposal(w, from, to, kind) !== 'ok') return;
  const s = w.sides;
  s.proposal[pair(from, to)] = PROPOSALS.indexOf(kind) + 1;
  s.proposalTimer[pair(from, to)] = DIPLOMACY.proposalTicks;
  s.dipCooldown[pair(from, to)] = DIPLOMACY.proposalCooldownTicks;
}

/** Records how an offer ended, for the side that made it. */
function recordAnswer(s: Sides, proposer: number, responder: number, kind: ProposalKind, reason: AnswerReason): void {
  const i = pair(proposer, responder);
  s.answerReason[i] = ANSWER_REASONS.indexOf(reason) + 1;
  s.answerKind[i] = PROPOSALS.indexOf(kind);
  s.answerSeq[i] = (s.answerSeq[i]! + 1) & 0xffff;
}

/** `responder` answers the offer `proposer` made it, optionally saying why. A refused offer simply goes away. */
export function respondProposal(w: World, responder: number, proposer: number, accept: boolean, reason?: AnswerReason): void {
  if (!validPair(w, responder, proposer)) return;
  const s = w.sides;
  const kind = pendingProposal(s, proposer, responder);
  if (!kind) return;
  s.proposal[pair(proposer, responder)] = 0;
  s.proposalTimer[pair(proposer, responder)] = 0;
  recordAnswer(s, proposer, responder, kind, accept ? 'accepted' : (reason ?? 'refused'));
  if (!accept) return;
  if (kind === 'peace') {
    changeState(s, proposer, responder, RELATION_NEUTRAL);
    adjust(s, proposer, responder, DIPLOMACY.peaceScore);
  } else if (kind === 'alliance') {
    changeState(s, proposer, responder, RELATION_ALLIANCE);
    adjust(s, proposer, responder, DIPLOMACY.allianceScore);
  } else {
    s.tradePact[pair(proposer, responder)] = 1;
    s.tradePact[pair(responder, proposer)] = 1;
    adjust(s, proposer, responder, DIPLOMACY.tradeScore);
  }
}

/** Betrayal costs trust with the betrayed side and with everyone else. */
export function breakAlliance(w: World, from: number, to: number): void {
  if (checkBreakAlliance(w, from, to) !== 'ok') return;
  const s = w.sides;
  changeState(s, from, to, RELATION_NEUTRAL);
  adjust(s, from, to, DIPLOMACY.breakAllianceScore);
  for (let c = 0; c < w.playerCount; c++) if (c !== from && c !== to) adjust(s, from, c, DIPLOMACY.breakAllianceOthersScore);
}

export function cancelTrade(w: World, from: number, to: number): void {
  if (checkCancelTrade(w, from, to) !== 'ok') return;
  endTrade(w.sides, from, to);
  adjust(w.sides, from, to, DIPLOMACY.cancelTradeScore);
}

/** The last answer to an offer `from` made `to`: a counter that changes per answer, and what was said. */
export function lastAnswer(sides: Sides, from: number, to: number): { seq: number; reason: AnswerReason; proposal: ProposalKind } | null {
  const i = pair(from, to);
  const reason = ANSWER_REASONS[sides.answerReason[i]! - 1];
  const proposal = PROPOSALS[sides.answerKind[i]!];
  return reason && proposal ? { seq: sides.answerSeq[i]!, reason, proposal } : null;
}

/** Runs cooldowns and lets unanswered offers lapse. Once per second. */
export function diplomacySystem(w: World): void {
  if (w.tick % TICK_RATE !== 0) return;
  const s = w.sides;
  for (let i = 0; i < s.dipCooldown.length; i++) {
    if (s.dipCooldown[i]! > 0) s.dipCooldown[i] = Math.max(0, s.dipCooldown[i]! - TICK_RATE);
    if (s.stateCooldown[i]! > 0) s.stateCooldown[i] = Math.max(0, s.stateCooldown[i]! - TICK_RATE);
    if (s.proposalTimer[i]! > 0) {
      s.proposalTimer[i] = Math.max(0, s.proposalTimer[i]! - TICK_RATE);
      if (s.proposalTimer[i] === 0) {
        const kind = PROPOSALS[s.proposal[i]! - 1];
        if (kind) recordAnswer(s, Math.floor(i / RELATION_WIDTH), i % RELATION_WIDTH, kind, 'noAnswer');
        s.proposal[i] = 0;
      }
    }
  }
}
