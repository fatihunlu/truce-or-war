import { describe, expect, it } from 'vitest';
import { FORMATIONS } from '@truce-or-war/content';
import type { Command } from '@truce-or-war/protocol';
import {
  C_UNIT, FX_ONE, atWar, capitalSlot, createMatch, isAlive, regionAt, slotOf, spawnUnit, step, stepN, submitCommand, unitSpeed, type World,
} from '@truce-or-war/sim';
import { AiPlayer, DEFAULT_AI } from './ai.js';
import { U } from './context.js';

// Decision 0071: soldiers left on a peaceful side's land go home.
const SPEAR = U('spearman');
const TRANSPORT = U('transport_ship');
const COLUMN = FORMATIONS.findIndex((f) => f.id === 'column');
const MIN = 20 * 60;

/** An open land tile (and its land region) near side `p`'s capital, on that side's land. */
function spotNear(w: World, p: number, region: 'land' | 'sea', near = 6): [number, number] {
  const cap = capitalSlot(w, p);
  const cx = w.cols.posX[cap]! >> 16;
  const cy = w.cols.posY[cap]! >> 16;
  const g = region === 'land' ? w.nav.grid : w.nav.sea;
  for (let r = near; r < 40; r++) {
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
        if (regionAt(g, x, y) >= 0 && w.territory[y * w.map.width + x] === p) return [x, y];
      }
    }
  }
  throw new Error('no spot');
}

function troops(w: World, owner: number, at: [number, number], n: number): number[] {
  return Array.from({ length: n }, (_, i) => spawnUnit(w, { kind: SPEAR, owner, x: (at[0] + (i % 3)) * FX_ONE + FX_ONE / 2, y: (at[1] + Math.floor(i / 3)) * FX_ONE + FX_ONE / 2, speed: unitSpeed(w, owner, SPEAR) }));
}

/** Runs side `p`'s AI (no war time: it only reacts) for `minutes`; returns its commands. */
function run(w: World, p: number, minutes: number): Command[] {
  const ai = new AiPlayer(p, { ...DEFAULT_AI, warAtTick: 1 << 30, thinkEveryTicks: 20 });
  const cmds: Command[] = [];
  const end = w.tick + minutes * MIN;
  while (w.tick < end) {
    for (const cmd of ai.think(w)) {
      submitCommand(w, p, cmd);
      cmds.push(cmd);
    }
    step(w);
  }
  return cmds;
}

/** Of the units still alive: how many stand (not aboard a ship) on side `land`'s territory. */
const onLandOf = (w: World, units: readonly number[], land: number): number =>
  units.filter((h) => isAlive(w.entities, h) && (w.cols.mask[slotOf(h)]! & C_UNIT) !== 0 && w.territory[(w.cols.posY[slotOf(h)]! >> 16) * w.map.width + (w.cols.posX[slotOf(h)]! >> 16)] === land).length;

describe('homecoming (decision 0071)', () => {
  it("marches soldiers left on a peaceful side's land home, in column", () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0, map: 'heartland' });
    const army = troops(w, 1, spotNear(w, 0, 'land'), 12);
    expect(onLandOf(w, army, 0)).toBe(12);
    const cmds = run(w, 1, 3);
    const home = cmds.find((c) => c.kind === 'move' && c.units.includes(army[0]!));
    expect(home).toBeDefined();
    expect(home!.kind === 'move' && home!.formation).toBe(COLUMN);
    expect(army.every((h) => isAlive(w.entities, h))).toBe(true);
    expect(onLandOf(w, army, 0)).toBe(0);
    // They stand on their own side's land again.
    expect(onLandOf(w, army, 1)).toBe(12);
  }, 60_000);

  it('leaves soldiers on the land of a side it is at war with to fight', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0, map: 'heartland' });
    submitCommand(w, 0, { kind: 'declareWar', units: [], target: 1 });
    stepN(w, 5);
    expect(atWar(w.sides, 0, 1)).toBe(true);
    const army = troops(w, 1, spotNear(w, 0, 'land'), 6);
    const cmds = run(w, 1, 0.5);
    expect(cmds.some((c) => c.kind === 'move' && army.some((h) => c.units.includes(h)))).toBe(false);
  }, 60_000);

  it('ferries soldiers left across the sea home on its transports', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0, map: 'sapphire_isles' });
    const shore = spotNear(w, 0, 'sea');
    const army = troops(w, 1, spotNear(w, 0, 'land'), 6);
    const ship = spawnUnit(w, { kind: TRANSPORT, owner: 1, x: shore[0] * FX_ONE + FX_ONE / 2, y: shore[1] * FX_ONE + FX_ONE / 2, speed: unitSpeed(w, 1, TRANSPORT) });
    const cmds = run(w, 1, 6);
    expect(cmds.some((c) => c.kind === 'board' && c.target === ship)).toBe(true);
    // Nobody was left to wear down on the other side's land.
    expect(army.every((h) => isAlive(w.entities, h))).toBe(true);
    expect(onLandOf(w, army, 0)).toBe(0);
    // Ashore on their own island, on their own side's land.
    expect(army.every((h) => (w.cols.mask[slotOf(h)]! & C_UNIT) !== 0)).toBe(true);
    expect(onLandOf(w, army, 1)).toBe(army.length);
  }, 120_000);
});
