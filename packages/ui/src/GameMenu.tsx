/**
 * The game menu: the match dims behind a framed panel in the title menu's
 * dress. On the left the match at a glance and the choices (back to the
 * match, saved games, settings, main menu); on the right the chosen page.
 */
import { useState, type ReactNode } from 'react';
import { AGES, NATIONS, VICTORY_TYPES, mapType } from '@truce-or-war/content';
import type { DigestMessage } from '@truce-or-war/protocol';
import { NationPowers } from './nation-ui.js';
import { ownNation } from './hero-ui.js';
import { formatNumber, t } from './i18n/index.js';
import { gameStore, hudActions, useGame } from './game-store.js';
import { SavesList, SettingsSection, matchTime } from './SavesPanel.js';
import { AgeIcon, MenuGlyph, NationFlag } from './menu-icons.js';
import { ModalClose } from './modal.js';
import { Crest, FrameCorner } from './title-scene.js';

type Page = 'saves' | 'settings' | 'leave';

const close = (): void => gameStore.setState({ modal: null });

/** Who is playing, in which age, and how far the match has run. */
function MatchCard({ e }: { e: DigestMessage }) {
  const paused = useGame((s) => s.paused);
  const tutorial = useGame((s) => s.tutorial);
  const land = mapType(useGame((s) => s.mapType));
  const self = e.sides.find((s) => s.relation === 'self');
  const nation = NATIONS[self?.nation ?? 0]!;
  const age = AGES[e.ageInfo.age]!;
  return (
    <div className="tow-gmenu-match" data-testid="game-menu-match">
      <NationFlag id={nation.id} className="tow-gmenu-flag" />
      <div className="tow-gmenu-match-text">
        <span className="tow-gmenu-nation">{t(nation.nameKey)}</span>
        <span className={`tow-gmenu-age tow-age-${age.id}`}>
          <AgeIcon id={age.id} className="tow-icon tow-gmenu-age-icon" />
          {t(age.nameKey)}
        </span>
        <span className="tow-gmenu-age" data-testid="game-menu-map">
          <MenuGlyph id="map" className="tow-icon tow-gmenu-age-icon" />
          {t(land.nameKey)}
        </span>
        <span className="tow-gmenu-age" data-testid="game-menu-victories" title={t('victory.title')}>
          <MenuGlyph id="trophy" className="tow-icon tow-gmenu-age-icon" />
          {VICTORY_TYPES.filter((v) => e.match.victories.includes(v.id)).map((v) => t(v.nameKey)).join(' · ')}
        </span>
      </div>
      <div className="tow-gmenu-clock">
        <span className="tow-gmenu-clock-value">{matchTime(e.tick)}</span>
        <span className="tow-gmenu-clock-limit">{t('hud.timeLimit', { limit: matchTime(e.match.timeLimitTicks) })}</span>
      </div>
      {(paused || tutorial) && (
        <div className="tow-gmenu-chips">
          {tutorial && <span className="tow-gmenu-chip">{t('menu.guided')}</span>}
          {paused && (
            <span className="tow-gmenu-chip tow-gmenu-chip-paused" data-testid="game-menu-paused">
              <MenuGlyph id="pause" className="tow-icon tow-gmenu-chip-icon" />
              {t('hud.paused')}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/** A choice on the left: an icon tile, the choice and what it does, and a count or an arrow. */
function NavRow({ glyph, label, detail, testId, on, tone, badge, onClick }: { glyph: string; label: string; detail: string; testId: string; on?: boolean; tone?: 'primary' | 'leave'; badge?: string | undefined; onClick: () => void }) {
  const cls = ['tow-gnav', tone ? `tow-gnav-${tone}` : '', on ? 'tow-gnav-on' : ''].filter(Boolean).join(' ');
  return (
    <li>
      <button type="button" className={cls} data-testid={testId} aria-current={on ? 'page' : undefined} onClick={onClick} autoFocus={tone === 'primary'}>
        <span className="tow-gnav-tile">
          <MenuGlyph id={glyph} className="tow-icon tow-gnav-icon" />
        </span>
        <span className="tow-gnav-text">
          <span className="tow-gnav-label">{label}</span>
          <span className="tow-gnav-detail">{detail}</span>
        </span>
        {badge ? (
          <span className="tow-gnav-badge">{badge}</span>
        ) : tone === 'primary' ? (
          <kbd className="tow-gnav-key">{t('gameMenu.escKey')}</kbd>
        ) : (
          <svg viewBox="0 0 48 48" className="tow-icon tow-gnav-arrow" aria-hidden="true" focusable="false">
            <path d="M20 12l12 12-12 12" />
          </svg>
        )}
      </button>
    </li>
  );
}

/** The right side: the page's title, the close button and its content. */
function PageFrame({ glyph, title, children }: { glyph: string; title: string; children: ReactNode }) {
  return (
    <section className="tow-gmenu-page">
      <header className="tow-gmenu-page-head">
        <h2 className="tow-gmenu-page-title">
          <MenuGlyph id={glyph} className="tow-icon tow-gmenu-page-icon" />
          {title}
        </h2>
        <ModalClose testId="close-saves" />
      </header>
      <div className="tow-gmenu-page-body">{children}</div>
    </section>
  );
}

function SavesPage({ e }: { e: DigestMessage }) {
  return (
    <PageFrame glyph="scroll" title={t('save.games')}>
      <button type="button" className="tow-gmenu-savenow" data-testid="save-game" onClick={() => hudActions.saveGame?.()}>
        <span className="tow-gmenu-savenow-tile">
          <MenuGlyph id="quill" className="tow-icon tow-gmenu-savenow-icon" />
        </span>
        <span className="tow-gnav-text">
          <span className="tow-gmenu-savenow-label">{t('save.saveNow')}</span>
          <span className="tow-gmenu-savenow-hint">{t('gameMenu.saveNowHint', { time: matchTime(e.tick) })}</span>
        </span>
        <svg viewBox="0 0 48 48" className="tow-icon tow-gmenu-savenow-plus" aria-hidden="true" focusable="false">
          <circle cx="24" cy="24" r="22" />
          <path d="M24 13v22M13 24h22" />
        </svg>
      </button>
      <div className="tow-gmenu-label">{t('gameMenu.savedList')}</div>
      <div className="tow-saves-list tow-gmenu-saves">
        <SavesList />
      </div>
    </PageFrame>
  );
}

function LeavePage({ onStay }: { onStay: () => void }) {
  const tutorial = useGame((s) => s.tutorial);
  return (
    <PageFrame glyph="exit" title={t('menu.mainMenu')}>
      <div className="tow-gmenu-leave" data-testid="game-menu-leave">
        <div className="tow-gmenu-leave-art">
          <MenuGlyph id="exit" className="tow-icon tow-gmenu-leave-icon" />
        </div>
        <h3 className="tow-gmenu-leave-title">{t('menu.confirmLeave')}</h3>
        <p className="tow-gmenu-leave-text">{t(tutorial ? 'gameMenu.leaveTextGuided' : 'gameMenu.leaveText')}</p>
        <div className="tow-gmenu-leave-buttons">
          <button type="button" className="tow-gmenu-stay" data-testid="game-menu-stay" onClick={onStay}>
            {t('gameMenu.stay')}
          </button>
          <button type="button" className="tow-gmenu-go" data-testid="confirm-main-menu" onClick={() => hudActions.mainMenu?.()}>
            <MenuGlyph id="exit" className="tow-icon tow-gmenu-go-icon" />
            {t('gameMenu.leaveConfirm')}
          </button>
        </div>
      </div>
    </PageFrame>
  );
}

export function GameMenu({ e }: { e: DigestMessage }) {
  const [page, setPage] = useState<Page>('saves');
  const saves = useGame((s) => s.saves.length);
  return (
    <div
      className="tow-gmenu-scrim"
      data-testid="game-menu"
      onPointerDown={(ev) => {
        if (ev.target === ev.currentTarget) close();
      }}
    >
      <div className="tow-modal tow-gmenu" role="dialog" aria-modal="true" aria-label={t('save.title')} data-testid="saves-panel">
        <Crest className="tow-gmenu-crest" />
        {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
          <FrameCorner key={c} className={`tow-home-corner tow-home-corner-${c}`} />
        ))}
        <aside className="tow-gmenu-side">
          <MatchCard e={e} />
          <NationPowers nation={ownNation(e)} testId="game-menu-powers" />
          <ul className="tow-gnav-list">
            <NavRow glyph="play" tone="primary" label={t('gameMenu.resume')} detail={t('gameMenu.resumeHint')} testId="game-menu-resume" onClick={close} />
            <NavRow glyph="scroll" label={t('save.games')} detail={t('gameMenu.savesHint')} testId="game-menu-saves" on={page === 'saves'} badge={saves > 0 ? formatNumber(saves) : undefined} onClick={() => setPage('saves')} />
            <NavRow glyph="gear" label={t('settings.title')} detail={t('menu.settingsHint')} testId="game-menu-settings" on={page === 'settings'} onClick={() => setPage('settings')} />
          </ul>
          <ul className="tow-gnav-list tow-gnav-foot">
            <NavRow glyph="exit" tone="leave" label={t('menu.mainMenu')} detail={t('gameMenu.leaveHint')} testId="main-menu" on={page === 'leave'} onClick={() => setPage('leave')} />
          </ul>
        </aside>
        {page === 'saves' && <SavesPage e={e} />}
        {page === 'settings' && (
          <PageFrame glyph="gear" title={t('settings.title')}>
            <SettingsSection />
          </PageFrame>
        )}
        {page === 'leave' && <LeavePage onStay={close} />}
      </div>
    </div>
  );
}
