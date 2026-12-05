import { useEffect, useState } from 'react';
import { formatNumber, t } from './i18n/index.js';
import { GRAPHICS_CHOICES, hudActions, useGame, type GameSettings, type SaveSummary } from './game-store.js';
import { updateSettings } from './settings.js';
import { MenuGlyph } from './menu-icons.js';
import { ModalClose } from './modal.js';
import { ActionIcon } from './icons.js';

const TICKS_PER_SECOND = 20;

/** Game time of a save, as the HUD clock shows it. */
export function matchTime(tick: number): string {
  const s = Math.floor(tick / TICKS_PER_SECOND);
  return t('hud.clockValue', { minutes: formatNumber(Math.floor(s / 60)), seconds: String(s % 60).padStart(2, '0') });
}

/** When a save was made, in the browser's short date and time format. */
export function savedDate(savedAt: number): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' }).format(savedAt);
}

function SaveRow({ save }: { save: SaveSummary }) {
  return (
    <div className="tow-save" data-testid={`save-${save.id}`}>
      <MenuGlyph id="scroll" className="tow-icon tow-save-icon" />
      <span className="tow-save-text">
        <span className="tow-save-name">{save.auto ? t('save.autosave') : t('save.manual')}</span>
        <span className="tow-hint">
          {t('save.detail', { time: matchTime(save.tick), date: savedDate(save.savedAt) })}
        </span>
      </span>
      <span className="tow-save-buttons">
        <button type="button" className="tow-save-load" data-testid={`load-${save.id}`} onClick={() => hudActions.loadGame?.(save.id)}>
          <ActionIcon id="load" className="tow-icon tow-action-icon tow-save-btn-icon" />
          {t('save.load')}
        </button>
        <button
          type="button"
          className="tow-save-delete"
          data-testid={`delete-${save.id}`}
          aria-label={t('save.delete')}
          title={t('save.delete')}
          onClick={() => hudActions.deleteSave?.(save.id)}
        >
          <ActionIcon id="trash" className="tow-icon tow-action-icon tow-save-btn-icon" />
        </button>
      </span>
    </div>
  );
}

/** The list of saved games; used in the game menu and on the main menu. */
export function SavesList() {
  const saves = useGame((s) => s.saves);
  const notice = useGame((s) => s.saveNotice);
  useEffect(() => {
    hudActions.refreshSaves?.();
  }, []);
  return (
    <>
      {notice && <div className={notice === 'save.saved' ? 'tow-ok' : 'tow-short'} data-testid="save-notice">{t(notice)}</div>}
      {saves.length === 0 && (
        <div className="tow-save-empty">
          <MenuGlyph id="scroll" className="tow-icon tow-save-empty-icon" />
          <span>{t('save.none')}</span>
        </div>
      )}
      {saves.map((s) => (
        <SaveRow key={s.id} save={s} />
      ))}
    </>
  );
}

type BooleanSetting = { [K in keyof GameSettings]: GameSettings[K] extends boolean ? K : never }[keyof GameSettings];

function Toggle({ id, label, hint, setting, onChange }: { id: string; label: string; hint: string; setting: BooleanSetting; onChange?: (on: boolean) => void }) {
  const on = useGame((s) => s.settings[setting]);
  return (
    <label className="tow-toggle">
      <span className="tow-toggle-text">
        <span>{label}</span>
        <span className="tow-hint">{hint}</span>
      </span>
      <input
        type="checkbox"
        className="tow-switch"
        data-testid={id}
        checked={on}
        onChange={(ev) => {
          updateSettings({ [setting]: ev.target.checked });
          onChange?.(ev.target.checked);
        }}
      />
    </label>
  );
}

export function SettingsSection() {
  const volume = useGame((s) => s.settings.volume);
  return (
    <div className="tow-settings" data-testid="settings">
      <label className="tow-volume" title={t('settings.volumeHint')}>
        <span className="tow-volume-head">
          <MenuGlyph id="speaker" className="tow-icon tow-volume-icon" />
          <span>{t('settings.volume')}</span>
          <span className="tow-volume-value">{t('settings.volumeValue', { value: formatNumber(volume) })}</span>
        </span>
        <input
          type="range"
          className="tow-slider"
          min={0}
          max={100}
          step={5}
          data-testid="setting-volume"
          value={volume}
          style={{ ['--tow-fill' as string]: `${volume}%` }}
          onChange={(ev) => updateSettings({ volume: Number(ev.target.value) })}
        />
      </label>
      <Toggle id="setting-smart" label={t('hud.smartCitizens')} hint={t('settings.smartHint')} setting="smartCitizens" onChange={(on) => hudActions.setSmartCitizens?.(on)} />
      <Toggle id="setting-edge" label={t('settings.edgePan')} hint={t('settings.edgePanHint')} setting="edgePan" />
      <GraphicsSetting />
      <Toggle id="setting-stats" label={t('settings.showStats')} hint={t('settings.showStatsHint')} setting="showStats" />
    </div>
  );
}

/** Graphics quality: Auto, Low, Medium, High (decision 0055). */
function GraphicsSetting() {
  const choice = useGame((s) => s.settings.graphics);
  const active = useGame((s) => s.graphicsLevel);
  const hint = choice === 'auto' && active
    ? t('settings.graphicsAutoNow', { level: t(`settings.graphicsLevel.${active}`) })
    : t(`settings.graphicsHint.${choice}`);
  return (
    <div className="tow-quality" data-testid="setting-graphics">
      <span className="tow-toggle-text">
        <span>{t('settings.graphics')}</span>
        <span className="tow-hint" data-testid="setting-graphics-hint">{hint}</span>
      </span>
      <div className="tow-quality-track" role="radiogroup" aria-label={t('settings.graphics')}>
        {GRAPHICS_CHOICES.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={c === choice}
            className={c === choice ? 'tow-quality-option tow-quality-on' : 'tow-quality-option'}
            data-testid={`setting-graphics-${c}`}
            onClick={() => updateSettings({ graphics: c })}
          >
            {t(`settings.graphicsLevel.${c}`)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The in-game menu: saves, settings and the way back to the main menu. */
export function SavesPanel() {
  const [leaving, setLeaving] = useState(false);
  return (
    <div className="tow-modal tow-modal-small" data-testid="saves-panel">
      <div className="tow-modal-head">
        <span className="tow-panel-title">{t('save.title')}</span>
        <ModalClose testId="close-saves" />
      </div>
      <div className="tow-subtitle">{t('save.games')}</div>
      <div className="tow-buttons">
        <button type="button" data-testid="save-game" onClick={() => hudActions.saveGame?.()}>
          {t('save.saveNow')}
        </button>
      </div>
      <SavesList />
      <div className="tow-subtitle">{t('settings.title')}</div>
      <SettingsSection />
      <div className="tow-buttons">
        {leaving ? (
          <button type="button" className="tow-danger" data-testid="confirm-main-menu" onClick={() => hudActions.mainMenu?.()}>
            {t('menu.confirmLeave')}
          </button>
        ) : (
          <button type="button" data-testid="main-menu" onClick={() => setLeaving(true)}>
            {t('menu.mainMenu')}
          </button>
        )}
      </div>
    </div>
  );
}
