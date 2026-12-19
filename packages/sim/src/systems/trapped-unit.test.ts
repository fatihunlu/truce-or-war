import { describe, expect, it } from 'vitest';
import { unitKindIndex } from '@truce-or-war/content';
import { slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { stepN } from '../step.js';
import { buildingKindIndex, spawnBuilding } from '../buildings/buildings.js';
import { createWorld, spawnUnit } from '../world.js';
import { unitSpeed } from '../units/stats.js';

describe('a unit boxed in by a building', () => {
  // Regression: a citizen standing where a building was founded could not be moved at all.
  it.each(['farm', 'market', 'barracks', 'city_center'])('walks out from under a %s and on to where it is sent', (id) => {
    const w = createWorld({ seed: 8, map: { width: 64, height: 64 }, playerCount: 2 });
    const kind = unitKindIndex('citizen');
    const u = spawnUnit(w, { kind, owner: 0, x: fxFromInt(20) + FX_ONE / 2, y: fxFromInt(20) + FX_ONE / 2, speed: unitSpeed(w, 0, kind) });
    spawnBuilding(w, 0, buildingKindIndex(id), 19, 19, { complete: true });
    submitCommand(w, 0, { kind: 'move', units: [u], x: fxFromInt(45), y: fxFromInt(45) });
    stepN(w, 600);
    const s = slotOf(u);
    expect(w.cols.posX[s]! / FX_ONE).toBeCloseTo(45, 0);
    expect(w.cols.posY[s]! / FX_ONE).toBeCloseTo(45, 0);
  });
});
