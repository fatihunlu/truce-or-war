import { describe, expect, it } from 'vitest';
import { MISSIONARY_KIND, unitKindIndex } from '@truce-or-war/content';
import { FX_ONE, RELATION_WIDTH, TEMPLE_KIND, capitalSlot, createMatch, handleOf, slotOf, spawnBuilding, spawnUnit, step, submitCommand, unitSpeed, atWar, type World } from '@truce-or-war/sim';
import type { Command } from '@truce-or-war/protocol';
import { DEFAULT_AI } from './ai.js';
import { clergyManager } from './clergy.js';
import type { Ctx } from './context.js';

const SPEARMAN = unitKindIndex('spearman');

/** A two-side match; side 1 has a temple at `level` beside its capital and a missionary just outside. */
function setup(level: number): { w: World; missionary: number; ctx: Ctx; out: Command[] } {
  const { world: w } = createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0 });
  const home = capitalSlot(w, 1);
  const [hx, hy] = [w.cols.tileX[home]!, w.cols.tileY[home]!];
  const temple = spawnBuilding(w, 1, TEMPLE_KIND, hx + 5, hy, { complete: true, city: handleOf(w.entities, home) });
  w.cols.upPath[slotOf(temple)] = 1;
  w.cols.upTier[slotOf(temple)] = level;
  const at = (v: number): number => v * FX_ONE + FX_ONE / 2;
  const missionary = spawnUnit(w, { kind: MISSIONARY_KIND, owner: 1, x: at(hx), y: at(hy + 6), speed: unitSpeed(w, 1, MISSIONARY_KIND) });
  const out: Command[] = [];
  const ctx = { w, p: 1, home, out, options: { ...DEFAULT_AI, enemies: [0] } } as unknown as Ctx;
  return { w, missionary, ctx, out };
}

/** Steps to the next tick on which the clergy are placed. */
function toPlacing(w: World): void {
  step(w);
  while (w.tick % 60 >= DEFAULT_AI.thinkEveryTicks) step(w);
}

describe('missionaries in the AI (decision 0084)', () => {
  it('sends a missionary for news of a side at war it has no report on, never to a side at peace', () => {
    const { w, missionary, ctx, out } = setup(2);
    toPlacing(w);
    clergyManager(ctx);
    expect(out.some((c) => c.kind === 'gatherIntel')).toBe(false);
    submitCommand(w, 1, { kind: 'declareWar', units: [], target: 0 });
    for (let i = 0; i < 5; i++) step(w);
    toPlacing(w);
    clergyManager(ctx);
    expect(out).toContainEqual({ kind: 'gatherIntel', units: [missionary], target: 0 });
  });

  it('does not send one again while its report is fresh', () => {
    const { w, ctx, out } = setup(2);
    submitCommand(w, 1, { kind: 'declareWar', units: [], target: 0 });
    for (let i = 0; i < 5; i++) step(w);
    w.sides.intelAt[1 * RELATION_WIDTH + 0] = w.tick + 1;
    toPlacing(w);
    clergyManager(ctx);
    expect(out.some((c) => c.kind === 'gatherIntel')).toBe(false);
  });

  it('at war, from temple level 3, wins over an enemy soldier close by', () => {
    const { w, missionary, ctx, out } = setup(3);
    submitCommand(w, 1, { kind: 'declareWar', units: [], target: 0 });
    for (let i = 0; i < 5; i++) step(w);
    expect(atWar(w.sides, 1, 0)).toBe(true);
    const m = slotOf(missionary);
    const foe = spawnUnit(w, { kind: SPEARMAN, owner: 0, x: w.cols.posX[m]! + 4 * FX_ONE, y: w.cols.posY[m]!, speed: unitSpeed(w, 0, SPEARMAN) });
    toPlacing(w);
    clergyManager(ctx);
    expect(out).toContainEqual({ kind: 'winOver', units: [missionary], target: foe });
  });

  it('below temple level 3 it does not try to win soldiers over', () => {
    const { w, missionary, ctx, out } = setup(2);
    submitCommand(w, 1, { kind: 'declareWar', units: [], target: 0 });
    for (let i = 0; i < 5; i++) step(w);
    expect(atWar(w.sides, 1, 0)).toBe(true);
    const m = slotOf(missionary);
    spawnUnit(w, { kind: SPEARMAN, owner: 0, x: w.cols.posX[m]! + 4 * FX_ONE, y: w.cols.posY[m]!, speed: unitSpeed(w, 0, SPEARMAN) });
    toPlacing(w);
    clergyManager(ctx);
    expect(out.some((c) => c.kind === 'winOver')).toBe(false);
  });
});
