import { useState } from 'react';
import { DIFFICULTIES, NATIONS, type DifficultyId } from '@truce-or-war/content';
import { t } from './i18n/index.js';
import { hudActions } from './game-store.js';
import { SavesList, SettingsSection } from './SavesPanel.js';

const LEVELS = Object.keys(DIFFICULTIES) as DifficultyId[];

function NewGame() {
  const [nation, setNation] = useState(NATIONS[0]!.id);
  const [difficulty, setDifficulty] = useState<DifficultyId>('normal');
  return (
    <section className="tow-menu-card" data-testid="new-game">
      <h2>{t('menu.newGame')}</h2>
      <label className="tow-menu-field">
        {t('menu.nation')}
        <select data-testid="menu-nation" value={nation} onChange={(e) => setNation(e.target.value)}>
          {NATIONS.map((n) => (
            <option key={n.id} value={n.id}>{t(n.nameKey)}</option>
          ))}
        </select>
      </label>
      <div className="tow-menu-field">
        {t('menu.difficulty')}
        <div className="tow-menu-choice" role="radiogroup" aria-label={t('menu.difficulty')}>
          {LEVELS.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={d === difficulty} className={d === difficulty ? 'tow-active' : ''} data-testid={`menu-difficulty-${d}`} onClick={() => setDifficulty(d)}>
              {t(DIFFICULTIES[d].nameKey)}
            </button>
          ))}
        </div>
        <span className="tow-hint">{t(`menu.difficultyHint.${difficulty}`)}</span>
      </div>
      <button type="button" className="tow-menu-start" data-testid="menu-start" onClick={() => hudActions.startGame?.(nation, difficulty)}>
        {t('menu.start')}
      </button>
    </section>
  );
}

export function MainMenu() {
  return (
    <main className="tow-menu" data-testid="main-menu-screen">
      <header>
        <h1>{t('app.title')}</h1>
        <p>{t('menu.tagline')}</p>
      </header>
      <div className="tow-menu-columns">
        <div className="tow-menu-stack">
          <section className="tow-menu-card">
            <h2>{t('menu.firstTime')}</h2>
            <p className="tow-hint">{t('menu.firstTimeHint')}</p>
            <button type="button" className="tow-menu-start" data-testid="menu-tutorial" onClick={() => hudActions.startTutorial?.()}>
              {t('menu.tutorial')}
            </button>
          </section>
          <NewGame />
        </div>
        <section className="tow-menu-card" data-testid="menu-saves">
          <h2>{t('save.games')}</h2>
          <SavesList />
        </section>
        <section className="tow-menu-card">
          <h2>{t('settings.title')}</h2>
          <SettingsSection />
        </section>
      </div>
    </main>
  );
}
