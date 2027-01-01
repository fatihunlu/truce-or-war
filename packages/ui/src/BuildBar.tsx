/**
 * The build bar: a dock along the bottom of the screen with one tab per building category,
 * icon tiles for the buildings in the open tab, and a detail tooltip on hover or focus.
 */
import { AGES, BUILDING_KINDS, GREAT_WORK_KIND, buildingNameKey } from '@truce-or-war/content';
import type { BuildOption, DigestMessage } from '@truce-or-war/protocol';
import { formatNumber, t } from './i18n/index.js';
import { gameStore, hudActions, useGame } from './game-store.js';
import { ActionIcon, BuildingIcon } from './icons.js';
import { ownNation } from './hero-ui.js';
import { TileKey, useKeyLabel, useTileKeys } from './keys-ui.js';
import { BUILD_CATEGORIES, buildingFacts, descriptionKey, kindsInCategory, tabOf } from './build-facts.js';
import { tooLateFor } from './great-work-ui.js';
import { TilePrice, TipCost, TipFacts, TipFrame, TipHead, affordable, useDockTip, type TipAt } from './dock-tip.js';

/** A building that opens in a later age shows, greyed and locked, until then (decision 0072). */
export function isLocked(option: BuildOption): boolean {
  return option.code === 'place.age';
}

/** A building of the capital alone that cannot be built now: no capital, or one stands already (decision 0076). */
export function closedKey(option: BuildOption): string | null {
  if (option.code === 'place.notCapital') return 'place.notCapital';
  if (BUILDING_KINDS[option.building]!.onePerSide && option.code === 'place.perCityLimit') return 'build.haveWork';
  return option.code === 'place.perCityLimit' ? 'build.standing' : null;
}

function ageName(option: BuildOption): string {
  return t(AGES[option.age]?.nameKey ?? '');
}

function BuildTip({ option, e, at, nation }: { option: BuildOption; e: DigestMessage; at: TipAt; nation: number }) {
  const { stock } = e;
  const k = BUILDING_KINDS[option.building]!;
  const locked = isLocked(option);
  const closed = closedKey(option);
  const ok = !locked && closed === null && affordable(stock, option.price);
  return (
    <TipFrame at={at} testId="build-tooltip">
      <TipHead icon={<BuildingIcon id={k.id} className="tow-icon tow-tip-icon" />} name={t(buildingNameKey(k, nation))} kicker={t(`build.category.${tabOf(k)}`)} />
      <div className="tow-tip-desc">{t(descriptionKey(k))}</div>
      <TipCost price={option.price} stock={stock} />
      <TipFacts facts={buildingFacts(k)} />
      <div className={ok ? 'tow-tip-foot tow-ok' : 'tow-tip-foot tow-short'} data-testid={locked ? 'build-locked' : undefined}>
        {locked ? t('build.needsAge', { age: ageName(option) }) : t(closed ?? (!ok ? 'build.cannotAfford' : option.building === GREAT_WORK_KIND ? 'build.chooseWork' : 'build.clickToPlace'))}
      </div>
      {option.building === GREAT_WORK_KIND && closed === null && tooLateFor(e) && <div className="tow-tip-foot tow-short">{t('build.tooLate')}</div>}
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
  const nextTabKey = useKeyLabel('nextTab');
  const usable = (i: number): boolean => {
    const o = options.get(i)!;
    return !isLocked(o) && closedKey(o) === null && affordable(e.stock, o.price);
  };
  // A Great Work is chosen in its own window first, which can be looked at whatever the stock (decision 0092).
  const pick = (i: number): void => {
    dock.hide();
    if (i === GREAT_WORK_KIND) gameStore.setState({ modal: 'greatWork' });
    else hudActions.startPlacing?.(i);
  };
  const opens = (i: number): boolean => usable(i) || i === GREAT_WORK_KIND;
  // The tile keys: as a click, except that a building out of reach says why (decision 0090).
  useTileKeys({
    press(slot) {
      const i = open?.kinds[slot];
      if (i === undefined) return;
      if (opens(i)) pick(i);
      else dock.showSlot(i, slot);
    },
    nextTab() {
      const at = tabs.findIndex((x) => x.cat === open?.cat);
      const next = tabs[(at + 1) % tabs.length];
      dock.hide();
      if (next) gameStore.setState({ buildTab: next.cat });
    },
  });

  return (
    <div className="tow-panel tow-dock tow-buildbar" data-testid="build-menu" ref={dock.host} onMouseLeave={dock.hide}>
      <div className="tow-buildtabs" role="tablist">
        {tabs.map(({ cat, kinds }) => {
          const ready = kinds.filter(usable).length;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={open?.cat === cat}
              className={open?.cat === cat ? 'tow-buildtab tow-buildtab-on' : 'tow-buildtab'}
              data-testid={`build-tab-${cat}`}
              title={`${t('build.tabHint', { ready: formatNumber(ready), total: formatNumber(kinds.length) })}\n${t('build.nextTabHint', { key: nextTabKey })}`}
              onClick={() => gameStore.setState({ buildTab: cat })}
            >
              <span>{t(`build.category.${cat}`)}</span>
              <span className={ready > 0 ? 'tow-buildtab-count tow-buildtab-ready' : 'tow-buildtab-count'}>{formatNumber(ready)}</span>
            </button>
          );
        })}
      </div>
      <div className="tow-tiles" role="tabpanel">
        {open?.kinds.map((i, slot) => {
          const k = BUILDING_KINDS[i]!;
          const o = options.get(i)!;
          const locked = isLocked(o);
          const ok = usable(i);
          return (
            <button
              key={k.id}
              data-slot={slot}
              type="button"
              className={ok ? 'tow-tile' : locked ? 'tow-tile tow-tile-off tow-tile-locked' : 'tow-tile tow-tile-off'}
              data-testid={`build-${k.id}`}
              aria-disabled={!opens(i)}
              aria-label={locked ? `${t(buildingNameKey(k, nation))} · ${t('build.locked', { age: ageName(o) })}` : t(buildingNameKey(k, nation))}
              onClick={() => {
                if (opens(i)) pick(i);
              }}
              onMouseEnter={(ev) => dock.show(i, ev.currentTarget)}
              onFocus={(ev) => dock.show(i, ev.currentTarget)}
              onBlur={dock.hide}
            >
              <TileKey slot={slot} />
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
      {dock.tip && options.has(dock.tip.key) && <BuildTip option={options.get(dock.tip.key)!} e={e} at={dock.tip} nation={nation} />}
    </div>
  );
}
