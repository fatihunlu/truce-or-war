/**
 * Match formats the player can choose. Maps have start layouts and sizes for
 * two to four sides (decision 0068), so a format has at most four. Teams are
 * fixed alliances for the whole match.
 */

export interface MatchFormat {
  readonly id: string;
  readonly nameKey: string;
  readonly descKey: string;
  /** Sides on the map, the human first. */
  readonly players: number;
  /** Team id per side; missing = every side for itself. */
  readonly teams?: readonly number[];
}

export const MATCH_FORMATS: readonly MatchFormat[] = [
  { id: 'duel', nameKey: 'format.duel.name', descKey: 'format.duel.desc', players: 2 },
  { id: 'ffa3', nameKey: 'format.ffa3.name', descKey: 'format.ffa3.desc', players: 3 },
  { id: 'ffa4', nameKey: 'format.ffa4.name', descKey: 'format.ffa4.desc', players: 4 },
  { id: 'teams2v2', nameKey: 'format.teams2v2.name', descKey: 'format.teams2v2.desc', players: 4, teams: [0, 0, 1, 1] },
];

export const DEFAULT_FORMAT = 'ffa4';

export function matchFormat(id: string | null | undefined): MatchFormat {
  return MATCH_FORMATS.find((f) => f.id === id) ?? MATCH_FORMATS.find((f) => f.id === DEFAULT_FORMAT)!;
}
