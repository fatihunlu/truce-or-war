import { describe, expect, it } from 'vitest';
import { BUILDING_KINDS, HERO_HALL_KIND, HERO_KIND, NATIONS, UNIT_KINDS } from '@truce-or-war/content';
import type { BuildOption, DigestMessage, HeroInfo } from '@truce-or-war/protocol';
import { closedKey, isLocked } from './BuildBar.js';
import { buildingFacts, unitFacts } from './build-facts.js';
import { unitAboutKey, unitTitleKey } from './hero-ui.js';
import { t } from './i18n/index.js';
import { digestEvents } from './WarHud.js';

const hero = (handle: number): HeroInfo => ({ handle, hp: 100, maxHp: 420, attack: 18, armor: 2, steadied: 3, aboard: false, tileX: 12, tileY: 30 });
const digest = (h: HeroInfo | null): DigestMessage =>
  ({ player: 0, sides: [{ player: 0, nation: 1, relation: 'self', age: 0 }], cityStatus: [], cityStates: [], research: { active: [], done: [] }, ageInfo: { age: 0 }, hungerSeconds: -1, expedition: { seq: 0 }, match: { capitals: [], capitalNeedSeconds: 120, greatWorks: [], greatWorkNeedSeconds: 240 }, hero: h, faith: { missions: [], caughtFrom: -1, caughtSeq: 0, lostTo: -1, lostSeq: 0, wonOver: 0, wonAway: 0 } }) as unknown as DigestMessage;

describe('the hero in the HUD (decision 0076)', () => {
  it('has a title and a line of its own in every nation', () => {
    const titles = NATIONS.map((_, n) => t(unitTitleKey(HERO_KIND, n)));
    expect(new Set(titles).size).toBe(NATIONS.length);
    for (const [n, title] of titles.entries()) {
      expect(title).not.toContain('hero.');
      expect(t(unitAboutKey(HERO_KIND, n))).not.toContain('hero.');
    }
    expect(unitTitleKey(0, 3)).toBe(UNIT_KINDS[0]!.nameKey);
  });

  it('tells of a hero that takes the field and of one that falls, with the place', () => {
    const name = t('hero.turkiye.name');
    expect(digestEvents(digest(null), digest(hero(5)))).toEqual([{ text: t('event.heroReady', { name }), tone: 'info', place: { x: 12.5, z: 30.5 } }]);
    expect(digestEvents(digest(hero(5)), digest(null))).toEqual([{ text: t('event.heroFallen', { name }), tone: 'danger', place: { x: 12.5, z: 30.5 } }]);
    expect(digestEvents(digest(hero(5)), digest(hero(5)))).toEqual([]);
  });

  it('closes the Hall in the build bar without a capital, or once one stands', () => {
    const option = (code: string): BuildOption => ({ building: HERO_HALL_KIND, price: [0], age: 0, code }) as unknown as BuildOption;
    expect(closedKey(option('ok'))).toBeNull();
    expect(closedKey(option('place.notCapital'))).toBe('place.notCapital');
    expect(closedKey(option('place.perCityLimit'))).toBe('build.standing');
    expect(isLocked(option('place.perCityLimit'))).toBe(false);
  });

  it('explains the aura and where the Hall may stand', () => {
    expect(unitFacts(UNIT_KINDS[HERO_KIND]!).map((f) => f.key)).toEqual(expect.arrayContaining(['unit.fact.aura', 'unit.fact.heroGrows', 'unit.fact.oneHero']));
    const keys = buildingFacts(BUILDING_KINDS[HERO_HALL_KIND]!).map((f) => f.key);
    expect(keys).toContain('build.fact.capital');
    expect(keys).not.toContain('build.fact.inCity');
  });
});
