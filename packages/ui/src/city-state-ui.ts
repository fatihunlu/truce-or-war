/**
 * City-states in words (decision 0093): how one stands to the player, what
 * its power comes to, how many a match will have, and what happened to them
 * between two digests. No markup here; see CityStates.tsx.
 */
import { CITY_STATE, CITY_STATES, MAP_TYPES, cityStatesPerPlayer, friendShare, mapType, type CityStatePower } from '@truce-or-war/content';
import { TICK_RATE, type CityStateInfo, type DigestMessage } from '@truce-or-war/protocol';
import type { FeedItem } from './alerts.js';
import { RANDOM_MAP } from './game-store.js';
import { formatNumber, formatPercent, t } from './i18n/index.js';
import { sideTitle } from './match-text.js';

export type StateStatus = 'unknown' | 'free' | 'friend' | 'war' | 'yours' | 'held';

/** How a city-state stands to the player: the word on its seal. */
export function stateStatus(s: CityStateInfo, player: number): StateStatus {
  if (s.holder === player) return 'yours';
  if (!s.found) return 'unknown';
  if (s.holder !== s.side) return 'held';
  if (s.war) return 'war';
  return s.tie === 'friend' ? 'friend' : 'free';
}

export function cityStateName(kind: number): string {
  return t(CITY_STATES[kind]?.nameKey ?? '');
}

/** The city-state a side is, by its side index; undefined for a player or rebels. */
export function cityStateOfSide(e: Pick<DigestMessage, 'cityStates'> | null | undefined, side: number): CityStateInfo | undefined {
  return e?.cityStates.find((s) => s.side === side);
}

/** An amount of a power as its line of text shows it: hired soldiers in seconds between two, shares as percentages. */
export function powerAmount(power: CityStatePower, amount: number): string {
  switch (power.kind) {
    case 'mercenaries':
      return formatNumber(Math.round((power.amount * power.amount) / Math.max(1, amount) / TICK_RATE));
    case 'arsenal':
    case 'quarantine':
    case 'walls':
      return formatPercent(amount, 1);
    default:
      return formatNumber(amount);
  }
}

/** What a city-state gives the side that holds it, or its friend. */
export function powerText(kind: number, tie: 'holder' | 'friend'): string {
  const c = CITY_STATES[kind];
  if (!c) return '';
  return t(c.powerKey, { amount: powerAmount(c.power, tie === 'holder' ? c.power.amount : friendShare(c.power.amount)) });
}

export interface CityStatePlan {
  /** The most per player: what the land has room for, or any land's most when it is still to be drawn. */
  readonly max: number;
  /** Per player and in all, as chosen and within the land's room. */
  readonly each: number;
  readonly total: number;
  /** The land is drawn when the match starts, so the match may get fewer. */
  readonly upTo: boolean;
  /** Where they stand, as a translation key; null with none. */
  readonly where: string | null;
}

/** What a choice on the menu comes to on this land with so many players. */
export function cityStatePlan(map: string, players: number, wanted: number): CityStatePlan {
  const upTo = map === RANDOM_MAP;
  const max = upTo ? Math.max(...MAP_TYPES.map((m) => m.cityStates.max)) : mapType(map).cityStates.max;
  const each = upTo ? Math.min(max, wanted) : cityStatesPerPlayer(map, wanted);
  const second = upTo ? 'near' : mapType(map).cityStates.second;
  return { max, each, total: each * players, upTo, where: each === 0 ? null : `cityStates.where.${each === 1 ? 'near' : second}` };
}

/** What happened to the city-states since the last digest, for the event feed: only of those the player has found. */
export function cityStateEvents(p: DigestMessage, e: DigestMessage): FeedItem[] {
  const out: FeedItem[] = [];
  for (const s of e.cityStates) {
    const before = cityStateOfSide(p, s.side);
    if (!before || !s.found) continue;
    const say = (key: string, tone: FeedItem['tone'], params: Record<string, string> = {}): void =>
      void out.push({ text: t(`event.state.${key}`, { city: cityStateName(s.kind), ...params }), tone, place: { x: s.tileX + 0.5, z: s.tileY + 0.5 } });
    const free = s.holder === s.side;
    if (s.holder !== before.holder) {
      if (free) say('freed', before.holder === e.player ? 'danger' : 'info');
      else if (s.holder === e.player) say('takenMine', 'info');
      else say('taken', before.holder === e.player || before.tie === 'friend' ? 'danger' : 'info', { side: sideTitle(e, s.holder) });
      continue;
    }
    if (!free) continue;
    if (s.war && !before.war) say('war', 'danger');
    else if (!s.war && before.war) say('peace', 'info');
    else if (s.tie === 'friend' && before.tie !== 'friend') say('friend', 'info');
    else if (s.tie !== 'friend' && before.tie === 'friend') say('friendOver', 'info');
    // A friend hears the call for help; a side that only knows the city does not.
    if (s.tie === 'friend' && s.besieged && !before.besieged) say('besieged', 'danger');
  }
  return out;
}

/** City Centers of city-states that changed hands since the last digest: their own lines tell of it, so the general ones for cities won and lost stay out. */
export function changedStateCities(p: DigestMessage, e: DigestMessage): ReadonlySet<number> {
  return new Set(e.cityStates.filter((s) => s.found && cityStateOfSide(p, s.side)?.holder !== s.holder).map((s) => s.handle));
}

/** The gauge's mark for "friend from here on", 0..100 per cent. */
export const FRIEND_MARK = (CITY_STATE.friendAt + 100) / 2;
