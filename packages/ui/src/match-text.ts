/** Short words about a match, shared by the panels and the result screen. */
import { NATIONS } from '@truce-or-war/content';
import type { DigestMessage, SideInfo } from '@truce-or-war/protocol';
import { formatNumber, t } from './i18n/index.js';

const TICKS_PER_SECOND = 20;

/** Match time as minutes and seconds. */
export function clock(ticks: number): string {
  const s = Math.floor(ticks / TICKS_PER_SECOND);
  return t('hud.clockValue', { minutes: formatNumber(Math.floor(s / 60)), seconds: String(s % 60).padStart(2, '0') });
}

/** The side is the player's own or a teammate's: what it wins, the player wins too (decision 0092). */
export function isOurs(e: Pick<DigestMessage, 'sides' | 'player'>, player: number): boolean {
  return player === e.player || e.sides.some((s) => s.player === player && s.teammate);
}

/** A side by its number, for lines that name one that may not be in the match list. */
export function sideTitle(e: Pick<DigestMessage, 'sides'>, player: number): string {
  const s = e.sides.find((x) => x.player === player);
  return s ? sideName(s) : t('hud.sideName', { side: formatNumber(player + 1), nation: '' });
}

export function sideName(s: SideInfo): string {
  return t('hud.sideName', { side: formatNumber(s.player + 1), nation: t(NATIONS[s.nation]?.nameKey ?? 'nation.turkiye.name') });
}
