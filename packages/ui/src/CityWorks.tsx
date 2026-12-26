/**
 * The City Center's additions (decision 0073): one card per city work with
 * what it gives this city, its price, its progress or its place in the queue. Before the age that
 * opens them the cards are shown locked, so a player can plan ahead. Values
 * come from the digest, which reads them from content.
 */
import { AGES, CITY_WORKS, resourceNameKey } from '@truce-or-war/content';
import type { BuildingInfo, CityWorkInfo, DigestMessage } from '@truce-or-war/protocol';
import { formatNumber, formatPercent, t } from './i18n/index.js';
import { hudActions } from './game-store.js';
import { ActionIcon, WorkIcon } from './icons.js';
import { TilePrice, TipCost, TipFrame, TipHead, useDockTip, type TipAt } from './dock-tip.js';

const TICKS_PER_SECOND = 20;

/** A gain in the player's words: "+10% Food". */
function gainText(work: number, outputMilli: number): string {
  return t('cityWork.gain', { percent: formatPercent(outputMilli), resource: t(resourceNameKey(CITY_WORKS[work]!.resource)) });
}

/** `place` is where it stands in the city's queue, 1 for the next one, 0 when it does not. */
function WorkCard({ w, busy, place, progressMilli, e, onShow, onHide }: { w: CityWorkInfo; busy: boolean; place: number; progressMilli: number; e: DigestMessage; onShow: (el: HTMLElement) => void; onHide: () => void }) {
  const k = CITY_WORKS[w.work]!;
  const n = w.next;
  const ok = n?.code === 'ok';
  const state = busy ? 'is-working' : place > 0 ? 'is-queued' : !n ? 'is-done' : ok ? 'is-ready' : n.code === 'upgrade.age' ? 'is-locked' : 'is-off';
  return (
    <button
      type="button"
      className={`tow-work ${state}${w.level > 0 ? ' has-level' : ''}`}
      data-testid={`city-work-${k.id}`}
      data-state={state}
      aria-disabled={!ok && !busy && place === 0}
      aria-label={t('cityWork.label', { name: t(k.nameKey), level: formatNumber(w.level), levels: formatNumber(w.levels) })}
      onClick={() => {
        if (busy || place > 0) hudActions.cancelCityWork?.(w.work);
        else if (ok) hudActions.upgradeCityWork?.(w.work);
      }}
      onMouseEnter={(ev) => onShow(ev.currentTarget)}
      onFocus={(ev) => onShow(ev.currentTarget)}
      onBlur={onHide}
    >
      {busy && <span className="tow-work-fill" style={{ width: `${progressMilli / 10}%` }} />}
      <WorkIcon id={k.id} className="tow-icon tow-work-icon" />
      <span className="tow-work-text">
        <span className="tow-work-name">
          {t(k.nameKey)}
          {w.levels > 1 && w.level > 0 && <span className="tow-work-level">{formatNumber(w.level)}</span>}
        </span>
        <span className="tow-work-gain">{gainText(w.work, w.level > 0 ? w.outputMilli : (n?.outputMilli ?? 0))}</span>
      </span>
      <span className="tow-work-side">
        {busy ? (
          <span className="tow-work-percent">{formatPercent(progressMilli)}</span>
        ) : place > 0 ? (
          <span className="tow-work-place" title={t('cityWork.queued', { place: formatNumber(place) })}>{formatNumber(place)}</span>
        ) : !n ? (
          <ActionIcon id="accept" className="tow-icon tow-action-icon tow-work-mark" />
        ) : n.code === 'upgrade.age' ? (
          <ActionIcon id="lock" className="tow-icon tow-action-icon tow-work-mark" />
        ) : (
          <TilePrice price={n.price} stock={e.stock} compact />
        )}
      </span>
    </button>
  );
}

function WorkTip({ w, busy, place, waits, progressMilli, stock, at }: { w: CityWorkInfo; busy: boolean; place: number; waits: boolean; progressMilli: number; stock: readonly number[]; at: TipAt }) {
  const k = CITY_WORKS[w.work]!;
  const n = w.next;
  const gains = (outputMilli: number, commerce: number): string[] => [
    t('cityWork.gainCity', { percent: formatPercent(outputMilli), resource: t(resourceNameKey(k.resource)) }),
    ...(commerce > 0 ? [t('cityWork.gainLimit', { value: formatNumber(commerce), resource: t(resourceNameKey(k.resource)) })] : []),
  ];
  return (
    <TipFrame at={at} testId="city-work-tooltip">
      <TipHead
        icon={<WorkIcon id={k.id} className="tow-icon tow-tip-icon" />}
        name={t(k.nameKey)}
        kicker={w.levels > 1 ? t('upgrade.levelOf', { level: formatNumber(w.level), levels: formatNumber(w.levels) }) : t('cityWork.kicker')}
      />
      <div className="tow-tip-desc">{t(k.descKey)}</div>
      {w.level > 0 && (
        <>
          <div className="tow-upgrade-label">{t('cityWork.now')}</div>
          <ul className="tow-upgrade-gains">{gains(w.outputMilli, w.commerce).map((s) => <li key={s}>{s}</li>)}</ul>
        </>
      )}
      {n ? (
        <>
          <div className="tow-upgrade-label">{w.level > 0 ? t('upgrade.gains', { level: formatNumber(n.level) }) : t('cityWork.gives')}</div>
          <ul className="tow-upgrade-gains">{gains(n.outputMilli, n.commerce).map((s) => <li key={s}>{s}</li>)}</ul>
          <TipCost price={n.price} stock={stock} />
          <div className="tow-hint">
            {t('upgrade.time', { seconds: formatNumber(n.ticks / TICKS_PER_SECOND) })}
            {n.code === 'upgrade.age' && ` · ${t('upgrade.needAge', { age: t(AGES[n.age]?.nameKey ?? 'cityWork.laterAge') })}`}
          </div>
          <div className={busy || place > 0 || n.code === 'ok' ? 'tow-tip-foot tow-ok' : 'tow-tip-foot tow-short'}>
            {busy ? t('cityWork.building', { percent: formatPercent(progressMilli) }) : place > 0 ? t('cityWork.queued', { place: formatNumber(place) }) : n.code === 'ok' ? t(waits ? 'cityWork.clickQueue' : 'cityWork.click') : t(n.code)}
          </div>
        </>
      ) : (
        <div className="tow-tip-foot tow-ok">{t(AGES.length > 0 && w.levels > 1 ? 'upgrade.top' : 'cityWork.built')}</div>
      )}
    </TipFrame>
  );
}

/** The column of cards in the City Center's dock. */
export function CityWorks({ b, e }: { b: BuildingInfo; e: DigestMessage }) {
  const info = b.works!;
  const dock = useDockTip<number>();
  const shown = dock.tip ? info.works.find((w) => w.work === dock.tip!.key) : undefined;
  const built = info.works.filter((w) => w.level > 0).length;
  // While nothing can be built yet, say when the first level opens.
  const opens = Math.min(...info.works.map((w) => w.next?.age ?? 0));
  const locked = built === 0 && opens > e.ageInfo.age;
  return (
    <div className="tow-dock-col tow-dock-works" ref={dock.host} onMouseLeave={dock.hide} data-testid="city-works">
      <div className="tow-dock-label tow-works-head">
        <span>{t('cityWork.title')}</span>
        <span className="tow-works-note">
          {locked ? t('cityWork.opens', { age: t(AGES[opens]?.nameKey ?? 'cityWork.laterAge') }) : t('cityWork.count', { count: formatNumber(built), total: formatNumber(info.works.length) })}
        </span>
      </div>
      <div className="tow-works">
        {info.works.map((w) => (
          <WorkCard key={w.work} w={w} busy={info.now === w.work} place={info.queue.indexOf(w.work) + 1} progressMilli={info.progressMilli} e={e} onShow={(el) => dock.show(w.work, el)} onHide={dock.hide} />
        ))}
      </div>
      {dock.tip && shown && <WorkTip w={shown} busy={info.now === shown.work} place={info.queue.indexOf(shown.work) + 1} waits={info.now >= 0} progressMilli={info.progressMilli} stock={e.stock} at={dock.tip} />}
    </div>
  );
}
