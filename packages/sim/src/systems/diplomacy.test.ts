import { describe, expect, it } from 'vitest';
import { DIPLOMACY, unitKindIndex } from '@truce-or-war/content';
import type { Command } from '@truce-or-war/protocol';
import { decodeCommand, encodeCommand, submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { RELATION_WAR, atWar, setRelation } from '../sides.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { stepN } from '../step.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { allied, checkDeclareWar, checkProposal, pendingProposal, relationScore, trading } from './diplomacy.js';

const DELAY = 3;

function world(): World {
  const w = createWorld({ seed: 9, map: { width: 64, height: 64 }, playerCount: 4 });
  for (let p = 0; p < 4; p++) w.sides.smartCitizens[p] = 0;
  return w;
}

function send(w: World, player: number, command: Command): void {
  submitCommand(w, player, command);
  stepN(w, DELAY);
}

/** Waits out every cooldown. */
function settle(w: World): void {
  stepN(w, Math.max(DIPLOMACY.proposalCooldownTicks, DIPLOMACY.stateCooldownTicks) + 21);
}

function ally(w: World, a: number, b: number): void {
  send(w, a, { kind: 'propose', units: [], target: b, proposal: 'alliance' });
  send(w, b, { kind: 'respondProposal', units: [], target: a, accept: true });
}

describe('relation scores', () => {
  it('start at zero and stay within -100 to +100', () => {
    const w = world();
    expect(relationScore(w.sides, 0, 1)).toBe(0);
    for (let i = 0; i < 5; i++) {
      send(w, 0, { kind: 'declareWar', units: [], target: 1 });
      send(w, 0, { kind: 'propose', units: [], target: 1, proposal: 'peace' });
      send(w, 1, { kind: 'respondProposal', units: [], target: 0, accept: true });
      settle(w);
      setRelation(w.sides, 0, 1, 0);
    }
    w.sides.relationScore[0 * 9 + 1] = -95;
    w.sides.relationScore[1 * 9 + 0] = -95;
    send(w, 0, { kind: 'declareWar', units: [], target: 1 });
    expect(relationScore(w.sides, 0, 1)).toBe(-100);
    expect(relationScore(w.sides, 1, 0)).toBe(-100);
  });
});

describe('declaring war', () => {
  it('starts war, costs score with the target and with the others', () => {
    const w = world();
    send(w, 0, { kind: 'declareWar', units: [], target: 1 });
    expect(atWar(w.sides, 0, 1)).toBe(true);
    expect(relationScore(w.sides, 0, 1)).toBe(DIPLOMACY.warScore);
    expect(relationScore(w.sides, 0, 2)).toBe(DIPLOMACY.warOthersScore);
    expect(relationScore(w.sides, 1, 2)).toBe(0);
  });

  it('angers the target\'s allies more', () => {
    const w = world();
    ally(w, 1, 2);
    send(w, 0, { kind: 'declareWar', units: [], target: 1 });
    expect(relationScore(w.sides, 0, 2)).toBe(DIPLOMACY.warAllyOfTargetScore);
    expect(relationScore(w.sides, 0, 3)).toBe(DIPLOMACY.warOthersScore);
  });

  it('ends a trade pact between the two sides', () => {
    const w = world();
    send(w, 0, { kind: 'propose', units: [], target: 1, proposal: 'trade' });
    send(w, 1, { kind: 'respondProposal', units: [], target: 0, accept: true });
    expect(trading(w.sides, 0, 1)).toBe(true);
    send(w, 0, { kind: 'declareWar', units: [], target: 1 });
    expect(trading(w.sides, 0, 1)).toBe(false);
    expect(trading(w.sides, 1, 0)).toBe(false);
  });

  it('is refused against an ally, or when already at war', () => {
    const w = world();
    ally(w, 0, 1);
    expect(checkDeclareWar(w, 0, 1)).toBe('diplomacy.allied');
    send(w, 0, { kind: 'declareWar', units: [], target: 1 });
    expect(allied(w.sides, 0, 1)).toBe(true);
    setRelation(w.sides, 0, 2, RELATION_WAR);
    expect(checkDeclareWar(w, 0, 2)).toBe('diplomacy.alreadyAtWar');
  });

  it('rejects a bad target', () => {
    const w = world();
    expect(checkDeclareWar(w, 0, 0)).toBe('diplomacy.invalid');
    expect(checkDeclareWar(w, 0, 4)).toBe('diplomacy.invalid'); // the rebels
    expect(checkDeclareWar(w, 0, 1.5)).toBe('diplomacy.invalid');
  });
});

describe('proposals', () => {
  it('wait for an answer and form the relation when accepted', () => {
    const w = world();
    send(w, 0, { kind: 'propose', units: [], target: 1, proposal: 'alliance' });
    expect(pendingProposal(w.sides, 0, 1)).toBe('alliance');
    expect(allied(w.sides, 0, 1)).toBe(false);
    send(w, 1, { kind: 'respondProposal', units: [], target: 0, accept: true });
    expect(allied(w.sides, 0, 1)).toBe(true);
    expect(allied(w.sides, 1, 0)).toBe(true);
    expect(relationScore(w.sides, 0, 1)).toBe(DIPLOMACY.allianceScore);
    expect(pendingProposal(w.sides, 0, 1)).toBeNull();
  });

  it('do nothing when refused', () => {
    const w = world();
    send(w, 0, { kind: 'propose', units: [], target: 1, proposal: 'trade' });
    send(w, 1, { kind: 'respondProposal', units: [], target: 0, accept: false });
    expect(trading(w.sides, 0, 1)).toBe(false);
    expect(pendingProposal(w.sides, 0, 1)).toBeNull();
    expect(relationScore(w.sides, 0, 1)).toBe(0);
  });

  it('lapse when nobody answers', () => {
    const w = world();
    send(w, 0, { kind: 'propose', units: [], target: 1, proposal: 'trade' });
    stepN(w, DIPLOMACY.proposalTicks + 21);
    expect(pendingProposal(w.sides, 0, 1)).toBeNull();
    send(w, 1, { kind: 'respondProposal', units: [], target: 0, accept: true });
    expect(trading(w.sides, 0, 1)).toBe(false);
  });

  it('can only be answered by the side they were made to', () => {
    const w = world();
    send(w, 0, { kind: 'propose', units: [], target: 1, proposal: 'alliance' });
    send(w, 2, { kind: 'respondProposal', units: [], target: 0, accept: true });
    expect(allied(w.sides, 0, 1)).toBe(false);
    expect(allied(w.sides, 0, 2)).toBe(false);
    expect(pendingProposal(w.sides, 0, 1)).toBe('alliance');
  });

  it('peace needs a war; alliance and trade need no war', () => {
    const w = world();
    expect(checkProposal(w, 0, 1, 'peace')).toBe('diplomacy.notAtWar');
    expect(checkProposal(w, 0, 1, 'alliance')).toBe('ok');
    expect(checkProposal(w, 0, 1, 'trade')).toBe('ok');
    setRelation(w.sides, 0, 1, RELATION_WAR);
    expect(checkProposal(w, 0, 1, 'peace')).toBe('ok');
    expect(checkProposal(w, 0, 1, 'alliance')).toBe('diplomacy.atWar');
    expect(checkProposal(w, 0, 1, 'trade')).toBe('diplomacy.atWar');
  });

  it('peace ends the war and raises the score', () => {
    const w = world();
    send(w, 0, { kind: 'declareWar', units: [], target: 1 });
    settle(w);
    send(w, 0, { kind: 'propose', units: [], target: 1, proposal: 'peace' });
    send(w, 1, { kind: 'respondProposal', units: [], target: 0, accept: true });
    expect(atWar(w.sides, 0, 1)).toBe(false);
    expect(relationScore(w.sides, 0, 1)).toBe(DIPLOMACY.warScore + DIPLOMACY.peaceScore);
  });

  it('are refused while one is pending in either direction, or when already in place', () => {
    const w = world();
    send(w, 0, { kind: 'propose', units: [], target: 1, proposal: 'trade' });
    expect(checkProposal(w, 1, 0, 'alliance')).toBe('diplomacy.pending');
    send(w, 1, { kind: 'respondProposal', units: [], target: 0, accept: true });
    settle(w);
    expect(checkProposal(w, 0, 1, 'trade')).toBe('diplomacy.alreadyTrading');
    ally(w, 0, 1);
    settle(w);
    expect(checkProposal(w, 0, 1, 'alliance')).toBe('diplomacy.alreadyAllied');
  });
});

describe('cooldowns', () => {
  it('stop the same side proposing again too soon', () => {
    const w = world();
    send(w, 0, { kind: 'propose', units: [], target: 1, proposal: 'trade' });
    send(w, 1, { kind: 'respondProposal', units: [], target: 0, accept: false });
    expect(checkProposal(w, 0, 1, 'trade')).toBe('diplomacy.cooldown');
    expect(checkProposal(w, 1, 0, 'trade')).toBe('ok'); // the other direction is free
    settle(w);
    expect(checkProposal(w, 0, 1, 'trade')).toBe('ok');
  });

  it('never hold back a war just because trade was offered', () => {
    const w = world();
    send(w, 0, { kind: 'propose', units: [], target: 1, proposal: 'trade' });
    expect(checkDeclareWar(w, 0, 1)).toBe('ok');
  });

  it('stop war and peace being flipped back and forth', () => {
    const w = world();
    send(w, 0, { kind: 'declareWar', units: [], target: 1 });
    expect(checkProposal(w, 0, 1, 'peace')).toBe('diplomacy.cooldown');
    expect(checkProposal(w, 1, 0, 'peace')).toBe('diplomacy.cooldown');
    settle(w);
    send(w, 0, { kind: 'propose', units: [], target: 1, proposal: 'peace' });
    send(w, 1, { kind: 'respondProposal', units: [], target: 0, accept: true });
    expect(checkDeclareWar(w, 0, 1)).toBe('diplomacy.cooldown');
    expect(checkDeclareWar(w, 1, 0)).toBe('diplomacy.cooldown');
  });
});

describe('breaking an alliance and cancelling trade', () => {
  it('costs trust with the betrayed side and with every other side', () => {
    const w = world();
    ally(w, 0, 1);
    const before = relationScore(w.sides, 0, 1);
    send(w, 0, { kind: 'breakAlliance', units: [], target: 1 });
    expect(allied(w.sides, 0, 1)).toBe(false);
    expect(atWar(w.sides, 0, 1)).toBe(false);
    expect(relationScore(w.sides, 0, 1)).toBe(before + DIPLOMACY.breakAllianceScore);
    expect(relationScore(w.sides, 0, 2)).toBe(DIPLOMACY.breakAllianceOthersScore);
    expect(relationScore(w.sides, 0, 3)).toBe(DIPLOMACY.breakAllianceOthersScore);
    expect(relationScore(w.sides, 1, 2)).toBe(0);
  });

  it('leaves a betrayed side unable to be attacked at once', () => {
    const w = world();
    ally(w, 0, 1);
    send(w, 0, { kind: 'breakAlliance', units: [], target: 1 });
    expect(checkDeclareWar(w, 0, 1)).toBe('diplomacy.cooldown');
  });

  it('ends trade on request, at a small cost', () => {
    const w = world();
    send(w, 0, { kind: 'propose', units: [], target: 1, proposal: 'trade' });
    send(w, 1, { kind: 'respondProposal', units: [], target: 0, accept: true });
    send(w, 1, { kind: 'cancelTrade', units: [], target: 0 });
    expect(trading(w.sides, 0, 1)).toBe(false);
    expect(relationScore(w.sides, 0, 1)).toBe(DIPLOMACY.tradeScore + DIPLOMACY.cancelTradeScore);
  });
});

describe('combat by state', () => {
  it('does not let allied soldiers fight', () => {
    const w = world();
    ally(w, 0, 1);
    const kind = unitKindIndex('spearman');
    const a = spawnUnit(w, { kind, owner: 0, x: fxFromInt(20) + FX_ONE / 2, y: fxFromInt(20), speed: 0 });
    const b = spawnUnit(w, { kind, owner: 1, x: fxFromInt(21) + FX_ONE / 2, y: fxFromInt(20), speed: 0 });
    stepN(w, 40);
    expect(w.cols.target[a & 0xffff]).toBe(0);
    expect(w.cols.target[b & 0xffff]).toBe(0);
  });
});

describe('determinism and encoding', () => {
  it('encodes every diplomacy command', () => {
    const commands: Command[] = [
      { kind: 'propose', units: [], target: 2, proposal: 'alliance' },
      { kind: 'respondProposal', units: [], target: 1, accept: false },
      { kind: 'respondProposal', units: [], target: 3, accept: true },
      { kind: 'breakAlliance', units: [], target: 1 },
      { kind: 'cancelTrade', units: [], target: 2 },
    ];
    for (const cmd of commands) {
      const out: number[] = [];
      encodeCommand(cmd, out);
      expect(decodeCommand(out, 0)[0]).toEqual(cmd);
    }
  });

  it('survives snapshot and restore with offers and cooldowns running', () => {
    const w = world();
    send(w, 0, { kind: 'propose', units: [], target: 1, proposal: 'trade' });
    send(w, 2, { kind: 'declareWar', units: [], target: 3 });
    const r = restoreWorld(snapshotWorld(w));
    expect(hashState(r)).toBe(hashState(w));
    stepN(w, 800);
    stepN(r, 800);
    expect(hashState(r)).toBe(hashState(w));
  });
});
