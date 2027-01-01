/**
 * Ages and war HUD: match panel (clock, age, research, diplomacy), command
 * palette, tech tree, score view, event feed and the end screen. All text
 * comes from the catalog; tech effects are rendered from content data so
 * they never drift from the values.
 */
import { useEffect, useRef } from 'react';
import { AGES, NATIONS, TECHS, VICTORY, VICTORY_TYPES, heroNameKey, newForms } from '@truce-or-war/content';
import { TICK_RATE, type CapturedCapital, type CityStatus, type DigestMessage, type GreatWorkInfo, type SideInfo } from '@truce-or-war/protocol';
import { arrivalText } from './nation-ui.js';
import { formatNumber, formatPercent, t } from './i18n/index.js';
import { gameStore, hudActions, useGame, type SoundId } from './game-store.js';
import { GreatWorkPicker, GreatWorkRows, greatWorkName } from './great-work-ui.js';
import { teamTotals } from './standings.js';
import { GameMenu } from './GameMenu.js';
import { EndScreen } from './EndScreen.js';
import { clock, isOurs, sideName, sideTitle } from './match-text.js';
import { changedStateCities, cityStateEvents } from './city-state-ui.js';
import { ownNation } from './hero-ui.js';
import { SCORE_PARTS, type ScorePart } from './score-parts.js';
import { AgeIcon, MenuGlyph, NationFlag } from './menu-icons.js';
import { ActionIcon, BuildingIcon, ResourceIcon } from './icons.js';
import { ModalClose } from './modal.js';
import { TilePrice } from './dock-tip.js';
import { cityCalm } from './city-calm.js';
import { updateSettings } from './settings.js';
import { TechTree } from './TechTree.js';
import { readyTechs } from './tech-tree.js';
import { DiplomacyPanel, SideView } from './Diplomacy.js';
import { haulText } from './guild-ui.js';
import { codeText, costOf, effectText } from './research-text.js';
import { useKeyLabel, useMatchKeys } from './keys-ui.js';
import { pruneFeed, pushFeed, useFeed, type FeedItem, type Place } from './alerts.js';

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
                <span className="tow-side-label" title={sideName(s)}>{sideName(s)}</span>
              </span>
              <span className="tow-side-tags">
                <AgeTag age={s.age} />
                {s.trading && (
                  <span className="tow-tag tow-trade-tag" title={t('diplomacy.trading')} aria-label={t('diplomacy.trading')}>
                    <ActionIcon id="trade" />
                  </span>
                )}
                <RelationTag s={s} />
              </span>
            </div>
            <IncomingOffer s={s} />
          </div>
        ))}
    </div>
  );
}

function MatchPanel({ e }: { e: DigestMessage }) {
  const pauseKey = useKeyLabel('pause', 2);
  const scoreKey = useKeyLabel('score');
  const diplomacyKey = useKeyLabel('diplomacy');
  const paused = useGame((s) => s.paused);
  const a = e.ageInfo;
  const r = e.research;
  const age = AGES[a.age]!;
  return (
    <div className="tow-panel tow-match" data-testid="match-panel">
      <div className="tow-match-top">
        <span className="tow-clock" data-testid="clock">{clock(e.tick)}</span>
        <span className="tow-hint">{t('hud.timeLimit', { limit: clock(e.match.timeLimitTicks) })}</span>
        <button type="button" className="tow-iconbtn" data-testid="toggle-pause" title={t('hud.pauseKey', { key: pauseKey })} aria-label={paused ? t('hud.resume') : t('hud.pause')} onClick={() => hudActions.togglePause?.()}>
          <MenuGlyph id={paused ? 'play' : 'pause'} className="tow-icon tow-iconbtn-icon" />
        </button>
      </div>

      <div className="tow-age-row">
        <div className={`tow-age-banner tow-age-${age.id}`}>
          <AgeIcon id={age.id} className="tow-icon tow-age-icon" />
          <div className="tow-age-name" data-testid="age">{t(age.nameKey)}</div>
        </div>
        <QuickAdvance e={e} />
      </div>

      {r.active.length > 0 && (
        <div data-testid="researching">
          {r.active.map((a) => (
            <div key={a.library} className="tow-research" data-testid={`researching-${TECHS[a.tech]!.id}`} title={t(TECHS[a.tech]!.descKey)}>
              <ResourceIcon id="knowledge" className="tow-icon tow-research-icon" />
              <div className="tow-research-text">
                <div className="tow-row">
                  <span>{t(TECHS[a.tech]!.nameKey)}</span>
                  <span className="tow-hint">{formatPercent(a.progressMilli)}</span>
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
        <TechTreeButton e={e} />
        <button type="button" data-testid="open-score" title={t('hud.scoreKey', { key: scoreKey })} onClick={() => gameStore.setState({ modal: 'score' })}>
          <MenuGlyph id="trophy" className="tow-icon tow-match-action-icon" />
          <span>{t('hud.score')}</span>
        </button>
        <button type="button" data-testid="open-saves" onClick={() => gameStore.setState({ modal: 'saves', saveNotice: null })}>
          <MenuGlyph id="menu" className="tow-icon tow-match-action-icon" />
          <span>{t('save.open')}</span>
        </button>
      </div>

      {e.cityStatus.length > 0 && <CitiesCalm cities={e.cityStatus} />}

      <div className="tow-match-section">
        <div className="tow-match-label">{t('diplomacy.title')}</div>
        <Relations e={e} />
        <button type="button" className="tow-action tow-match-diplomacy" data-testid="open-diplomacy" title={t('diplomacy.key', { key: diplomacyKey })} onClick={() => gameStore.setState({ modal: 'diplomacy' })}>
          <span className="tow-match-action-inline">
            <MenuGlyph id="pact" className="tow-icon tow-match-action-icon" />
            {t('diplomacy.panelTitle')}
          </span>
        </button>
      </div>

      <WaysToWin e={e} />
    </div>
  );
}

/** The ways to win this match is played with, each with how it is won or, once under way, the counts everyone sees (decision 0092). */
function WaysToWin({ e }: { e: DigestMessage }) {
  const { capitals, capitalNeedSeconds, greatWorks, greatWorkNeedSeconds, victories } = e.match;
  return (
    <div className="tow-match-section tow-victory" data-testid="victory-progress">
      <div className="tow-match-label">{t('victory.title')}</div>
      {VICTORY_TYPES.filter((v) => victories.includes(v.id)).map((v) => {
        const quiet = v.id === 'conquest' ? capitals.length === 0 : greatWorks.length === 0;
        const hint = v.id === 'conquest' ? t('victory.conquestHint', { need: clock(capitalNeedSeconds * TICK_RATE) }) : t('victory.cultureHint', { need: clock(greatWorkNeedSeconds * TICK_RATE) });
        return (
          <div key={v.id} className="tow-way" data-testid={`way-${v.id}`} title={hint}>
            <span className="tow-match-action-inline">
              <MenuGlyph id={v.id} className="tow-icon tow-match-action-icon" />
              {t(v.nameKey)}
            </span>
            {quiet ? <div className="tow-hint">{hint}</div> : v.id === 'conquest' ? <Conquest e={e} /> : <GreatWorkRows e={e} side={(p) => sideTitle(e, p)} />}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Every captured capital with the time left to take it back. Everyone sees
 * each of them: a capital held long enough ends the match for all sides
 * (decision 0088).
 */
function Conquest({ e }: { e: DigestMessage }) {
  const { capitals, capitalNeedSeconds: need } = e.match;
  return (
    <>
      {capitals.map((c) => {
        const mine = c.holder === e.player;
        const ours = isOurs(e, c.holder);
        const text = mine ? t('victory.capitalHeld', { side: sideTitle(e, c.founder) }) : c.founder === e.player ? t('victory.capitalLost', { side: sideTitle(e, c.holder) }) : t('victory.capitalOther', { holder: sideTitle(e, c.holder), founder: sideTitle(e, c.founder) });
        return (
          <div key={c.founder} data-testid={`captured-capital-${c.founder}`}>
            <div className={ours ? 'tow-row tow-ok' : 'tow-row tow-short'}>
              <span>{text}</span>
              <span className="tow-capital-left">{clock(Math.max(0, need - c.seconds) * TICK_RATE)}</span>
            </div>
            <div className="tow-bar tow-bar-thin">
              <span className={ours ? 'tow-bar-fill' : 'tow-bar-fill tow-bar-low'} style={{ width: `${Math.min(100, need > 0 ? (c.seconds * 100) / need : 0)}%` }} />
            </div>
          </div>
        );
      })}
    </>
  );
}

/** One-click age advancement on the main screen; the tooltip lists what is still missing. */
/** Opens the tech tree. While techs can be started now, a gold badge counts them and the button glows. */
function TechTreeButton({ e }: { e: DigestMessage }) {
  const ready = readyTechs(e.research.status);
  const label = t('hud.techTreeKey', { key: useKeyLabel('techTree') });
  const hint = ready > 0 ? `${label}\n${t('hud.techReady', { count: ready, value: formatNumber(ready) })}` : label;
  return (
    <button type="button" className={ready > 0 ? 'tow-tech-open tow-tech-ready' : 'tow-tech-open'} data-testid="open-tech-tree" title={hint} onClick={() => gameStore.setState({ modal: 'tech' })}>
      <span className="tow-tech-glyph">
        <MenuGlyph id="tree" className="tow-icon tow-match-action-icon" />
        {ready > 0 && (
          <span className="tow-tech-badge" data-testid="tech-ready-count" aria-label={t('hud.techReady', { count: ready, value: formatNumber(ready) })}>
            {formatNumber(ready)}
          </span>
        )}
      </span>
      <span>{t('hud.techTree')}</span>
    </button>
  );
}

function QuickAdvance({ e }: { e: DigestMessage }) {
  const a = e.ageInfo;
  const next = AGES[a.age + 1];
  if (!next) return null;
  if (a.advancing) {
    return (
      <div className="tow-advance-running">
        <div className="tow-row">
          <span className="tow-advance-name" title={t('age.advancingTo', { name: t(next.nameKey) })}>{t('age.nextShort', { name: t(`age.${next.id}.short`) })}</span>
          <span className="tow-age-progress">{formatPercent(a.progressMilli)}</span>
        </div>
        <div className="tow-bar tow-bar-thin">
          <span className="tow-bar-fill tow-bar-build" style={{ width: `${a.progressMilli / 10}%` }} />
        </div>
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
  const title = [t('age.advanceTo', { name: t(next.nameKey) }), ...(ready ? [next.effects.map(effectText).join(' · ')] : [codeText(a.code), ...missing])].join('\n');
  return (
    <button type="button" className={ready ? 'tow-advance-quick tow-available' : 'tow-advance-quick'} data-testid="quick-advance-age" disabled={!ready} title={title} onClick={() => hudActions.advanceAge?.()}>
      <span className="tow-advance-head">
        <AgeIcon id={next.id} className="tow-icon tow-advance-icon" />
        <span className="tow-advance-name">{t('age.nextShort', { name: t(`age.${next.id}.short`) })}</span>
      </span>
      <TilePrice price={costOf(next.advance.cost)} stock={e.stock} />
    </button>
  );
}

/**
 * The cities' calm in one line: the average, with a bar, and how many cities
 * are restless (so trouble shows while the list is closed). A click opens the
 * list of cities; the choice is kept.
 */
function CitiesCalm({ cities }: { cities: readonly CityStatus[] }) {
  const open = useGame((s) => s.settings.citiesOpen);
  const c = cityCalm(cities);
  return (
    <div data-testid="city-list" className="tow-match-section tow-calm-section">
      <button
        type="button"
        className="tow-calm-head"
        data-testid="toggle-cities"
        aria-expanded={open}
        title={t(open ? 'city.calmHide' : 'city.calmShow')}
        onClick={() => updateSettings({ citiesOpen: !open })}
      >
        <span className="tow-row">
          <span className="tow-match-label tow-calm-label">
            <span className={open ? 'tow-calm-arrow is-open' : 'tow-calm-arrow'} aria-hidden="true" />
            {t('city.averageCalm')}
          </span>
          <span className="tow-calm-figures">
            {c.restless > 0 && <span className={`tow-calm-alert tow-calm-${c.worst}`} data-testid="restless-cities">{t('city.restless', { count: c.restless, value: formatNumber(c.restless) })}</span>}
            <span className={`tow-calm-value tow-calm-${c.state}`} data-testid="average-calm">{t('city.calmValue', { value: formatNumber(c.average) })}</span>
          </span>
        </span>
        <span className="tow-meter">
          <span className={`tow-meter-fill tow-${c.state}`} style={{ width: `${c.average}%` }} />
        </span>
      </button>
      {open && (
        <div className="tow-calm-cities" data-testid="calm-cities">
          {cities.map((city, i) => (
            <CityRow key={city.handle} city={city} index={i} />
          ))}
        </div>
      )}
    </div>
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
        <span className={city.state === 'calm' ? 'tow-ok' : 'tow-short'}>
          {t(`city.state.${city.state}`)} <span className="tow-hint">{formatNumber(city.stability)}</span>
        </span>
      </div>
      <div className="tow-meter">
        <span className={`tow-meter-fill tow-${city.state}`} style={{ width: `${city.stability}%` }} />
      </div>
      {city.loseSeconds > 0 && <div className="tow-short">{t('city.revoltTimer', { seconds: formatNumber(city.loseSeconds) })}</div>}
    </div>
  );
}

/* --------------------------------------------------------------- modals */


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

/** A team wins or loses together, so its members' points are shown added up (decision 0092). */
function TeamScores({ e }: { e: DigestMessage }) {
  const teams = teamTotals(e.sides);
  if (teams.length === 0) return null;
  return (
    <div className="tow-score-teams" data-testid="team-scores">
      <span className="tow-match-label">{t('score.teams')}</span>
      {teams.map((x, i) => (
        <span key={x.team} className={i === 0 ? 'tow-score-team is-first' : 'tow-score-team'}>
          {x.sides.map((s) => (
            <NationFlag key={s.player} id={NATIONS[s.nation]?.id ?? ''} className="tow-flag tow-flag-sm" />
          ))}
          <span className="tow-score-value">{formatNumber(x.total)}</span>
        </span>
      ))}
    </div>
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
      <TeamScores e={e} />
      <div className="tow-hint">{t(e.sides.some((s) => s.team >= 0) ? 'score.limitHintTeams' : 'score.limitHint', { limit: clock(e.match.timeLimitTicks) })}</div>
    </div>
  );
}

/* ------------------------------------------------------------ event feed */

/** Techs that were being researched before and are researched now. */
function finishedResearch(p: DigestMessage, e: DigestMessage): number[] {
  return p.research.active.map((a) => a.tech).filter((tech) => e.research.status[tech] === 'research.done');
}

/** Capitals that have changed hands since `p`: one taken by a new holder counts again. */
function newlyCaptured(p: DigestMessage, e: DigestMessage): readonly CapturedCapital[] {
  return e.match.capitals.filter((c) => !p.match.capitals.some((x) => x.founder === c.founder && x.holder === c.holder));
}

/** A Great Work whose count has just come down to its last minute (decision 0092). */
const LAST_SECONDS = 60;
function lastMinute(p: DigestMessage, e: DigestMessage): readonly GreatWorkInfo[] {
  const from = e.match.greatWorkNeedSeconds - LAST_SECONDS;
  return e.match.greatWorks.filter((g) => g.seconds >= from && (p.match.greatWorks.find((x) => x.handle === g.handle)?.seconds ?? from) < from);
}

/** Great Works finished since `p`. */
function newlyFinished(p: DigestMessage, e: DigestMessage): readonly GreatWorkInfo[] {
  return e.match.greatWorks.filter((g) => g.builtMilli >= 1000 && (p.match.greatWorks.find((x) => x.handle === g.handle)?.builtMilli ?? 0) < 1000);
}

/** The most important thing that just happened, as a sound. */
function eventSound(p: DigestMessage, e: DigestMessage): SoundId {
  const worse = e.cityStatus.some((c) => c.state === 'revolt' && p.cityStatus.find((x) => x.handle === c.handle)?.state !== 'revolt');
  const lost = p.cityStatus.some((x) => !e.cityStatus.some((y) => y.handle === x.handle));
  const heroFell = p.hero !== null && p.hero.handle !== e.hero?.handle;
  if (worse || lost || heroFell || newlyCaptured(p, e).some((c) => !isOurs(e, c.holder))) return 'alarm';
  if ([...newlyFinished(p, e), ...lastMinute(p, e)].some((g) => !isOurs(e, g.owner))) return 'alarm';
  if (newlyFinished(p, e).length > 0) return 'age';
  if (e.sides.some((s) => s.relation === 'war' && p.sides.find((x) => x.player === s.player)?.relation !== 'war')) return 'war';
  if (e.cityStates.some((s) => s.war && !p.cityStates.find((x) => x.side === s.side)?.war)) return 'war';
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
    const special = s.relation === 'self' && s.age > before.age ? arrivalText(s.nation, s.age, 'event.special') : '';
    if (s.age > before.age) info(s.relation === 'self' ? t('event.ageSelf', { age: t(AGES[s.age]!.nameKey) }) : t('event.ageOther', { side: sideName(s), age: t(AGES[s.age]!.nameKey) }));
    if (special) info(special);
    if (s.relation === 'self' && s.age > before.age && newForms(s.nation, s.age).length > 0) info(t('event.forms'));
    // A missionary back with a report (decision 0084): a newer report than the last.
    if (s.intel && (!before.intel || s.intel.secondsAgo < before.intel.secondsAgo)) {
      info(t('event.intel', { side: sideName(s), soldiers: formatNumber(s.intel.soldiers), strength: formatNumber(s.intel.strength) }));
    }
  }
  const side = (player: number): string => sideTitle(e, player);
  if (e.faith.lostSeq !== p.faith.lostSeq) danger(t('event.missionaryCaught', { side: side(e.faith.lostTo) }));
  if (e.faith.caughtSeq !== p.faith.caughtSeq) info(t('event.caughtMissionary', { side: side(e.faith.caughtFrom) }));
  if (e.faith.wonOver > p.faith.wonOver) info(t('event.wonOver', { count: e.faith.wonOver - p.faith.wonOver, value: formatNumber(e.faith.wonOver - p.faith.wonOver) }));
  if (e.faith.wonAway > p.faith.wonAway) danger(t('event.wonAway', { count: e.faith.wonAway - p.faith.wonAway, value: formatNumber(e.faith.wonAway - p.faith.wonAway) }));
  if (e.expedition.seq !== p.expedition.seq) {
    const x = e.expedition;
    (x.lost ? danger : info)(x.lost ? t('event.expeditionLost') : t('event.expeditionHome', { haul: haulText(e, x.goal, x.trip) }), { x: x.tileX + 0.5, z: x.tileY + 0.5 });
  }
  if (e.loot > p.loot) info(t('event.loot', { amount: formatNumber(e.loot - p.loot) }));
  for (const tech of finishedResearch(p, e)) info(t('event.researched', { name: t(TECHS[tech]!.nameKey) }));
  for (const city of e.cityStatus) {
    const before = p.cityStatus.find((x) => x.handle === city.handle);
    if (!before || before.state === city.state) {
      if (before && !before.policeOnDuty && city.policeOnDuty) info(t('event.policeOnDuty'), cityPlace(city));
      continue;
    }
    (city.state === 'calm' ? info : danger)(t(`event.city.${city.state}`), cityPlace(city));
  }
  // A city-state that changes hands has a line of its own (decision 0093).
  add.push(...cityStateEvents(p, e));
  const told = changedStateCities(p, e);
  const gone = p.cityStatus.filter((x) => !told.has(x.handle) && !e.cityStatus.some((y) => y.handle === x.handle));
  // A city gone while its revolt was about to end the count was lost to rebels, not to an enemy.
  const independent = gone.find((x) => x.state === 'revolt' && x.loseSeconds <= 2);
  if (independent) danger(t('event.cityIndependent'), cityPlace(independent));
  // Only finished cities count: `cities` also counts City Center foundations, which are not cities yet.
  else if (gone[0]) danger(t('event.cityLost'), cityPlace(gone[0]));
  const gained = e.cityStatus.find((x) => !told.has(x.handle) && !p.cityStatus.some((y) => y.handle === x.handle));
  if (gained) info(t('event.cityGained'), cityPlace(gained));
  // The hero (decision 0076): one that takes the field, and one that falls. Aboard a ship it goes down with it.
  if (e.hero && e.hero.handle !== p.hero?.handle) info(t('event.heroReady', { name: t(heroNameKey(ownNation(e))) }), { x: e.hero.tileX + 0.5, z: e.hero.tileY + 0.5 });
  if (p.hero && p.hero.handle !== e.hero?.handle) danger(t('event.heroFallen', { name: t(heroNameKey(ownNation(e))) }), { x: p.hero.tileX + 0.5, z: p.hero.tileY + 0.5 });
  // Food short: warn once, while there is still time before the cities lose calm.
  if (e.hungerSeconds > 0 && p.hungerSeconds < 0) danger(t('event.hunger', { seconds: formatNumber(e.hungerSeconds) }), null);
  // A captured capital can end the match for everyone, so every side is told (decision 0088).
  const left = (c: CapturedCapital): string => formatNumber(Math.max(0, e.match.capitalNeedSeconds - c.seconds));
  const placeOf = (c: CapturedCapital): Place | null => (c.tileX >= 0 ? { x: c.tileX + 0.5, z: c.tileY + 0.5 } : null);
  for (const c of newlyCaptured(p, e)) {
    if (c.holder === e.player) info(t('event.capitalTaken', { side: side(c.founder), seconds: left(c) }), placeOf(c));
    else if (c.founder === e.player) danger(t('event.capitalLost', { side: side(c.holder), seconds: left(c) }), placeOf(c));
    else if (isOurs(e, c.holder)) info(t('event.capitalTeam', { holder: side(c.holder), founder: side(c.founder), seconds: left(c) }), placeOf(c));
    else danger(t('event.capitalOther', { holder: side(c.holder), founder: side(c.founder), seconds: left(c) }), placeOf(c));
  }
  // Back with its founder, or broken away in a revolt: the danger is over.
  for (const c of p.match.capitals) {
    if (!e.match.capitals.some((x) => x.founder === c.founder)) info(t('event.capitalFreed', { side: side(c.founder) }), placeOf(c));
  }
  // Great Works (decision 0092): every side hears of each when it is begun, when it stands, in its last minute and when it is lost.
  const spot = (g: GreatWorkInfo): Place | null => (g.tileX >= 0 ? { x: g.tileX + 0.5, z: g.tileY + 0.5 } : null);
  const words = (g: GreatWorkInfo): Record<string, string> => ({ side: side(g.owner), work: greatWorkName(e, g.owner, g.choice), seconds: formatNumber(Math.max(0, e.match.greatWorkNeedSeconds - g.seconds)) });
  const say = (g: GreatWorkInfo, key: string, good: boolean): void => (good ? info : danger)(t(g.owner === e.player ? `${key}Mine` : key, words(g)), spot(g));
  const ours = (g: GreatWorkInfo): boolean => isOurs(e, g.owner);
  for (const g of e.match.greatWorks) {
    if (g.builtMilli < 1000 && !p.match.greatWorks.some((x) => x.handle === g.handle)) say(g, 'event.workBegun', true);
  }
  for (const g of newlyFinished(p, e)) say(g, ours(g) && g.owner !== e.player ? 'event.workDoneTeam' : 'event.workDone', ours(g));
  for (const g of lastMinute(p, e)) say(g, 'event.workLast', ours(g));
  for (const g of p.match.greatWorks) {
    if (!e.match.greatWorks.some((x) => x.handle === g.handle)) say(g, 'event.workFallen', !ours(g));
  }
  return add;
}

/** Shows the feed; events with a place are buttons that move the camera there. */
function EventFeed({ e }: { e: DigestMessage }) {
  const prev = useRef<DigestMessage | null>(null);
  const feed = useFeed((s) => s.entries);
  const lastKey = useKeyLabel('lastEvent');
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
            title={t('event.goTo', { key: lastKey })}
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
  useMatchKeys();
  if (!e) return null;
  return (
    <>
      <MatchPanel e={e} />
      {paused && <div className="tow-panel tow-paused" data-testid="paused">{t('hud.paused')}</div>}
      <EventFeed e={e} />
      {modal === 'tech' && <TechTree e={e} />}
      {modal === 'score' && <ScoreView e={e} />}
      {modal === 'diplomacy' && <DiplomacyPanel e={e} />}
      {modal === 'side' && <SideView e={e} />}
      {modal === 'saves' && <GameMenu e={e} />}
      {modal === 'greatWork' && <GreatWorkPicker e={e} />}
      {e.match.winner >= 0 && <EndScreen e={e} />}
    </>
  );
}
