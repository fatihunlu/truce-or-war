import { describe, expect, it } from 'vitest';
import { BoxGeometry, BufferAttribute, Color, Group, type InstancedMesh, type Mesh } from 'three/webgpu';
import { BUILDING_KINDS, GREAT_WORK_KIND, TILE } from '@truce-or-war/content';
import { ENT_STRIDE, FX_ONE, META_FLAG_BUILDING, META_FLAG_CONSTRUCTING, packExtra, packGreatWork, packMeta, rememberedExtra } from '@truce-or-war/protocol';
import { createBuildings } from './buildings.js';
import { DANCE_S, FALL_S, SHOW_S, createGreatWorks, reached, risingGeometry, wallsAt, type GreatWorksScene } from './great-works.js';
import type { Model, Models } from './models.js';
import { Heightfield } from './terrain.js';

const W = 48;
const hf = new Heightfield(W, W, new Uint8Array(W * W).fill(TILE.open), 1);
const HEIGHT = 3;

function box(h: number): BoxGeometry {
  const g = new BoxGeometry(4, h, 4, 1, 6, 1);
  g.translate(0, h / 2, 0);
  g.setAttribute('color', new BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(1), 3));
  return g;
}
const model: Model = { height: HEIGHT, body: box(HEIGHT), team: box(0.5), pivot: null, smoke: [], mount: null };

describe('walls that rise (decision 0092)', () => {
  it('stand from the foundations to the full height as the work goes on', () => {
    expect(wallsAt(0, HEIGHT)).toBeGreaterThan(0);
    expect(wallsAt(0, HEIGHT)).toBeLessThan(0.2);
    expect(wallsAt(0.5, HEIGHT)).toBeGreaterThan(wallsAt(0.25, HEIGHT));
    expect(wallsAt(1, HEIGHT)).toBeGreaterThanOrEqual(HEIGHT);
    expect(wallsAt(7, HEIGHT)).toBe(wallsAt(1, HEIGHT));
  });

  it('draw only the triangles that begin below the cut', () => {
    const { geometry, lows } = risingGeometry(model.body);
    expect(lows).toHaveLength(geometry.getAttribute('position').count / 3);
    expect([...lows]).toEqual([...lows].sort((a, b) => a - b));
    const y = geometry.getAttribute('position');
    for (const cut of [0.1, 1.2, 2.6]) {
      const n = reached(lows, cut);
      for (let t = 0; t < lows.length; t++) expect(Math.min(y.getY(t * 3), y.getY(t * 3 + 1), y.getY(t * 3 + 2)) < cut).toBe(t < n);
    }
    expect(reached(lows, HEIGHT + 1)).toBe(lows.length);
  });
});

/** The scene of one Great Work, step by step: what is drawn, and the sounds. */
function stage(): { show: (over: { constructing?: boolean; built?: number; remembered?: boolean } | null, time: number) => void; works: GreatWorksScene; counts: () => { boxes: number; cones: number; puffs: number; walls: number } } {
  const parent = new Group();
  const works = createGreatWorks(parent, hf);
  const speck = parent.children.length;
  return {
    works,
    show(over, time) {
      works.begin();
      if (over) works.show({ handle: 9, x: 20, y: 0, z: 20, team: new Color(0x2f6fd0), model, constructing: false, built: 1, remembered: false, ...over });
      works.commit(time);
    },
    counts() {
      const copies = parent.children.filter((m): m is InstancedMesh => (m as InstancedMesh).isInstancedMesh);
      const [boxes, cones, puffs] = copies.map((m) => (m.visible ? m.count : 0));
      return { boxes: boxes!, cones: cones!, puffs: puffs!, walls: parent.children.length - speck };
    },
  };
}

describe('the show of a Great Work', () => {
  it('stands in scaffolding while it is built, higher as it rises', () => {
    const s = stage();
    s.show({ constructing: true, built: 0.1 }, 1);
    const low = s.counts();
    s.show({ constructing: true, built: 0.9 }, 2);
    expect(low.walls).toBe(2);
    expect(low.boxes).toBeGreaterThan(20);
    expect(s.counts().boxes).toBeGreaterThan(low.boxes);
  });

  it('is finished with rockets and a dance, which end', () => {
    const s = stage();
    s.show({ constructing: true, built: 0.99 }, 1);
    const sounds: string[] = [];
    let danced = 0;
    for (let t = 1.05; t < 1 + SHOW_S; t += 0.05) {
      s.show({}, t);
      danced = Math.max(danced, s.counts().cones);
      sounds.push(...s.works.takeEvents().map((e) => e.sound));
    }
    expect(danced).toBeGreaterThan(8);
    expect(sounds.filter((x) => x === 'rocket').length).toBeGreaterThan(20);
    expect(sounds.filter((x) => x === 'firework').length).toBeGreaterThan(20);
    expect(s.counts().walls).toBe(0);
    for (let t = 1 + SHOW_S; t < 6 + DANCE_S; t += 0.1) s.show({}, t);
    expect(s.counts()).toEqual({ boxes: 0, cones: 0, puffs: 0, walls: 0 });
  });

  it('has no show when it is first seen finished, or was finished out of sight', () => {
    const s = stage();
    s.show({}, 1);
    s.show({}, 1.5);
    expect(s.counts()).toEqual({ boxes: 0, cones: 0, puffs: 0, walls: 0 });
    const t = stage();
    t.show({ constructing: true, built: 0.5, remembered: true }, 1);
    t.show({ remembered: true }, 1.5);
    t.show({ remembered: true }, 2);
    expect(t.works.takeEvents()).toEqual([]);
  });

  it('sinks away in dust when it is brought down, and leaves nothing', () => {
    const s = stage();
    s.show({}, 1);
    s.show(null, 1.1);
    expect(s.works.takeEvents().map((e) => e.sound)).toEqual(['collapse']);
    s.show(null, 1.2);
    expect(s.counts().walls).toBe(2);
    expect(s.counts().puffs).toBeGreaterThan(30);
    for (let t = 1.3; t < 7 + FALL_S; t += 0.1) s.show(null, t);
    expect(s.counts()).toEqual({ boxes: 0, cones: 0, puffs: 0, walls: 0 });
  });

  it('goes without a fall when only its memory is cleared', () => {
    const s = stage();
    s.show({ remembered: true }, 1);
    s.show(null, 1.1);
    s.show(null, 1.2);
    expect(s.works.takeEvents()).toEqual([]);
    expect(s.counts().walls).toBe(0);
  });

  it('has rockets without end over the one that won the match', () => {
    const s = stage();
    s.show({}, 1);
    s.works.celebrate(20, 20);
    let late = 0;
    for (let t = 1.05; t < 90; t += 0.05) {
      s.show({}, t);
      const n = s.works.takeEvents().filter((e) => e.sound === 'firework').length;
      if (t > 80) late += n;
    }
    expect(late).toBeGreaterThan(10);
  });
});

describe('a Great Work among the buildings', () => {
  it('is drawn by the show while it is built and like any building once it stands', () => {
    const parent = new Group();
    const models: Models = new Map([[`building:${BUILDING_KINDS[GREAT_WORK_KIND]!.id}`, model], ['great_work:hagia_sophia', model]]);
    const works = createGreatWorks(parent, hf);
    const seen: { constructing: boolean; built: number; remembered: boolean }[] = [];
    const spy: GreatWorksScene = { ...works, show: (w) => (seen.push({ constructing: w.constructing, built: w.built, remembered: w.remembered }), works.show(w)) };
    const b = createBuildings(parent, hf, models, () => {}, null, null, spy);
    const row = (flags: number, built: number, extra = packExtra(1000, 0, false)): Int32Array => {
      const out = new Int32Array(ENT_STRIDE);
      out.set([5, 20 * FX_ONE, 20 * FX_ONE, packMeta(0, GREAT_WORK_KIND, META_FLAG_BUILDING | flags), extra, packGreatWork(3, built, 0)]);
      return out;
    };
    const drawn = (): number => parent.children.filter((m): m is Mesh => (m as Mesh).isMesh && m.userData['tint'] !== undefined && m.position.y > -50).length;
    b.update(row(META_FLAG_CONSTRUCTING, 400), 1, 0, 0);
    expect(seen.at(-1)).toEqual({ constructing: true, built: 0.4, remembered: false });
    expect(drawn()).toBe(2);
    b.update(row(0, 1000), 1, 0, 0.1);
    expect(seen.at(-1)!.constructing).toBe(false);
    expect(drawn()).toBe(0);
    b.update(row(0, 1000, rememberedExtra(packExtra(1000, 0, false))), 1, 0, 0.2);
    expect(seen.at(-1)!.remembered).toBe(true);
  });
});
