import { useEffect, useState } from 'react';
import { DEFAULT_FORMAT, DIFFICULTIES, MATCH_FORMATS, NATIONS, matchFormat, type DifficultyId, type MatchFormat } from '@truce-or-war/content';
import { formatNumber, t } from './i18n/index.js';
import { RANDOM_NATION, gameStore, hudActions, useGame } from './game-store.js';
import { SavesList, SettingsSection, matchTime, savedDate } from './SavesPanel.js';
import { DifficultyIcon, FormatIcon, MenuGlyph } from './menu-icons.js';
import { NationPicker } from './NationPicker.js';

const LEVELS = Object.keys(DIFFICULTIES) as DifficultyId[];
/** The most other sides any format has; each side's choice is kept while the format changes. */
const MAX_OTHER_SIDES = Math.max(...MATCH_FORMATS.map((f) => f.players)) - 1;

function CardTitle({ glyph, children }: { glyph: string; children: string }) {
  return (
    <h2 className="tow-menu-h2">
      <MenuGlyph id={glyph} className="tow-icon tow-menu-h2-icon" />
      {children}
    </h2>
  );
}

/** One other side: its role in this format and a dropdown to choose its nation. */
function SideRow({ side, format, choice, onChange }: { side: number; format: MatchFormat; choice: string; onChange: (id: string) => void }) {
  const ally = format.teams !== undefined && format.teams[side] === format.teams[0];
  const label = ally ? t('menu.ally') : t('menu.opponent', { n: formatNumber(side) });
  return (
    <div className={ally ? 'tow-mside tow-mside-ally' : 'tow-mside'} data-testid={`menu-side-${side}`}>
      <span className="tow-mside-role">{label}</span>
      <NationPicker value={choice} onChange={onChange} label={label} testId={`menu-side-${side}-nation`} />
    </div>
  );
}

function NewGame({ format }: { format: string }) {
  const [nation, setNation] = useState(NATIONS[0]!.id);
  const [difficulty, setDifficulty] = useState<DifficultyId>('normal');
  const [others, setOthers] = useState<string[]>(() => Array.from({ length: MAX_OTHER_SIDES }, () => RANDOM_NATION));
  const current = matchFormat(format);
  const sides = Array.from({ length: current.players - 1 }, (_, i) => i + 1);
  return (
    <section className="tow-menu-card tow-menu-hero" data-testid="new-game">
      <CardTitle glyph="sword">{t('menu.newGame')}</CardTitle>

      <div className="tow-menu-label">{t('menu.nation')}</div>
      <div className="tow-mside tow-mside-you" data-testid="menu-you">
        <span className="tow-mside-text">
          <span className="tow-mside-role">{t('menu.you')}</span>
          <span className="tow-mside-desc">{t(`nation.${nation}.desc`)}</span>
        </span>
        <NationPicker value={nation} onChange={setNation} label={t('menu.nation')} testId="menu-nation" allowRandom={false} />
      </div>

      <div className="tow-menu-label">
        {t('menu.otherSides')}
        <span className="tow-menu-label-hint">{t('menu.otherSidesHint')}</span>
      </div>
      <div className="tow-msides" data-testid="menu-sides">
        {sides.map((side) => (
          <SideRow
            key={side}
            side={side}
            format={current}
            choice={others[side - 1] ?? RANDOM_NATION}
            onChange={(id) => setOthers((o) => o.map((v, i) => (i === side - 1 ? id : v)))}
          />
        ))}
      </div>

      <div className="tow-menu-label">{t('menu.difficulty')}</div>
      <div className="tow-levels" data-testid="menu-difficulty">
        <div className="tow-levels-track" role="radiogroup" aria-label={t('menu.difficulty')}>
          {LEVELS.map((d, i) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={d === difficulty}
              className={d === difficulty ? 'tow-level tow-level-on' : 'tow-level'}
              data-testid={`menu-difficulty-${d}`}
              title={t(`menu.difficultyHint.${d}`)}
              onClick={() => setDifficulty(d)}
            >
              <DifficultyIcon level={i + 1} className="tow-icon tow-level-icon" />
              <span className="tow-level-name">{t(DIFFICULTIES[d].nameKey)}</span>
            </button>
          ))}
        </div>
        <p className="tow-level-hint">{t(`menu.difficultyHint.${difficulty}`)}</p>
      </div>

      <button
        type="button"
        className="tow-menu-start tow-menu-primary"
        data-testid="menu-start"
        onClick={() => hudActions.startGame?.(nation, difficulty, format, others.slice(0, current.players - 1))}
      >
        {t('menu.start')}
      </button>
    </section>
  );
}

/** The match a reload or a trip to the menu left behind (decision 0043). */
function ContinueCard() {
  const resume = useGame((s) => s.resume);
  if (!resume) return null;
  const nation = NATIONS[resume.nation] ?? NATIONS[0]!;
  const vars = { nation: t(nation.nameKey), time: matchTime(resume.tick), date: savedDate(resume.savedAt) };
  return (
    <section className="tow-menu-card tow-menu-guided tow-menu-continue" data-testid="menu-continue">
      <MenuGlyph id="play" className="tow-icon tow-menu-guided-icon" />
      <div className="tow-menu-guided-text">
        <h2 className="tow-menu-h2">{t('menu.continueTitle')}</h2>
        <p>{resume.tutorial ? t('menu.continueTutorial', vars) : t('menu.continueHint', vars)}</p>
      </div>
      <button type="button" className="tow-menu-start tow-menu-primary" data-testid="menu-continue-start" onClick={() => hudActions.continueGame?.()}>
        {t('menu.continue')}
      </button>
    </section>
  );
}

function FormatCard({ format, onChange }: { format: string; onChange: (id: string) => void }) {
  const current = MATCH_FORMATS.find((f) => f.id === format) ?? MATCH_FORMATS[0]!;
  return (
    <section className="tow-menu-card" data-testid="menu-format">
      <CardTitle glyph="map">{t('menu.format')}</CardTitle>
      <div className="tow-formats" role="radiogroup" aria-label={t('menu.format')}>
        {MATCH_FORMATS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={f.id === format}
            className={f.id === format ? 'tow-format tow-format-on' : 'tow-format'}
            data-testid={`menu-format-${f.id}`}
            title={t(f.descKey)}
            onClick={() => onChange(f.id)}
          >
            <FormatIcon format={f} className="tow-icon tow-format-icon" />
            <span className="tow-format-name">{t(f.nameKey)}</span>
          </button>
        ))}
      </div>
      <p className="tow-format-desc">{t(current.descKey)}</p>
    </section>
  );
}

/** Saved games, opened from the settings card; opens by itself when a load failed. */
function SavesDialog({ onClose }: { onClose: () => void }) {
  return (
    <div className="tow-menu-backdrop" onClick={onClose}>
      <div className="tow-modal tow-modal-small" role="dialog" aria-label={t('save.games')} data-testid="menu-saves" onClick={(ev) => ev.stopPropagation()}>
        <div className="tow-modal-head">
          <span className="tow-panel-title tow-menu-dialog-title">
            <MenuGlyph id="scroll" className="tow-icon tow-menu-h2-icon" />
            {t('save.games')}
          </span>
          <button type="button" data-testid="menu-saves-close" onClick={onClose}>
            {t('hud.close')}
          </button>
        </div>
        <SavesList />
      </div>
    </div>
  );
}

export function MainMenu() {
  const [format, setFormat] = useState(DEFAULT_FORMAT);
  const [savesOpen, setSavesOpen] = useState(() => gameStore.getState().saveNotice !== null);
  const saves = useGame((s) => s.saves);
  useEffect(() => {
    hudActions.refreshSaves?.();
  }, []);
  const closeSaves = () => {
    setSavesOpen(false);
    gameStore.setState({ saveNotice: null });
  };
  return (
    <main className="tow-menu" data-testid="main-menu-screen">
      <div className="tow-menu-inner">
        <header className="tow-menu-header">
          <MenuGlyph id="emblem" className="tow-icon tow-menu-emblem" />
          <h1>{t('app.title')}</h1>
          <p>{t('menu.tagline')}</p>
        </header>

        <div className="tow-menu-grid">
          <div className="tow-menu-main">
            <ContinueCard />
            <section className="tow-menu-card tow-menu-guided">
              <MenuGlyph id="compass" className="tow-icon tow-menu-guided-icon" />
              <div className="tow-menu-guided-text">
                <h2 className="tow-menu-h2">{t('menu.firstTime')}</h2>
                <p>{t('menu.firstTimeHint')}</p>
              </div>
              <button type="button" className="tow-menu-start" data-testid="menu-tutorial" onClick={() => hudActions.startTutorial?.()}>
                {t('menu.tutorial')}
              </button>
            </section>
            <NewGame format={format} />
          </div>

          <aside className="tow-menu-side">
            <FormatCard format={format} onChange={setFormat} />
            <section className="tow-menu-card">
              <CardTitle glyph="gear">{t('settings.title')}</CardTitle>
              <SettingsSection />
              <button type="button" className="tow-menu-saves-open" data-testid="menu-saves-open" onClick={() => setSavesOpen(true)}>
                <MenuGlyph id="scroll" className="tow-icon tow-menu-h2-icon" />
                <span>{t('save.games')}</span>
                {saves.length > 0 && <span className="tow-menu-saves-count">{formatNumber(saves.length)}</span>}
              </button>
            </section>
          </aside>
        </div>

        <footer className="tow-menu-footer">{t('menu.footer')}</footer>
      </div>
      {savesOpen && <SavesDialog onClose={closeSaves} />}
    </main>
  );
}
