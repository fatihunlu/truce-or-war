/** The score's parts, each with its emblem and how its points are earned (content VICTORY.score). */
import type { ReactNode } from 'react';
import { VICTORY } from '@truce-or-war/content';
import { formatNumber, t } from './i18n/index.js';
import { ResourceIcon, UnitIcon } from './icons.js';
import { MenuGlyph } from './menu-icons.js';

export type ScorePart = 'economy' | 'culture' | 'territory' | 'military';

export const SCORE_PARTS: readonly { readonly part: ScorePart; readonly icon: () => ReactNode; readonly hint: () => string }[] = [
  { part: 'economy', icon: () => <ResourceIcon id="wealth" className="tow-icon tow-score-icon" />, hint: () => t('score.economyHint', { per: formatNumber(VICTORY.score.gatheredPerPoint) }) },
  { part: 'culture', icon: () => <ResourceIcon id="culture" className="tow-icon tow-score-icon" />, hint: () => t('score.cultureHint', { per: formatNumber(VICTORY.score.culturePerPoint) }) },
  { part: 'territory', icon: () => <MenuGlyph id="map" className="tow-icon tow-score-icon" />, hint: () => t('score.territoryHint', { per: formatNumber(VICTORY.score.tilesPerPoint) }) },
  { part: 'military', icon: () => <UnitIcon id="swordsman" className="tow-icon tow-score-icon" />, hint: () => t('score.militaryHint', { per: formatNumber(VICTORY.score.killValuePerPoint) }) },
];
