/** Text for research and ages, shared by the match panel and the tech tree. */
import { RESOURCES, resourceNameKey, type TechEffect, nationPower } from '@truce-or-war/content';
import { formatNumber, formatPercent, t } from './i18n/index.js';

export function codeText(code: string): string {
  return code === 'ok' ? t('place.ok') : t(code);
}

export function effectText(e: TechEffect): string {
  switch (e.kind) {
    case 'popCap':
    case 'cityLimit':
    case 'borderRange':
    case 'farmsPerCity':
    case 'commerceAll':
    case 'stability':
      return t(`effect.${e.kind}`, { value: formatNumber(e.add) });
    case 'commerce':
      return t('effect.commerce', { resource: t(resourceNameKey(e.resource)), value: formatNumber(e.add) });
    case 'gatherRate':
      return t('effect.gatherRate', { resource: t(resourceNameKey(e.resource)), percent: formatPercent(e.addMilli) });
    case 'unitStat':
      return t('effect.unitStat', { units: t(`unitClass.${e.unitClass}`), stat: t(`stat.${e.stat}`), percent: formatPercent(e.addMilli) });
    case 'buildingHp':
      return t('effect.buildingHp', { percent: formatPercent(e.addMilli) });
  }
}

/** A tech's price for a nation: a nation of scholars pays less (decision 0083), as the simulation charges it. */
export function techCost(cost: Partial<Record<string, number>>, nation: number): number[] {
  const off = nationPower(nation, 'research');
  return costOf(cost).map((v) => Math.floor((v * (1000 - off)) / 1000));
}

/** A content cost as one amount per resource, in RESOURCES order. */
export function costOf(cost: Partial<Record<string, number>>): number[] {
  return RESOURCES.map((r) => cost[r] ?? 0);
}
