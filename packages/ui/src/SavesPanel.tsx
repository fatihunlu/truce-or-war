import { useEffect, useState, type ReactNode } from 'react';
import { LANGUAGES, formatDateTime, formatNumber, showLanguage, t, useLanguage, type LanguageId } from './i18n/index.js';
import { GRAPHICS_CHOICES, hudActions, useGame, type GameSettings, type SaveSummary } from './game-store.js';
import { updateSettings } from './settings.js';
import { Dropdown } from './Dropdown.js';
import { MenuGlyph } from './menu-icons.js';
import { ActionIcon } from './icons.js';
import { MusicList } from './MusicList.js';
import { KeysSetting } from './KeysSetting.js';

const TICKS_PER_SECOND = 20;

/** Game time of a save, as the HUD clock shows it. */
export function matchTime(tick: number): string {
  const s = Math.floor(tick / TICKS_PER_SECOND);
  return t('hud.clockValue', { minutes: formatNumber(Math.floor(s / 60)), seconds: String(s % 60).padStart(2, '0') });
}

function SaveRow({ save }: { save: SaveSummary }) {
  return (
    <div className="tow-save" data-testid={`save-${save.id}`}>
      <MenuGlyph id="scroll" className="tow-icon tow-save-icon" />
      <span className="tow-save-text">
        <span className="tow-save-name">{save.auto ? t('save.autosave') : t('save.manual')}</span>
        <span className="tow-hint">
          {t('save.detail', { time: matchTime(save.tick), date: formatDateTime(save.savedAt) })}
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

type VolumeSetting = 'volume' | 'battleVolume' | 'musicVolume';

/**
 * One line of the sound mixer: a switch (where the channel has one), its name,
 * a 0 to 100 slider and the value. The hint is the line's tooltip.
 */
function Channel({ id, label, hint, setting, toggle, off = false }: { id: string; label: string; hint: string; setting: VolumeSetting; toggle?: { id: string; setting: 'sound' | 'music' }; off?: boolean }) {
  const value = useGame((s) => s.settings[setting]);
  const on = useGame((s) => (toggle ? s.settings[toggle.setting] : true));
  const silent = off || !on;
  return (
    <div className={toggle ? 'tow-channel' : 'tow-channel tow-channel-sub'} title={hint}>
      {toggle && <input type="checkbox" className="tow-switch" data-testid={toggle.id} aria-label={label} checked={on} onChange={(ev) => updateSettings({ [toggle.setting]: ev.target.checked })} />}
      <span className={silent ? 'tow-channel-name tow-channel-off' : 'tow-channel-name'}>{label}</span>
      <input
        type="range"
        className={silent ? 'tow-slider tow-channel-off' : 'tow-slider'}
        min={0}
        max={100}
        step={5}
        disabled={silent}
        data-testid={id}
        aria-label={label}
        value={value}
        style={{ ['--tow-fill' as string]: `${value}%` }}
        onChange={(ev) => updateSettings({ [setting]: Number(ev.target.value) })}
      />
      <span className={silent ? 'tow-channel-value tow-channel-off' : 'tow-channel-value'}>{t('settings.volumeValue', { value: formatNumber(value) })}</span>
    </div>
  );
}

/** A titled group of settings in a card of its own. */
function SettingsGroup({ glyph, title, children }: { glyph: string; title: string; children: ReactNode }) {
  return (
    <section className="tow-set-group">
      <h3 className="tow-set-head">
        <MenuGlyph id={glyph} className="tow-icon tow-set-head-icon" />
        {title}
      </h3>
      <div className="tow-set-card">{children}</div>
    </section>
  );
}

/** Every setting, in groups: language, sound, play, keys and display. Shared by the main menu and the game menu. */
export function SettingsSection() {
  const sound = useGame((s) => s.settings.sound);
  return (
    <div className="tow-settings" data-testid="settings">
      <SettingsGroup glyph="globe" title={t('settings.language')}>
        <LanguageSetting />
      </SettingsGroup>
      <SettingsGroup glyph="speaker" title={t('settings.groupSound')}>
        <div className="tow-mixer">
          <Channel id="setting-volume" label={t('settings.volume')} hint={t('settings.volumeHint')} setting="volume" toggle={{ id: 'setting-sound', setting: 'sound' }} />
          <Channel id="setting-battle-volume" label={t('settings.battleVolume')} hint={t('settings.battleVolumeHint')} setting="battleVolume" off={!sound} />
          <Channel id="setting-music-volume" label={t('settings.music')} hint={t('settings.musicHint')} setting="musicVolume" toggle={{ id: 'setting-music', setting: 'music' }} />
        </div>
        <MusicList />
      </SettingsGroup>
      <SettingsGroup glyph="map" title={t('settings.groupPlay')}>
        <Toggle id="setting-smart" label={t('hud.smartCitizens')} hint={t('settings.smartHint')} setting="smartCitizens" onChange={(on) => hudActions.setSmartCitizens?.(on)} />
        <Toggle id="setting-edge" label={t('settings.edgePan')} hint={t('settings.edgePanHint')} setting="edgePan" />
      </SettingsGroup>
      <SettingsGroup glyph="keys" title={t('keys.title')}>
        <KeysSetting />
      </SettingsGroup>
      <SettingsGroup glyph="eye" title={t('settings.groupDisplay')}>
        <GraphicsSetting />
        <Toggle id="setting-stats" label={t('settings.showStats')} hint={t('settings.showStatsHint')} setting="showStats" />
      </SettingsGroup>
    </div>
  );
}

/** Each language under its own name, so it can be found from any other. */
const LANGUAGE_OPTIONS = LANGUAGES.map(({ id, name }) => ({ id, name, lang: id }));

/** The game's language (decision 0082). */
function LanguageSetting() {
  const shown = useLanguage();
  const [failed, setFailed] = useState(false);
  const choose = async (id: LanguageId): Promise<void> => {
    setFailed(false);
    if (await showLanguage(id)) updateSettings({ language: id });
    else setFailed(true);
  };
  return (
    <div className="tow-lang">
      <span className="tow-hint" role={failed ? 'alert' : undefined}>{t(failed ? 'settings.languageFailed' : 'settings.languageHint')}</span>
      <Dropdown value={shown} options={LANGUAGE_OPTIONS} onChange={(id) => void choose(id as LanguageId)} label={t('settings.language')} testId="setting-language" />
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
