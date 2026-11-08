import { useEffect, useState } from 'react';
import { formatNumber, t } from './i18n/index.js';
import { gameStore, hudActions, useGame, type GameSettings, type SaveSummary } from './game-store.js';
import { updateSettings } from './settings.js';

const TICKS_PER_SECOND = 20;

function matchTime(tick: number): string {
  const s = Math.floor(tick / TICKS_PER_SECOND);
  return t('hud.clockValue', { minutes: formatNumber(Math.floor(s / 60)), seconds: String(s % 60).padStart(2, '0') });
}

function SaveRow({ save }: { save: SaveSummary }) {
  return (
    <div className="tow-row tow-save" data-testid={`save-${save.id}`}>
      <span>
        <span className="tow-build-name">{save.auto ? t('save.autosave') : t('save.manual')}</span>
        <span className="tow-hint">
          {' '}
          {t('save.detail', { time: matchTime(save.tick), date: new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' }).format(save.savedAt) })}
        </span>
      </span>
      <span className="tow-buttons">
        <button type="button" data-testid={`load-${save.id}`} onClick={() => hudActions.loadGame?.(save.id)}>
          {t('save.load')}
        </button>
        <button type="button" className="tow-danger" data-testid={`delete-${save.id}`} onClick={() => hudActions.deleteSave?.(save.id)}>
          {t('save.delete')}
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
      {saves.length === 0 && <div className="tow-hint">{t('save.none')}</div>}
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
    <label className="tow-toggle" title={hint}>
      <input
        type="checkbox"
        data-testid={id}
        checked={on}
        onChange={(ev) => {
          updateSettings({ [setting]: ev.target.checked });
          onChange?.(ev.target.checked);
        }}
      />
      {label}
    </label>
  );
}

export function SettingsSection() {
  const volume = useGame((s) => s.settings.volume);
  return (
    <div className="tow-settings" data-testid="settings">
      <label className="tow-menu-field" title={t('settings.volumeHint')}>
        {t('settings.volume')}
        <input type="range" min={0} max={100} step={5} data-testid="setting-volume" value={volume} onChange={(ev) => updateSettings({ volume: Number(ev.target.value) })} />
      </label>
      <Toggle id="setting-smart" label={t('hud.smartCitizens')} hint={t('settings.smartHint')} setting="smartCitizens" onChange={(on) => hudActions.setSmartCitizens?.(on)} />
      <Toggle id="setting-edge" label={t('settings.edgePan')} hint={t('settings.edgePanHint')} setting="edgePan" />
      <Toggle id="setting-stats" label={t('settings.showStats')} hint={t('settings.showStatsHint')} setting="showStats" />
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
        <button type="button" data-testid="close-saves" onClick={() => gameStore.setState({ modal: null })}>
          {t('hud.close')}
        </button>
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
