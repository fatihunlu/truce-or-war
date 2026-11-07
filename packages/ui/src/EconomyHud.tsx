import { BUILDING_KINDS, RESOURCES, UNIT_KINDS, resourceNameKey } from '@truce-or-war/content';
import type { BuildingInfo, DigestMessage } from '@truce-or-war/protocol';
import { formatNumber, t } from './i18n/index.js';
import { gameStore, hudActions, useGame } from './game-store.js';

const CITIZEN = UNIT_KINDS.findIndex((k) => k.role === 'citizen');

/** Translation key for a sim result code such as 'place.blocked' or 'train.popCap'. */
function codeKey(code: string): string {
  return code === 'ok' ? 'place.ok' : code;
}

function affordable(stock: readonly number[], price: readonly number[]): boolean {
  return price.every((p, i) => (stock[i] ?? 0) >= p);
}

function Price({ price, stock }: { price: readonly number[]; stock: readonly number[] }) {
  return (
    <span className="tow-price">
      {price.map((p, i) =>
        p > 0 ? (
          <span key={RESOURCES[i]} className={(stock[i] ?? 0) >= p ? '' : 'tow-short'}>
            {t(resourceNameKey(RESOURCES[i]!))} {formatNumber(p)}
          </span>
        ) : null,
      )}
    </span>
  );
}

function ResourceBar({ e }: { e: DigestMessage }) {
  return (
    <div className="tow-panel tow-resources" data-testid="resource-bar">
      {RESOURCES.map((r, i) => {
        const atLimit = e.rates[i]! > 0 && e.rates[i]! >= e.commerce[i]!;
        return (
          <div key={r} className="tow-resource" title={atLimit ? t('hud.atLimit', { limit: formatNumber(e.commerce[i]!) }) : undefined}>
            <span className="tow-resource-name">{t(resourceNameKey(r))}</span>
            <span className="tow-resource-stock" data-testid={`stock-${r}`}>{formatNumber(e.stock[i]!)}</span>
            <span className={atLimit ? 'tow-resource-rate tow-at-limit' : 'tow-resource-rate'}>{t('hud.rate', { value: formatNumber(e.rates[i]!) })}</span>
          </div>
        );
      })}
      <div className="tow-resource">
        <span className="tow-resource-name">{t('hud.population')}</span>
        <span className="tow-resource-stock" data-testid="population">{t('hud.populationValue', { used: formatNumber(e.pop), cap: formatNumber(e.popCap) })}</span>
      </div>
      <div className="tow-resource">
        <span className="tow-resource-name">{t('hud.cities')}</span>
        <span className="tow-resource-stock">{t('hud.citiesValue', { count: formatNumber(e.cities), limit: formatNumber(e.cityLimit) })}</span>
      </div>
    </div>
  );
}

function IdlePanel({ e }: { e: DigestMessage }) {
  const n = e.idle.length;
  return (
    <div className="tow-panel tow-idle">
      <button
        type="button"
        data-testid="idle-citizens"
        disabled={n === 0}
        title={t('hud.idleHint')}
        onClick={(ev) => hudActions.selectIdle?.(ev.shiftKey)}
      >
        {t('hud.idleCitizens', { count: n, value: formatNumber(n) })}
      </button>
      <label className="tow-toggle">
        <input type="checkbox" checked={e.smartCitizens} onChange={(ev) => hudActions.setSmartCitizens?.(ev.target.checked)} />
        {t('hud.smartCitizens')}
      </label>
    </div>
  );
}

function BuildMenu({ e }: { e: DigestMessage }) {
  return (
    <div className="tow-panel tow-build" data-testid="build-menu">
      <div className="tow-panel-title">{t('hud.build')}</div>
      {e.build.map((b) => {
        const k = BUILDING_KINDS[b.building]!;
        return (
          <button
            key={k.id}
            type="button"
            className="tow-build-option"
            data-testid={`build-${k.id}`}
            disabled={!affordable(e.stock, b.price)}
            onClick={() => hudActions.startPlacing?.(b.building)}
          >
            <span className="tow-build-name">{t(k.nameKey)}</span>
            <Price price={b.price} stock={e.stock} />
          </button>
        );
      })}
    </div>
  );
}

function BuildingPanel({ b, e }: { b: BuildingInfo; e: DigestMessage }) {
  const k = BUILDING_KINDS[b.kind]!;
  const own = b.owner === e.player;
  return (
    <div className="tow-panel tow-building" data-testid="building-panel">
      <div className="tow-panel-title">
        {t(k.nameKey)}
        {b.capital && <span className="tow-tag">{t('hud.capital')}</span>}
        {!own && <span className="tow-tag">{t('hud.enemy')}</span>}
      </div>
      <div className="tow-row">
        <span>{t('hud.hp')}</span>
        <span>{t('hud.hpValue', { hp: formatNumber(b.hp), max: formatNumber(b.maxHp) })}</span>
      </div>
      {b.assimilateSeconds > 0 && <div className="tow-row tow-short">{t('hud.assimilating', { seconds: formatNumber(b.assimilateSeconds) })}</div>}
      {b.complete && b.hp === 0 && <div className="tow-row tow-short">{t('hud.fallen')}</div>}
      {!b.complete && (
        <div className="tow-row" data-testid="construction">
          {t('hud.construction', { percent: new Intl.NumberFormat(undefined, { style: 'percent' }).format(b.progressMilli / 1000) })}
        </div>
      )}
      {b.maxWorkers > 0 && (
        <div className="tow-row">
          <span>{t('hud.workers')}</span>
          <span data-testid="workers">{t('hud.workersValue', { count: formatNumber(b.workers), max: formatNumber(b.maxWorkers) })}</span>
        </div>
      )}
      {b.cityBuildings.length > 0 && (
        <>
          <div className="tow-subtitle">{t('hud.cityBuildings')}</div>
          {b.cityBuildings.map(([kind, n]) => (
            <div key={kind} className="tow-row">
              <span>{t(BUILDING_KINDS[kind]!.nameKey)}</span>
              <span>{formatNumber(n)}</span>
            </div>
          ))}
        </>
      )}
      {own && b.complete && b.trains.length > 0 && (
        <>
          <div className="tow-subtitle">{t('hud.train')}</div>
          {b.trains.map((o) => (
            <button
              key={o.unit}
              type="button"
              className="tow-build-option"
              data-testid={`train-${UNIT_KINDS[o.unit]!.id}`}
              disabled={o.code !== 'ok'}
              title={t(codeKey(o.code))}
              onClick={() => hudActions.train?.(o.unit)}
            >
              <span className="tow-build-name">
                {t(UNIT_KINDS[o.unit]!.nameKey)}
                {o.batch > 1 && <span className="tow-tag">{t('hud.batch', { count: formatNumber(o.batch) })}</span>}
              </span>
              <Price price={o.price} stock={e.stock} />
            </button>
          ))}
        </>
      )}
      {own && k.id === 'library' && b.complete && (
        <button type="button" onClick={() => gameStore.setState({ modal: 'tech' })}>
          {t('hud.techTree')}
        </button>
      )}
      {own && !(k.category === 'city' && b.complete) && (
        <button type="button" className="tow-danger" data-testid="demolish" title={b.complete ? t('hud.demolishHint') : t('hud.cancelBuildHint')} onClick={() => hudActions.demolish?.(b.handle)}>
          {b.complete ? t('hud.demolish') : t('hud.cancelBuild')}
        </button>
      )}
      {b.queue.length > 0 && (
        <>
          <div className="tow-subtitle" title={t('hud.queueHint')}>{t('hud.queue')}</div>
          <div className="tow-queue" data-testid="queue">
            {b.queue.map((u, i) => (
              <button key={i} type="button" className="tow-queue-entry" title={t('hud.queueHint')} onClick={() => hudActions.cancelTrain?.(i)}>
                {t(UNIT_KINDS[u]!.nameKey)}
                {i === 0 && <span className="tow-progress" style={{ width: `${b.queueMilli / 10}%` }} />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function PlacementStatus() {
  const placing = useGame((s) => s.placing);
  if (!placing) return null;
  const k = BUILDING_KINDS[placing.building]!;
  return (
    <div className="tow-panel tow-placing" data-testid="placement-status">
      <div className="tow-panel-title">{t('hud.placing', { name: t(k.nameKey) })}</div>
      <div className={placing.code === 'ok' ? 'tow-ok' : 'tow-short'} data-testid="placement-code">
        {t(codeKey(placing.code))}
      </div>
      <div className="tow-hint">{t('hud.placingHint')}</div>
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
      <IdlePanel e={e} />
      {citizensSelected && <BuildMenu e={e} />}
      {e.inspected && <BuildingPanel b={e.inspected} e={e} />}
      <PlacementStatus />
    </>
  );
}
