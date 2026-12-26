import { describe, expect, it } from 'vitest';
import { Group } from 'three/webgpu';
import { NATIONS, TILE, UNIT_KINDS, unitKindIndex } from '@truce-or-war/content';
import { ENT_STRIDE, FX_ONE, packExtra, packMeta, withCombat, withSpecial } from '@truce-or-war/protocol';
import { createCombatFx } from './combat.js';
import { Heightfield } from './terrain.js';
import { LOOK_KIND, UNIT_LOOKS, unitLook } from './unit-looks.js';

const nation = (id: string): number => NATIONS.findIndex((n) => n.id === id);
const hf = new Heightfield(32, 32, new Uint8Array(32 * 32).fill(TILE.open), 1);

/** The sound a strike starts with: side 0 is of `id`, its special unit of `kind` strikes at `quarters` quarter tiles. */
function strike(id: string, kind: string, quarters: number, special = true): string[] {
  const fx = createCombatFx(new Group(), hf);
  fx.setNations([nation(id)]);
  for (const [time, attacking] of [[0, false], [1, true]] as const) {
    const extra = withCombat(packExtra(1000, 0, attacking), true, quarters);
    const ents = new Int32Array(ENT_STRIDE);
    ents.set([5, 10 * FX_ONE, 10 * FX_ONE, packMeta(0, unitKindIndex(kind), 0), special ? withSpecial(extra) : extra]);
    fx.observe(ents, 1, time);
  }
  return fx.takeEvents().map((e) => e.sound);
}

describe('special units on screen (decision 0083)', () => {
  it('keeps the common kinds where they are and gives every special unit a look of its own', () => {
    expect(UNIT_LOOKS.slice(0, UNIT_KINDS.length)).toEqual(UNIT_KINDS);
    for (const [i, n] of NATIONS.entries()) {
      if (!n.special) continue;
      const kind = unitKindIndex(n.special.replaces);
      const look = unitLook(kind, withSpecial(0), i);
      expect(UNIT_LOOKS[look]!.id).toBe(n.special.id);
      expect(LOOK_KIND[look]).toBe(kind);
      expect(unitLook(kind, 0, i)).toBe(kind);
    }
  });

  it('a horse archer shoots where light cavalry charges', () => {
    expect(strike('mongolia', 'light_cavalry', 16)).toEqual(['bow']);
    expect(strike('mongolia', 'light_cavalry', 3, false)).toEqual(['swing']);
  });

  it('a Janissary fires from afar and draws its blade up close', () => {
    expect(strike('turkiye', 'musketeer', 16)).toEqual(['musket']);
    expect(strike('turkiye', 'musketeer', 4)).toEqual(['swing']);
  });
});
