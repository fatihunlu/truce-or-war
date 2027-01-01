/**
 * The result of a match: victory or defeat, why, and every side as a card in
 * finishing order with its score, its parts and the age it reached.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { AGES, NATIONS, greatWork, mapType } from '@truce-or-war/content';
import type { DigestMessage } from '@truce-or-war/protocol';
import { formatNumber, t } from './i18n/index.js';
import { hudActions, useGame } from './game-store.js';
import { AgeIcon, MenuGlyph, NationFlag } from './menu-icons.js';
import { GreatWorkPicture, greatWorkName } from './great-work-ui.js';
import { clock, sideName } from './match-text.js';
import { SCORE_PARTS } from './score-parts.js';
import { standings, teamTotals } from './standings.js';
import { Crest, FrameCorner } from './title-scene.js';

/** Seconds the rockets over the Great Work that won stay in full view before the result comes up (decision 0092). */
export const FEAST_S = 7;

export function EndScreen({ e }: { e: DigestMessage }) {
  const won = e.match.winners.includes(e.player);
  useEffect(() => hudActions.sound?.(won ? 'victory' : 'defeat'), [won]);
  const land = mapType(useGame((s) => s.mapType));
  const winner = e.sides.find((s) => s.player === e.match.winner);
  const rows = standings(e.sides, e.match.winner, e.match.winners);
  const teams = teamTotals(e.sides);
  // The work that won it, for the reason's line (decision 0092).
  const work = e.match.reason === 'culture' ? e.match.greatWorks.find((g) => g.owner === e.match.winner) : undefined;
  const reason = t(`end.reason.${e.match.reason}`, { side: winner ? sideName(winner) : '', work: work ? greatWorkName(e, work.owner, work.choice) : '' });
  const [feast, setFeast] = useState(work !== undefined);
  useEffect(() => {
    if (!feast) return;
    const id = setTimeout(() => setFeast(false), FEAST_S * 1000);
    return () => clearTimeout(id);
  }, [feast]);
  const rank = rows.findIndex((s) => s.player === e.player) + 1;
  const best = (of: (s: (typeof rows)[number]) => number): number => Math.max(0, ...rows.map(of));
  if (feast) {
    return (
      <button type="button" className={won ? 'tow-feast' : 'tow-feast is-defeat'} data-testid="end-feast" onClick={() => setFeast(false)}>
        <strong>{won ? t('end.victory') : t('end.defeat')}</strong>
        <span>{reason}</span>
      </button>
    );
  }
  return (
    <div className="tow-end" data-testid="end-screen">
      <div className={won ? 'tow-result' : 'tow-result is-defeat'}>
        <Crest className="tow-result-crest" />
        {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
          <FrameCorner key={c} className={`tow-result-corner tow-result-corner-${c}`} />
        ))}
        <header className="tow-result-head">
          {work && winner ? (
            <span className="tow-result-work" data-testid="end-work">
              <GreatWorkPicture work={greatWork(winner.nation, work.choice)} className="tow-result-picture" />
            </span>
          ) : (
            <MenuGlyph id={won ? 'trophy' : 'fallen'} className="tow-icon tow-result-emblem" />
          )}
          <div className="tow-result-headline">
            <h2 className="tow-result-title" data-testid="end-title">{won ? t('end.victory') : t('end.defeat')}</h2>
            <div className="tow-result-reason" data-testid="end-reason">{reason}</div>
          </div>
        </header>
        <div className="tow-result-chips">
          {won && e.match.winners.length > 1 && <span className="tow-result-chip" data-testid="end-team">{t('end.team')}</span>}
          {rank > 0 && <span className="tow-result-chip">{t('end.rank', { rank: formatNumber(rank), total: formatNumber(rows.length) })}</span>}
          <span className="tow-result-chip">{t('end.time', { time: clock(e.tick) })}</span>
          {land && <span className="tow-result-chip">{t(land.nameKey)}</span>}
        </div>
        <div className="tow-result-cards" data-testid="result-cards" style={{ '--cards': rows.length } as CSSProperties}>
          {rows.map((s, i) => {
            const age = AGES[s.age];
            const first = e.match.winners.includes(s.player);
            const team = teams.find((x) => x.team === s.team);
            const classes = ['tow-result-card', first ? 'is-winner' : '', s.relation === 'self' ? 'is-self' : ''].filter(Boolean).join(' ');
            return (
              <article key={s.player} className={classes} data-testid={`result-side-${s.player}`} style={{ animationDelay: `${0.12 + i * 0.08}s` }}>
                <div className="tow-result-top">
                  <span className="tow-result-rank">{first ? <MenuGlyph id="trophy" className="tow-icon" /> : formatNumber(i + 1)}</span>
                  <NationFlag id={NATIONS[s.nation]?.id ?? ''} className="tow-flag tow-flag-sm" />
                  <span className="tow-result-who">
                    {sideName(s)}
                    {s.relation === 'self' && <span className="tow-result-you">{t('score.you')}</span>}
                  </span>
                </div>
                <div className="tow-result-score">
                  <span className="tow-result-total" title={t('score.totalHint')}>{formatNumber(s.score.total)}</span>
                  {age && (
                    <span className="tow-result-age" title={t('score.ageHint', { points: formatNumber(s.score.age) })}>
                      <AgeIcon id={age.id} className="tow-icon" />
                      {t(`age.${age.id}.short`)}
                    </span>
                  )}
                </div>
                {team && <div className="tow-result-team">{t('end.teamScore', { value: formatNumber(team.total) })}</div>}
                {SCORE_PARTS.map((c) => {
                  const value = s.score[c.part];
                  const top = best((r) => r.score[c.part]);
                  return (
                    <div key={c.part} className={top > 0 && value === top ? 'tow-result-part is-best' : 'tow-result-part'} title={c.hint()}>
                      {c.icon()}
                      <span>{t(`score.${c.part}`)}</span>
                      <span>{formatNumber(value)}</span>
                      <span className="tow-result-bar">
                        <span style={{ width: `${top > 0 ? (value * 100) / top : 0}%` }} />
                      </span>
                    </div>
                  );
                })}
              </article>
            );
          })}
        </div>
        <div className="tow-result-actions">
          <button type="button" className="tow-result-menu" data-testid="end-main-menu" autoFocus onClick={() => hudActions.mainMenu?.()}>
            <MenuGlyph id="exit" className="tow-icon" />
            {t('menu.mainMenu')}
          </button>
          <button type="button" onClick={() => hudActions.downloadReplay?.()}>
            {t('debug.downloadReplay')}
          </button>
        </div>
      </div>
    </div>
  );
}
