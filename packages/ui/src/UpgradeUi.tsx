/**
 * Upgrades in the building dock (decisions 0050, 0051): a level chip under
 * each soldier's training tile with a tooltip that spells out what the next
 * level gives, and the tower's path choice and levels. Values come from the
 * digest, which reads them from content.
 */
import { useState } from 'react';
import { AGES, BUILDING_KINDS, BUILDING_UPGRADES, POLICE, SEA_TRADE, UNIT_KINDS, type EntityKind } from '@truce-or-war/content';
import type { BuildingInfo, BuildingLevelInfo, DigestMessage, HarborInfo, PoliceInfo, TrainOption, UnitUpgradeInfo } from '@truce-or-war/protocol';
import { formatNumber, formatPercent, t } from './i18n/index.js';
import { hudActions } from './game-store.js';
import { ActionIcon, UnitIcon, type ActionIconId } from './icons.js';
import { TilePrice, TipCost, TipFrame, TipHead, affordable, useDockTip, type TipAt } from './dock-tip.js';

const TICKS_PER_SECOND = 20;
const seconds = (ticks: number): string => formatNumber(ticks / TICKS_PER_SECOND, ticks % TICKS_PER_SECOND === 0 ? 0 : 1);

function codeText(code: string): string {
  return code === 'ok' ? t('upgrade.clickToUpgrade') : t(code);
}

/* ------------------------------------------------------------------ soldiers */

/** The chip under a training tile: the kind's level, gold when the next one can start, filling while it is worked out. */
export function UnitUpgradeChip({ o, form, onShow, onHide }: { o: TrainOption; form: EntityKind; onShow: (el: HTMLElement) => void; onHide: () => void }) {
  const u = o.upgrade!;
  const id = UNIT_KINDS[o.unit]!.id;
  const ready = u.next?.code === 'ok';
  const cls = ['tow-upgrade-chip', ready ? 'is-ready' : '', u.upgrading ? 'is-working' : '', u.next ? '' : 'is-top'].filter(Boolean).join(' ');
  const click = (): void => {
    if (u.upgrading) hudActions.cancelUnitUpgrade?.(o.unit);
    else if (ready) hudActions.upgradeUnit?.(o.unit);
  };
  return (
    <button
      type="button"
      className={cls}
      data-testid={`upgrade-${id}`}
      aria-disabled={!ready && !u.upgrading}
      aria-label={t('upgrade.unitTitle', { name: t(form.nameKey), level: formatNumber(u.level) })}
      onClick={click}
      onMouseEnter={(ev) => onShow(ev.currentTarget)}
      onFocus={(ev) => onShow(ev.currentTarget)}
      onBlur={onHide}
    >
      {u.upgrading && <span className="tow-upgrade-fill" style={{ width: `${u.progressMilli / 10}%` }} />}
      <ActionIcon id="upgrade" className="tow-icon tow-action-icon tow-upgrade-icon" />
      <span>{u.next ? t('upgrade.chip', { level: formatNumber(u.level), levels: formatNumber(u.levels) }) : t('upgrade.chipMax', { level: formatNumber(u.level) })}</span>
    </button>
  );
}

function Gains({ items }: { items: readonly string[] }) {
  return (
    <ul className="tow-upgrade-gains">
      {items.map((s) => (
        <li key={s}>{s}</li>
      ))}
    </ul>
  );
}

function unitGains(n: NonNullable<UnitUpgradeInfo['next']>): string[] {
  return [
    n.hp > 0 ? t('upgrade.hp', { value: formatNumber(n.hp) }) : '',
    n.attack > 0 ? t('upgrade.attack', { value: formatNumber(n.attack) }) : '',
    n.armor > 0 ? t('upgrade.armor', { value: formatNumber(n.armor) }) : '',
    n.catchMilli > 0 ? t('upgrade.catch', { percent: formatPercent(n.catchMilli) }) : '',
  ].filter(Boolean);
}

/** What the next level of a soldier kind gives, what it costs and needs. */
export function UnitUpgradeTip({ o, form: k, stock, at }: { o: TrainOption; form: EntityKind; stock: readonly number[]; at: TipAt }) {
  const u = o.upgrade!;
  const n = u.next;
  return (
    <TipFrame at={at} testId="upgrade-tooltip">
      <TipHead icon={<UnitIcon id={k.id} className="tow-icon tow-tip-icon" />} name={t('upgrade.unitTitle', { name: t(k.nameKey), level: formatNumber(u.level) })} kicker={t('upgrade.kicker')} />
      <div className="tow-tip-desc">{t('upgrade.unitHint', { name: t(k.nameKey) })}</div>
      <div className="tow-upgrade-now">
        <span className="tow-upgrade-label">{t('upgrade.now')}</span>
        {t('upgrade.stats', { hp: formatNumber(u.hp), attack: formatNumber(u.attack), armor: formatNumber(u.armor) })}
      </div>
      {n ? (
        <>
          <div className="tow-upgrade-label">{t('upgrade.gains', { level: formatNumber(n.level) })}</div>
          <Gains items={unitGains(n)} />
          <TipCost price={n.price} stock={stock} />
          <div className="tow-hint">
            {t('upgrade.time', { seconds: seconds(n.ticks) })}
            {n.code === 'upgrade.age' && ` · ${t('upgrade.needAge', { age: t(AGES[n.age]?.nameKey ?? '') })}`}
          </div>
          <div className={u.upgrading || n.code === 'ok' ? 'tow-tip-foot tow-ok' : 'tow-tip-foot tow-short'}>
            {u.upgrading
              ? u.here
                ? t('upgrade.upgrading', { percent: formatPercent(u.progressMilli) })
                : t('upgrade.upgradingElsewhere', { percent: formatPercent(u.progressMilli) })
              : codeText(n.code)}
          </div>
        </>
      ) : (
        <div className="tow-tip-foot tow-ok">{t('upgrade.top')}</div>
      )}
    </TipFrame>
  );
}

/* ---------------------------------------------------------------- city watch */

/** Each watch tier's defences, by tier (1-based). */
const WATCH_ICON: readonly ActionIconId[] = ['barricade', 'wall', 'watchPost'];

/**
 * The Guardhouse's watch (decision 0052): the three tiers as a ladder, each
 * with its defences, guards and stability, and the next tier as a tile with
 * its price; a bar while it is being raised.
 */
export function WatchUpgrade({ p, e }: { p: PoliceInfo; e: DigestMessage }) {
  const next = p.tier < p.maxTier ? p.tier + 1 : 0;
  const ok = p.upgradeCode === 'ok';
  return (
    <div className="tow-dock-col tow-dock-watch" data-testid="watch-upgrades">
      <div className="tow-dock-label">{t('police.title')}</div>
      <ol className="tow-watch-ladder">
        {POLICE.tiers.slice(0, p.maxTier).map((tier, i) => {
          const n = i + 1;
          const state = n <= p.tier ? 'is-done' : n === next ? 'is-next' : 'is-later';
          return (
            <li key={n} className={`tow-watch-step ${state}`}>
              <ActionIcon id={WATCH_ICON[i] ?? 'upgrade'} className="tow-icon tow-action-icon tow-watch-icon" />
              <span className="tow-watch-text">
                <span className="tow-watch-name">{t(`police.tierName.${n}`)}</span>
                <span className="tow-watch-gives">{t('police.tierGives', { guards: formatNumber(tier.officers), stability: formatNumber(tier.stability) })}</span>
              </span>
              <span className="tow-watch-num">{formatNumber(n)}</span>
            </li>
          );
        })}
      </ol>
      {p.upgradeMilli > 0 ? (
        <div className="tow-upgrade-working" data-testid="police-upgrading">
          <div className="tow-row tow-hint">{t('police.upgrading', { percent: formatPercent(p.upgradeMilli) })}</div>
          <div className="tow-bar">
            <span className="tow-bar-fill tow-bar-build" style={{ width: `${p.upgradeMilli / 10}%` }} />
          </div>
        </div>
      ) : p.upgradePrice && next > 0 ? (
        <button
          type="button"
          className={ok ? 'tow-watch-raise' : 'tow-watch-raise is-off'}
          data-testid="upgrade-police"
          aria-disabled={!ok}
          aria-label={t('police.upgrade', { tier: formatNumber(next) })}
          title={ok ? t('police.ladderHint') : t(p.upgradeCode)}
          onClick={() => {
            if (ok) hudActions.upgradePolice?.();
          }}
        >
          <ActionIcon id="upgrade" className="tow-icon tow-action-icon tow-watch-raise-icon" />
          <span className="tow-watch-raise-text">
            <span className="tow-watch-raise-name">{t('police.upgrade', { tier: formatNumber(next) })}</span>
            <span className="tow-hint">{t('police.upgradeTime', { seconds: seconds(POLICE.tiers[next - 1]?.upgradeTicks ?? 0) })}</span>
          </span>
          <TilePrice price={p.upgradePrice} stock={e.stock} />
        </button>
      ) : (
        <div className="tow-hint tow-ok">{t('police.maxTier')}</div>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- buildings */

const PATH_ICON: Readonly<Record<string, ActionIconId>> = { archery: 'archery', bombard: 'bombard' };

function towerGains(l: BuildingLevelInfo, attackTicks: number, baseSplash: number): string[] {
  return [
    l.damage !== 0 ? t('upgrade.damage', { value: formatNumber(l.damage) }) : '',
    l.rangeTiles !== 0 ? t('upgrade.range', { value: formatNumber(l.rangeTiles) }) : '',
    l.attackTicks !== 0 ? t('upgrade.every', { seconds: seconds(attackTicks + l.attackTicks), was: seconds(attackTicks) }) : '',
    l.splashTenths > baseSplash ? t('upgrade.splash', { radius: formatNumber(l.splashTenths / 10, 1), percent: formatPercent(l.splashMilli) }) : '',
    l.hp > 0 ? t('upgrade.hp', { value: formatNumber(l.hp) }) : '',
  ].filter(Boolean);
}

/** A tower's paths: both to choose from before the first level, then its own with the levels done. */
export function BuildingUpgrades({ b, e }: { b: BuildingInfo; e: DigestMessage }) {
  const up = b.upgrades!;
  const paths = BUILDING_UPGRADES[BUILDING_KINDS[b.kind]!.id] ?? [];
  const dock = useDockTip<number>();
  const shown = dock.tip ? up.options.find((o) => o.path === dock.tip!.key) : undefined;
  const chosen = up.path >= 0 ? paths[up.path] : undefined;
  return (
    <div className="tow-dock-col tow-dock-upgrades" ref={dock.host} onMouseLeave={dock.hide} data-testid="building-upgrades">
      <div className="tow-dock-label">{t('upgrade.title')}</div>
      {chosen ? (
        <div className="tow-upgrade-path">
          <ActionIcon id={PATH_ICON[chosen.id] ?? 'upgrade'} className="tow-icon tow-action-icon" />
          <span className="tow-upgrade-path-name">{t(chosen.nameKey)}</span>
          <span className="tow-upgrade-pips" aria-label={t('upgrade.levelOf', { level: formatNumber(up.level), levels: formatNumber(chosen.levels.length) })}>
            {chosen.levels.map((_, i) => (
              <span key={i} className={i < up.level ? 'tow-pip tow-pip-on' : 'tow-pip'} />
            ))}
          </span>
        </div>
      ) : (
        <div className="tow-hint tow-upgrade-choose">{t('upgrade.choosePath')}</div>
      )}
      <div className="tow-hint">
        {t('upgrade.towerStats', { damage: formatNumber(up.damage), range: formatNumber(up.rangeTiles), seconds: seconds(up.attackTicks) })}
        {up.splashTenths > 0 && ` · ${t('upgrade.towerSplash', { radius: formatNumber(up.splashTenths / 10, 1) })}`}
      </div>
      {up.upgrading ? (
        <div className="tow-upgrade-working" data-testid="building-upgrading">
          <div className="tow-bar">
            <span className="tow-bar-fill tow-bar-build" style={{ width: `${up.progressMilli / 10}%` }} />
          </div>
          <button type="button" className="tow-stop" data-testid="cancel-building-upgrade" onClick={() => hudActions.cancelBuildingUpgrade?.()}>
            <ActionIcon id="stop" />
            {t('upgrade.stop')}
          </button>
        </div>
      ) : (
        <div className="tow-tiles">
          {up.options.map((o) => {
            const p = paths[o.path]!;
            const ok = o.code === 'ok';
            return (
              <button
                key={p.id}
                type="button"
                className={ok ? 'tow-tile tow-path-tile' : 'tow-tile tow-path-tile tow-tile-off'}
                data-testid={`upgrade-path-${p.id}`}
                aria-disabled={!ok}
                aria-label={t(p.nameKey)}
                onClick={() => {
                  if (ok) hudActions.upgradeBuilding?.(o.path);
                }}
                onMouseEnter={(ev) => dock.show(o.path, ev.currentTarget)}
                onFocus={(ev) => dock.show(o.path, ev.currentTarget)}
                onBlur={dock.hide}
              >
                {o.next && <span className="tow-tile-key">{formatNumber(o.next.level)}</span>}
                <ActionIcon id={PATH_ICON[p.id] ?? 'upgrade'} className="tow-icon tow-action-icon tow-cmd-icon" />
                <span className="tow-tile-name">{t(p.nameKey)}</span>
                {o.next && <TilePrice price={o.next.price} stock={e.stock} compact />}
              </button>
            );
          })}
        </div>
      )}
      {dock.tip && shown && (
        <TipFrame at={dock.tip} testId="path-tooltip">
          <TipHead
            icon={<ActionIcon id={PATH_ICON[paths[shown.path]!.id] ?? 'upgrade'} className="tow-icon tow-action-icon tow-tip-icon" />}
            name={t(paths[shown.path]!.nameKey)}
            kicker={shown.next ? t('upgrade.levelOf', { level: formatNumber(shown.next.level), levels: formatNumber(shown.levels) }) : t('upgrade.kicker')}
          />
          <div className="tow-tip-desc">{t(paths[shown.path]!.descKey)}</div>
          {shown.next ? (
            <>
              <div className="tow-upgrade-label">{t('upgrade.gains', { level: formatNumber(shown.next.level) })}</div>
              <Gains items={towerGains(shown.next, up.attackTicks, up.splashTenths)} />
              <TipCost price={shown.next.price} stock={e.stock} />
              <div className="tow-hint">
                {t('upgrade.time', { seconds: seconds(shown.next.ticks) })}
                {shown.code === 'upgrade.age' && ` · ${t('upgrade.needAge', { age: t(AGES[shown.next.age]?.nameKey ?? '') })}`}
              </div>
              <div className={shown.code === 'ok' && affordable(e.stock, shown.next.price) ? 'tow-tip-foot tow-ok' : 'tow-tip-foot tow-short'}>{codeText(shown.code)}</div>
            </>
          ) : (
            <div className="tow-tip-foot tow-ok">{t('upgrade.top')}</div>
          )}
        </TipFrame>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------- the sea */

const HARBOR_LEVELS = BUILDING_UPGRADES['harbor']?.[0]?.levels ?? [];

/** What one Harbor level adds, as short words. */
function harborGains(i: number): string {
  const l = HARBOR_LEVELS[i]!;
  return [
    (l.towers ?? 0) > 0 ? t('harbor.gainTowers', { value: formatNumber(l.towers ?? 0) }) : '',
    (l.boats ?? 0) > 0 ? t('harbor.gainBoats', { value: formatNumber(l.boats ?? 0) }) : '',
    (l.trade ?? 0) > 0 ? t('harbor.gainTrade', { value: formatNumber(l.trade ?? 0) }) : '',
    (l.towers ?? 0) === 0 && l.damage > 0 ? t('harbor.gainArms') : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** One rung of a ladder: done, next or later, with its name and what it gives. */
function Rung({ n, state, icon, name, gives }: { n: number; state: string; icon: ActionIconId; name: string; gives: string }) {
  return (
    <li className={`tow-watch-step ${state}`}>
      <ActionIcon id={icon} className="tow-icon tow-action-icon tow-watch-icon" />
      <span className="tow-watch-text">
        <span className="tow-watch-name">{name}</span>
        <span className="tow-watch-gives">{gives}</span>
      </span>
      <span className="tow-watch-num">{formatNumber(n)}</span>
    </li>
  );
}

/**
 * The Harbor's works (decision 0069): its four levels as a ladder, each with
 * the towers, boats and trade it adds, and the next level as a tile with its
 * price; a bar while the works go on.
 */
export function HarborUpgrade({ b, e }: { b: BuildingInfo; e: DigestMessage }) {
  const up = b.upgrades!;
  const option = up.options[0];
  const next = option?.next ?? null;
  const ok = option?.code === 'ok';
  return (
    <div className="tow-harbor-pane" role="tabpanel" data-testid="harbor-upgrades">
      <ol className="tow-watch-ladder">
        {HARBOR_LEVELS.map((_, i) => {
          const n = i + 1;
          const state = n <= up.level ? 'is-done' : n === up.level + 1 ? 'is-next' : 'is-later';
          return <Rung key={n} n={n} state={state} icon={i === HARBOR_LEVELS.length - 1 ? 'archery' : 'harborWorks'} name={t(`harbor.stepName.${n}`)} gives={harborGains(i)} />;
        })}
      </ol>
      {up.upgrading ? (
        <div className="tow-upgrade-working" data-testid="harbor-upgrading">
          <div className="tow-row tow-hint">{t('harbor.upgrading', { percent: formatPercent(up.progressMilli) })}</div>
          <div className="tow-bar">
            <span className="tow-bar-fill tow-bar-build" style={{ width: `${up.progressMilli / 10}%` }} />
          </div>
          <button type="button" className="tow-stop" data-testid="cancel-harbor-upgrade" onClick={() => hudActions.cancelBuildingUpgrade?.()}>
            <ActionIcon id="stop" />
            {t('upgrade.stop')}
          </button>
        </div>
      ) : next ? (
        <button
          type="button"
          className={ok ? 'tow-watch-raise' : 'tow-watch-raise is-off'}
          data-testid="upgrade-harbor"
          aria-disabled={!ok}
          aria-label={t('harbor.raise', { level: formatNumber(next.level) })}
          title={ok ? harborGains(next.level - 1) : option?.code === 'upgrade.age' ? t('upgrade.needAge', { age: t(AGES[next.age]?.nameKey ?? '') }) : t(option?.code ?? 'upgrade.none')}
          onClick={() => {
            if (ok) hudActions.upgradeBuilding?.(0);
          }}
        >
          <ActionIcon id="upgrade" className="tow-icon tow-action-icon tow-watch-raise-icon" />
          <span className="tow-watch-raise-text">
            <span className="tow-watch-raise-name">{t('harbor.raise', { level: formatNumber(next.level) })}</span>
            <span className="tow-hint">{t('harbor.raiseTime', { seconds: seconds(next.ticks) })}</span>
          </span>
          <TilePrice price={next.price} stock={e.stock} />
        </button>
      ) : (
        <div className="tow-hint tow-ok">{t('harbor.top')}</div>
      )}
    </div>
  );
}

/**
 * A Harbor's own column (decision 0069): its works and the nation's Sea Trade
 * as two tabs, so the dock keeps its width; each tab shows its level.
 */
export function HarborTabs({ b, e }: { b: BuildingInfo; e: DigestMessage }) {
  const h = b.harbor!;
  const works = b.upgrades !== undefined;
  const [tab, setTab] = useState<'works' | 'trade'>('works');
  const shown = works ? tab : 'trade';
  const tabs: { id: 'works' | 'trade'; label: string; level: number; levels: number; busy: boolean }[] = [
    ...(works ? [{ id: 'works' as const, label: t('harbor.tabWorks'), level: b.upgrades!.level, levels: HARBOR_LEVELS.length, busy: b.upgrades!.upgrading }] : []),
    { id: 'trade', label: t('seaTrade.title'), level: h.seaTrade.level, levels: SEA_TRADE.length, busy: h.seaTrade.upgrading },
  ];
  return (
    <div className="tow-dock-col tow-dock-watch tow-dock-harbor">
      <div className="tow-buildtabs tow-harbor-tabs" role="tablist">
        {tabs.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={shown === x.id}
            className={shown === x.id ? 'tow-buildtab tow-buildtab-on' : 'tow-buildtab'}
            data-testid={`harbor-tab-${x.id}`}
            title={`${x.id === 'works' ? t('harbor.works') : t('seaTrade.title')}: ${t('harbor.tabLevel', { level: formatNumber(x.level), levels: formatNumber(x.levels) })}`}
            onClick={() => setTab(x.id)}
          >
            <span>{x.label}</span>
            <span className={x.busy ? 'tow-buildtab-count tow-buildtab-ready' : 'tow-buildtab-count'}>{`${formatNumber(x.level)}/${formatNumber(x.levels)}`}</span>
          </button>
        ))}
      </div>
      {shown === 'works' ? <HarborUpgrade b={b} e={e} /> : <SeaTradeUpgrade h={h} e={e} />}
    </div>
  );
}

/** The nation's Sea Trade (decision 0069): studied at any Harbor, it raises every Harbor's trade. */
export function SeaTradeUpgrade({ h, e }: { h: HarborInfo; e: DigestMessage }) {
  const st = h.seaTrade;
  const next = st.next;
  const ok = next?.code === 'ok';
  return (
    <div className="tow-harbor-pane" role="tabpanel" data-testid="sea-trade">
      <ol className="tow-watch-ladder">
        {SEA_TRADE.map((l, i) => {
          const n = i + 1;
          const state = n <= st.level ? 'is-done' : n === st.level + 1 ? 'is-next' : 'is-later';
          return (
            <Rung
              key={n}
              n={n}
              state={state}
              icon="seaTrade"
              name={t(`seaTrade.stepName.${n}`)}
              gives={t('seaTrade.stepGives', { percent: formatPercent(l.tradeMilli), commerce: formatNumber(l.commerce) })}
            />
          );
        })}
      </ol>
      {st.upgrading ? (
        <div className="tow-upgrade-working" data-testid="sea-trade-upgrading">
          <div className="tow-row tow-hint">
            {st.here ? t('seaTrade.upgrading', { percent: formatPercent(st.progressMilli) }) : t('seaTrade.elsewhere', { percent: formatPercent(st.progressMilli) })}
          </div>
          <div className="tow-bar">
            <span className="tow-bar-fill tow-bar-build" style={{ width: `${st.progressMilli / 10}%` }} />
          </div>
          <button type="button" className="tow-stop" data-testid="cancel-sea-trade" onClick={() => hudActions.cancelSeaTrade?.()}>
            <ActionIcon id="stop" />
            {t('upgrade.stop')}
          </button>
        </div>
      ) : next ? (
        <button
          type="button"
          className={ok ? 'tow-watch-raise' : 'tow-watch-raise is-off'}
          data-testid="upgrade-sea-trade"
          aria-disabled={!ok}
          aria-label={t('seaTrade.raise', { level: formatNumber(next.level) })}
          title={ok ? t('seaTrade.hint') : next.code === 'upgrade.age' ? t('upgrade.needAge', { age: t(AGES[next.age]?.nameKey ?? '') }) : t(next.code)}
          onClick={() => {
            if (ok) hudActions.upgradeSeaTrade?.();
          }}
        >
          <ActionIcon id="seaTrade" className="tow-icon tow-action-icon tow-watch-raise-icon" />
          <span className="tow-watch-raise-text">
            <span className="tow-watch-raise-name">{t('seaTrade.raise', { level: formatNumber(next.level) })}</span>
            <span className="tow-hint">{t('seaTrade.raiseTime', { seconds: seconds(next.ticks) })}</span>
          </span>
          <TilePrice price={next.price} stock={e.stock} />
        </button>
      ) : (
        <div className="tow-hint tow-ok">{t('seaTrade.top')}</div>
      )}
      <div className="tow-hint">{t('seaTrade.hint')}</div>
    </div>
  );
}

/* ------------------------------------------------------------------- siege */

const SIEGE_LEVELS = BUILDING_UPGRADES['siege_workshop']?.[0]?.levels ?? [];

/** What one Siege Works level adds (decision 0072), as short words. */
export function siegeGains(i: number): string {
  const l = SIEGE_LEVELS[i];
  if (!l) return '';
  return [
    (l.trainMilli ?? 0) > 0 ? t('siege.gainTrain', { percent: formatPercent(l.trainMilli ?? 0) }) : '',
    (l.repairMilli ?? 0) > 0 ? t('siege.gainRepair', { percent: formatPercent(l.repairMilli ?? 0) }) : '',
    (l.priceMilli ?? 0) > 0 ? t('siege.gainPrice', { percent: formatPercent(l.priceMilli ?? 0) }) : '',
    (l.siegeDamageMilli ?? 0) > 0 ? t('siege.gainHeavyShot', { percent: formatPercent(l.siegeDamageMilli ?? 0) }) : '',
    l.hp > 0 ? t('siege.gainHp', { hp: formatNumber(l.hp) }) : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** A building's one path of works as a ladder (the Siege Workshop's, the temple's): names, gains, icon and test ids. */
interface Ladder {
  readonly levels: readonly unknown[];
  readonly label: string;
  readonly levelName: (n: number) => string;
  readonly gains: (i: number) => string;
  readonly icon: ActionIconId;
  /** Test ids are `<id>-upgrades`, `<id>-upgrading`, `cancel-<id>-upgrade` and `upgrade-<id>`. */
  readonly id: string;
}

/** Its levels as a ladder, each with what it adds, and the next level as a tile with its price; a bar while the works go on. */
function WorksLadder({ b, e, ladder }: { b: BuildingInfo; e: DigestMessage; ladder: Ladder }) {
  const up = b.upgrades!;
  const option = up.options[0];
  const next = option?.next ?? null;
  const ok = option?.code === 'ok';
  return (
    <div className={`tow-dock-col tow-dock-watch tow-dock-${ladder.id}`} data-testid={`${ladder.id}-upgrades`}>
      <div className="tow-dock-label">{ladder.label}</div>
      <ol className="tow-watch-ladder">
        {ladder.levels.map((_, i) => {
          const n = i + 1;
          const state = n <= up.level ? 'is-done' : n === up.level + 1 ? 'is-next' : 'is-later';
          return <Rung key={n} n={n} state={state} icon={ladder.icon} name={ladder.levelName(n)} gives={ladder.gains(i)} />;
        })}
      </ol>
      {up.upgrading ? (
        <div className="tow-upgrade-working" data-testid={`${ladder.id}-upgrading`}>
          <div className="tow-row tow-hint">{t('harbor.upgrading', { percent: formatPercent(up.progressMilli) })}</div>
          <div className="tow-bar">
            <span className="tow-bar-fill tow-bar-build" style={{ width: `${up.progressMilli / 10}%` }} />
          </div>
          <button type="button" className="tow-stop" data-testid={`cancel-${ladder.id}-upgrade`} onClick={() => hudActions.cancelBuildingUpgrade?.()}>
            <ActionIcon id="stop" />
            {t('upgrade.stop')}
          </button>
        </div>
      ) : next ? (
        <button
          type="button"
          className={ok ? 'tow-watch-raise' : 'tow-watch-raise is-off'}
          data-testid={`upgrade-${ladder.id}`}
          aria-disabled={!ok}
          aria-label={t('harbor.raise', { level: formatNumber(next.level) })}
          title={ok ? ladder.gains(next.level - 1) : option?.code === 'upgrade.age' ? t('upgrade.needAge', { age: t(AGES[next.age]?.nameKey ?? '') }) : t(option?.code ?? 'upgrade.none')}
          onClick={() => {
            if (ok) hudActions.upgradeBuilding?.(0);
          }}
        >
          <ActionIcon id={ladder.icon} className="tow-icon tow-action-icon tow-watch-raise-icon" />
          <span className="tow-watch-raise-text">
            <span className="tow-watch-raise-name">{ladder.levelName(next.level)}</span>
            <span className="tow-hint">
              {t('harbor.raiseTime', { seconds: seconds(next.ticks) })}
              {option?.code === 'upgrade.age' && ` · ${t('upgrade.needAge', { age: t(AGES[next.age]?.nameKey ?? '') })}`}
            </span>
          </span>
          <TilePrice price={next.price} stock={e.stock} />
        </button>
      ) : (
        <div className="tow-hint tow-ok">{t('harbor.top')}</div>
      )}
    </div>
  );
}

/** The Siege Workshop's works (decision 0072): one level per age from the Classical. */
export function SiegeWorksUpgrade({ b, e }: { b: BuildingInfo; e: DigestMessage }) {
  const ladder: Ladder = { levels: SIEGE_LEVELS, label: t('upgrade.path.siege_works.name'), levelName: (n) => t(`siege.levelName${n}`), gains: siegeGains, icon: 'siegeWorks', id: 'siege' };
  return <WorksLadder b={b} e={e} ladder={ladder} />;
}

/* ------------------------------------------------------------------ temple */

const TEMPLE_LEVELS = BUILDING_UPGRADES['temple']?.[0]?.levels ?? [];

/** What one temple level adds (decision 0084), as short words. */
export function templeGains(i: number): string {
  const l = TEMPLE_LEVELS[i];
  if (!l) return '';
  return [
    (l.faithMilli ?? 0) > 0 ? t('temple.gainFaith', { percent: formatPercent(l.faithMilli ?? 0) }) : '',
    l.hp > 0 ? t('siege.gainHp', { hp: formatNumber(l.hp) }) : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The temple's works (decision 0084): one level per age from the Ancient, each grander, named as its religion names them. */
export function TempleUpgrade({ b, e, religion }: { b: BuildingInfo; e: DigestMessage; religion: string }) {
  const ladder: Ladder = { levels: TEMPLE_LEVELS, label: t('upgrade.path.temple_works.name'), levelName: (n) => t(`religion.${religion}.level${n}`), gains: templeGains, icon: 'templeWorks', id: 'temple' };
  return <WorksLadder b={b} e={e} ladder={ladder} />;
}
