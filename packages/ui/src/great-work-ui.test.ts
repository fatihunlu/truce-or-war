import { describe, expect, it } from 'vitest';
import { BUILDING_KINDS, GREAT_WORK_KIND, GREAT_WORKS, NATIONS, RESOURCES, VICTORY } from '@truce-or-war/content';
import { TICK_RATE, type BuildOption, type DigestMessage, type GreatWorkInfo } from '@truce-or-war/protocol';
import { buildingFacts, categoryOfTarget, kindsInCategory, tabOf } from './build-facts.js';
import { GREAT_WORK_SECONDS, greatWorkBar, greatWorkName, tooLateFor } from './great-work-ui.js';
import { t } from './i18n/index.js';
import { isOurs } from './match-text.js';
import { digestEvents } from './WarHud.js';

const need = VICTORY.greatWorkHoldTicks / TICK_RATE;
const work = (over: Partial<GreatWorkInfo> = {}): GreatWorkInfo => ({ handle: 9, owner: 1, choice: 0, builtMilli: 1000, seconds: 1, tileX: 40, tileY: 50, ...over });
const turkiye = NATIONS.findIndex((n) => n.id === 'turkiye');

/** The digest of side 0; side 1 is `mate`'s choice of friend or stranger. */
const digest = (greatWorks: readonly GreatWorkInfo[], mate = false): DigestMessage =>
  ({
    player: 0, tick: 0, sides: [{ player: 0, nation: 0, relation: 'self' }, { player: 1, nation: turkiye, relation: 'neutral', teammate: mate }], research: { active: [], status: [] }, cityStatus: [], cityStates: [], cities: 0, ageInfo: { age: 4 }, hungerSeconds: -1, hero: null,
    match: { capitals: [], capitalNeedSeconds: 120, greatWorks, greatWorkNeedSeconds: need, timeLimitTicks: VICTORY.timeLimitTicks }, expedition: { seq: 0 },
    faith: { missions: [], caughtFrom: -1, caughtSeq: 0, lostTo: -1, lostSeq: 0, wonOver: 0, wonAway: 0 },
  }) as unknown as DigestMessage;

describe('Great Works in the event feed (decision 0092)', () => {
  const told = (from: readonly GreatWorkInfo[], to: readonly GreatWorkInfo[], mate = false) => digestEvents(digest(from, mate), digest(to, mate));

  it('tells of one begun, finished, in its last minute and gone, each once', () => {
    const begun = work({ builtMilli: 0, seconds: 0, tileX: -1, tileY: -1 });
    const last = work({ seconds: need - 60 });
    const name = t('greatWork.topkapi_palace.name');
    expect(told([], [begun])).toMatchObject([{ tone: 'info', place: null, text: expect.stringContaining(name) as string }]);
    expect(told([begun], [{ ...begun, builtMilli: 400 }])).toEqual([]);
    expect(told([begun], [work()])).toMatchObject([{ tone: 'danger', place: { x: 40.5, z: 50.5 } }]);
    expect(told([work()], [work({ seconds: 2 })])).toEqual([]);
    expect(told([work({ seconds: need - 61 })], [last])).toMatchObject([{ tone: 'danger' }]);
    expect(told([last], [work({ seconds: need - 59 })])).toEqual([]);
    expect(told([last], [])).toMatchObject([{ tone: 'info' }]);
  });

  it("is good news of one's own and a teammate's, and its loss is bad news", () => {
    for (const [g, mate] of [[work({ owner: 0 }), false], [work(), true]] as const) {
      expect(told([{ ...g, builtMilli: 900 }], [g], mate)).toMatchObject([{ tone: 'info' }]);
      expect(told([g], [], mate)).toMatchObject([{ tone: 'danger' }]);
    }
  });

  it('knows whose victory is shared', () => {
    expect([isOurs(digest([]), 0), isOurs(digest([]), 1), isOurs(digest([], true), 1)]).toEqual([true, false, true]);
  });
});

describe('the Great Work in the build menu (decision 0092)', () => {
  const price = RESOURCES.map((r) => BUILDING_KINDS[GREAT_WORK_KIND]!.cost[r] ?? 0);
  const option = (code: string): BuildOption => ({ building: GREAT_WORK_KIND, price, code, age: 4 }) as unknown as BuildOption;
  const rich = RESOURCES.map(() => 9999);

  it('stands in the tab of the cities', () => {
    expect(tabOf(BUILDING_KINDS[GREAT_WORK_KIND]!)).toBe('city');
    expect(kindsInCategory('city')).toContain(GREAT_WORK_KIND);
    expect(kindsInCategory('civic')).not.toContain(GREAT_WORK_KIND);
    expect(categoryOfTarget('build-great_work')).toBe('city');
  });

  it('says that it wins, after how long, that there is one at a time and what brings it down', () => {
    const keys = buildingFacts(BUILDING_KINDS[GREAT_WORK_KIND]!).map((f) => f.key);
    expect(keys).toEqual(expect.arrayContaining(['build.fact.wins', 'build.fact.onePerSide', 'build.fact.fallsWithCity']));
    expect(keys).not.toContain('build.fact.onePerCity');
  });

  it('says why none can be begun', () => {
    expect(greatWorkBar(undefined, rich, 'x')).toEqual({ key: 'place.victoryOff' });
    expect(greatWorkBar(option('place.age'), rich, 'x')).toEqual({ key: 'build.needsAge', params: { age: 'x' } });
    expect(greatWorkBar(option('place.perCityLimit'), rich, 'x')).toEqual({ key: 'build.haveWork' });
    expect(greatWorkBar(option('ok'), RESOURCES.map(() => 0), 'x')).toEqual({ key: 'build.cannotAfford' });
    expect(greatWorkBar(option('ok'), rich, 'x')).toBeNull();
  });

  it('is too late once building it and keeping it standing take longer than the match has left', () => {
    const limit = VICTORY.timeLimitTicks - (GREAT_WORK_SECONDS + need) * TICK_RATE;
    expect(tooLateFor({ ...digest([]), tick: limit })).toBe(false);
    expect(tooLateFor({ ...digest([]), tick: limit + 1 })).toBe(true);
  });

  it("names each nation's works", () => {
    expect(greatWorkName(digest([]), 1, 2)).toBe(t(GREAT_WORKS['turkiye']![2]!.nameKey));
    expect(Object.keys(GREAT_WORKS).sort()).toEqual(NATIONS.map((n) => n.id).sort());
  });
});
