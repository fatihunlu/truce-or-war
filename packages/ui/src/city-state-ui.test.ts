import { describe, expect, it } from 'vitest';
import { CITY_STATES, MAP_TYPES, cityStateIndex, friendShare } from '@truce-or-war/content';
import type { CityStateInfo, DigestMessage } from '@truce-or-war/protocol';
import { changedStateCities, cityStateEvents, cityStatePlan, powerText, stateStatus } from './city-state-ui.js';
import { RANDOM_MAP } from './game-store.js';

const VENICE = cityStateIndex('venice');
const state = (over: Partial<CityStateInfo> = {}): CityStateInfo => ({
  side: 5, kind: VENICE, holder: 5, besieged: false, found: true, handle: 77, tileX: 40, tileY: 50, age: 1, guards: 16, guardsFull: 16, towersFull: 2,
  standing: 0, war: false, peaceSeconds: 0, tie: 'none', friends: [], amount: 0, giftPrice: [0, 0, 110, 0, 0], giftCode: 'ok', giftWait: 0, warCode: 'ok', ...over,
});
const digest = (...cityStates: CityStateInfo[]): DigestMessage =>
  ({ player: 0, cityStates, sides: [{ player: 0, nation: 0, relation: 'self' }, { player: 1, nation: 1, relation: 'neutral' }] }) as unknown as DigestMessage;
const told = (before: Partial<CityStateInfo>, after: Partial<CityStateInfo>) => cityStateEvents(digest(state(before)), digest(state(after)));

describe('how a city-state stands to the player', () => {
  it('is one word for each case', () => {
    expect(stateStatus(state(), 0)).toBe('free');
    expect(stateStatus(state({ found: false }), 0)).toBe('unknown');
    expect(stateStatus(state({ war: true, standing: -60 }), 0)).toBe('war');
    expect(stateStatus(state({ tie: 'friend', standing: 60 }), 0)).toBe('friend');
    expect(stateStatus(state({ holder: 0 }), 0)).toBe('yours');
    expect(stateStatus(state({ holder: 1 }), 0)).toBe('held');
  });
});

describe('powers in words', () => {
  it('writes every power with its amount filled in, whole and shared', () => {
    CITY_STATES.forEach((c, i) => {
      const whole = powerText(i, 'holder');
      const share = powerText(i, 'friend');
      expect(whole, c.id).toMatch(/\d/);
      expect(share, c.id).toMatch(/\d/);
      expect(share, c.id).not.toBe(whole);
      expect(whole + share, c.id).not.toMatch(/\{\{|cityState\./);
    });
  });
  it('gives a friend a third: less income, a longer wait for hired soldiers', () => {
    expect(friendShare(90)).toBe(30);
    expect(powerText(cityStateIndex('palmyra'), 'friend')).toContain('+30');
    expect(powerText(cityStateIndex('carthage'), 'holder')).toContain('every 75 seconds');
    expect(powerText(cityStateIndex('carthage'), 'friend')).toContain('every 225 seconds');
    expect(powerText(VENICE, 'holder')).toContain('30%');
    expect(powerText(cityStateIndex('ragusa'), 'friend')).toContain('0.3%');
  });
});

describe('the choice on the skirmish screen', () => {
  it('comes to so many per player, and no more than the land has room for', () => {
    expect(cityStatePlan('heartland', 4, 1)).toMatchObject({ each: 1, total: 4, upTo: false, where: 'cityStates.where.near' });
    expect(cityStatePlan('heartland', 2, 2)).toMatchObject({ each: 2, total: 4, where: 'cityStates.where.between' });
    expect(cityStatePlan('iron_ridges', 3, 2)).toMatchObject({ total: 6, where: 'cityStates.where.own' });
    expect(cityStatePlan('wildwood', 4, 2)).toMatchObject({ max: 1, each: 1, total: 4 });
    expect(cityStatePlan('sapphire_isles', 4, 2)).toMatchObject({ max: 0, total: 0, where: null });
    expect(cityStatePlan('heartland', 4, 0)).toMatchObject({ total: 0, where: null });
  });
  it('is only the most there can be while the land is still to be drawn', () => {
    const most = Math.max(...MAP_TYPES.map((m) => m.cityStates.max));
    expect(cityStatePlan(RANDOM_MAP, 3, 2)).toMatchObject({ max: most, total: 6, upTo: true });
  });
});

describe('news of city-states', () => {
  it('tells of war, of the peace that follows, and of friendship won and lost', () => {
    expect(told({}, { war: true })).toMatchObject([{ tone: 'danger', text: 'You are at war with Venice.', place: { x: 40.5, z: 50.5 } }]);
    expect(told({ war: true }, {})).toMatchObject([{ tone: 'info', text: expect.stringContaining('Peace with Venice') }]);
    expect(told({}, { tie: 'friend' })).toMatchObject([{ text: expect.stringContaining('is your friend now') }]);
    expect(told({ tie: 'friend' }, {})).toMatchObject([{ text: expect.stringContaining('no longer your friend') }]);
    // War on a friend is one line, not two.
    expect(told({ tie: 'friend' }, { war: true })).toHaveLength(1);
  });
  it('tells who took one, who lost one, and when it is free again', () => {
    expect(told({ war: true }, { holder: 0, tie: 'none' })).toMatchObject([{ tone: 'info', text: expect.stringContaining('You have taken Venice') }]);
    expect(told({}, { holder: 1 })).toMatchObject([{ tone: 'info', text: expect.stringMatching(/Side 2.*has taken Venice/) }]);
    expect(told({ holder: 0 }, { holder: 1 })).toMatchObject([{ tone: 'danger' }]);
    expect(told({ holder: 0 }, {})).toMatchObject([{ tone: 'danger', text: expect.stringContaining('free again') }]);
  });
  it('calls only friends when the city is besieged, and tells nothing of one not found', () => {
    expect(told({ tie: 'friend' }, { tie: 'friend', besieged: true })).toMatchObject([{ tone: 'danger', text: expect.stringContaining('under siege') }]);
    expect(told({}, { besieged: true })).toEqual([]);
    expect(told({ found: false }, { found: false, holder: 1 })).toEqual([]);
  });
  it('keeps the general lines for cities won and lost out of it', () => {
    expect([...changedStateCities(digest(state()), digest(state({ holder: 0 })))]).toEqual([77]);
    expect(changedStateCities(digest(state()), digest(state())).size).toBe(0);
  });
});
