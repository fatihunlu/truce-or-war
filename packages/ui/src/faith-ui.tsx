/**
 * Missionaries in the HUD (decision 0084): their orders while they are
 * selected, and what the side has learned about a rival. Everything shown
 * comes from the digest and the content tables; no rules live here.
 */
import { AGES, MISSIONARY, NATIONS } from '@truce-or-war/content';
import type { IntelInfo, SideInfo } from '@truce-or-war/protocol';
import { formatNumber, formatPercent, t } from './i18n/index.js';
import { hudActions, useGame } from './game-store.js';
import { ActionIcon } from './icons.js';
import { NationFlag } from './menu-icons.js';
import { sideName } from './match-text.js';

/** Words for a missionary order's answer code, with the temple level it needs. */
export function faithText(code: string, level: number): string {
  return t(code, { level: formatNumber(level) });
}

/** "2 min ago", "40 s ago": how old a report is. */
export function reportAge(seconds: number): string {
  return seconds >= 60 ? t('faith.minutesAgo', { n: formatNumber(Math.floor(seconds / 60)) }) : t('faith.secondsAgo', { n: formatNumber(seconds) });
}

/** One rival to send the selected missionaries to; greyed with the reason when they cannot go. */
function IntelTarget({ s }: { s: SideInfo }) {
  const ok = s.intelCode === 'ok';
  const name = sideName(s);
  return (
    <button
      type="button"
      className={ok ? 'tow-faith-target' : 'tow-faith-target tow-faith-target-off'}
      data-testid={`intel-${s.player}`}
      disabled={!ok}
      title={ok ? t('faith.intelOn', { side: name, odds: formatPercent(s.intelOdds) }) : faithText(s.intelCode, MISSIONARY.intelLevel)}
      onClick={() => hudActions.gatherIntel?.(s.player)}
    >
      <NationFlag id={NATIONS[s.nation]?.id ?? ''} className="tow-flag tow-faith-flag" />
      <span className="tow-faith-target-name">{name}</span>
      {ok && <span className="tow-faith-odds">{formatPercent(s.intelOdds)}</span>}
    </button>
  );
}

/** Orders for selected missionaries: a rival to gather intelligence on, and how to win a soldier over. */
export function MissionaryOrders() {
  const sides = useGame((s) => s.economy?.sides ?? null);
  const level = useGame((s) => s.economy?.clergy.level ?? 0);
  if (!sides) return null;
  const rivals = sides.filter((s) => s.relation !== 'self' && s.relation !== 'alliance');
  const canWin = level >= MISSIONARY.winOverLevel;
  return (
    <div className="tow-cmd-group tow-faith" data-testid="missionary-orders">
      <div className="tow-dock-label">
        <ActionIcon id="gatherIntel" className="tow-icon tow-action-icon tow-faith-icon" />
        {t('faith.gatherIntel')}
      </div>
      {level < MISSIONARY.intelLevel ? (
        <div className="tow-hint" data-testid="intel-locked">{faithText('faith.templeLevel', MISSIONARY.intelLevel)}</div>
      ) : (
        <div className="tow-faith-targets">{rivals.map((s) => <IntelTarget key={s.player} s={s} />)}</div>
      )}
      <div className={canWin ? 'tow-hint tow-faith-win' : 'tow-hint tow-faith-win tow-faith-win-off'} data-testid="win-over-hint">
        <ActionIcon id="winOver" className="tow-icon tow-action-icon tow-faith-icon" />
        {canWin ? t('faith.winOverHint') : faithText('faith.templeLevel', MISSIONARY.winOverLevel)}
      </div>
    </div>
  );
}

/** On a side's diplomacy card: the last report about it, and missionaries on the way there. */
export function IntelFacts({ player, intel }: { player: number; intel: IntelInfo | null }) {
  const missions = useGame((s) => s.economy?.faith.missions ?? null);
  const away = (missions ?? []).filter((m) => m.target === player);
  if (!intel && away.length === 0) return null;
  return (
    <div className="tow-dip-intel" data-testid={`intel-report-${player}`}>
      {intel && (
        <span className="tow-dip-intel-text">
          {t('faith.report', {
            soldiers: formatNumber(intel.soldiers),
            strength: formatNumber(intel.strength),
            age: t(AGES[intel.age]?.nameKey ?? ''),
            when: reportAge(intel.secondsAgo),
          })}
        </span>
      )}
      {away.length > 0 && (
        <span className="tow-dip-intel-away" data-testid={`intel-away-${player}`}>
          {t('faith.onTheWay', { count: away.length, value: formatNumber(away.length), seconds: formatNumber(Math.min(...away.map((m) => m.seconds))) })}
        </span>
      )}
    </div>
  );
}
