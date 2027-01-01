import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CITY_STATE, DEFAULT_FORMAT, DIFFICULTIES, MATCH_FORMATS, NATIONS, VICTORY, VICTORY_TYPES, matchFormat, victoryHoldTicks, victoryTypes, type DifficultyId, type MatchFormat } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { NationPowers } from './nation-ui.js';
import { formatNumber, formatDateTime, t } from './i18n/index.js';
import { RANDOM_MAP, RANDOM_NATION, gameStore, hudActions, useGame } from './game-store.js';
import { SavesList, SettingsSection, matchTime } from './SavesPanel.js';
import { DifficultyIcon, FormatIcon, MenuGlyph } from './menu-icons.js';
import { NationPicker } from './NationPicker.js';
import { MapCard } from './MapPicker.js';
import { CityStateChoice } from './CityStates.js';
import { cityStatePlan } from './city-state-ui.js';
import { Crest, Embers, FrameCorner, TitleScene } from './title-scene.js';
import logoUrl from './brand/logo.svg';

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

function NewGame({ format, map, cityStates }: { format: string; map: string; cityStates: number }) {
  // Every way to win is in play unless the player clears one.
  const [victories, setVictories] = useState<readonly string[]>(() => victoryTypes());
  const [nation, setNation] = useState(RANDOM_NATION);
  const [difficulty, setDifficulty] = useState<DifficultyId>('normal');
  const [others, setOthers] = useState<string[]>(() => Array.from({ length: MAX_OTHER_SIDES }, () => RANDOM_NATION));
  const current = matchFormat(format);
  const sides = Array.from({ length: current.players - 1 }, (_, i) => i + 1);
  return (
    <section className="tow-menu-card tow-menu-hero" data-testid="new-game">
      <div className="tow-menu-label">{t('menu.nation')}</div>
      <div className="tow-mside tow-mside-you" data-testid="menu-you">
        <span className="tow-mside-text">
          <span className="tow-mside-role">{t('menu.you')}</span>
          <span className="tow-mside-desc">{nation === RANDOM_NATION ? t('menu.randomNationHint') : t(`nation.${nation}.desc`)}</span>
        </span>
        <NationPicker value={nation} onChange={setNation} label={t('menu.nation')} testId="menu-nation" />
        {nation !== RANDOM_NATION && <NationPowers nation={NATIONS.findIndex((n) => n.id === nation)} testId="menu-powers" />}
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

      <VictoryChoice chosen={victories} onChange={setVictories} />

      <button
        type="button"
        className="tow-menu-start tow-menu-primary"
        data-testid="menu-start"
        onClick={() => hudActions.startGame?.(nation, difficulty, format, others.slice(0, current.players - 1), map, victories, cityStatePlan(map, current.players, cityStates).each)}
      >
        {t('menu.start')}
      </button>
    </section>
  );
}

function FormatCard({ format, onChange }: { format: string; onChange: (id: string) => void }) {
  const current = MATCH_FORMATS.find((f) => f.id === format) ?? MATCH_FORMATS[0]!;
  return (
    <section className="tow-menu-card" data-testid="menu-format">
      <CardTitle glyph="players">{t('menu.format')}</CardTitle>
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

/** The ways to win in play, each with a check mark (decision 0092). One must stay on, so the last one cannot be cleared. */
function VictoryChoice({ chosen, onChange }: { chosen: readonly string[]; onChange: (ids: readonly string[]) => void }) {
  return (
    <>
      <div className="tow-menu-label">
        {t('menu.victory')}
        <span className="tow-menu-label-hint">{t('menu.victoryHint', { minutes: formatNumber(VICTORY.timeLimitTicks / TICK_RATE / 60) })}</span>
      </div>
      <div className="tow-victories" data-testid="menu-victory" role="group" aria-label={t('menu.victory')}>
        {VICTORY_TYPES.map((v) => {
          const on = chosen.includes(v.id);
          const last = on && chosen.length === 1;
          return (
            <button
              key={v.id}
              type="button"
              role="checkbox"
              aria-checked={on}
              aria-disabled={last}
              className={['tow-vtype', on ? 'tow-vtype-on' : '', last ? 'tow-vtype-last' : ''].filter(Boolean).join(' ')}
              data-testid={`menu-victory-${v.id}`}
              title={last ? t('menu.victoryLast') : undefined}
              onClick={() => !last && onChange(VICTORY_TYPES.map((x) => x.id).filter((id) => (id === v.id ? !on : chosen.includes(id))))}
            >
              <MenuGlyph id={v.id} className="tow-icon tow-vtype-icon" />
              <span className="tow-vtype-text">
                <span className="tow-vtype-name">{t(v.nameKey)}</span>
                <span className="tow-vtype-desc">{t(v.descKey, { minutes: formatNumber(victoryHoldTicks(v.id) / TICK_RATE / 60) })}</span>
              </span>
              <MenuGlyph id={on ? 'checked' : 'unchecked'} className="tow-icon tow-vtype-check" />
            </button>
          );
        })}
      </div>
    </>
  );
}

type Screen = 'home' | 'skirmish' | 'saves' | 'settings';

/** One choice of the title menu. */
interface HomeItem {
  readonly testId: string;
  readonly rowTestId?: string;
  readonly glyph: string;
  readonly label: string;
  readonly detail?: string;
  readonly badge?: string;
  readonly soon?: boolean;
  readonly primary?: boolean;
  readonly onClick?: () => void;
}

/** The title screen: the logo, and under it one short menu in a gold frame. */
function Home({ go }: { go: (s: Screen) => void }) {
  const resume = useGame((s) => s.resume);
  const saves = useGame((s) => s.saves);
  const nation = resume ? (NATIONS[resume.nation] ?? NATIONS[0]!) : null;
  const vars = resume && nation ? { nation: t(nation.nameKey), time: matchTime(resume.tick), date: formatDateTime(resume.savedAt) } : null;
  const items: HomeItem[] = [
    ...(resume && vars
      ? [{ testId: 'menu-continue-start', rowTestId: 'menu-continue', glyph: 'resume', primary: true, label: t('menu.continue'), detail: resume.tutorial ? t('menu.continueTutorial', vars) : t('menu.continueHint', vars), onClick: () => hudActions.continueGame?.() }]
      : []),
    { testId: 'menu-skirmish', glyph: 'sword', primary: !resume, label: t('menu.skirmish'), detail: t('menu.skirmishHint'), onClick: () => go('skirmish') },
    { testId: 'menu-tutorial', glyph: 'compass', label: t('menu.guided'), detail: t('menu.guidedHint'), onClick: () => hudActions.startTutorial?.() },
    { testId: 'menu-saves-open', glyph: 'scroll', label: t('save.games'), detail: t('menu.savesHint'), ...(saves.length > 0 ? { badge: formatNumber(saves.length) } : {}), onClick: () => go('saves') },
    { testId: 'menu-multiplayer', glyph: 'players', label: t('menu.multiplayer'), detail: t('menu.multiplayerHint'), soon: true },
    { testId: 'menu-settings-open', glyph: 'gear', label: t('settings.title'), detail: t('menu.settingsHint'), onClick: () => go('settings') },
  ];
  return (
    <div className="tow-title" data-testid="menu-home">
      <header className="tow-menu-header">
        <h1 className="tow-menu-logo">
          <img src={logoUrl} alt={t('app.title')} draggable={false} />
        </h1>
        <p>{t('menu.tagline')}</p>
      </header>
      <nav className="tow-home-panel" aria-label={t('menu.mainMenu')}>
        <Crest className="tow-home-crest" />
        {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
          <FrameCorner key={c} className={`tow-home-corner tow-home-corner-${c}`} />
        ))}
        <ul>
          {items.map((i) => (
            <HomeRow key={i.testId} item={i} />
          ))}
        </ul>
      </nav>
    </div>
  );
}

/** A row of the title menu: an icon tile, the choice and a line on what it does, and a badge, a tag or an arrow. */
function HomeRow({ item }: { item: HomeItem }) {
  return (
    <li className={`tow-home-item${item.primary ? ' tow-home-primary' : ''}${item.soon ? ' tow-home-soon' : ''}`} data-testid={item.rowTestId}>
      <button type="button" data-testid={item.testId} disabled={item.soon} title={item.soon ? t('menu.comingLater') : undefined} onClick={item.onClick}>
        <span className="tow-home-tile">
          <MenuGlyph id={item.glyph} className="tow-icon tow-home-icon" />
        </span>
        <span className="tow-home-text">
          <span className="tow-home-label">{item.label}</span>
          {item.detail && <span className="tow-home-detail">{item.detail}</span>}
        </span>
        {item.badge && <span className="tow-home-badge">{item.badge}</span>}
        {item.soon && <span className="tow-home-tag">{t('menu.comingLater')}</span>}
        {!item.soon && !item.badge && (
          <svg viewBox="0 0 48 48" className="tow-icon tow-home-arrow" aria-hidden="true" focusable="false">
            <path d="M20 12l12 12-12 12" />
          </svg>
        )}
      </button>
    </li>
  );
}

/** A screen behind the title menu: a back button, its title, and its content. */
function SubScreen({ glyph, title, testId, backTestId, wide, onBack, children }: { glyph: string; title: string; testId: string; backTestId: string; wide?: boolean; onBack: () => void; children: ReactNode }) {
  return (
    <div className={wide ? 'tow-sub tow-sub-wide' : 'tow-sub'} data-testid={testId}>
      <div className="tow-sub-head">
        <button type="button" className="tow-sub-back" data-testid={backTestId} onClick={onBack}>
          <svg viewBox="0 0 48 48" className="tow-icon tow-sub-back-icon" aria-hidden="true" focusable="false">
            <path d="M28 12L16 24l12 12" />
          </svg>
          {t('menu.back')}
        </button>
        <h2 className="tow-sub-title">
          <MenuGlyph id={glyph} className="tow-icon tow-sub-title-icon" />
          {title}
        </h2>
        <img className="tow-sub-logo" src={logoUrl} alt={t('app.title')} draggable={false} />
      </div>
      {children}
    </div>
  );
}

const REPOSITORY_URL = 'https://github.com/fatihunlu/truce-or-war';

/** The title menu's invitation to star the project: a plain link, opened in a new tab. */
function StarBanner() {
  return (
    <a className="tow-star-banner" data-testid="menu-star" href={REPOSITORY_URL} target="_blank" rel="noopener noreferrer">
      <span className="tow-star-medal" aria-hidden="true">
        <svg viewBox="0 0 48 48" focusable="false">
          <path d="M24 5l5.6 11.9 13 1.6-9.6 9 2.5 12.9L24 34l-11.5 6.4L15 27.500l-9.600-9 13-1.600z" />
        </svg>
      </span>
      <span className="tow-star-text">
        <span className="tow-star-title">{t('menu.starTitle')}</span>
        <span className="tow-star-hint">{t('menu.starHint')}</span>
      </span>
      <span className="tow-star-arrow" aria-hidden="true" />
    </a>
  );
}

export function MainMenu({ version }: { version: string }) {
  const [format, setFormat] = useState(DEFAULT_FORMAT);
  // The land starts as random: the seed draws it when the match starts.
  const [map, setMap] = useState(RANDOM_MAP);
  // City-states per player (decision 0093); a land with less room for them has fewer without forgetting the choice.
  const [cityStates, setCityStates] = useState<number>(CITY_STATE.defaultPerPlayer);
  // A failed load comes back to the menu with its reason, shown on the saves screen.
  const [screen, setScreen] = useState<Screen>(() => (gameStore.getState().saveNotice !== null ? 'saves' : 'home'));
  const menuRef = useRef<HTMLElement>(null);
  // The scene's layers follow the pointer a little, for depth; not under reduced motion.
  useEffect(() => {
    const el = menuRef.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const onMove = (ev: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty('--px', ((ev.clientX / innerWidth) * 2 - 1).toFixed(3));
        el.style.setProperty('--py', ((ev.clientY / innerHeight) * 2 - 1).toFixed(3));
      });
    };
    window.addEventListener('pointermove', onMove);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);
  useEffect(() => {
    hudActions.refreshSaves?.();
  }, []);
  const home = () => {
    setScreen('home');
    gameStore.setState({ saveNotice: null });
  };
  // Escape steps back to the title menu, also when the browser around the page has prevented it (see useMatchKeys).
  useEffect(() => {
    if (screen === 'home') return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') home();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen]);
  return (
    <main ref={menuRef} className={`tow-menu tow-menu-${screen}`} data-testid="main-menu-screen">
      <TitleScene className="tow-scene" />
      <Embers className="tow-embers" />
      {screen === 'home' && <StarBanner />}
      <div className="tow-menu-inner">
        {screen === 'home' && <Home go={setScreen} />}
        {screen === 'skirmish' && (
          <SubScreen glyph="sword" title={t('menu.skirmish')} testId="menu-skirmish-screen" backTestId="menu-back" wide onBack={home}>
            <div className="tow-menu-grid">
              <div className="tow-menu-main">
                <NewGame format={format} map={map} cityStates={cityStates} />
              </div>
              <aside className="tow-menu-side">
                <FormatCard format={format} onChange={setFormat} />
                <MapCard map={map} sides={matchFormat(format).players} onChange={setMap} />
                <CityStateChoice map={map} players={matchFormat(format).players} value={cityStates} onChange={setCityStates} />
              </aside>
            </div>
          </SubScreen>
        )}
        {screen === 'saves' && (
          <SubScreen glyph="scroll" title={t('save.games')} testId="menu-saves" backTestId="menu-saves-close" onBack={home}>
            <section className="tow-menu-card tow-sub-card tow-sub-saves">
              <div className="tow-saves-list">
                <SavesList />
              </div>
            </section>
          </SubScreen>
        )}
        {screen === 'settings' && (
          <SubScreen glyph="gear" title={t('settings.title')} testId="menu-settings" backTestId="menu-back" onBack={home}>
            <section className="tow-menu-card tow-sub-card">
              <SettingsSection />
            </section>
          </SubScreen>
        )}
        <footer className="tow-menu-footer">
          {t('menu.footer')}
          <span className="tow-menu-version" data-testid="menu-version">{t('menu.version', { version })}</span>
        </footer>
      </div>
    </main>
  );
}
