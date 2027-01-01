/**
 * What a nation is good at (decision 0083): its two powers and its special
 * unit, as a short card for the menu, the game menu and the other sides in
 * the diplomacy window. Everything comes from the content tables.
 */
import { AGES, HERO, NATIONS, UNIT_KINDS, newForms, specialUnitAt, unitForm, type NationPower, type NationPowerKind } from '@truce-or-war/content';
import type { ReactNode } from 'react';
import { formatNumber, formatPercent, t } from './i18n/index.js';
import { UnitIcon } from './icons.js';

const GLYPHS: Record<NationPowerKind, ReactNode> = {
  // Scales, a hull under sail, a key, a horseshoe, a torch, a boot.
  trade: <path d="M24 8v30M14 40h20M10 14h28M10 14l-6 14h12zM38 14l-6 14h12z" />,
  shipCost: <path d="M6 30h36l-6 10H12zM23 26V6M23 8c10 2 14 9 14 18H23zM18 12c-5 3-8 8-8 14h8z" />,
  assimilation: <path d="M16 24a8 8 0 1 1 0-.1zM24 24h20M38 24v8M31 24v6" />,
  cavalryTime: <path d="M12 40c-6-18-2-32 12-32s18 14 12 32h-7c5-14 3-24-5-24s-10 10-5 24z" />,
  loot: <path d="M20 26h8l-2 16h-4zM24 24c-8-4-7-11-1-18 0 5 8 7 7 13-.5 3-3 5-6 5z" />,
  attrition: <path d="M14 6h14v20l12 6c3 2 3 8 0 8H14zM14 34h26M14 14h8" />,
  // A mask, rings round a star, a hammer, a wall, a crowd, a scroll and brush, a shield, a fish, a border post, a snowflake.
  culture: <path d="M14 10h20v14a10 10 0 0 1-20 0zM19 18h2M27 18h2M19 27c3 3 7 3 10 0" />,
  heroAura: <path d="M24 17l2.2 4.4 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7zM24 6a18 18 0 1 1-.1 0" />,
  works: <path d="M10 38l16-16M22 14l8-8 10 10-8 8zM30 22l4 4" />,
  buildingHp: <path d="M8 40V14h32v26zM8 22h32M8 31h32M16 14v8M32 14v8M24 22v9M16 31v9M32 31v9" />,
  population: <path d="M16 18a4 4 0 1 1 0-.1M32 18a4 4 0 1 1 0-.1M24 14a5 5 0 1 1 0-.1M8 38c0-7 4-11 8-11M40 38c0-7-4-11-8-11M14 40c0-9 5-14 10-14s10 5 10 14" />,
  research: <path d="M10 8h20v32H10zM16 16h8M16 23h8M16 30h5M36 8l4 4-10 18-4-4z" />,
  warCalm: <path d="M24 6l14 6v10c0 10-6 16-14 20-8-4-14-10-14-20V12zM17 24l5 5 9-10" />,
  fishing: <path d="M6 24c8-10 22-10 30 0-8 10-22 10-30 0zM36 24l8-7v14zM14 22v.1" />,
  borders: <path d="M6 38h36M12 38V10l14 5-14 5M34 38V26M30 30h8" />,
  winter: <path d="M24 6v36M8 15l32 18M8 33l32-18M20 9l4 4 4-4M20 39l4-4 4 4" />,
};

/** A power as a sentence: "Ships cost 20% less." */
export function powerText(p: NationPower): string {
  return t(`power.${p.kind}.desc`, { percent: formatPercent(p.milli), tiles: formatNumber(Math.floor((HERO.auraTiles * (1000 + p.milli)) / 1000)), base: formatNumber(HERO.auraTiles) });
}

/** The nation's special unit in a line, or '' without one. */
export function specialText(nation: number): string {
  const sp = NATIONS[nation]?.special;
  if (!sp) return '';
  const common = UNIT_KINDS.find((k) => k.id === sp.replaces)!;
  return t('power.special', { name: t(sp.nameKey), unit: t(common.nameKey), age: t(`age.${sp.age}.name`) });
}

/** The line for a nation entering `age`, when its special unit arrives then, or ''. `key` also takes 'event.special', for when it has arrived. */
export function arrivalText(nation: number, age: number, key = 'power.arrives'): string {
  const sp = NATIONS[nation]?.special;
  if (!sp || AGES[age]?.id !== sp.age) return '';
  // The common unit by the name it had until now (decision 0086).
  const kind = UNIT_KINDS.findIndex((k) => k.id === sp.replaces);
  return t(key, { name: t(sp.nameKey), unit: t(unitForm(nation, age - 1, kind)!.nameKey) });
}

/** The soldiers that take a new form on entering `age` (decision 0086), as "Spearman → Shield Bearer · ...", or ''. The special unit's arrival has its own line. */
export function formsText(nation: number, age: number): string {
  const kinds = newForms(nation, age).filter((k) => k !== specialUnitAt(nation, age));
  if (kinds.length === 0) return '';
  return t('power.forms', { forms: kinds.map((k) => t('power.form', { from: t(unitForm(nation, age - 1, k)!.nameKey), to: t(unitForm(nation, age, k)!.nameKey) })).join(' · ') });
}

/** The card. Renders nothing for a nation without powers. `compact` shows names only, the sentences on hover. */
export function NationPowers({ nation, compact = false, testId = 'nation-powers' }: { nation: number; compact?: boolean; testId?: string }) {
  const n = NATIONS[nation];
  if (!n?.powers) return null;
  const row = (key: string, icon: ReactNode, name: string, text: string, cls = '') => (
    <li key={key} className={`tow-power${cls}`} title={compact ? text : undefined}>
      <span className="tow-power-tile">{icon}</span>
      <span className="tow-power-text">
        <span className="tow-power-name">{name}</span>
        {!compact && <span className="tow-power-desc">{text}</span>}
      </span>
    </li>
  );
  return (
    <ul className={compact ? 'tow-powers tow-powers-compact' : 'tow-powers'} data-testid={testId}>
      {n.powers.map((p, i) =>
        row(
          p.kind,
          <svg viewBox="0 0 48 48" className="tow-power-icon" aria-hidden="true" focusable="false">{GLYPHS[p.kind]}</svg>,
          t(`power.${p.kind}.name`),
          powerText(p),
          i === 0 ? ' tow-power-great' : '',
        ),
      )}
      {n.special && row('special', <UnitIcon id={n.special.id} className="tow-icon tow-power-unit" />, t(n.special.nameKey), specialText(nation))}
    </ul>
  );
}
