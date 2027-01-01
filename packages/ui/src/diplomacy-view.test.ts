import { describe, expect, it } from 'vitest';
import { DIPLOMACY } from '@truce-or-war/content';
import type { SideInfo } from '@truce-or-war/protocol';
import { actionEffect, actionSlots, gaugePercent, landShare, moodOf, stanceOf, standing } from './diplomacy-view.js';

const OK = { declareWar: 'ok', peace: 'diplomacy.notAtWar', alliance: 'ok', trade: 'ok', breakAlliance: 'diplomacy.notAllied', cancelTrade: 'diplomacy.notTrading' };

function side(over: Partial<SideInfo> = {}): SideInfo {
  return {
    player: 1,
    nation: 0,
    relation: 'neutral',
    teammate: false,
    team: -1,
    relationScore: 0,
    trading: false,
    incoming: null,
    outgoing: null,
    answer: null,
    actions: OK,
    age: 0,
    tiles: 0,
    score: { economy: 0, culture: 0, territory: 0, military: 0, age: 0, total: 0 },
    intelCode: 'faith.templeLevel',
    intelOdds: 0,
    intel: null,
    ...over,
  };
}

describe('diplomacy window', () => {
  it('names a mood for each band of the relation score', () => {
    expect([-100, -50, -49, -11, -10, 0, 10, 11, 49, 50, 100].map(moodOf)).toEqual([
      'hostile', 'hostile', 'cold', 'cold', 'indifferent', 'indifferent', 'indifferent', 'warm', 'warm', 'friendly', 'friendly',
    ]);
  });

  it('places the gauge marker from -100 at the left to 100 at the right, clamped', () => {
    expect(gaugePercent(-100)).toBe(0);
    expect(gaugePercent(0)).toBe(50);
    expect(gaugePercent(40)).toBe(70);
    expect(gaugePercent(250)).toBe(100);
  });

  it('gives the share of the land in whole per cent', () => {
    expect(landShare(797, 52_000)).toBe(1);
    expect(landShare(26_000, 52_000)).toBe(50);
    expect(landShare(10, 0)).toBe(0);
  });

  it('reads the stance, a teammate first', () => {
    expect(stanceOf(side())).toBe('neutral');
    expect(stanceOf(side({ relation: 'war' }))).toBe('war');
    expect(stanceOf(side({ relation: 'alliance' }))).toBe('alliance');
    expect(stanceOf(side({ relation: 'alliance', teammate: true }))).toBe('teammate');
  });

  it('always gives three slots, so the card keeps its shape', () => {
    const neutral = actionSlots(side()).map((a) => a.kind);
    const war = actionSlots(side({ relation: 'war', actions: { ...OK, peace: 'ok', trade: 'diplomacy.atWar' } })).map((a) => a.kind);
    const allied = actionSlots(side({ relation: 'alliance', trading: true })).map((a) => a.kind);
    expect(neutral).toEqual(['declareWar', 'alliance', 'trade']);
    expect(war).toEqual(['peace', 'alliance', 'trade']);
    expect(allied).toEqual(['declareWar', 'breakAlliance', 'cancelTrade']);
  });

  it('keeps an impossible action in its slot with the reason code', () => {
    const [, , trade] = actionSlots(side({ relation: 'war', actions: { ...OK, trade: 'diplomacy.atWar' } }));
    expect(trade).toMatchObject({ kind: 'trade', code: 'diplomacy.atWar' });
  });

  it('asks to confirm only war and betrayal', () => {
    const confirms = [...actionSlots(side()), ...actionSlots(side({ relation: 'alliance', trading: true }))].filter((a) => a.confirm).map((a) => a.kind);
    expect(confirms).toEqual(['declareWar', 'declareWar', 'breakAlliance']);
  });

  it('takes each effect from the diplomacy content', () => {
    expect(actionEffect('declareWar')).toEqual({ relation: DIPLOMACY.warScore, others: DIPLOMACY.warOthersScore });
    expect(actionEffect('trade')).toEqual({ relation: DIPLOMACY.tradeScore, wealthPerMin: DIPLOMACY.tradeWealthPerMin });
    expect(actionEffect('cancelTrade').wealthPerMin).toBe(-DIPLOMACY.tradeWealthPerMin);
    expect(actionEffect('breakAlliance').others).toBe(DIPLOMACY.breakAllianceOthersScore);
  });

  it('counts wars, allies and trade pacts, leaving out your own side', () => {
    const sides = [side({ player: 0, relation: 'self' }), side({ relation: 'war' }), side({ relation: 'alliance', trading: true }), side({ trading: true })];
    expect(standing(sides)).toEqual({ war: 1, allied: 1, trading: 2 });
  });
});
