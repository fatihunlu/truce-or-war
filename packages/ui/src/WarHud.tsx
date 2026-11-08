/**
 * Ages and war HUD: match panel (clock, age, research, diplomacy), command
 * palette, tech tree, score view, event feed and the end screen. All text
 * comes from the catalog; tech effects are rendered from content data so
 * they never drift from the values.
 */
import { useEffect, useRef, useState } from 'react';
import { AGES, NATIONS, RESEARCH_FIELDS, RESOURCES, TECHS, UNIT_KINDS, fieldNameKey, resourceNameKey, type TechEffect } from '@truce-or-war/content';
import type { CityStatus, DigestMessage, SideInfo } from '@truce-or-war/protocol';
import { formatNumber, t } from './i18n/index.js';
import { gameStore, hudActions, useGame } from './game-store.js';

const TICKS_PER_SECOND = 20;
const SCOUT = UNIT_KINDS.findIndex((k) => k.role === 'scout');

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

function Diplomacy({ e }: { e: DigestMessage }) {
  const [confirm, setConfirm] = useState(-1);
  return (
    <div className="tow-diplomacy" data-testid="diplomacy">
      {e.sides
        .filter((s) => s.relation !== 'self')
        .map((s) => (
          <div key={s.player} className="tow-row tow-side">
            <span>{sideName(s)}</span>
            {s.relation === 'war' ? (
              <span className="tow-tag tow-war">{t('diplomacy.war')}</span>
            ) : confirm === s.player ? (
              <button
                type="button"
                className="tow-danger"
                data-testid={`confirm-war-${s.player}`}
                onClick={() => {
                  hudActions.declareWar?.(s.player);
                  setConfirm(-1);
                }}
              >
                {t('diplomacy.confirm')}
              </button>
            ) : (
              <button type="button" data-testid={`declare-war-${s.player}`} title={t('diplomacy.neutralHint')} onClick={() => setConfirm(s.player)}>
                {t('diplomacy.declareWar')}
              </button>
            )}
          </div>
        ))}
    </div>
  );
}

function MatchPanel({ e }: { e: DigestMessage }) {
  const a = e.ageInfo;
  const r = e.research;
  return (
    <div className="tow-panel tow-match" data-testid="match-panel">
      <div className="tow-row">
        <span className="tow-clock" data-testid="clock">{clock(e.tick)}</span>
        <span className="tow-hint">{t('hud.timeLimit', { limit: clock(e.match.timeLimitTicks) })}</span>
      </div>
      <div className="tow-row">
        <span data-testid="age">{t(AGES[a.age]!.nameKey)}</span>
        {a.advancing && <span className="tow-hint">{t('age.advancing', { percent: percent(a.progressMilli) })}</span>}
      </div>
      <QuickAdvance e={e} />
      {r.current >= 0 && (
        <div className="tow-row" data-testid="researching">
          <span>{t(TECHS[r.current]!.nameKey)}</span>
          <span className="tow-hint">{percent(r.progressMilli)}</span>
        </div>
      )}
      <div className="tow-buttons">
        <button type="button" data-testid="open-tech-tree" title={t('hud.techTreeKey')} onClick={() => gameStore.setState({ modal: 'tech' })}>
          {t('hud.techTree')}
        </button>
        <button type="button" data-testid="open-score" title={t('hud.scoreKey')} onClick={() => gameStore.setState({ modal: 'score' })}>
          {t('hud.score')}
        </button>
      </div>
      {e.cityStatus.length > 0 && (
        <div data-testid="city-list">
          <div className="tow-subtitle">{t('city.title')}</div>
          {e.cityStatus.map((c, i) => (
            <CityRow key={c.handle} city={c} index={i} />
          ))}
        </div>
      )}
      <div className="tow-subtitle">{t('diplomacy.title')}</div>
      <Diplomacy e={e} />
      <VictoryProgress e={e} />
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
      <div className="tow-row">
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
      <span>{t('age.advanceTo', { name: t(next.nameKey) })}</span>
      <Price price={costOf(next.advance.cost)} stock={e.stock} />
    </button>
  );
}

function CityRow({ city, index }: { city: CityStatus; index: number }) {
  return (
    <div className="tow-city" data-testid={`city-${index}`} title={t(`city.effect.${city.state}`)}>
      <div className="tow-row">
        <span>{city.capital ? t('hud.capital') : t('city.number', { number: formatNumber(index + 1) })}</span>
        <span className={city.state === 'calm' ? 'tow-ok' : 'tow-short'}>{t(`city.state.${city.state}`)}</span>
      </div>
      <div className="tow-meter">
        <span className={`tow-meter-fill tow-${city.state}`} style={{ width: `${city.stability}%` }} />
      </div>
      {city.loseSeconds > 0 && <div className="tow-short">{t('city.revoltTimer', { seconds: formatNumber(city.loseSeconds) })}</div>}
    </div>
  );
}

function VictoryProgress({ e }: { e: DigestMessage }) {
  const m = e.match;
  const self = e.sides.find((s) => s.relation === 'self');
  const share = self && m.landTiles > 0 ? Math.floor((self.tiles * 1000) / m.landTiles) : 0;
  return (
    <div className="tow-victory" data-testid="victory-progress">
      <div className="tow-row tow-hint">
        <span>{t('victory.territoryShare')}</span>
        <span>{t('victory.shareValue', { have: percent(share), need: percent(m.territoryShareMilli) })}</span>
      </div>
      {m.territoryHeldSeconds > 0 && <div className="tow-row tow-ok">{t('victory.territoryHolding', { have: formatNumber(m.territoryHeldSeconds), need: formatNumber(m.territoryNeedSeconds) })}</div>}
      {m.capitalHeldSeconds > 0 && <div className="tow-row tow-ok">{t('victory.capitalHolding', { have: formatNumber(m.capitalHeldSeconds), need: formatNumber(m.capitalNeedSeconds) })}</div>}
      {m.capitalLostSeconds > 0 && <div className="tow-row tow-short">{t('victory.capitalLost', { have: formatNumber(m.capitalLostSeconds), need: formatNumber(m.capitalNeedSeconds) })}</div>}
    </div>
  );
}

function CommandPalette() {
  const sel = useGame((s) => s.selection);
  const attackMove = useGame((s) => s.attackMove);
  if (sel.count === 0) return null;
  const scouts = sel.byKind.some(([k]) => k === SCOUT);
  return (
    <div className="tow-panel tow-commands" data-testid="command-palette">
      <button type="button" className={attackMove ? 'tow-active' : ''} data-testid="cmd-attack-move" title={t('cmd.attackMoveHint')} onClick={() => hudActions.attackMoveMode?.()}>
        {t('cmd.attackMove')}
      </button>
      <button type="button" data-testid="cmd-stop" title={t('cmd.stopHint')} onClick={() => hudActions.stop?.()}>
        {t('cmd.stop')}
      </button>
      {scouts && (
        <button type="button" data-testid="cmd-explore" title={t('cmd.exploreHint')} onClick={() => hudActions.explore?.()}>
          {t('cmd.explore')}
        </button>
      )}
      <span className="tow-hint">{t('cmd.queueHint')}</span>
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
        <button type="button" data-testid="close-modal" onClick={() => gameStore.setState({ modal: null })}>
          {t('hud.close')}
        </button>
      </div>
      {r.library === 0 && <div className="tow-short">{t('research.notLibrary')}</div>}
      {r.current >= 0 && (
        <div className="tow-row">
          <span>{t('research.inProgress', { name: t(TECHS[r.current]!.nameKey), percent: percent(r.progressMilli) })}</span>
          <button type="button" data-testid="cancel-research" onClick={() => hudActions.cancelResearch?.()}>
            {t('hud.cancel')}
          </button>
        </div>
      )}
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
              const current = e.research.current === i;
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

function ScoreTable({ e }: { e: DigestMessage }) {
  const rows = [...e.sides].sort((a, b) => b.score.total - a.score.total || a.player - b.player);
  return (
    <table className="tow-score" data-testid="score-table">
      <thead>
        <tr>
          <th>{t('score.side')}</th>
          <th>{t('score.economy')}</th>
          <th>{t('score.culture')}</th>
          <th>{t('score.territory')}</th>
          <th>{t('score.military')}</th>
          <th>{t('score.age')}</th>
          <th>{t('score.total')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((s) => (
          <tr key={s.player} className={s.relation === 'self' ? 'tow-self' : ''}>
            <td>{sideName(s)}</td>
            <td>{formatNumber(s.score.economy)}</td>
            <td>{formatNumber(s.score.culture)}</td>
            <td>{formatNumber(s.score.territory)}</td>
            <td>{formatNumber(s.score.military)}</td>
            <td>{formatNumber(s.score.age)}</td>
            <td>{formatNumber(s.score.total)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ScoreView({ e }: { e: DigestMessage }) {
  return (
    <div className="tow-modal tow-modal-small" data-testid="score-view">
      <div className="tow-modal-head">
        <span className="tow-panel-title">{t('hud.score')}</span>
        <button type="button" onClick={() => gameStore.setState({ modal: null })}>
          {t('hud.close')}
        </button>
      </div>
      <ScoreTable e={e} />
      <div className="tow-hint">{t('score.limitHint', { limit: clock(e.match.timeLimitTicks) })}</div>
    </div>
  );
}

function EndScreen({ e }: { e: DigestMessage }) {
  const won = e.match.winner === e.player;
  const winner = e.sides.find((s) => s.player === e.match.winner);
  return (
    <div className="tow-end" data-testid="end-screen">
      <div className="tow-modal tow-modal-small">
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

interface FeedEntry {
  readonly id: number;
  readonly text: string;
  readonly at: number;
}

const FEED_MS = 12000;

/** Derives notable events from digest changes (cosmetic; the sim emits no text). */
function EventFeed({ e }: { e: DigestMessage }) {
  const prev = useRef<DigestMessage | null>(null);
  const [feed, setFeed] = useState<FeedEntry[]>([]);
  const nextId = useRef(0);
  useEffect(() => {
    const p = prev.current;
    prev.current = e;
    if (!p) return;
    const add: string[] = [];
    for (const s of e.sides) {
      const before = p.sides.find((x) => x.player === s.player);
      if (!before) continue;
      if (before.relation === 'neutral' && s.relation === 'war') add.push(t('event.war', { side: sideName(s) }));
      if (s.age > before.age) add.push(s.relation === 'self' ? t('event.ageSelf', { age: t(AGES[s.age]!.nameKey) }) : t('event.ageOther', { side: sideName(s), age: t(AGES[s.age]!.nameKey) }));
    }
    if (p.research.current >= 0 && e.research.current !== p.research.current && e.research.status[p.research.current] === 'research.done') {
      add.push(t('event.researched', { name: t(TECHS[p.research.current]!.nameKey) }));
    }
    for (const city of e.cityStatus) {
      const before = p.cityStatus.find((x) => x.handle === city.handle);
      if (!before || before.state === city.state) {
        if (before && !before.policeOnDuty && city.policeOnDuty) add.push(t('event.policeOnDuty'));
        continue;
      }
      add.push(t(`event.city.${city.state}`));
    }
    // A city gone while its revolt was about to end the count was lost to rebels, not to an enemy.
    const independent = p.cityStatus.some((x) => x.state === 'revolt' && x.loseSeconds <= 2 && !e.cityStatus.some((y) => y.handle === x.handle));
    if (independent) add.push(t('event.cityIndependent'));
    else if (e.cities < p.cities) add.push(t('event.cityLost'));
    if (e.cities > p.cities) add.push(t('event.cityGained'));
    if (e.match.capitalLostSeconds > 0 && p.match.capitalLostSeconds === 0) add.push(t('event.capitalLost'));
    if (add.length === 0) return;
    const now = performance.now();
    setFeed((f) => [...f.filter((x) => now - x.at < FEED_MS), ...add.map((text) => ({ id: nextId.current++, text, at: now }))].slice(-6));
  }, [e]);
  useEffect(() => {
    const id = setInterval(() => setFeed((f) => f.filter((x) => performance.now() - x.at < FEED_MS)), 1000);
    return () => clearInterval(id);
  }, []);
  if (feed.length === 0) return null;
  return (
    <div className="tow-panel tow-feed" data-testid="event-feed">
      {feed.map((f) => (
        <div key={f.id}>{f.text}</div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ root */

export function WarHud() {
  const e = useGame((s) => s.economy);
  const modal = useGame((s) => s.modal);
  useEffect(() => {
    const onKey = (ev: KeyboardEvent): void => {
      if (ev.ctrlKey || ev.altKey || ev.metaKey) return;
      const target = ev.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const current = gameStore.getState().modal;
      if (ev.code === 'KeyT') gameStore.setState({ modal: current === 'tech' ? null : 'tech' });
      else if (ev.code === 'KeyP') gameStore.setState({ modal: current === 'score' ? null : 'score' });
      else if (ev.code === 'Escape' && current) gameStore.setState({ modal: null });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  if (!e) return null;
  return (
    <>
      <MatchPanel e={e} />
      <CommandPalette />
      <EventFeed e={e} />
      {modal === 'tech' && <TechTree e={e} />}
      {modal === 'score' && <ScoreView e={e} />}
      {e.match.winner >= 0 && <EndScreen e={e} />}
    </>
  );
}
