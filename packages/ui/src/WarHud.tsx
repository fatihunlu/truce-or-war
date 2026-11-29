/**
 * Ages and war HUD: match panel (clock, age, research, diplomacy), command
 * palette, tech tree, score view, event feed and the end screen. All text
 * comes from the catalog; tech effects are rendered from content data so
 * they never drift from the values.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AGES, NATIONS, RESEARCH_FIELDS, RESOURCES, TECHS, VICTORY, fieldNameKey, resourceNameKey, type TechEffect } from '@truce-or-war/content';
import type { CityStatus, DigestMessage, SideInfo } from '@truce-or-war/protocol';
import { formatNumber, t } from './i18n/index.js';
import { gameStore, hudActions, useGame, type SoundId } from './game-store.js';
import { SavesPanel } from './SavesPanel.js';
import { AgeIcon, MenuGlyph, NationFlag } from './menu-icons.js';
import { ActionIcon, BuildingIcon, ResourceIcon, UnitIcon, type ActionIconId } from './icons.js';
import { ModalClose } from './modal.js';
import { TilePrice } from './dock-tip.js';
import { feedStore, pruneFeed, pushFeed, useFeed, type FeedItem, type Place } from './alerts.js';

const TICKS_PER_SECOND = 20;

function clock(ticks: number): string {
  const s = Math.floor(ticks / TICKS_PER_SECOND);
  return t('hud.clockValue', { minutes: formatNumber(Math.floor(s / 60)), seconds: String(s % 60).padStart(2, '0') });
}

function percent(milli: number): string {
  return new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 0 }).format(milli / 1000);
}

function codeText(code: string): string {
  return code === 'ok' ? t('place.ok') : t(code);
}

function sideName(s: SideInfo): string {
  return t('hud.sideName', { side: formatNumber(s.player + 1), nation: t(NATIONS[s.nation]?.nameKey ?? 'nation.turkiye.name') });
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

function costOf(cost: Partial<Record<string, number>>): number[] {
  return RESOURCES.map((r) => cost[r] ?? 0);
}

/* --------------------------------------------------------------- panels */

function RelationTag({ s }: { s: SideInfo }) {
  if (s.teammate) return <span className="tow-tag tow-ally">{t('diplomacy.teammate')}</span>;
  if (s.relation === 'war') return <span className="tow-tag tow-war">{t('diplomacy.war')}</span>;
  if (s.relation === 'alliance') return <span className="tow-tag tow-ally">{t('diplomacy.alliance')}</span>;
  return <span className="tow-tag">{t('diplomacy.neutral')}</span>;
}

/** An offer waiting for the player's answer. */
function IncomingOffer({ s }: { s: SideInfo }) {
  if (!s.incoming) return null;
  return (
    <div className="tow-offer" data-testid={`offer-${s.player}`}>
      <div>{t(`diplomacy.offer.${s.incoming}`, { side: sideName(s) })}</div>
      <div className="tow-buttons">
        <button type="button" className="tow-dip-action tow-dip-good" data-testid={`accept-${s.player}`} onClick={() => hudActions.respond?.(s.player, true)}>
          <ActionIcon id="accept" />
          {t('diplomacy.accept')}
        </button>
        <button type="button" className="tow-dip-action" data-testid={`decline-${s.player}`} onClick={() => hudActions.respond?.(s.player, false)}>
          <ActionIcon id="decline" />
          {t('diplomacy.decline')}
        </button>
      </div>
    </div>
  );
}

/** A side's age: its emblem and short name, with the full name on hover. */
function AgeTag({ age }: { age: number }) {
  const a = AGES[age];
  if (!a) return null;
  return (
    <span className={`tow-tag tow-age-tag tow-age-${a.id}`} title={t('hud.sideAge', { age: t(a.nameKey) })}>
      <AgeIcon id={a.id} className="tow-icon tow-age-tag-icon" />
      {t(`age.${a.id}.short`)}
    </span>
  );
}

/** The compact list in the match panel: who stands where, which age they are in, and offers to answer. */
function Relations({ e }: { e: DigestMessage }) {
  return (
    <div className="tow-diplomacy" data-testid="relations">
      {e.sides
        .filter((s) => s.relation !== 'self')
        .map((s) => (
          <div key={s.player}>
            <div className="tow-row tow-side">
              <span className="tow-side-name">
                <NationFlag id={NATIONS[s.nation]?.id ?? ''} className="tow-flag tow-flag-sm" />
                {sideName(s)}
              </span>
              <span className="tow-side-tags">
                <AgeTag age={s.age} />
                {s.trading && <span className="tow-tag">{t('diplomacy.trading')}</span>}
                <RelationTag s={s} />
              </span>
            </div>
            <IncomingOffer s={s} />
          </div>
        ))}
    </div>
  );
}

function Action({ id, icon, code, label, hint, onClick, tone }: { id: string; icon: ActionIconId; code: string; label: string; hint: string; onClick: () => void; tone?: 'good' | 'danger' }) {
  return (
    <button type="button" className={`tow-dip-action${tone ? ` tow-dip-${tone}` : ''}`} data-testid={id} disabled={code !== 'ok'} title={code === 'ok' ? hint : t(code)} onClick={onClick}>
      <ActionIcon id={icon} />
      {label}
    </button>
  );
}

function SideDiplomacy({ s }: { s: SideInfo }) {
  // War and betrayal take a second click.
  const [confirm, setConfirm] = useState<'war' | 'break' | null>(null);
  const a = s.actions;
  const p = s.player;
  return (
    <div className="tow-dip-side" data-testid={`side-${p}`}>
      <div className="tow-row">
        <span className="tow-panel-title tow-side-name">
          <NationFlag id={NATIONS[s.nation]?.id ?? ''} className="tow-flag tow-flag-sm" />
          {sideName(s)}
        </span>
        <span className="tow-side-tags">
          <AgeTag age={s.age} />
          {s.trading && <span className="tow-tag">{t('diplomacy.trading')}</span>}
          <RelationTag s={s} />
        </span>
      </div>
      <div className="tow-row tow-hint">
        <span>{t('diplomacy.score')}</span>
        <span data-testid={`score-${p}`}>{formatNumber(s.relationScore)}</span>
      </div>
      <div className="tow-meter tow-meter-center">
        <span className="tow-meter-fill" style={{ left: `${Math.min(50, 50 + s.relationScore / 2)}%`, width: `${Math.abs(s.relationScore) / 2}%`, background: s.relationScore >= 0 ? '#8ee59a' : '#e8675e' }} />
      </div>
      {s.outgoing && <div className="tow-hint">{t(`diplomacy.waiting.${s.outgoing}`)}</div>}
      {s.answer && (
        <div className="tow-hint" data-testid={`answer-${p}`}>
          {t('diplomacy.lastAnswer', { offer: t(`diplomacy.kind.${s.answer.proposal}`), reason: t(`diplomacy.reason.${s.answer.reason}`) })}
        </div>
      )}
      <IncomingOffer s={s} />
      <div className="tow-buttons">
        {s.relation === 'war' && <Action id={`propose-peace-${p}`} icon="peace" code={a.peace} label={t('diplomacy.proposePeace')} hint={t('diplomacy.peaceHint')} onClick={() => hudActions.propose?.(p, 'peace')} tone="good" />}
        {s.relation === 'neutral' &&
          (confirm === 'war' ? (
            <button type="button" className="tow-dip-action tow-dip-danger tow-dip-confirm" data-testid={`confirm-war-${p}`} onClick={() => { hudActions.declareWar?.(p); setConfirm(null); }}>
              <ActionIcon id="attack" />
              {t('diplomacy.confirm')}
            </button>
          ) : (
            <Action id={`declare-war-${p}`} icon="attack" code={a.declareWar} label={t('diplomacy.declareWar')} hint={t('diplomacy.neutralHint')} onClick={() => setConfirm('war')} tone="danger" />
          ))}
        {s.relation === 'neutral' && <Action id={`propose-alliance-${p}`} icon="alliance" code={a.alliance} label={t('diplomacy.proposeAlliance')} hint={t('diplomacy.allianceHint')} onClick={() => hudActions.propose?.(p, 'alliance')} tone="good" />}
        {s.relation === 'alliance' &&
          (confirm === 'break' ? (
            <button type="button" className="tow-dip-action tow-dip-danger tow-dip-confirm" data-testid={`confirm-break-${p}`} onClick={() => { hudActions.breakAlliance?.(p); setConfirm(null); }}>
              <ActionIcon id="breakAlliance" />
              {t('diplomacy.confirmBreak')}
            </button>
          ) : (
            <Action id={`break-alliance-${p}`} icon="breakAlliance" code={a.breakAlliance} label={t('diplomacy.breakAlliance')} hint={t('diplomacy.breakHint')} onClick={() => setConfirm('break')} tone="danger" />
          ))}
        {s.relation !== 'war' &&
          (s.trading ? (
            <Action id={`cancel-trade-${p}`} icon="cancelTrade" code={a.cancelTrade} label={t('diplomacy.cancelTrade')} hint={t('diplomacy.cancelTradeHint')} onClick={() => hudActions.cancelTrade?.(p)} />
          ) : (
            <Action id={`propose-trade-${p}`} icon="trade" code={a.trade} label={t('diplomacy.proposeTrade')} hint={t('diplomacy.tradeHint')} onClick={() => hudActions.propose?.(p, 'trade')} tone="good" />
          ))}
      </div>
    </div>
  );
}

function DiplomacyPanel({ e }: { e: DigestMessage }) {
  return (
    <div className="tow-modal tow-modal-small" data-testid="diplomacy">
      <div className="tow-modal-head">
        <span className="tow-panel-title">{t('diplomacy.panelTitle')}</span>
        <ModalClose testId="close-diplomacy" />
      </div>
      {e.sides
        .filter((s) => s.relation !== 'self')
        .map((s) => (
          <SideDiplomacy key={s.player} s={s} />
        ))}
    </div>
  );
}

function MatchPanel({ e }: { e: DigestMessage }) {
  const paused = useGame((s) => s.paused);
  const a = e.ageInfo;
  const r = e.research;
  const age = AGES[a.age]!;
  const self = e.sides.find((s) => s.relation === 'self');
  const m = e.match;
  const share = self && m.landTiles > 0 ? Math.floor((self.tiles * 1000) / m.landTiles) : 0;
  return (
    <div className="tow-panel tow-match" data-testid="match-panel">
      <div className="tow-match-top">
        <span className="tow-clock" data-testid="clock">{clock(e.tick)}</span>
        <span className="tow-hint">{t('hud.timeLimit', { limit: clock(e.match.timeLimitTicks) })}</span>
        <button type="button" className="tow-iconbtn" data-testid="toggle-pause" title={t('hud.pauseKey')} aria-label={paused ? t('hud.resume') : t('hud.pause')} onClick={() => hudActions.togglePause?.()}>
          <MenuGlyph id={paused ? 'play' : 'pause'} className="tow-icon tow-iconbtn-icon" />
        </button>
      </div>

      <div className={`tow-age-banner tow-age-${age.id}`}>
        <AgeIcon id={age.id} className="tow-icon tow-age-icon" />
        <div className="tow-age-text">
          <div className="tow-match-label">{t('hud.ageLabel')}</div>
          <div className="tow-age-name" data-testid="age">{t(age.nameKey)}</div>
        </div>
        {a.advancing && <span className="tow-age-progress">{percent(a.progressMilli)}</span>}
      </div>
      {a.advancing && (
        <div className="tow-bar tow-bar-thin">
          <span className="tow-bar-fill tow-bar-build" style={{ width: `${a.progressMilli / 10}%` }} />
        </div>
      )}
      <QuickAdvance e={e} />

      {r.active.length > 0 && (
        <div data-testid="researching">
          {r.active.map((a) => (
            <div key={a.library} className="tow-research" data-testid={`researching-${TECHS[a.tech]!.id}`} title={t(TECHS[a.tech]!.descKey)}>
              <ResourceIcon id="knowledge" className="tow-icon tow-research-icon" />
              <div className="tow-research-text">
                <div className="tow-row">
                  <span>{t(TECHS[a.tech]!.nameKey)}</span>
                  <span className="tow-hint">{percent(a.progressMilli)}</span>
                </div>
                <div className="tow-bar tow-bar-thin">
                  <span className="tow-bar-fill" style={{ width: `${a.progressMilli / 10}%` }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="tow-match-actions">
        <button type="button" data-testid="open-tech-tree" title={t('hud.techTreeKey')} onClick={() => gameStore.setState({ modal: 'tech' })}>
          <MenuGlyph id="tree" className="tow-icon tow-match-action-icon" />
          <span>{t('hud.techTree')}</span>
        </button>
        <button type="button" data-testid="open-score" title={t('hud.scoreKey')} onClick={() => gameStore.setState({ modal: 'score' })}>
          <MenuGlyph id="trophy" className="tow-icon tow-match-action-icon" />
          <span>{t('hud.score')}</span>
        </button>
        <button type="button" data-testid="open-saves" onClick={() => gameStore.setState({ modal: 'saves', saveNotice: null })}>
          <MenuGlyph id="menu" className="tow-icon tow-match-action-icon" />
          <span>{t('save.open')}</span>
        </button>
      </div>

      {e.cityStatus.length > 0 && (
        <div data-testid="city-list" className="tow-match-section">
          <div className="tow-match-label">{t('city.title')}</div>
          {e.cityStatus.map((c, i) => (
            <CityRow key={c.handle} city={c} index={i} />
          ))}
        </div>
      )}

      <div className="tow-match-section">
        <div className="tow-match-label">{t('diplomacy.title')}</div>
        <Relations e={e} />
        <button type="button" className="tow-action tow-match-diplomacy" data-testid="open-diplomacy" title={t('diplomacy.key')} onClick={() => gameStore.setState({ modal: 'diplomacy' })}>
          <span className="tow-match-action-inline">
            <MenuGlyph id="pact" className="tow-icon tow-match-action-icon" />
            {t('diplomacy.panelTitle')}
          </span>
        </button>
      </div>

      <div className="tow-match-section tow-victory" data-testid="victory-progress">
        <div className="tow-row">
          <span className="tow-match-action-inline">
            <MenuGlyph id="map" className="tow-icon tow-match-action-icon" />
            {t('victory.territoryShare')}
          </span>
          <span className="tow-hint">{t('victory.shareValue', { have: percent(share), need: percent(m.territoryShareMilli) })}</span>
        </div>
        <div className="tow-bar tow-bar-thin">
          <span className="tow-bar-fill tow-bar-territory" style={{ width: `${Math.min(100, m.territoryShareMilli > 0 ? (share * 100) / m.territoryShareMilli : 0)}%` }} />
        </div>
        {m.territoryHeldSeconds > 0 && <div className="tow-row tow-ok">{t('victory.territoryHolding', { have: formatNumber(m.territoryHeldSeconds), need: formatNumber(m.territoryNeedSeconds) })}</div>}
        {m.capitalHeldSeconds > 0 && <div className="tow-row tow-ok">{t('victory.capitalHolding', { have: formatNumber(m.capitalHeldSeconds), need: formatNumber(m.capitalNeedSeconds) })}</div>}
        {m.capitalLostSeconds > 0 && <div className="tow-row tow-short">{t('victory.capitalLost', { have: formatNumber(m.capitalLostSeconds), need: formatNumber(m.capitalNeedSeconds) })}</div>}
      </div>
    </div>
  );
}

/** One-click age advancement on the main screen; the tooltip lists what is still missing. */
function QuickAdvance({ e }: { e: DigestMessage }) {
  const a = e.ageInfo;
  const next = AGES[a.age + 1];
  if (!next) return null;
  if (a.advancing) {
    return (
      <div className="tow-row tow-advance-row">
        <span className="tow-hint">{t('age.advancingTo', { name: t(next.nameKey) })}</span>
        <button type="button" data-testid="quick-cancel-advance" onClick={() => hudActions.cancelAdvance?.()}>
          {t('hud.cancel')}
        </button>
      </div>
    );
  }
  const missing = [
    a.haveTechs < a.needTechs && t('age.needTechsValue', { have: formatNumber(a.haveTechs), need: formatNumber(a.needTechs) }),
    a.haveFields < a.needFields && t('age.needFieldsValue', { have: formatNumber(a.haveFields), need: formatNumber(a.needFields) }),
    a.havePrevious < a.needPrevious && t('age.needPreviousValue', { have: formatNumber(a.havePrevious), need: formatNumber(a.needPrevious), age: t(AGES[a.age]!.nameKey) }),
  ].filter((x): x is string => typeof x === 'string');
  const ready = a.code === 'ok';
  const title = ready ? next.effects.map(effectText).join(' · ') : [codeText(a.code), ...missing].join('\n');
  return (
    <button type="button" className={ready ? 'tow-advance-quick tow-available' : 'tow-advance-quick'} data-testid="quick-advance-age" disabled={!ready} title={title} onClick={() => hudActions.advanceAge?.()}>
      <AgeIcon id={next.id} className="tow-icon tow-advance-icon" />
      <span className="tow-advance-text">
        <span className="tow-advance-name">{t('age.advanceTo', { name: t(next.nameKey) })}</span>
        <TilePrice price={costOf(next.advance.cost)} stock={e.stock} />
      </span>
    </button>
  );
}

function CityRow({ city, index }: { city: CityStatus; index: number }) {
  return (
    <div className="tow-city" data-testid={`city-${index}`} title={t(`city.effect.${city.state}`)}>
      <div className="tow-row">
        <span className="tow-match-action-inline">
          <BuildingIcon id="city_center" className="tow-icon tow-city-glyph" />
          {city.capital ? t('hud.capital') : t('city.number', { number: formatNumber(index + 1) })}
        </span>
        <span className={city.state === 'calm' ? 'tow-ok' : 'tow-short'}>{t(`city.state.${city.state}`)}</span>
      </div>
      <div className="tow-meter">
        <span className={`tow-meter-fill tow-${city.state}`} style={{ width: `${city.stability}%` }} />
      </div>
      {city.loseSeconds > 0 && <div className="tow-short">{t('city.revoltTimer', { seconds: formatNumber(city.loseSeconds) })}</div>}
    </div>
  );
}

/* --------------------------------------------------------------- modals */

function TechTree({ e }: { e: DigestMessage }) {
  const a = e.ageInfo;
  const r = e.research;
  const next = AGES[a.age + 1];
  return (
    <div className="tow-modal" data-testid="tech-tree">
      <div className="tow-modal-head">
        <span className="tow-panel-title">{t('hud.techTree')}</span>
        <ModalClose testId="close-modal" />
      </div>
      {r.libraries === 0 ? (
        <div className="tow-short">{t('research.notLibrary')}</div>
      ) : (
        <div className="tow-hint" data-testid="research-slots" title={t('research.slotsHint')}>
          {t('research.slots', { busy: formatNumber(r.active.length), total: formatNumber(r.libraries) })}
        </div>
      )}
      {r.active.map((a) => (
        <div key={a.library} className="tow-research-card">
          <div className="tow-research-card-text">
            <span>{t('research.inProgress', { name: t(TECHS[a.tech]!.nameKey), percent: percent(a.progressMilli) })}</span>
            <div className="tow-bar">
              <div className="tow-bar-fill" style={{ width: `${a.progressMilli / 10}%` }} />
            </div>
          </div>
          <button type="button" className="tow-stop" data-testid={`cancel-research-${TECHS[a.tech]!.id}`} title={t('hud.stopResearchHint')} onClick={() => hudActions.cancelResearch?.(a.library)}>
            <ActionIcon id="stop" />
            {t('hud.stopResearch')}
          </button>
        </div>
      ))}
      <div className="tow-tree" style={{ gridTemplateColumns: `90px repeat(${RESEARCH_FIELDS.length}, 1fr)` }}>
        <span />
        {RESEARCH_FIELDS.map((f) => (
          <span key={f} className="tow-tree-field">{t(fieldNameKey(f))}</span>
        ))}
        {AGES.map((age, ai) => (
          <AgeRow key={age.id} ageIndex={ai} e={e} />
        ))}
      </div>
      <div className="tow-advance" data-testid="age-advance">
        {next ? (
          <>
            <div className="tow-panel-title">{t('age.next', { name: t(next.nameKey) })}</div>
            <div className={a.haveTechs >= a.needTechs ? 'tow-ok' : 'tow-short'}>{t('age.needTechsValue', { have: formatNumber(a.haveTechs), need: formatNumber(a.needTechs) })}</div>
            <div className={a.haveFields >= a.needFields ? 'tow-ok' : 'tow-short'}>{t('age.needFieldsValue', { have: formatNumber(a.haveFields), need: formatNumber(a.needFields) })}</div>
            <div className={a.havePrevious >= a.needPrevious ? 'tow-ok' : 'tow-short'}>
              {t('age.needPreviousValue', { have: formatNumber(a.havePrevious), need: formatNumber(a.needPrevious), age: t(AGES[a.age]!.nameKey) })}
            </div>
            <Price price={costOf(next.advance.cost)} stock={e.stock} />
            <div className="tow-hint">{next.effects.map(effectText).join(' · ')}</div>
            {a.advancing ? (
              <div className="tow-row">
                <span>{t('age.advancing', { percent: percent(a.progressMilli) })}</span>
                <button type="button" onClick={() => hudActions.cancelAdvance?.()}>
                  {t('hud.cancel')}
                </button>
              </div>
            ) : (
              <button type="button" data-testid="advance-age" disabled={a.code !== 'ok'} title={codeText(a.code)} onClick={() => hudActions.advanceAge?.()}>
                {t('age.advance')}
              </button>
            )}
          </>
        ) : (
          <div>{t('age.final')}</div>
        )}
      </div>
    </div>
  );
}

function AgeRow({ ageIndex, e }: { ageIndex: number; e: DigestMessage }) {
  const age = AGES[ageIndex]!;
  return (
    <>
      <span className={ageIndex <= e.ageInfo.age ? 'tow-tree-age' : 'tow-tree-age tow-locked'}>{t(age.nameKey)}</span>
      {RESEARCH_FIELDS.map((f) => (
        <div key={f} className="tow-tree-cell">
          {TECHS.map((tech, i) => ({ tech, i }))
            .filter(({ tech }) => tech.field === f && tech.age === age.id)
            .map(({ tech, i }) => {
              const code = e.research.status[i] ?? 'research.age';
              const current = e.research.active.some((a) => a.tech === i);
              const cls = code === 'research.done' ? 'tow-tech tow-done' : current ? 'tow-tech tow-current' : code === 'ok' ? 'tow-tech tow-available' : 'tow-tech';
              return (
                <button
                  key={tech.id}
                  type="button"
                  className={cls}
                  data-testid={`tech-${tech.id}`}
                  disabled={code !== 'ok'}
                  title={`${t(tech.descKey)}\n${codeText(code)}`}
                  onClick={() => hudActions.research?.(i)}
                >
                  <span className="tow-build-name">{t(tech.nameKey)}</span>
                  {tech.requires.length > 0 && (
                    <span className="tow-hint">{t('research.requiresList', { list: tech.requires.map((id) => t(TECHS.find((x) => x.id === id)!.nameKey)).join(', ') })}</span>
                  )}
                  <span className="tow-effects">{tech.effects.map(effectText).join(' · ')}</span>
                  {code !== 'research.done' && <Price price={costOf(tech.cost)} stock={e.stock} />}
                </button>
              );
            })}
        </div>
      ))}
    </>
  );
}

type ScorePart = 'economy' | 'culture' | 'territory' | 'military';

/** The score's parts, each with its emblem and how its points are earned (content VICTORY.score). */
const SCORE_PARTS: readonly { readonly part: ScorePart; readonly icon: () => ReactNode; readonly hint: () => string }[] = [
  { part: 'economy', icon: () => <ResourceIcon id="wealth" className="tow-icon tow-score-icon" />, hint: () => t('score.economyHint', { per: formatNumber(VICTORY.score.gatheredPerPoint) }) },
  { part: 'culture', icon: () => <ResourceIcon id="culture" className="tow-icon tow-score-icon" />, hint: () => t('score.cultureHint', { per: formatNumber(VICTORY.score.culturePerPoint) }) },
  { part: 'territory', icon: () => <MenuGlyph id="map" className="tow-icon tow-score-icon" />, hint: () => t('score.territoryHint', { per: formatNumber(VICTORY.score.tilesPerPoint) }) },
  { part: 'military', icon: () => <UnitIcon id="swordsman" className="tow-icon tow-score-icon" />, hint: () => t('score.militaryHint', { per: formatNumber(VICTORY.score.killValuePerPoint) }) },
];

/** One score figure with a bar against the best in its column. */
function ScoreCell({ value, best }: { value: number; best: number }) {
  return (
    <td className="tow-score-cell">
      <span className="tow-score-value">{formatNumber(value)}</span>
      <span className="tow-score-bar">
        <span style={{ width: `${best > 0 ? (value * 100) / best : 0}%` }} />
      </span>
    </td>
  );
}

/**
 * Standings: rank, flag and side, each part of the score with its emblem and
 * a bar against the leader, the age reached (by name, with its points), and
 * the total. Header tooltips say how each part is earned.
 */
function ScoreTable({ e }: { e: DigestMessage }) {
  const rows = [...e.sides].sort((a, b) => b.score.total - a.score.total || a.player - b.player);
  const best = (part: ScorePart | 'total'): number => Math.max(0, ...rows.map((r) => r.score[part]));
  return (
    <table className="tow-score" data-testid="score-table">
      <thead>
        <tr>
          <th className="tow-score-rank">{t('score.rank')}</th>
          <th className="tow-score-side">{t('score.side')}</th>
          {SCORE_PARTS.map((c) => (
            <th key={c.part} title={c.hint()}>
              <span className="tow-score-head">
                {c.icon()}
                {t(`score.${c.part}`)}
              </span>
            </th>
          ))}
          <th title={t('score.ageHint', { points: formatNumber(VICTORY.score.agePoints) })}>
            <span className="tow-score-head">
              <AgeIcon id="classical" className="tow-icon tow-score-icon" />
              {t('score.age')}
            </span>
          </th>
          <th className="tow-score-total" title={t('score.totalHint')}>
            <span className="tow-score-head">
              <MenuGlyph id="trophy" className="tow-icon tow-score-icon" />
              {t('score.total')}
            </span>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((s, i) => {
          const age = AGES[s.age];
          return (
            <tr key={s.player} className={s.relation === 'self' ? 'tow-self' : ''} data-testid={`score-row-${s.player}`}>
              <td className="tow-score-rank">{i === 0 ? <MenuGlyph id="trophy" className="tow-icon tow-score-leader" /> : formatNumber(i + 1)}</td>
              <td className="tow-score-side">
                <span className="tow-side-name">
                  <NationFlag id={NATIONS[s.nation]?.id ?? ''} className="tow-flag tow-flag-sm" />
                  <span>
                    {sideName(s)}
                    {s.relation === 'self' && <span className="tow-score-you">{t('score.you')}</span>}
                  </span>
                </span>
              </td>
              {SCORE_PARTS.map((c) => (
                <ScoreCell key={c.part} value={s.score[c.part]} best={best(c.part)} />
              ))}
              <td className="tow-score-cell" title={age ? t(age.nameKey) : undefined}>
                {age && (
                  <span className={`tow-score-age tow-age-${age.id}`}>
                    <AgeIcon id={age.id} className="tow-icon tow-score-icon" />
                    {t(`age.${age.id}.short`)}
                  </span>
                )}
                <span className="tow-score-points">{t('score.points', { value: formatNumber(s.score.age) })}</span>
              </td>
              <td className="tow-score-cell tow-score-total">
                <span className="tow-score-value">{formatNumber(s.score.total)}</span>
                <span className="tow-score-bar tow-score-bar-total">
                  <span style={{ width: `${best('total') > 0 ? (s.score.total * 100) / best('total') : 0}%` }} />
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function ScoreView({ e }: { e: DigestMessage }) {
  return (
    <div className="tow-modal tow-modal-score" data-testid="score-view">
      <div className="tow-modal-head">
        <span className="tow-panel-title">{t('hud.score')}</span>
        <ModalClose testId="close-score" />
      </div>
      <ScoreTable e={e} />
      <div className="tow-hint">{t('score.limitHint', { limit: clock(e.match.timeLimitTicks) })}</div>
    </div>
  );
}

function EndScreen({ e }: { e: DigestMessage }) {
  const won = e.match.winner === e.player;
  useEffect(() => hudActions.sound?.(won ? 'victory' : 'defeat'), [won]);
  const winner = e.sides.find((s) => s.player === e.match.winner);
  return (
    <div className="tow-end" data-testid="end-screen">
      <div className="tow-modal tow-modal-score">
        <div className={won ? 'tow-end-title tow-ok' : 'tow-end-title tow-short'} data-testid="end-title">
          {won ? t('end.victory') : t('end.defeat')}
        </div>
        <div data-testid="end-reason">{t(`end.reason.${e.match.reason}`, { side: winner ? sideName(winner) : '' })}</div>
        <div className="tow-hint">{t('end.time', { time: clock(e.tick) })}</div>
        <ScoreTable e={e} />
        <div className="tow-buttons">
          <button type="button" onClick={() => hudActions.downloadReplay?.()}>
            {t('debug.downloadReplay')}
          </button>
          <button type="button" data-testid="play-again" onClick={() => hudActions.playAgain?.()}>
            {t('end.playAgain')}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ event feed */

/** Techs that were being researched before and are researched now. */
function finishedResearch(p: DigestMessage, e: DigestMessage): number[] {
  return p.research.active.map((a) => a.tech).filter((tech) => e.research.status[tech] === 'research.done');
}

/** The most important thing that just happened, as a sound. */
function eventSound(p: DigestMessage, e: DigestMessage): SoundId {
  const worse = e.cityStatus.some((c) => c.state === 'revolt' && p.cityStatus.find((x) => x.handle === c.handle)?.state !== 'revolt');
  const lost = p.cityStatus.some((x) => !e.cityStatus.some((y) => y.handle === x.handle));
  if (worse || lost || (e.match.capitalLostSeconds > 0 && p.match.capitalLostSeconds === 0)) return 'alarm';
  if (e.sides.some((s) => s.relation === 'war' && p.sides.find((x) => x.player === s.player)?.relation !== 'war')) return 'war';
  if (e.ageInfo.age > p.ageInfo.age) return 'age';
  if (finishedResearch(p, e).length > 0) return 'research';
  return 'notice';
}

/** The middle of a city's City Center, in tile units. */
function cityPlace(c: CityStatus): Place {
  return { x: c.tileX + 0.5, z: c.tileY + 0.5 };
}

/** Notable events between two digests, each with the place it happened when it has one. */
export function digestEvents(p: DigestMessage, e: DigestMessage): FeedItem[] {
  const add: FeedItem[] = [];
  const info = (text: string, place: Place | null = null): void => void add.push({ text, tone: 'info', place });
  const danger = (text: string, place: Place | null = null): void => void add.push({ text, tone: 'danger', place });
  for (const s of e.sides) {
    const before = p.sides.find((x) => x.player === s.player);
    if (!before) continue;
    if (before.relation !== 'war' && s.relation === 'war') danger(t('event.war', { side: sideName(s) }));
    if (before.relation === 'war' && s.relation === 'neutral') info(t('event.peace', { side: sideName(s) }));
    if (before.relation !== 'alliance' && s.relation === 'alliance') info(t('event.alliance', { side: sideName(s) }));
    if (before.relation === 'alliance' && s.relation !== 'alliance') danger(t('event.allianceEnded', { side: sideName(s) }));
    if (!before.trading && s.trading) info(t('event.trade', { side: sideName(s) }));
    if (before.trading && !s.trading) info(t('event.tradeEnded', { side: sideName(s) }));
    if (!before.incoming && s.incoming) info(t(`diplomacy.offer.${s.incoming}`, { side: sideName(s) }));
    if (s.answer && s.answer.seq !== before.answer?.seq && s.answer.reason !== 'accepted') {
      info(t('event.answer', { side: sideName(s), offer: t(`diplomacy.kind.${s.answer.proposal}`), reason: t(`diplomacy.reason.${s.answer.reason}`) }));
    }
    if (s.age > before.age) info(s.relation === 'self' ? t('event.ageSelf', { age: t(AGES[s.age]!.nameKey) }) : t('event.ageOther', { side: sideName(s), age: t(AGES[s.age]!.nameKey) }));
  }
  for (const tech of finishedResearch(p, e)) info(t('event.researched', { name: t(TECHS[tech]!.nameKey) }));
  for (const city of e.cityStatus) {
    const before = p.cityStatus.find((x) => x.handle === city.handle);
    if (!before || before.state === city.state) {
      if (before && !before.policeOnDuty && city.policeOnDuty) info(t('event.policeOnDuty'), cityPlace(city));
      continue;
    }
    (city.state === 'calm' ? info : danger)(t(`event.city.${city.state}`), cityPlace(city));
  }
  const gone = p.cityStatus.filter((x) => !e.cityStatus.some((y) => y.handle === x.handle));
  // A city gone while its revolt was about to end the count was lost to rebels, not to an enemy.
  const independent = gone.find((x) => x.state === 'revolt' && x.loseSeconds <= 2);
  if (independent) danger(t('event.cityIndependent'), cityPlace(independent));
  // Only finished cities count: `cities` also counts City Center foundations, which are not cities yet.
  else if (gone[0]) danger(t('event.cityLost'), cityPlace(gone[0]));
  const gained = e.cityStatus.find((x) => !p.cityStatus.some((y) => y.handle === x.handle));
  if (gained) info(t('event.cityGained'), cityPlace(gained));
  // Food short: warn once, while there is still time before the cities lose calm.
  if (e.hungerSeconds > 0 && p.hungerSeconds < 0) danger(t('event.hunger', { seconds: formatNumber(e.hungerSeconds) }), null);
  if (e.match.capitalLostSeconds > 0 && p.match.capitalLostSeconds === 0) {
    const capital = p.cityStatus.find((x) => x.capital);
    danger(t('event.capitalLost'), capital ? cityPlace(capital) : null);
  }
  return add;
}

/** Shows the feed; events with a place are buttons that move the camera there. */
function EventFeed({ e }: { e: DigestMessage }) {
  const prev = useRef<DigestMessage | null>(null);
  const feed = useFeed((s) => s.entries);
  const stats = useGame((s) => s.settings.showStats || s.forceStats);
  useEffect(() => {
    const p = prev.current;
    prev.current = e;
    if (!p) return;
    const add = digestEvents(p, e);
    if (add.length === 0) return;
    hudActions.sound?.(eventSound(p, e));
    pushFeed(add, performance.now());
  }, [e]);
  useEffect(() => {
    const id = setInterval(() => pruneFeed(performance.now()), 500);
    return () => clearInterval(id);
  }, []);
  if (feed.length === 0) return null;
  return (
    <div className={`tow-panel tow-feed${stats ? ' is-below-stats' : ''}`} data-testid="event-feed">
      {feed.map((f) =>
        f.place ? (
          <button
            key={f.id}
            type="button"
            className={`tow-feed-item is-located is-${f.tone}`}
            title={t('event.goTo')}
            data-testid="event-feed-located"
            onClick={() => hudActions.focus?.(f.place!.x, f.place!.z)}
          >
            <span className="tow-feed-pin" aria-hidden="true" />
            {f.text}
          </button>
        ) : (
          <div key={f.id} className={`tow-feed-item is-${f.tone}`}>
            {f.text}
          </div>
        ),
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ root */

export function WarHud() {
  const e = useGame((s) => s.economy);
  const modal = useGame((s) => s.modal);
  const paused = useGame((s) => s.paused);
  useEffect(() => {
    const onKey = (ev: KeyboardEvent): void => {
      if (ev.ctrlKey || ev.altKey || ev.metaKey) return;
      const target = ev.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (ev.code === 'Pause' || (ev.code === 'Space' && target?.tagName !== 'BUTTON')) {
        ev.preventDefault();
        hudActions.togglePause?.();
        return;
      }
      if (ev.code === 'Backspace') {
        // Jump to the newest event with a place, even after its line has faded.
        const place = feedStore.getState().lastPlace;
        if (place) hudActions.focus?.(place.x, place.z);
        ev.preventDefault();
        return;
      }
      const current = gameStore.getState().modal;
      if (ev.code === 'KeyT') gameStore.setState({ modal: current === 'tech' ? null : 'tech' });
      else if (ev.code === 'KeyP') gameStore.setState({ modal: current === 'score' ? null : 'score' });
      else if (ev.code === 'KeyO') gameStore.setState({ modal: current === 'diplomacy' ? null : 'diplomacy' });
      else if (ev.code === 'Escape' && current) gameStore.setState({ modal: null });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  if (!e) return null;
  return (
    <>
      <MatchPanel e={e} />
      {paused && <div className="tow-panel tow-paused" data-testid="paused">{t('hud.paused')}</div>}
      <EventFeed e={e} />
      {modal === 'tech' && <TechTree e={e} />}
      {modal === 'score' && <ScoreView e={e} />}
      {modal === 'diplomacy' && <DiplomacyPanel e={e} />}
      {modal === 'saves' && <SavesPanel />}
      {e.match.winner >= 0 && <EndScreen e={e} />}
    </>
  );
}
