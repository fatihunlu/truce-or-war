/**
 * The tech tree: the nation's road through the ages. The research under way
 * on top, then one band per age (a column per research field) with the gate
 * to the next age right under the current one.
 * The bands scroll; opening the window, and reaching a new age, brings the
 * current age to the middle. Ages left behind with all their techs researched
 * fold into one-line summaries that open on a click, so the screen looks
 * ahead; one with techs still open stays unfolded. Everything is drawn from content, so new ages
 * and techs need no change here.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { AGES, RESEARCH_FIELDS, TECHS, fieldNameKey, type ResearchField } from '@truce-or-war/content';
import type { DigestMessage } from '@truce-or-war/protocol';
import { arrivalText, formsText } from './nation-ui.js';
import { ownNation } from './hero-ui.js';
import { formatNumber, formatPercent, t } from './i18n/index.js';
import { hudActions } from './game-store.js';
import { AgeIcon } from './menu-icons.js';
import { ActionIcon } from './icons.js';
import { ModalClose } from './modal.js';
import { TilePrice } from './dock-tip.js';
import { FieldIcon, TreeMark } from './field-icons.js';
import { codeText, costOf, effectText, techCost } from './research-text.js';
import { ageFolds, ageProgress, ageState, cardState, centredScrollTop, fieldProgress, techIndex, techsAt, type AgeState } from './tech-tree.js';

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

const GRID: CSSProperties = { gridTemplateColumns: `var(--tt-rail) repeat(${RESEARCH_FIELDS.length}, minmax(0, 1fr))` };

export function TechTree({ e }: { e: DigestMessage }) {
  const age = e.ageInfo.age;
  const box = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const sections = useRef<(HTMLElement | null)[]>([]);

  const scrollToAge = useCallback((index: number, smooth: boolean) => {
    const b = box.current;
    const el = sections.current[index];
    if (!b || !el) return;
    const top = centredScrollTop({ top: el.offsetTop, height: el.offsetHeight, view: b.clientHeight, header: head.current?.offsetHeight ?? 0, max: b.scrollHeight - b.clientHeight });
    b.scrollTo({ top, behavior: smooth && !reducedMotion() ? 'smooth' : 'auto' });
  }, []);

  // Open on the current age; glide to the new one when the side advances.
  const shown = useRef(age);
  useLayoutEffect(() => scrollToAge(shown.current, false), [scrollToAge]);
  useEffect(() => {
    if (shown.current === age) return;
    shown.current = age;
    scrollToAge(age, true);
  }, [age, scrollToAge]);

  const progress = fieldProgress(e.research.status);
  // Fully researched ages the player has opened; the rest of them stay folded.
  const [opened, setOpened] = useState<ReadonlySet<number>>(() => new Set());
  const toggle = (i: number) =>
    setOpened((prev) => {
      const next = new Set(prev);
      if (!next.delete(i)) next.add(i);
      return next;
    });
  return (
    <div className="tow-modal tow-tt" data-testid="tech-tree">
      <div className="tow-modal-head">
        <span className="tow-panel-title">{t('hud.techTree')}</span>
        <span className="tow-tt-agecount">{t('techTree.ageCount', { n: formatNumber(age + 1), total: formatNumber(AGES.length) })}</span>
        <ModalClose testId="close-modal" />
      </div>
      <ResearchBar e={e} />
      <div className="tow-tt-scroll" ref={box} data-testid="tech-scroll">
        <div className="tow-tt-fields" ref={head} style={GRID}>
          <span className="tow-tt-fields-rail">{t('techTree.fields')}</span>
          {RESEARCH_FIELDS.map((f) => (
            <div key={f} className={`tow-tt-field tow-field-${f}`} data-testid={`field-${f}`} title={t(`techTree.fieldHint.${f}`)}>
              <span className="tow-tt-medal">
                <FieldIcon field={f} />
              </span>
              <span className="tow-tt-field-text">
                <span className="tow-tt-field-name">{t(fieldNameKey(f))}</span>
                <span className="tow-tt-field-count">{t('techTree.fieldCount', { done: formatNumber(progress[f].done), total: formatNumber(progress[f].total) })}</span>
                <span className="tow-tt-field-bar">
                  <span style={{ width: `${progress[f].total > 0 ? (progress[f].done * 100) / progress[f].total : 0}%` }} />
                </span>
              </span>
            </div>
          ))}
        </div>
        {AGES.map((a, i) => {
          const folds = ageFolds(i, age, ageProgress(a.id, e.research.status));
          const folded = folds && !opened.has(i);
          return (
            <section
              key={a.id}
              ref={(el) => {
                sections.current[i] = el;
              }}
              className={`tow-tt-age tow-age-${a.id} tow-tt-${ageState(i, age)}${folded ? ' tow-tt-folded' : ''}`}
              data-testid={`age-band-${a.id}`}
            >
              {folds && <AgeSummary index={i} e={e} open={!folded} onToggle={() => toggle(i)} />}
              {!folded && <AgeBand index={i} e={e} />}
              {!folded && i + 1 < AGES.length && <Gate to={i + 1} e={e} />}
            </section>
          );
        })}
        {age === AGES.length - 1 && (
          <div className="tow-tt-final" data-testid="age-advance">
            <AgeIcon id={AGES[age]!.id} className="tow-icon tow-tt-final-icon" />
            {t('age.final')}
          </div>
        )}
      </div>
    </div>
  );
}

/** Libraries in use, the research under way, and a nudge when a Library stands idle. */
function ResearchBar({ e }: { e: DigestMessage }) {
  const r = e.research;
  // One slot per Library, busy or free, in a row of fixed height, so starting or stopping research never moves the tree.
  return (
    <div className="tow-tt-research">
      {r.libraries === 0 ? (
        <div className="tow-short tow-tt-nolib">{t('research.notLibrary')}</div>
      ) : (
        <>
          <div className="tow-tt-slots" data-testid="research-slots" title={t('research.slotsHint')}>
            <span className="tow-tt-pips">
              {Array.from({ length: r.libraries }, (_, i) => (
                <span key={i} className={i < r.active.length ? 'tow-tt-pip tow-tt-pip-on' : 'tow-tt-pip'} />
              ))}
            </span>
            {t('research.slots', { busy: formatNumber(r.active.length), total: formatNumber(r.libraries) })}
          </div>
          <div className="tow-tt-lanes">
            {Array.from({ length: r.libraries }, (_, i) => {
              const a = r.active[i];
              if (!a) {
                return (
                  <div key={`free-${i}`} className="tow-tt-free">
                    <TreeMark id="open" className="tow-icon tow-tree-mark" />
                    {t('techTree.pick')}
                  </div>
                );
              }
              const tech = TECHS[a.tech]!;
              return (
                <div key={a.library} className={`tow-research-card tow-tt-active tow-field-${tech.field}`}>
                  <span className="tow-tt-medal tow-tt-medal-xs">
                    <FieldIcon field={tech.field} />
                  </span>
                  <div className="tow-research-card-text">
                    <span className="tow-tt-active-name">{t('research.inProgress', { name: t(tech.nameKey), percent: formatPercent(a.progressMilli) })}</span>
                    <div className="tow-bar">
                      <div className="tow-bar-fill" style={{ width: `${a.progressMilli / 10}%` }} />
                    </div>
                  </div>
                  <button type="button" className="tow-stop" data-testid={`cancel-research-${tech.id}`} title={t('hud.stopResearchHint')} onClick={() => hudActions.cancelResearch?.(a.library)}>
                    <ActionIcon id="stop" />
                    {t('hud.stopResearch')}
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/** A fully researched age folded to one line: its research per field, lined up with the lanes, and what is still open. A click opens or folds it. */
function AgeSummary({ index, e, open, onToggle }: { index: number; e: DigestMessage; open: boolean; onToggle: () => void }) {
  const age = AGES[index]!;
  const p = ageProgress(age.id, e.research.status);
  const name = t(age.nameKey);
  return (
    <button
      type="button"
      className={`tow-tt-summary${open ? ' tow-tt-summary-open' : ''}`}
      style={GRID}
      data-testid={`age-summary-${age.id}`}
      aria-expanded={open}
      title={t(open ? 'techTree.hideAge' : 'techTree.showAge', { name })}
      onClick={onToggle}
    >
      <span className="tow-tt-summary-rail">
        <svg viewBox="0 0 48 48" className="tow-icon tow-tt-chevron" aria-hidden="true" focusable="false">
          <path d="M18 12l12 12-12 12" />
        </svg>
        <span className="tow-tt-summary-coin">
          <AgeIcon id={age.id} className="tow-icon tow-tt-summary-icon" />
        </span>
        <span className="tow-tt-summary-text">
          <span className="tow-tt-summary-name">{t(`age.${age.id}.short`)}</span>
          <span className={p.done === p.total ? 'tow-tt-summary-count tow-tt-summary-all' : 'tow-tt-summary-count'}>
            <TreeMark id="check" className="tow-icon tow-tree-mark" />
            {t('techTree.ageTechs', { done: formatNumber(p.done), total: formatNumber(p.total) })}
          </span>
        </span>
      </span>
      {RESEARCH_FIELDS.map((f) => {
        const q = p.fields[f];
        if (q.total === 0) return <span key={f} />;
        const full = q.done === q.total;
        return (
          <span
            key={f}
            className={`tow-tt-summary-field tow-field-${f}${full ? ' tow-tt-summary-full' : ''}${q.open > 0 ? ' tow-tt-summary-ready' : ''}`}
            title={t('techTree.fieldSummary', { field: t(fieldNameKey(f)), done: formatNumber(q.done), total: formatNumber(q.total) })}
          >
            <span className="tow-tt-medal tow-tt-medal-xs">
              <FieldIcon field={f} />
            </span>
            <span className="tow-tt-summary-frac">{t('techTree.fieldCount', { done: formatNumber(q.done), total: formatNumber(q.total) })}</span>
            {full ? <TreeMark id="check" className="tow-icon tow-tree-mark tow-mark-check" /> : q.open > 0 && <span className="tow-tt-summary-badge">{t('techTree.fieldReady', { value: formatNumber(q.open) })}</span>}
          </span>
        );
      })}
    </button>
  );
}

const STATE_MARK: Partial<Record<AgeState, 'check' | 'lock'>> = { past: 'check', future: 'lock', next: 'lock' };

function AgeBand({ index, e }: { index: number; e: DigestMessage }) {
  const age = AGES[index]!;
  const state = ageState(index, e.ageInfo.age);
  const p = ageProgress(age.id, e.research.status);
  // Left behind with techs still open: say how many are done instead of calling it completed.
  const unfinished = state === 'past' && p.done < p.total;
  const mark = unfinished ? 'open' : STATE_MARK[state];
  return (
    <div className="tow-tt-band" style={GRID}>
      <div className="tow-tt-rail">
        <span className="tow-tt-rail-coin">
          <AgeIcon id={age.id} className="tow-icon tow-tt-rail-icon" />
        </span>
        <span className="tow-tt-rail-name">{t(age.nameKey)}</span>
        <span className="tow-tt-rail-state">
          {mark && <TreeMark id={mark} className="tow-icon tow-tt-rail-mark" />}
          {unfinished ? t('techTree.ageTechs', { done: formatNumber(p.done), total: formatNumber(p.total) }) : t(`techTree.state.${state}`)}
        </span>
      </div>
      {RESEARCH_FIELDS.map((f) => (
        <div key={f} className={`tow-tt-cell tow-field-${f}`}>
          {techsAt(age.id, f).map((i) => (
            <TechCard key={TECHS[i]!.id} index={i} field={f} e={e} />
          ))}
        </div>
      ))}
    </div>
  );
}

function TechCard({ index, field, e }: { index: number; field: ResearchField; e: DigestMessage }) {
  const tech = TECHS[index]!;
  const code = e.research.status[index] ?? 'research.age';
  const active = e.research.active.find((a) => a.tech === index);
  const state = cardState(code, active !== undefined);
  const mark = state === 'done' ? 'check' : state === 'locked' ? 'lock' : state === 'researching' ? 'hourglass' : null;
  return (
    <button
      type="button"
      className={`tow-tt-card tow-tt-card-${state}`}
      data-testid={`tech-${tech.id}`}
      disabled={code !== 'ok'}
      title={`${t(tech.descKey)}\n${state === 'researching' ? t('research.underway') : codeText(code)}`}
      onClick={() => hudActions.research?.(index)}
    >
      <span className="tow-tt-card-head">
        <span className="tow-tt-medal tow-tt-medal-xs">
          <FieldIcon field={field} />
        </span>
        <span className="tow-tt-card-name">{t(tech.nameKey)}</span>
        {mark && <TreeMark id={mark} className={`tow-icon tow-tree-mark tow-tt-card-mark tow-mark-${mark}`} />}
      </span>
      {tech.requires.length > 0 && (
        <span className="tow-tt-needs">
          {tech.requires.map((id) => {
            const met = e.research.status[techIndex(id)] === 'research.done';
            return (
              <span key={id} className={met ? 'tow-tt-need tow-tt-need-met' : 'tow-tt-need'}>
                <TreeMark id={met ? 'check' : 'open'} className="tow-icon tow-tree-mark" />
                {t(TECHS[techIndex(id)]!.nameKey)}
              </span>
            );
          })}
        </span>
      )}
      <span className="tow-effects">{tech.effects.map(effectText).join(' · ')}</span>
      {active ? (
        <span className="tow-tt-card-bar">
          <span style={{ width: `${active.progressMilli / 10}%` }} />
        </span>
      ) : (
        state !== 'done' && <TilePrice price={techCost(tech.cost, ownNation(e))} stock={e.stock} />
      )}
    </button>
  );
}

/** The gate into age `to`: crossed already, the live one right after the current age, or a preview of what a later age asks. */
function Gate({ to, e }: { to: number; e: DigestMessage }) {
  const a = e.ageInfo;
  const next = AGES[to]!;
  const before = AGES[to - 1]!;
  if (to <= a.age) {
    return (
      <div className="tow-tt-gate tow-tt-gate-past">
        <TreeMark id="check" className="tow-icon tow-tree-mark" />
        {t('techTree.gatePassed', { name: t(next.nameKey) })}
      </div>
    );
  }
  if (to > a.age + 1) {
    const r = next.advance;
    return (
      <div className={`tow-tt-gate tow-tt-gate-later tow-age-${next.id}`} data-testid={`gate-${next.id}`}>
        <AgeIcon id={next.id} className="tow-icon tow-tt-gate-later-icon" />
        <span className="tow-tt-gate-later-name">{t('techTree.gateTo', { name: t(next.nameKey) })}</span>
        <span className="tow-tt-gate-later-needs">{t('techTree.gateLater', { techs: formatNumber(r.minTechs), fields: formatNumber(r.minFields), previous: formatNumber(r.minFromPreviousAge), age: t(before.nameKey) })}</span>
        <TilePrice price={costOf(r.cost)} stock={e.stock} />
      </div>
    );
  }
  const reqs = [
    { key: 'techs', have: a.haveTechs, need: a.needTechs, text: t('age.needTechsValue', { have: formatNumber(a.haveTechs), need: formatNumber(a.needTechs) }) },
    { key: 'fields', have: a.haveFields, need: a.needFields, text: t('age.needFieldsValue', { have: formatNumber(a.haveFields), need: formatNumber(a.needFields) }) },
    { key: 'previous', have: a.havePrevious, need: a.needPrevious, text: t('age.needPreviousValue', { have: formatNumber(a.havePrevious), need: formatNumber(a.needPrevious), age: t(before.nameKey) }) },
  ];
  const ready = a.code === 'ok';
  return (
    <div className={`tow-tt-gate tow-tt-gate-next tow-age-${next.id}${ready ? ' tow-tt-gate-ready' : ''}${a.advancing ? ' tow-tt-gate-going' : ''}`} data-testid="age-advance">
      <span className="tow-tt-gate-emblem">
        <AgeIcon id={next.id} className="tow-icon tow-tt-gate-icon" />
      </span>
      <div className="tow-tt-gate-body">
        <div className="tow-tt-gate-title">{t('age.next', { name: t(next.nameKey) })}</div>
        <div className="tow-tt-reqs">
          {reqs.map((q) => {
            const met = q.have >= q.need;
            return (
              <div key={q.key} className={met ? 'tow-tt-req tow-ok' : 'tow-tt-req tow-short'}>
                <span className="tow-tt-req-text">
                  <TreeMark id={met ? 'check' : 'open'} className="tow-icon tow-tree-mark" />
                  {q.text}
                </span>
                <span className="tow-tt-req-bar">
                  <span style={{ width: `${q.need > 0 ? Math.min(100, (q.have * 100) / q.need) : 100}%` }} />
                </span>
              </div>
            );
          })}
        </div>
        <div className="tow-tt-gate-gain">{t('techTree.gain', { effects: next.effects.map(effectText).join(' · ') })}</div>
        {arrivalText(ownNation(e), a.age + 1) && <div className="tow-tt-gate-gain tow-tt-gate-special" data-testid="special-arrives">{arrivalText(ownNation(e), a.age + 1)}</div>}
        {formsText(ownNation(e), a.age + 1) && <div className="tow-tt-gate-gain" data-testid="new-forms">{formsText(ownNation(e), a.age + 1)}</div>}
      </div>
      <div className="tow-tt-gate-action">
        <TilePrice price={costOf(next.advance.cost)} stock={e.stock} />
        {a.advancing ? (
          <>
            <div className="tow-tt-gate-progress">
              <span style={{ width: `${a.progressMilli / 10}%` }} />
            </div>
            <div className="tow-tt-gate-going-row">
              <span>{t('age.advancing', { percent: formatPercent(a.progressMilli) })}</span>
              <button type="button" data-testid="cancel-advance" onClick={() => hudActions.cancelAdvance?.()}>
                {t('hud.cancel')}
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="tow-tt-advance" data-testid="advance-age" disabled={!ready} title={codeText(a.code)} onClick={() => hudActions.advanceAge?.()}>
            <AgeIcon id={next.id} className="tow-icon tow-tt-advance-icon" />
            {t('age.advanceTo', { name: t(next.nameKey) })}
          </button>
        )}
      </div>
    </div>
  );
}
