/**
 * The build bar: a dock along the bottom of the screen with one tab per building category,
 * icon tiles for the buildings in the open tab, and a detail tooltip on hover or focus.
 */
import { AGES, BUILDING_KINDS, buildingNameKey } from '@truce-or-war/content';
import type { BuildOption, DigestMessage } from '@truce-or-war/protocol';
import { formatNumber, t } from './i18n/index.js';
import { gameStore, hudActions, useGame } from './game-store.js';
import { ActionIcon, BuildingIcon } from './icons.js';
import { ownNation } from './hero-ui.js';
import { BUILD_CATEGORIES, buildingFacts, descriptionKey, kindsInCategory } from './build-facts.js';
import { TilePrice, TipCost, TipFacts, TipFrame, TipHead, affordable, useDockTip, type TipAt } from './dock-tip.js';

/** A building that opens in a later age shows, greyed and locked, until then (decision 0072). */
export function isLocked(option: BuildOption): boolean {
  return option.code === 'place.age';
}

/** A building of the capital alone that cannot be built now: no capital, or one stands already (decision 0076). */
export function closedKey(option: BuildOption): string | null {
  if (option.code === 'place.notCapital') return 'place.notCapital';
  return option.code === 'place.perCityLimit' ? 'build.standing' : null;
}

function ageName(option: BuildOption): string {
  return t(AGES[option.age]?.nameKey ?? '');
}

function BuildTip({ option, stock, at, nation }: { option: BuildOption; stock: readonly number[]; at: TipAt; nation: number }) {
  const k = BUILDING_KINDS[option.building]!;
  const locked = isLocked(option);
  const closed = closedKey(option);
  const ok = !locked && closed === null && affordable(stock, option.price);
  return (
    <TipFrame at={at} testId="build-tooltip">
      <TipHead icon={<BuildingIcon id={k.id} className="tow-icon tow-tip-icon" />} name={t(buildingNameKey(k, nation))} kicker={t(`build.category.${k.category}`)} />
      <div className="tow-tip-desc">{t(descriptionKey(k))}</div>
      <TipCost price={option.price} stock={stock} />
      <TipFacts facts={buildingFacts(k)} />
      <div className={ok ? 'tow-tip-foot tow-ok' : 'tow-tip-foot tow-short'} data-testid={locked ? 'build-locked' : undefined}>
        {locked ? t('build.needsAge', { age: ageName(option) }) : t(closed ?? (ok ? 'build.clickToPlace' : 'build.cannotAfford'))}
      </div>
    </TipFrame>
  );
}

export function BuildBar({ e }: { e: DigestMessage }) {
  const dock = useDockTip<number>();
  const tab = useGame((s) => s.buildTab);
  const options = new Map(e.build.map((b) => [b.building, b]));
  const nation = ownNation(e);
  const tabs = BUILD_CATEGORIES.map((cat) => ({ cat, kinds: kindsInCategory(cat).filter((i) => options.has(i)) })).filter((x) => x.kinds.length > 0);
  const open = tabs.find((x) => x.cat === tab) ?? tabs[0];

  return (
    <div className="tow-panel tow-dock tow-buildbar" data-testid="build-menu" ref={dock.host} onMouseLeave={dock.hide}>
      <div className="tow-buildtabs" role="tablist">
        {tabs.map(({ cat, kinds }) => {
          const ready = kinds.filter((i) => !isLocked(options.get(i)!) && closedKey(options.get(i)!) === null && affordable(e.stock, options.get(i)!.price)).length;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={open?.cat === cat}
              className={open?.cat === cat ? 'tow-buildtab tow-buildtab-on' : 'tow-buildtab'}
              data-testid={`build-tab-${cat}`}
              title={t('build.tabHint', { ready: formatNumber(ready), total: formatNumber(kinds.length) })}
              onClick={() => gameStore.setState({ buildTab: cat })}
            >
              <span>{t(`build.category.${cat}`)}</span>
              <span className={ready > 0 ? 'tow-buildtab-count tow-buildtab-ready' : 'tow-buildtab-count'}>{formatNumber(ready)}</span>
            </button>
          );
        })}
      </div>
      <div className="tow-tiles" role="tabpanel">
        {open?.kinds.map((i) => {
          const k = BUILDING_KINDS[i]!;
          const o = options.get(i)!;
          const locked = isLocked(o);
          const ok = !locked && closedKey(o) === null && affordable(e.stock, o.price);
          return (
            <button
              key={k.id}
              type="button"
              className={ok ? 'tow-tile' : locked ? 'tow-tile tow-tile-off tow-tile-locked' : 'tow-tile tow-tile-off'}
              data-testid={`build-${k.id}`}
              aria-disabled={!ok}
              aria-label={locked ? `${t(buildingNameKey(k, nation))} · ${t('build.locked', { age: ageName(o) })}` : t(buildingNameKey(k, nation))}
              onClick={() => {
                if (ok) hudActions.startPlacing?.(i);
              }}
              onMouseEnter={(ev) => dock.show(i, ev.currentTarget)}
              onFocus={(ev) => dock.show(i, ev.currentTarget)}
              onBlur={dock.hide}
            >
              {locked && (
                <span className="tow-tile-lock" data-testid={`build-lock-${k.id}`}>
                  <ActionIcon id="lock" className="tow-icon tow-action-icon" />
                </span>
              )}
              <BuildingIcon id={k.id} className="tow-icon tow-tile-icon" />
              <span className="tow-tile-name">{t(buildingNameKey(k, nation))}</span>
              <TilePrice price={o.price} stock={e.stock} compact />
            </button>
          );
        })}
      </div>
      {dock.tip && options.has(dock.tip.key) && <BuildTip option={options.get(dock.tip.key)!} stock={e.stock} at={dock.tip} nation={nation} />}
    </div>
  );
}
