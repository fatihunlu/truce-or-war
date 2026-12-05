/**
 * What the diplomacy window shows, worked out from the digest and content:
 * a side's mood toward you, where its relation sits on the gauge, the three
 * action slots a side card always has, and what each action does.
 */
import { DIPLOMACY } from '@truce-or-war/content';
import type { SideInfo } from '@truce-or-war/protocol';

/** How a side feels toward you, by its relation score (-100..100). */
export type Mood = 'hostile' | 'cold' | 'indifferent' | 'warm' | 'friendly';

export function moodOf(score: number): Mood {
  if (score <= -50) return 'hostile';
  if (score < -10) return 'cold';
  if (score <= 10) return 'indifferent';
  if (score < 50) return 'warm';
  return 'friendly';
}

/** The marker's place on the relation gauge, 0..100 per cent, -100 at the left. */
export function gaugePercent(score: number): number {
  return (Math.max(-100, Math.min(100, score)) + 100) / 2;
}

/** A side's share of the map's land, in whole per cent, rounded down. */
export function landShare(tiles: number, landTiles: number): number {
  return landTiles > 0 ? Math.floor((tiles * 100) / landTiles) : 0;
}

/** A side's standing as the card shows it. */
export type Stance = 'war' | 'alliance' | 'neutral' | 'teammate';

export function stanceOf(s: SideInfo): Stance {
  if (s.teammate) return 'teammate';
  if (s.relation === 'war') return 'war';
  if (s.relation === 'alliance') return 'alliance';
  return 'neutral';
}

export type ActionKind = 'declareWar' | 'peace' | 'alliance' | 'breakAlliance' | 'trade' | 'cancelTrade';

export interface ActionSlot {
  readonly kind: ActionKind;
  /** 'ok' or the diplomacy.* code that says why not. */
  readonly code: string;
  readonly tone: 'good' | 'danger' | 'plain';
  /** War and betrayal take a second click. */
  readonly confirm: boolean;
}

/**
 * The three slots every side card has, so the card keeps its shape whatever
 * the relation: war or peace, alliance or its end, trade or its end. An
 * action that is not possible stays in its place, disabled, with its reason.
 */
export function actionSlots(s: SideInfo): readonly [ActionSlot, ActionSlot, ActionSlot] {
  const a = s.actions;
  return [
    s.relation === 'war' ? { kind: 'peace', code: a.peace, tone: 'good', confirm: false } : { kind: 'declareWar', code: a.declareWar, tone: 'danger', confirm: true },
    s.relation === 'alliance' ? { kind: 'breakAlliance', code: a.breakAlliance, tone: 'danger', confirm: true } : { kind: 'alliance', code: a.alliance, tone: 'good', confirm: false },
    s.trading ? { kind: 'cancelTrade', code: a.cancelTrade, tone: 'plain', confirm: false } : { kind: 'trade', code: a.trade, tone: 'good', confirm: false },
  ];
}

/** What an action does, from content: the relation change with this side, with every other side, and Wealth per minute. */
export interface ActionEffect {
  readonly relation: number;
  readonly others?: number;
  readonly wealthPerMin?: number;
}

export function actionEffect(kind: ActionKind): ActionEffect {
  switch (kind) {
    case 'declareWar':
      return { relation: DIPLOMACY.warScore, others: DIPLOMACY.warOthersScore };
    case 'peace':
      return { relation: DIPLOMACY.peaceScore };
    case 'alliance':
      return { relation: DIPLOMACY.allianceScore };
    case 'breakAlliance':
      return { relation: DIPLOMACY.breakAllianceScore, others: DIPLOMACY.breakAllianceOthersScore };
    case 'trade':
      return { relation: DIPLOMACY.tradeScore, wealthPerMin: DIPLOMACY.tradeWealthPerMin };
    case 'cancelTrade':
      return { relation: DIPLOMACY.cancelTradeScore, wealthPerMin: -DIPLOMACY.tradeWealthPerMin };
  }
}

/** The window's summary line: how many sides you are at war with, allied to and trading with. */
export function standing(sides: readonly SideInfo[]): { war: number; allied: number; trading: number } {
  const others = sides.filter((s) => s.relation !== 'self');
  return {
    war: others.filter((s) => s.relation === 'war').length,
    allied: others.filter((s) => s.relation === 'alliance').length,
    trading: others.filter((s) => s.trading).length,
  };
}
