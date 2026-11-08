import { useEffect } from 'react';
import { formatNumber, t } from './i18n/index.js';
import { gameStore, hudActions, useGame, type SaveSummary } from './game-store.js';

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

export function SavesPanel() {
  const saves = useGame((s) => s.saves);
  const notice = useGame((s) => s.saveNotice);
  useEffect(() => {
    hudActions.refreshSaves?.();
  }, []);
  return (
    <div className="tow-modal tow-modal-small" data-testid="saves-panel">
      <div className="tow-modal-head">
        <span className="tow-panel-title">{t('save.title')}</span>
        <button type="button" data-testid="close-saves" onClick={() => gameStore.setState({ modal: null })}>
          {t('hud.close')}
        </button>
      </div>
      <div className="tow-buttons">
        <button type="button" data-testid="save-game" onClick={() => hudActions.saveGame?.()}>
          {t('save.saveNow')}
        </button>
      </div>
      {notice && <div className={notice === 'save.saved' ? 'tow-ok' : 'tow-short'} data-testid="save-notice">{t(notice)}</div>}
      {saves.length === 0 && <div className="tow-hint">{t('save.none')}</div>}
      {saves.map((s) => (
        <SaveRow key={s.id} save={s} />
      ))}
    </div>
  );
}
