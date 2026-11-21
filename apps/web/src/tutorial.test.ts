/**
 * Plays the guided first match from start to finish with a simple bot that
 * does only what each step asks, judging steps by the same digest the panel
 * reads. If a step cannot be completed in a real match, this fails.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_AI, createOpponents } from '@truce-or-war/ai';
import { BUILDING_KINDS, TECHS, UNIT_KINDS } from '@truce-or-war/content';
import type { Command, DigestMessage, MatchSetup } from '@truce-or-war/protocol';
import { buildDigest, capitalSlot, checkPlacement, citySlots, createMatch, handleOf, step, submitCommand, techStatus, type World } from '@truce-or-war/sim';
import en from '../../../packages/ui/src/i18n/en.json';
import { TUTORIAL_STEPS, citizensToSelect } from '../../../packages/ui/src/tutorial.js';

const MIN = 1200;
const SETUP: MatchSetup = { seed: 3, playerCount: 4, unitsPerSide: 0, scenario: 'tutorial', difficulties: ['normal', 'easy', 'easy', 'easy'] };

function spot(w: World, building: number): [number, number] {
  const home = capitalSlot(w, 0);
  const cx = w.cols.tileX[home]!;
  const cy = w.cols.tileY[home]!;
  for (let r = 3; r <= 14; r++) {
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) === r && checkPlacement(w, 0, building, x, y).code === 'ok') return [x, y];
      }
    }
  }
  throw new Error(`no place for ${BUILDING_KINDS[building]!.id}`);
}

/** What a player would do on this step, once. */
function act(w: World, id: string, digest: DigestMessage): Command | null {
  const kindOf = (b: string): number => BUILDING_KINDS.findIndex((k) => k.id === b);
  const build = (b: string): Command => {
    const [tileX, tileY] = spot(w, kindOf(b));
    return { kind: 'build', building: kindOf(b), tileX, tileY, units: citizensToSelect(digest) };
  };
  switch (id) {
    case 'farm': return build('farm');
    case 'camp': return build('woodcutter_camp');
    case 'library': return build('library');
    case 'culture': return build('culture_center');
    case 'police': return build('police_station');
    case 'train':
      return { kind: 'train', units: [], building: handleOf(w.entities, capitalSlot(w, 0)), unit: UNIT_KINDS.findIndex((u) => u.role === 'citizen'), count: 1 };
    case 'research': {
      let library = 0;
      for (let s = 0; s < w.entities.highWater && library === 0; s++) {
        if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & 96) === 96 && w.cols.owner[s] === 0 && w.cols.kind[s] === kindOf('library')) library = handleOf(w.entities, s);
      }
      const tech = TECHS.findIndex((_, t) => techStatus(w, 0, t) === 'ok');
      return library === 0 ? null : { kind: 'research', units: [], building: library, tech };
    }
    case 'diplomacy':
      return { kind: 'propose', units: [], target: 1, proposal: 'trade' };
    default:
      return null;
  }
}

describe('the guided first match', () => {
  it('has text for every step', () => {
    const text = (en as unknown as { tutorial: Record<string, string> }).tutorial;
    for (const s of TUTORIAL_STEPS) expect(text[s.id], s.id).toBeTruthy();
  });

  it('points every build step at a real building', () => {
    for (const s of TUTORIAL_STEPS) {
      if (s.target?.startsWith('build-')) expect(BUILDING_KINDS.some((k) => `build-${k.id}` === s.target), s.id).toBe(true);
    }
  });

  it('can be finished in a real match, one step after another, in a sensible time', () => {
    const { world: w } = createMatch(SETUP);
    const ais = createOpponents([1, 2, 3], 4, { ...DEFAULT_AI, warAtTick: 999 * MIN }, 'easy');
    w.sides.smartCitizens[0] = 0; // the player's default
    let digest: DigestMessage = buildDigest(w, 0, 0);
    const advance = (ticks: number): void => {
      for (let i = 0; i < ticks; i++) {
        for (const ai of ais) for (const cmd of ai.think(w)) submitCommand(w, ai.player, cmd);
        step(w);
      }
      digest = buildDigest(w, 0, 0);
    };
    advance(1);
    for (const s of TUTORIAL_STEPS) {
      if (!s.done) continue;
      const limit = w.tick + 3 * MIN;
      let attempts = 0;
      while (!s.done({ e: digest, selected: 1 })) {
        expect(w.tick, `step ${s.id} did not finish`).toBeLessThan(limit);
        if (attempts++ % 200 === 0) {
          const cmd = act(w, s.id, digest);
          if (cmd) submitCommand(w, 0, cmd);
        }
        advance(5);
      }
    }
    expect(citySlots(w, 0).length).toBe(1);
    expect(w.tick).toBeLessThan(12 * MIN);
    // Opponents leave the learner in peace.
    expect(digest.sides.some((s) => s.relation === 'war')).toBe(false);
  }, 120_000);
});
