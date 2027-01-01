import { CITY_STATES } from './city-states.js';

/** Shared presentation palette (sRGB hex), read by render and ui. */
export const TEAM_COLORS: readonly number[] = [0xd64541, 0x3a7bd5, 0xe8b931, 0x7b4fbf, 0x4a4a4a];
/** Rebels and independent cities, whatever the number of players. */
export const REBEL_COLOR = 0x4a4a4a;

/** A colour for every side of a match, by side index: the players, the rebels, then its city-states (indexes into CITY_STATES; decision 0093). */
export function sideColors(playerCount: number, cityStates: readonly number[] = []): number[] {
  return [...TEAM_COLORS.slice(0, playerCount), REBEL_COLOR, ...cityStates.map((k) => CITY_STATES[k]?.color ?? REBEL_COLOR)];
}

/** Indexed by tile code: open, forest, hills, mountain, lake. */
export const TILE_COLORS: readonly number[] = [0x7aa65a, 0x4f7f3c, 0x9c8a63, 0x8f8a84, 0x4f86b8];
export const MINE_SITE_COLOR = 0xc9a640;
/** The sky and the distance haze (one colour, so far land fades into the sky). */
export const SKY_COLOR = 0xa9bcc4;
