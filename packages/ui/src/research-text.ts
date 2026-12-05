/** Text for research and ages, shared by the match panel and the tech tree. */
import { RESOURCES, resourceNameKey, type TechEffect } from '@truce-or-war/content';
import { formatNumber, t } from './i18n/index.js';

export function percent(milli: number): string {
  return new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 0 }).format(milli / 1000);
}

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
      return t('effect.gatherRate', { resource: t(resourceNameKey(e.resource)), percent: percent(e.addMilli) });
    case 'unitStat':
      return t('effect.unitStat', { units: t(`unitClass.${e.unitClass}`), stat: t(`stat.${e.stat}`), percent: percent(e.addMilli) });
    case 'buildingHp':
      return t('effect.buildingHp', { percent: percent(e.addMilli) });
  }
}

/** A content cost as one amount per resource, in RESOURCES order. */
export function costOf(cost: Partial<Record<string, number>>): number[] {
  return RESOURCES.map((r) => cost[r] ?? 0);
}
