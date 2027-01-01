import { BUILDING_KINDS, RESOURCES, UNIT_KINDS, buildingNameKey, greatWork, resourceNameKey } from '@truce-or-war/content';
import type { DigestMessage } from '@truce-or-war/protocol';
import { formatNumber, t } from './i18n/index.js';
import { hudActions, useGame } from './game-store.js';
import { BuildBar } from './BuildBar.js';
import { useKeyLabel } from './keys-ui.js';
import { BuildingDock } from './BuildingDock.js';
import { ResourceIcon, UnitIcon } from './icons.js';
import { HoverTip } from './hover-tip.js';
import { HeroButton, ownForm, ownNation, ownTitleKey } from './hero-ui.js';

const CITIZEN = UNIT_KINDS.findIndex((k) => k.role === 'citizen');

/** Translation key for a sim result code such as 'place.blocked' or 'train.popCap'. */
function codeKey(code: string): string {
  return code === 'ok' ? 'place.ok' : code;
}

function ResourceBar({ e }: { e: DigestMessage }) {
  return (
    <div className="tow-panel tow-resources" data-testid="resource-bar">
      {RESOURCES.map((r, i) => {
        const atLimit = e.rates[i]! > 0 && e.rates[i]! >= e.commerce[i]!;
        const jobs = e.jobs[i];
        const name = t(resourceNameKey(r));
        // Starving: Food runs short, and the cities lose calm when the time is up.
        const hungry = r === 'food' && e.hungerSeconds >= 0;
        const hunger = hungry ? (e.hungerSeconds > 0 ? t('hud.hunger', { seconds: formatNumber(e.hungerSeconds) }) : t('hud.starving')) : '';
        const hints = [hunger, jobs && jobs.slots > 0 ? t(jobs.perCity ? 'hud.jobsHintCities' : 'hud.jobsHint', { resource: name }) : '', atLimit ? t('hud.atLimit', { limit: formatNumber(e.commerce[i]!) }) : ''].filter(Boolean);
        return (
          <HoverTip
            key={r}
            block
            prefer="below"
            className={`tow-resource tow-price-${r}${hungry ? ' tow-hungry' : ''}`}
            testId={hungry ? 'food-hunger' : `resource-${r}`}
            content={() => <ResourceTip index={i} hints={hints} />}
          >
            <span className="tow-resource-head">
              <ResourceIcon id={r} className="tow-icon tow-resource-icon" />
              <span className="tow-resource-name">{name}</span>
            </span>
            <span className="tow-resource-stock" data-testid={`stock-${r}`}>{formatNumber(e.stock[i]!)}</span>
            <span className={atLimit ? 'tow-resource-rate tow-at-limit' : 'tow-resource-rate'}>{t('hud.rate', { value: formatNumber(e.rates[i]!) })}</span>
            {jobs && jobs.slots > 0 ? (
              <span className={jobs.workers < jobs.slots ? 'tow-resource-jobs tow-jobs-open' : 'tow-resource-jobs'} data-testid={`jobs-${r}`}>
                {t('hud.jobs', { count: formatNumber(jobs.workers), max: formatNumber(jobs.slots) })}
              </span>
            ) : (
              <span className="tow-resource-jobs tow-jobs-none" />
            )}
          </HoverTip>
        );
      })}
      <div className="tow-resource tow-resource-plain">
        <span className="tow-resource-name">{t('hud.population')}</span>
        <span className="tow-resource-stock" data-testid="population">{t('hud.populationValue', { used: formatNumber(e.pop), cap: formatNumber(e.popCap) })}</span>
      </div>
      <div className="tow-resource tow-resource-plain">
        <span className="tow-resource-name">{t('hud.cities')}</span>
        <span className="tow-resource-stock">{t('hud.citiesValue', { count: formatNumber(e.cities), limit: formatNumber(e.cityLimit) })}</span>
      </div>
      <HeroButton e={e} />
      <IdleButton e={e} />
    </div>
  );
}

/** A resource explained on hover: stock, income against the commerce limit, workers, and any warning. Reads the live digest. */
function ResourceTip({ index, hints }: { index: number; hints: readonly string[] }) {
  const e = useGame((s) => s.economy);
  if (!e) return null;
  const id = RESOURCES[index]!;
  const jobs = e.jobs[index];
  const rate = e.rates[index]!;
  const limit = e.commerce[index]!;
  return (
    <div className={`tow-htip-res tow-price-${id}`}>
      <div className="tow-htip-head">
        <span className="tow-htip-medal">
          <ResourceIcon id={id} className="tow-icon" />
        </span>
        <span className="tow-htip-name">{t(resourceNameKey(id))}</span>
      </div>
      <dl className="tow-htip-rows">
        <dt>{t('costTip.stock')}</dt>
        <dd>{formatNumber(e.stock[index]!)}</dd>
        <dt>{t('resourceTip.income')}</dt>
        <dd className={rate > 0 && rate >= limit ? 'tow-at-limit' : undefined}>{t('hud.rate', { value: formatNumber(rate) })}</dd>
        <dt>{t('resourceTip.limit')}</dt>
        <dd>{t('hud.rate', { value: formatNumber(limit) })}</dd>
        {jobs && jobs.slots > 0 && (
          <>
            <dt>{t('resourceTip.workers')}</dt>
            <dd className={jobs.workers < jobs.slots ? 'tow-jobs-open' : undefined}>{t('resourceTip.workersValue', { count: formatNumber(jobs.workers), max: formatNumber(jobs.slots) })}</dd>
          </>
        )}
      </dl>
      {hints.length > 0 && (
        <ul className="tow-htip-notes">
          {hints.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Idle citizens, at the end of the resource bar: click for the next one (the camera follows), Shift-click for all. */
function IdleButton({ e }: { e: DigestMessage }) {
  const n = e.idle.length;
  const key = useKeyLabel('idleCitizen');
  return (
    <button
      type="button"
      className={n > 0 ? 'tow-idle tow-idle-some' : 'tow-idle'}
      data-testid="idle-citizens"
      disabled={n === 0}
      title={t('hud.idleHint', { key })}
      aria-label={t('hud.idleCitizens', { count: n, value: formatNumber(n) })}
      onClick={(ev) => hudActions.selectIdle?.(ev.shiftKey)}
    >
      <span className="tow-idle-icon">
        <UnitIcon id="citizen" className="tow-icon" />
        <span className="tow-idle-count">{formatNumber(n)}</span>
      </span>
      <span className="tow-resource-name">{t('hud.idle')}</span>
    </button>
  );
}

/** Everything in production on the side, grouped by unit kind: icon, units coming and the furthest progress. */
function ProductionStrip({ e }: { e: DigestMessage }) {
  if (e.production.length === 0) return null;
  const groups = new Map<number, { units: number; orders: number; buildings: Set<number>; progress: number }>();
  for (const p of e.production) {
    const g = groups.get(p.unit) ?? { units: 0, orders: 0, buildings: new Set<number>(), progress: 0 };
    g.units += p.batch;
    g.orders += 1;
    g.buildings.add(p.building);
    g.progress = Math.max(g.progress, p.progressMilli);
    groups.set(p.unit, g);
  }
  return (
    <div className="tow-panel tow-production" data-testid="production-strip" title={t('hud.productionHint')}>
      <span className="tow-production-label">{t('hud.production')}</span>
      {[...groups.entries()].sort((a, b) => a[0] - b[0]).map(([unit, g]) => {
        const u = UNIT_KINDS[unit]!;
        return (
          <span key={unit} className="tow-production-item" data-testid={`production-${u.id}`} title={t('hud.productionItem', { count: formatNumber(g.units), name: t(ownTitleKey(e, unit)), buildings: formatNumber(g.buildings.size) })}>
            <UnitIcon id={ownForm(e, unit)?.id ?? u.id} className="tow-icon tow-production-icon" />
            <span className="tow-production-count">{t('hud.productionCount', { count: formatNumber(g.units) })}</span>
            <span className="tow-production-bar">
              <span className="tow-production-fill" style={{ width: `${g.progress / 10}%` }} />
            </span>
          </span>
        );
      })}
    </div>
  );
}

function PlacementStatus() {
  const placing = useGame((s) => s.placing);
  const nation = useGame((s) => ownNation(s.economy));
  if (!placing) return null;
  const k = BUILDING_KINDS[placing.building]!;
  const name = placing.choice === undefined ? buildingNameKey(k, nation) : greatWork(nation, placing.choice).nameKey;
  return (
    <div className="tow-panel tow-placing" data-testid="placement-status">
      <div className="tow-panel-title">{t('hud.placing', { name: t(name) })}</div>
      <div className={placing.code === 'ok' ? 'tow-ok' : 'tow-short'} data-testid="placement-code">
        {t(codeKey(placing.code))}
      </div>
      <div className="tow-hint">{t(k.onePerSide ? 'hud.placingOneHint' : 'hud.placingHint')}</div>
    </div>
  );
}

export function EconomyHud() {
  const e = useGame((s) => s.economy);
  const citizensSelected = useGame((s) => s.selection.byKind.some(([k]) => k === CITIZEN));
  if (!e) return null;
  return (
    <>
      <ResourceBar e={e} />
      <ProductionStrip e={e} />
      {citizensSelected && <BuildBar e={e} />}
      {e.inspected && <BuildingDock b={e.inspected} e={e} />}
      <PlacementStatus />
    </>
  );
}
