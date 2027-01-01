/**
 * The building dock: the inspected building's panel along the bottom of the screen.
 * Status on the left, training tiles with tooltips in the middle, actions on the right.
 */
import { TileKey, useTileKeys } from './keys-ui.js';
import { BUILDING_KINDS, BUILDING_UPGRADES, HERO_HALL_KIND, HERO_KIND, RESOURCES, UNIT_KINDS, buildingNameKey, greatWork, religionOf, resourceNameKey, unitForm } from '@truce-or-war/content';
import type { BuildingInfo, CityStatus, DigestMessage, HarborInfo, PoliceInfo, SiegeWorkshopInfo, StabilityBreakdown, TrainOption } from '@truce-or-war/protocol';
import { formatNumber, formatPercent, t } from './i18n/index.js';
import { gameStore, hudActions } from './game-store.js';
import { ActionIcon, BuildingIcon, ResourceIcon, UnitIcon } from './icons.js';
import { CityWorks } from './CityWorks.js';
import { unitFacts } from './build-facts.js';
import { Expeditions, PartySection } from './guild-ui.js';
import { GreatWorkSection } from './great-work-ui.js';
import { cityStateName, cityStateOfSide } from './city-state-ui.js';
import { HeroSection, heroOf, ownNation, sideNation, unitAboutKey, unitTitleKey } from './hero-ui.js';
import { TilePrice, TipCost, TipFacts, TipFrame, TipHead, useDockTip, type TipAt } from './dock-tip.js';
import { BuildingUpgrades, HarborTabs, SiegeWorksUpgrade, TempleUpgrade, UnitUpgradeChip, UnitUpgradeTip, WatchUpgrade } from './UpgradeUi.js';

const TEMPLE_KIND = BUILDING_KINDS.findIndex((k) => k.id === 'temple');

/** Translation key for a sim result code such as 'place.blocked' or 'train.popCap'. */
function codeKey(code: string): string {
  return code === 'ok' ? 'place.ok' : code;
}


/** Stability terms that are currently doing something, largest effect first within raises and pressures. */
const PART_SIGN: readonly (readonly [keyof StabilityBreakdown, 1 | -1])[] = [
  ['base', 1], ['culture', 1], ['faith', 1], ['research', 1], ['police', 1], ['conquest', -1], ['starvation', -1], ['enemies', -1], ['war', -1], ['revolt', -1],
];

/** What a city beyond the capital brings by itself (decision 0081). */
function BringsSection({ brings }: { brings: readonly number[] }) {
  return (
    <div data-testid="city-brings" title={t('city.bringsHint')}>
      <div className="tow-subtitle">{t('city.brings')}</div>
      <div className="tow-brings">
        {RESOURCES.map((id, i) => (
          <span key={id} className={`tow-brings-item tow-price-${id}`} title={t(resourceNameKey(id))}>
            <ResourceIcon id={id} className="tow-icon tow-brings-icon" />
            {t('city.plus', { value: formatNumber(brings[i]!) })}
          </span>
        ))}
      </div>
    </div>
  );
}

function StabilitySection({ city }: { city: CityStatus }) {
  return (
    <div data-testid="city-stability">
      <div className="tow-subtitle">{t('city.stability')}</div>
      <div className="tow-row">
        <span className={city.state === 'calm' ? 'tow-ok' : 'tow-short'}>{t(`city.state.${city.state}`)}</span>
        <span>{t('city.stabilityValue', { value: formatNumber(city.stability), target: formatNumber(city.target) })}</span>
      </div>
      {city.state !== 'calm' && <div className="tow-hint">{t(`city.effect.${city.state}`)}</div>}
      {PART_SIGN.filter(([part]) => city.parts[part] !== 0).map(([part, sign]) => (
        <div key={part} className="tow-row tow-hint">
          <span>{t(`city.part.${part}`)}</span>
          <span className={sign > 0 ? 'tow-ok' : 'tow-short'}>{t(sign > 0 ? 'city.plus' : 'city.minus', { value: formatNumber(city.parts[part]) })}</span>
        </div>
      ))}
      {city.loseSeconds > 0 && <div className="tow-row tow-short">{t('city.revoltTimer', { seconds: formatNumber(city.loseSeconds) })}</div>}
    </div>
  );
}

/** The watch's state; raising it to the next tier is in its own column (WatchUpgrade). */
function PoliceSection({ p }: { p: PoliceInfo }) {
  return (
    <div data-testid="police-panel">
      <div className="tow-subtitle">{t('police.title')}</div>
      <div className="tow-row">
        <span>{t('police.tier')}</span>
        <span data-testid="police-tier">{t('police.tierValue', { tier: formatNumber(p.tier), max: formatNumber(p.maxTier) })}</span>
      </div>
      <div className="tow-row">
        <span>{t('police.officers')}</span>
        <span>{p.lost > 0 ? t('police.officersLost', { count: formatNumber(p.officers), lost: formatNumber(p.lost) }) : formatNumber(p.officers)}</span>
      </div>
      <div className="tow-hint">{t(p.onDuty ? 'police.onDuty' : 'police.patrolling')}</div>
    </div>
  );
}


const HARBOR_LEVELS = BUILDING_UPGRADES['harbor']![0]!.levels.length;

/** A Harbor's state (decision 0069): its level, towers, fishing boats, trade and catch. */
function HarborSection({ h }: { h: HarborInfo }) {
  return (
    <div data-testid="harbor-panel">
      <div className="tow-row">
        <span>{t('harbor.level')}</span>
        <span data-testid="harbor-level">{t('harbor.levelValue', { level: formatNumber(h.level), levels: formatNumber(HARBOR_LEVELS) })}</span>
      </div>
      <div className="tow-row">
        <span>{t('harbor.towers')}</span>
        <span>{formatNumber(h.towers)}</span>
      </div>
      <div className="tow-row" title={t('harbor.boatsHint')}>
        <span>{t('harbor.boats')}</span>
        <span data-testid="harbor-boats">{t('harbor.boatsValue', { count: formatNumber(h.boats), max: formatNumber(h.boatSlots) })}</span>
      </div>
      <div className="tow-row">
        <span>{t('harbor.trade')}</span>
        <span data-testid="harbor-trade">{t('harbor.tradeValue', { value: formatNumber(h.tradePerMin) })}</span>
      </div>
      {h.catchMilli > 0 && (
        <div className="tow-row">
          <span>{t('harbor.catch')}</span>
          <span>{t('harbor.catchValue', { percent: formatPercent(h.catchMilli) })}</span>
        </div>
      )}
    </div>
  );
}

/** A Siege Workshop's own gains and the side's (decision 0072). */
function SiegeSection({ s }: { s: SiegeWorkshopInfo }) {
  return (
    <div data-testid="siege-panel">
      <div className="tow-row">
        <span>{t('siege.level')}</span>
        <span data-testid="siege-level">{t(`siege.levelName${s.level}`)}</span>
      </div>
      <div className="tow-row">
        <span>{t('siege.train')}</span>
        <span>{s.trainMilli > 0 ? t('siege.trainValue', { percent: formatPercent(s.trainMilli) }) : t('siege.none')}</span>
      </div>
      {s.priceMilli > 0 && (
        <div className="tow-row">
          <span>{t('siege.price')}</span>
          <span>{t('siege.priceValue', { percent: formatPercent(s.priceMilli) })}</span>
        </div>
      )}
      {s.repairMilli > 0 && (
        <div className="tow-row" title={t('siege.repairValue', { percent: formatPercent(s.repairMilli, 1) })}>
          <span>{t('siege.repair')}</span>
          <span>{formatPercent(s.repairMilli, 1)}</span>
        </div>
      )}
      {s.siegeDamageMilli > 0 && (
        <div className="tow-row">
          <span>{t('siege.heavyShot')}</span>
          <span>{t('siege.heavyShotValue', { percent: formatPercent(s.siegeDamageMilli) })}</span>
        </div>
      )}
    </div>
  );
}

function TrainTip({ o, stock, nation, age, at }: { o: TrainOption; stock: readonly number[]; nation: number; age: number; at: TipAt }) {
  const u = unitForm(nation, age, o.unit)!;
  const name = t(unitTitleKey(o.unit, nation, age));
  const ok = o.code === 'ok';
  return (
    <TipFrame at={at} testId="train-tooltip">
      <TipHead
        icon={<UnitIcon id={u.id} className="tow-icon tow-tip-icon" />}
        name={o.batch > 1 ? t('hud.trainBatchName', { name, count: formatNumber(o.batch) }) : name}
        kicker={o.unit === HERO_KIND ? heroOf(nation) : t(u.unitClass ? `unitClass.${u.unitClass}` : `role.${u.role}`)}
      />
      <div className="tow-tip-desc">{t(unitAboutKey(o.unit, nation, age))}</div>
      <TipCost price={o.price} stock={stock} />
      <TipFacts facts={unitFacts(u, nation)} />
      <div className={ok ? 'tow-tip-foot tow-ok' : 'tow-tip-foot tow-short'}>{t(ok ? 'hud.clickToTrain' : codeKey(o.code))}</div>
    </TipFrame>
  );
}

/** Where new units gather, and a way to clear it. */
function Rally({ b, hint }: { b: BuildingInfo; hint: string | null }) {
  return (
    <div className="tow-rally" data-testid="rally" title={t('hud.rallyHint')}>
      <div className="tow-dock-label">{t('hud.rally')}</div>
      {b.rally && (
        <>
          <div className="tow-rally-status">
            <ActionIcon id="flag" />
            <span>{b.rally.target !== 0 ? t('hud.rallyWork') : t('hud.rallySet')}</span>
          </div>
          <button type="button" className="tow-rally-clear" data-testid="clear-rally" onClick={() => hudActions.clearRally?.()}>
            <ActionIcon id="close" />
            {t('hud.clearRally')}
          </button>
        </>
      )}
      {hint && <div className="tow-hint">{hint}</div>}
    </div>
  );
}

function TrainSection({ b, e }: { b: BuildingInfo; e: DigestMessage }) {
  // Tooltip keys: the unit kind for its training tile, minus one minus the kind for its upgrade chip.
  const dock = useDockTip<number>();
  const byUnit = new Map(b.trains.map((o) => [o.unit, o]));
  const nation = ownNation(e);
  const age = e.ageInfo.age;
  const upgradeOf = dock.tip && dock.tip.key < 0 ? byUnit.get(-1 - dock.tip.key) : undefined;
  // The tile keys: as a click, except that a unit out of reach says why (decision 0090).
  useTileKeys({
    press(slot) {
      const o = b.trains[slot];
      if (!o) return;
      if (o.code === 'ok') hudActions.train?.(o.unit);
      else dock.showSlot(o.unit, slot);
    },
  });
  return (
    <div className="tow-dock-col tow-dock-train" ref={dock.host} onMouseLeave={dock.hide}>
      <div className="tow-dock-label">{t('hud.train')}</div>
      <div className="tow-tiles">
        {b.trains.map((o, slot) => {
          const u = UNIT_KINDS[o.unit]!;
          const ok = o.code === 'ok';
          return (
            <div key={o.unit} className="tow-train-slot">
              <button
                type="button"
                className={ok ? 'tow-tile' : 'tow-tile tow-tile-off'}
                data-slot={slot}
                data-testid={`train-${u.id}`}
                aria-disabled={!ok}
                aria-label={t(unitTitleKey(o.unit, nation, age))}
                onClick={() => {
                  if (ok) hudActions.train?.(o.unit);
                }}
                onMouseEnter={(ev) => dock.show(o.unit, ev.currentTarget)}
                onFocus={(ev) => dock.show(o.unit, ev.currentTarget)}
                onBlur={dock.hide}
              >
                <TileKey slot={slot} />
                {o.batch > 1 && <span className="tow-tile-badge">{t('hud.batch', { count: formatNumber(o.batch) })}</span>}
                <UnitIcon id={unitForm(nation, age, o.unit)!.id} className="tow-icon tow-tile-icon" />
                <span className="tow-tile-name">{t(unitTitleKey(o.unit, nation, age))}</span>
                <TilePrice price={o.price} stock={e.stock} compact />
              </button>
              {o.upgrade && <UnitUpgradeChip o={o} form={unitForm(nation, age, o.unit)!} onShow={(el) => dock.show(-1 - o.unit, el)} onHide={dock.hide} />}
            </div>
          );
        })}
      </div>
      {b.queue.length > 0 && (
        <>
          <div className="tow-dock-label" title={t('hud.queueHint')}>{t('hud.queue')}</div>
          <div className="tow-queue" data-testid="queue">
            {b.queue.map((u, i) => (
              <button key={i} type="button" className="tow-queue-entry" title={t('hud.queueHint')} onClick={() => hudActions.cancelTrain?.(i)}>
                <UnitIcon id={unitForm(nation, age, u)!.id} className="tow-icon tow-queue-icon" />
                <span>{t(unitTitleKey(u, nation, age))}</span>
                {i === 0 && <span className="tow-progress" style={{ width: `${b.queueMilli / 10}%` }} />}
              </button>
            ))}
          </div>
        </>
      )}
      {/* A city's additions take the dock's last column, so its rally point sits here. */}
      {b.works && b.rallyable && (b.rally || b.queue.length === 0) && <Rally b={b} hint={b.rally ? null : t('hud.rallyHintShort')} />}
      {dock.tip && byUnit.has(dock.tip.key) && <TrainTip o={byUnit.get(dock.tip.key)!} stock={e.stock} nation={nation} age={age} at={dock.tip} />}
      {dock.tip && upgradeOf?.upgrade && <UnitUpgradeTip o={upgradeOf} form={unitForm(nation, age, upgradeOf.unit)!} stock={e.stock} at={dock.tip} />}
    </div>
  );
}

export function BuildingDock({ b, e }: { b: BuildingInfo; e: DigestMessage }) {
  const k = BUILDING_KINDS[b.kind]!;
  const own = b.owner === e.player;
  const nation = sideNation(e, b.owner);
  const city = cityStateOfSide(e, b.owner);
  const hpShare = b.maxHp > 0 ? b.hp / b.maxHp : 0;
  const showTrain = own && b.complete && b.trains.length > 0;
  return (
    <div className="tow-panel tow-dock tow-building" data-testid="building-panel">
      <div className="tow-dock-col tow-dock-status">
        <div className="tow-dock-head">
          <BuildingIcon id={k.id} className="tow-icon tow-dock-icon" />
          <div className="tow-dock-title">
            <div className="tow-panel-title">
              {t(b.greatWork ? greatWork(nation, b.greatWork.choice).nameKey : buildingNameKey(k, nation))}
              {b.capital && <span className="tow-tag">{t('hud.capital')}</span>}
              {!own && <span className="tow-tag">{city ? cityStateName(city.kind) : t('hud.enemy')}</span>}
            </div>
            <div className="tow-hint">{b.greatWork ? t(k.nameKey) : t(`build.category.${k.category}`)}</div>
          </div>
        </div>
        <div className="tow-row tow-hp-row">
          <span>{t('hud.hp')}</span>
          <span>{t('hud.hpValue', { hp: formatNumber(b.hp), max: formatNumber(b.maxHp) })}</span>
        </div>
        <div className="tow-bar">
          <span className={hpShare < 0.34 ? 'tow-bar-fill tow-bar-low' : 'tow-bar-fill'} style={{ width: `${Math.round(hpShare * 100)}%` }} />
        </div>
        {b.assimilateSeconds > 0 && <div className="tow-row tow-short">{t('hud.assimilating', { seconds: formatNumber(b.assimilateSeconds) })}</div>}
        {b.complete && b.hp === 0 && <div className="tow-row tow-short">{t('hud.fallen')}</div>}
        {!b.complete && (
          <>
            <div className="tow-row" data-testid="construction">
              {t('hud.construction', { percent: formatPercent(b.progressMilli) })}
            </div>
            <div className="tow-bar">
              <span className="tow-bar-fill tow-bar-build" style={{ width: `${b.progressMilli / 10}%` }} />
            </div>
          </>
        )}
        {b.maxWorkers > 0 && (
          <div className="tow-row">
            <span>{t('hud.workers')}</span>
            <span data-testid="workers">
              {k.workers
                ? t('hud.workersResource', { count: formatNumber(b.workers), max: formatNumber(b.maxWorkers), resource: t(resourceNameKey(k.workers.resource)) })
                : t('hud.workersValue', { count: formatNumber(b.workers), max: formatNumber(b.maxWorkers) })}
            </span>
          </div>
        )}
        {own && b.complete && k.workersInside && (
          <>
            <div className="tow-slots" data-testid="worker-slots" title={t('hud.workersInsideHint')}>
              {Array.from({ length: b.maxWorkers }, (_, i) => (
                <span key={i} className={i < b.workers ? 'tow-slot tow-slot-full' : 'tow-slot'} />
              ))}
            </div>
          </>
        )}
        {b.brings && b.assimilateSeconds === 0 && <BringsSection brings={b.brings} />}
        {b.city && <StabilitySection city={b.city} />}
        {b.police && <PoliceSection p={b.police} />}
        {b.harbor && <HarborSection h={b.harbor} />}
        {b.siege && <SiegeSection s={b.siege} />}
        {b.guild && <PartySection g={b.guild} />}
        <GreatWorkSection b={b} e={e} />
        {own && b.complete && b.kind === HERO_HALL_KIND && <HeroSection e={e} />}
      </div>

      {b.cityBuildings.length > 0 && (
        <div className="tow-dock-col tow-dock-city">
          <div className="tow-dock-label">{t('hud.cityBuildings')}</div>
          {b.cityBuildings.map((row) => {
            const kind = BUILDING_KINDS[row.kind]!;
            const jobs = kind.workers;
            return (
              <div key={row.kind} className="tow-row tow-city-row" data-testid={`city-building-${kind.id}`}>
                <span className="tow-city-name">
                  <BuildingIcon id={kind.id} className="tow-icon tow-icon-sm tow-city-icon" />
                  {t(buildingNameKey(kind, nation))}
                </span>
                <span className={row.slots > 0 && row.workers < row.slots ? 'tow-jobs-open' : undefined}>
                  {jobs && row.slots > 0
                    ? t('hud.cityBuildingJobs', { count: formatNumber(row.count), workers: formatNumber(row.workers), max: formatNumber(row.slots), resource: t(resourceNameKey(jobs.resource)) })
                    : t('hud.cityBuildingCount', { count: formatNumber(row.count) })}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {showTrain && <TrainSection b={b} e={e} />}
      {own && b.upgrades && !b.harbor && !b.siege && b.kind !== TEMPLE_KIND && <BuildingUpgrades b={b} e={e} />}
      {own && b.upgrades && b.kind === TEMPLE_KIND && <TempleUpgrade b={b} e={e} religion={religionOf(nation) ?? 'western'} />}
      {own && b.upgrades && b.siege && <SiegeWorksUpgrade b={b} e={e} />}
      {own && b.guild && <Expeditions g={b.guild} e={e} />}
      {own && b.harbor && <HarborTabs b={b} e={e} />}
      {own && b.works && <CityWorks b={b} e={e} />}
      {own && b.complete && b.police && <WatchUpgrade p={b.police} e={e} />}

      {own && !b.works && (
        <div className="tow-dock-col tow-dock-actions">
          {b.rallyable && <Rally b={b} hint={t('hud.rallyHint')} />}
          {k.id === 'library' && b.complete && (
            <button type="button" className="tow-action" onClick={() => gameStore.setState({ modal: 'tech' })}>
              {t('hud.techTree')}
            </button>
          )}
          {!(k.category === 'city' && b.complete) && (
            <button type="button" className="tow-remove" data-testid="demolish" onClick={() => hudActions.demolish?.(b.handle)}>
              <ActionIcon id={b.complete ? 'demolish' : 'cancelBuild'} />
              <span className="tow-remove-text">
                <span className="tow-remove-name">{b.complete ? t('hud.demolish') : t('hud.cancelBuild')}</span>
                <span className="tow-remove-hint">{b.complete ? t('hud.demolishHint') : t('hud.cancelBuildHint')}</span>
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
