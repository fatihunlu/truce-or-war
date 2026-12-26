import { describe, expect, it } from 'vitest';
import { BufferAttribute, BufferGeometry, Group, InstancedBufferGeometry, Mesh } from 'three/webgpu';
import { NATIONS, TILE, unitKindIndex } from '@truce-or-war/content';
import { ENT_STRIDE, FX_ONE, packExtra, packMeta, withCombat } from '@truce-or-war/protocol';
import { createCombatFx } from './combat.js';
import type { Model } from './models.js';
import { Heightfield } from './terrain.js';
import { createUnits } from './units.js';

const hf = new Heightfield(48, 48, new Uint8Array(48 * 48).fill(TILE.open), 1);
const model = (more: Partial<Model> = {}): Model => {
  const body = new BufferGeometry();
  for (const name of ['position', 'color']) body.setAttribute(name, new BufferAttribute(new Float32Array(9), 3));
  return { height: 1, body, team: null, pivot: null, smoke: [], mount: null, ...more };
};
const models = new Map<string, Model>([
  ...['rebel', 'archer_england@0', 'crew_england@0', 'gunner_england@0'].flatMap((l) => ['torso', 'head'].map((p) => [`unit:${l}:${p}`, model()] as const)),
  ['unit:ram@0:body', model()], ['unit:catapult@0:body', model()],
  ['unit:archer_ship_england@0:body', model({ spots: [[0, 0.3, 0.5], [0, 0.3, -0.5]] })], ['unit:bombard_ship_england@0:body', model({ spots: [[0, 0.3, 0]] })],
]);

interface Shown { readonly geometry: InstancedBufferGeometry }
/** One unit of `kind` seen from 0 to `until` seconds: fighting a target along +x, its health falling to `hp` per mille, and gone at `goneAt`. */
function watch(kind: string, until: number, hp = 1000, goneAt = Infinity): Map<string, Shown> {
  const parent = new Group();
  const fx = createCombatFx(parent, hf);
  const units = createUnits(parent, 16, hf, models, fx);
  const nation = [NATIONS.findIndex((n) => n.id === 'england')];
  fx.setNations(nation);
  units.setNations(nation);
  let prev = new Int32Array(0);
  for (let t = 0; t <= until; t += 0.05) {
    const cur = t < goneAt ? new Int32Array(ENT_STRIDE) : new Int32Array(0);
    if (cur.length > 0) cur.set([7, 10 * FX_ONE, 10 * FX_ONE, packMeta(0, unitKindIndex(kind), 0), withCombat(packExtra(t > 0.5 ? hp : 1000, 0, t > 1 && t < 1.1), true, 20)]);
    const n = cur.length / ENT_STRIDE;
    fx.observe(cur, n, t);
    units.update(prev, prev.length / ENT_STRIDE, cur, n, 1, new Set(), t);
    prev = cur;
  }
  return new Map(parent.children.flatMap((m) => (m instanceof Mesh && m.visible && m.geometry instanceof InstancedBufferGeometry && m.geometry.instanceCount > 0 ? [[m.name, m as Shown] as const] : [])));
}

describe('engines and ships in the field (decision 0085)', () => {
  it('draws an engine with its men about it, and its wreck with them fallen', () => {
    for (const seen of [watch('catapult', 2), watch('catapult', 3, 100, 2)]) {
      expect(seen.get('machines:catapult@0')!.geometry.instanceCount).toBe(1);
      expect(seen.get('soldiers:crew_england@0')!.geometry.instanceCount).toBe(2);
    }
  });

  it('puts archers aboard a galley, with no coloured ground under them', () => {
    const crew = watch('archer_ship', 2).get('soldiers:archer_england@0')!.geometry;
    expect(crew.instanceCount).toBe(2);
    expect(crew.getAttribute('team').getW(0)).toBe(0);
  });

  it('lays a gunship across her target: her guns are along her sides', () => {
    const row = watch('bombard_ship', 5).get('machines:bombard_ship_england@0')!.geometry;
    // Her bow (the model's +z) lies along z, the target along x.
    expect(Math.abs(row.getAttribute('rowX').getZ(0))).toBeLessThan(0.1);
    expect(Math.abs(row.getAttribute('rowZ').getZ(0))).toBeGreaterThan(0.7);
  });

  it('shows a ship going down, not only gone', () => {
    const at = (t: number): number => watch('archer_ship', t, 100, 2).get('machines:archer_ship_england@0')!.geometry.getAttribute('rowY').getW(0);
    expect(at(3.5)).toBeLessThan(at(2.5) - 0.1);
  });
});
