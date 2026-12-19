/** Short words about a match, shared by the panels and the result screen. */
import { NATIONS } from '@truce-or-war/content';
import type { SideInfo } from '@truce-or-war/protocol';
import { formatNumber, t } from './i18n/index.js';

const TICKS_PER_SECOND = 20;

/** Match time as minutes and seconds. */
export function clock(ticks: number): string {
  const s = Math.floor(ticks / TICKS_PER_SECOND);
  return t('hud.clockValue', { minutes: formatNumber(Math.floor(s / 60)), seconds: String(s % 60).padStart(2, '0') });
}

export function sideName(s: SideInfo): string {
  return t('hud.sideName', { side: formatNumber(s.player + 1), nation: t(NATIONS[s.nation]?.nameKey ?? 'nation.turkiye.name') });
}
