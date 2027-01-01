import { beforeEach, describe, expect, it } from 'vitest';
import { ENT_STRIDE, FX_ONE, META_FLAG_BUILDING, packExtra, packMeta, type CapturedCapital, type CityStatus, type DigestMessage } from '@truce-or-war/protocol';
import { AttackWatch, FEED_MAX, FEED_MS, PING_MS, SiegeWatch, attackItems, feedStore, pruneFeed, pushFeed } from './alerts.js';
import { unitKindIndex } from '@truce-or-war/content';
import { digestEvents } from './WarHud.js';

interface Ent {
  handle: number;
  owner: number;
  x: number;
  z: number;
  hp?: number;
  attacking?: boolean;
  building?: boolean;
  kind?: number;
}

function snapshot(ents: readonly Ent[]): Int32Array {
  const out = new Int32Array(ents.length * ENT_STRIDE);
  ents.forEach((e, i) => {
    const o = i * ENT_STRIDE;
    out[o] = e.handle;
    out[o + 1] = e.x * FX_ONE;
    out[o + 2] = e.z * FX_ONE;
    out[o + 3] = packMeta(e.owner, e.kind ?? 0, e.building ? META_FLAG_BUILDING : 0);
    out[o + 4] = packExtra(e.hp ?? 1000, 0, e.attacking ?? false);
  });
  return out;
}

const atWar = (owner: number): boolean => owner === 1;

function watch(w: AttackWatch, ents: readonly Ent[], now: number) {
  return w.update(snapshot(ents), ents.length, 0, atWar, now);
}

describe('attack watch', () => {
  it('reports an own unit losing hit points next to a hostile striker', () => {
    const w = new AttackWatch();
    expect(watch(w, [{ handle: 1, owner: 0, x: 10, z: 10 }, { handle: 2, owner: 1, x: 12, z: 10, attacking: true }], 0)).toEqual([]);
    const alerts = watch(w, [{ handle: 1, owner: 0, x: 10, z: 10, hp: 800 }, { handle: 2, owner: 1, x: 12, z: 10, attacking: true }], 50);
    expect(alerts).toEqual([{ x: 10, z: 10, building: false }]);
  });

  it('ignores damage with no hostile striker near (attrition, a neutral side, far away)', () => {
    const w = new AttackWatch();
    const quiet = (hp: number, other: Ent) => watch(w, [{ handle: 1, owner: 0, x: 10, z: 10, hp }, other], hp);
    quiet(1000, { handle: 2, owner: 2, x: 11, z: 10, attacking: true });
    expect(quiet(900, { handle: 2, owner: 2, x: 11, z: 10, attacking: true })).toEqual([]);
    expect(quiet(800, { handle: 3, owner: 1, x: 40, z: 10, attacking: true })).toEqual([]);
    expect(quiet(700, { handle: 4, owner: 1, x: 11, z: 10, attacking: false })).toEqual([]);
  });

  it('gives one alert per area per cooldown and puts buildings first', () => {
    const w = new AttackWatch({ radius: 12, areaRadius: 16, cooldownMs: 20000 });
    const scene = (hp: number): Ent[] => [
      { handle: 1, owner: 0, x: 10, z: 10, hp },
      { handle: 5, owner: 0, x: 12, z: 11, hp, building: true },
      { handle: 2, owner: 1, x: 11, z: 10, attacking: true },
    ];
    watch(w, scene(1000), 0);
    expect(watch(w, scene(900), 50)).toEqual([{ x: 12, z: 11, building: true }]);
    expect(watch(w, scene(800), 10000)).toEqual([]);
    expect(watch(w, scene(700), 20100)).toHaveLength(1);
  });

  it('alerts again at once for a different area', () => {
    const w = new AttackWatch();
    const scene = (hp: number): Ent[] => [
      { handle: 1, owner: 0, x: 10, z: 10, hp },
      { handle: 2, owner: 1, x: 11, z: 10, attacking: true },
      { handle: 3, owner: 0, x: 80, z: 80, hp: hp === 800 ? 800 : 1000 },
      { handle: 4, owner: 1, x: 81, z: 80, attacking: true },
    ];
    watch(w, scene(1000), 0);
    expect(watch(w, scene(900), 50)).toHaveLength(1);
    expect(watch(w, scene(800), 100)).toEqual([{ x: 80, z: 80, building: false }]);
  });

  it('turns alerts into danger lines with their place', () => {
    const [item] = attackItems([{ x: 3, z: 4, building: true }]);
    expect(item).toMatchObject({ tone: 'danger', place: { x: 3, z: 4 } });
    expect(item!.text).not.toBe('event.attackBuilding');
  });
});

describe('event feed', () => {
  beforeEach(() => feedStore.setState({ entries: [], pings: [], lastPlace: null }));

  it('pings the minimap only for events with a place and remembers the newest place', () => {
    pushFeed([{ text: 'a', tone: 'info', place: null }, { text: 'b', tone: 'danger', place: { x: 5, z: 6 } }], 0);
    const s = feedStore.getState();
    expect(s.entries.map((e) => e.text)).toEqual(['a', 'b']);
    expect(s.pings).toMatchObject([{ x: 5, z: 6, tone: 'danger' }]);
    expect(s.lastPlace).toEqual({ x: 5, z: 6 });
    pushFeed([{ text: 'c', tone: 'info', place: null }], 1);
    expect(feedStore.getState().lastPlace).toEqual({ x: 5, z: 6 });
  });

  it('keeps the newest lines and lets entries and pings expire', () => {
    pushFeed(Array.from({ length: FEED_MAX + 2 }, (_, i) => ({ text: String(i), tone: 'info' as const, place: { x: i, z: i } })), 0);
    expect(feedStore.getState().entries).toHaveLength(FEED_MAX);
    expect(feedStore.getState().entries[0]!.text).toBe('2');
    pruneFeed(PING_MS);
    expect(feedStore.getState().pings).toHaveLength(0);
    expect(feedStore.getState().entries).toHaveLength(FEED_MAX);
    pruneFeed(FEED_MS);
    expect(feedStore.getState().entries).toHaveLength(0);
    expect(feedStore.getState().lastPlace).toEqual({ x: FEED_MAX + 1, z: FEED_MAX + 1 });
  });
});

describe('city events point at the city', () => {
  const city = (handle: number, state: CityStatus['state'], tileX: number, extra: Partial<CityStatus> = {}): CityStatus =>
    ({ handle, capital: false, tileX, tileY: 20, stability: 50, target: 50, state, loseSeconds: 0, rebels: 0, policeTier: 0, policeOnDuty: false, ...extra }) as CityStatus;
  const digest = (cities: CityStatus[], capitals: readonly CapturedCapital[] = [], player = 0): DigestMessage =>
    ({ player, sides: [], research: { active: [], status: [] }, cityStatus: cities, cityStates: [], cities: cities.length, match: { capitals, capitalNeedSeconds: 120, greatWorks: [], greatWorkNeedSeconds: 240 }, faith: { missions: [], caughtFrom: -1, caughtSeq: 0, lostTo: -1, lostSeq: 0, wonOver: 0, wonAway: 0 }, expedition: { seq: 0 } }) as unknown as DigestMessage;

  it('a revolt is a danger event at the City Center', () => {
    const [ev] = digestEvents(digest([city(1, 'calm', 30)]), digest([city(1, 'revolt', 30)]));
    expect(ev).toMatchObject({ tone: 'danger', place: { x: 30.5, z: 20.5 } });
  });

  it('a lost city, a gained city and a fallen capital point where they were', () => {
    const lost = digestEvents(digest([city(1, 'calm', 30), city(2, 'calm', 60)]), digest([city(1, 'calm', 30)]));
    expect(lost).toMatchObject([{ tone: 'danger', place: { x: 60.5, z: 20.5 } }]);
    const gained = digestEvents(digest([city(1, 'calm', 30)]), digest([city(1, 'calm', 30), city(3, 'calm', 90)]));
    expect(gained).toMatchObject([{ tone: 'info', place: { x: 90.5, z: 20.5 } }]);
    const fallen = digestEvents(digest([city(1, 'calm', 30, { capital: true }), city(2, 'calm', 60)]), digest([city(2, 'calm', 60)], [{ holder: 1, founder: 0, seconds: 1, tileX: 30, tileY: 20 }]));
    expect(fallen.map((e) => e.place)).toEqual([{ x: 30.5, z: 20.5 }, { x: 30.5, z: 20.5 }]);
  });

  it('a captured capital is told to the side that took it, the one that lost it and the bystander', () => {
    const taken: CapturedCapital = { holder: 1, founder: 2, seconds: 1, tileX: -1, tileY: -1 };
    const told = (player: number, from: readonly CapturedCapital[], to: readonly CapturedCapital[]) => digestEvents(digest([], from, player), digest([], to, player));
    expect(told(0, [], [taken])).toMatchObject([{ tone: 'danger', place: null }]);
    expect(told(1, [], [taken])).toMatchObject([{ tone: 'info' }]);
    expect(told(2, [], [taken])).toMatchObject([{ tone: 'danger' }]);
    // Once, not every second; again when a third side takes it over; and at the end when it is free.
    expect(told(0, [taken], [{ ...taken, seconds: 2 }])).toEqual([]);
    expect(told(0, [taken], [{ ...taken, holder: 3, seconds: 1 }])).toMatchObject([{ tone: 'danger' }]);
    expect(told(0, [taken], [])).toMatchObject([{ tone: 'info' }]);
  });

  it('a city-state taken or freed again has its own line, not the one for cities won and lost (decision 0093)', () => {
    const state = (holder: number) => ({ side: 5, kind: 0, holder, found: true, handle: 3, tileX: 90, tileY: 20, war: false, tie: 'none' });
    const at = (holder: number, cities: CityStatus[]) => ({ ...digest(cities), cityStates: [state(holder)] }) as unknown as DigestMessage;
    const free = at(5, [city(1, 'calm', 30)]);
    const ours = at(0, [city(1, 'calm', 30), city(3, 'calm', 90)]);
    expect(digestEvents(free, ours)).toMatchObject([{ text: expect.stringContaining('You have taken Carthage'), place: { x: 90.5, z: 20.5 } }]);
    expect(digestEvents(ours, free)).toMatchObject([{ tone: 'danger', text: expect.stringContaining('Carthage') }]);
  });
  it('a City Center foundation is not a city: placing or losing one is no event', () => {
    // `cities` counts foundations too; cityStatus holds finished cities only.
    const one = digest([city(1, 'calm', 30)]);
    const withFoundation = { ...one, cities: 2 } as DigestMessage;
    expect(digestEvents(one, withFoundation)).toEqual([]);
    expect(digestEvents(withFoundation, one)).toEqual([]);
    // Once it is finished, it is gained.
    expect(digestEvents(withFoundation, digest([city(1, 'calm', 30), city(4, 'calm', 70)]))).toMatchObject([{ tone: 'info', place: { x: 70.5, z: 20.5 } }]);
  });

  it('a city lost to its own revolt is reported as independent, at the city', () => {
    const before = digest([city(1, 'revolt', 30, { loseSeconds: 1 }), city(2, 'calm', 60)]);
    const ev = digestEvents(before, digest([city(2, 'calm', 60)]));
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ tone: 'danger', place: { x: 30.5, z: 20.5 } });
  });
});

describe('siege watch (decision 0072)', () => {
  const RAM = unitKindIndex('ram');
  const SPEAR = unitKindIndex('spearman');
  const look = (w: SiegeWatch, ents: readonly Ent[], now: number) => w.update(snapshot(ents), ents.length, 0, atWar, now);
  const home: Ent = { handle: 1, owner: 0, x: 10, z: 10, building: true };

  it('raises the alarm when a hostile engine comes near an own building, before it strikes', () => {
    const w = new SiegeWatch();
    expect(look(w, [home, { handle: 2, owner: 1, x: 50, z: 10, kind: RAM }], 0)).toEqual([]);
    expect(look(w, [home, { handle: 2, owner: 1, x: 22, z: 10, kind: RAM }], 50)).toEqual([{ x: 22, z: 10 }]);
  });

  it('ignores soldiers, engines of sides at peace, and repeats within the cooldown', () => {
    const w = new SiegeWatch({ radius: 16, areaRadius: 24, cooldownMs: 1000 });
    expect(look(w, [home, { handle: 2, owner: 1, x: 14, z: 10, kind: SPEAR }], 0)).toEqual([]);
    expect(look(w, [home, { handle: 3, owner: 2, x: 14, z: 10, kind: RAM }], 0)).toEqual([]);
    expect(look(w, [home, { handle: 4, owner: 1, x: 14, z: 10, kind: RAM }], 0)).toHaveLength(1);
    expect(look(w, [home, { handle: 4, owner: 1, x: 15, z: 10, kind: RAM }], 500)).toEqual([]);
    expect(look(w, [home, { handle: 4, owner: 1, x: 15, z: 10, kind: RAM }], 1500)).toHaveLength(1);
  });
});

describe('missionary events (decision 0084)', () => {
  const faith = { missions: [], caughtFrom: -1, caughtSeq: 0, lostTo: -1, lostSeq: 0, wonOver: 0, wonAway: 0 };
  const rival = (intel: { soldiers: number; strength: number; age: number; secondsAgo: number } | null) => ({ player: 1, nation: 0, relation: 'war', age: 0, intel });
  const digest = (f: Partial<typeof faith>, intel: Parameters<typeof rival>[0] = null): DigestMessage =>
    ({ player: 0, sides: [rival(intel)], research: { active: [], status: [] }, cityStatus: [], cityStates: [], cities: 0, ageInfo: { age: 0 }, hungerSeconds: -1, expedition: { seq: 0 }, match: { capitals: [], capitalNeedSeconds: 120, greatWorks: [], greatWorkNeedSeconds: 240 }, hero: null, faith: { ...faith, ...f } }) as unknown as DigestMessage;

  it('a report brought back, a missionary caught either way, and soldiers won over or lost are events', () => {
    const report = { soldiers: 12, strength: 900, age: 1, secondsAgo: 0 };
    expect(digestEvents(digest({}), digest({}, report))).toEqual([expect.objectContaining({ tone: 'info' })]);
    expect(digestEvents(digest({}, { ...report, secondsAgo: 30 }), digest({}, { ...report, secondsAgo: 31 }))).toEqual([]);
    expect(digestEvents(digest({}, { ...report, secondsAgo: 30 }), digest({}, report))).toHaveLength(1);
    expect(digestEvents(digest({}), digest({ lostTo: 1, lostSeq: 1 }))).toEqual([expect.objectContaining({ tone: 'danger' })]);
    expect(digestEvents(digest({}), digest({ caughtFrom: 1, caughtSeq: 1 }))).toEqual([expect.objectContaining({ tone: 'info' })]);
    expect(digestEvents(digest({}), digest({ wonOver: 2 }))).toEqual([expect.objectContaining({ tone: 'info' })]);
    expect(digestEvents(digest({}), digest({ wonAway: 1 }))).toEqual([expect.objectContaining({ tone: 'danger' })]);
    expect(digestEvents(digest({}), digest({}))).toEqual([]);
  });
});

describe('expedition news (decision 0086)', () => {
  const digest = (expedition: { seq: number; goal: number; trip: number; lost: boolean }): DigestMessage =>
    ({ player: 0, sides: [{ player: 0, nation: 0, relation: 'self', age: 4, intel: null }], research: { active: [], status: [] }, cityStatus: [], cityStates: [], cities: 0, ageInfo: { age: 4 }, hungerSeconds: -1, match: { capitals: [], capitalNeedSeconds: 120, greatWorks: [], greatWorkNeedSeconds: 240 }, hero: null, faith: { missions: [], caughtFrom: -1, caughtSeq: 0, lostTo: -1, lostSeq: 0, wonOver: 0, wonAway: 0 }, expedition: { ...expedition, tileX: 17, tileY: 11 } }) as unknown as DigestMessage;
  const none = { seq: 0, goal: 0, trip: 0, lost: false };

  it('says what a party brought home, or that it is lost, at its Guild', () => {
    const place = { x: 17.5, z: 11.5 };
    expect(digestEvents(digest(none), digest(none))).toEqual([]);
    expect(digestEvents(digest(none), digest({ seq: 1, goal: 0, trip: 1, lost: false }))).toEqual([{ text: 'An expedition is home. It brings 180 Knowledge.', tone: 'info', place }]);
    expect(digestEvents(digest(none), digest({ seq: 1, goal: 1, trip: 0, lost: false }))).toEqual([{ text: 'An expedition is home. It brings 2 Line Infantry.', tone: 'info', place }]);
    expect(digestEvents(digest(none), digest({ seq: 1, goal: 0, trip: 1, lost: true }))).toEqual([{ text: 'An expedition has not come back.', tone: 'danger', place }]);
  });
});
