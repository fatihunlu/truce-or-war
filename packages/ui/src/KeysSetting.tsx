/**
 * The keys in the settings (decision 0090): the layout, and every key with the
 * player's own choice in its place.
 */
import { useEffect, useState } from 'react';
import { t } from './i18n/index.js';
import { useGame } from './game-store.js';
import { KEY_GROUPS, KEY_LAYOUTS, LAYOUTS, chordToStore, keysOf, refusal, withKey, type KeyAction, type KeyGroup, type KeyLayout } from './keys.js';
import { useChordLabel } from './keys-ui.js';
import { updateSettings } from './settings.js';

const FIXED = ['groupSet', 'groupGet', 'queue', 'attack', 'drag', 'cancel'] as const;

export function KeysSetting() {
  const [open, setOpen] = useState(false);
  const layout = useGame((s) => s.settings.keyLayout);
  return (
    <>
      <div className="tow-quality" data-testid="setting-keys">
        <span className="tow-toggle-text">
          <span>{t('keys.layout')}</span>
          <span className="tow-hint" data-testid="setting-keys-hint">{t(`keys.layoutHint.${layout}`)}</span>
        </span>
        <div className="tow-quality-track tow-keys-track" role="radiogroup" aria-label={t('keys.layout')}>
          {KEY_LAYOUTS.map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={l === layout}
              className={l === layout ? 'tow-quality-option tow-quality-on' : 'tow-quality-option'}
              data-testid={`setting-keys-${l}`}
              onClick={() => updateSettings({ keyLayout: l })}
            >
              {t(`keys.layoutName.${l}`)}
            </button>
          ))}
        </div>
      </div>
      <div className="tow-songs">
        <div className="tow-songs-head">
          <span className="tow-toggle-text">
            <span>{t('keys.list')}</span>
            <span className="tow-hint">{t(open ? 'keys.help' : 'keys.listHint')}</span>
          </span>
          <button type="button" className="tow-songs-edit" data-testid="keys-edit" aria-expanded={open} onClick={() => setOpen(!open)}>
            {t(open ? 'keys.done' : 'keys.edit')}
          </button>
        </div>
        {/* A new layout starts the list afresh: no key half chosen, no old message. */}
        {open && <KeyList key={layout} layout={layout} />}
      </div>
    </>
  );
}

function KeyList({ layout }: { layout: KeyLayout }) {
  const { keyLayout, keyChanges } = useGame((s) => s.settings);
  const label = useChordLabel();
  /** The action waiting for its new key. */
  const [waiting, setWaiting] = useState<KeyAction | null>(null);
  const [problem, setProblem] = useState<{ action: KeyAction; text: string } | null>(null);
  const settings = { keyLayout, keyChanges };

  const choose = (action: KeyAction, chord: string): void => {
    const no = refusal(settings, action, chord);
    if (!no) updateSettings({ keyChanges: withKey(settings, action, chord) });
    const text = !no ? ''
      : no.code === 'taken' ? t('keys.taken', { key: label(chord), action: t(`keys.action.${no.by}`) })
        : no.code === 'camera' ? t('keys.cameraCtrl')
          : t('keys.reserved', { key: label(chord) });
    setProblem(no ? { action, text } : null);
  };

  useEffect(() => {
    if (!waiting) return;
    // Before anything else hears it: the key chosen here must not also act on the match.
    const onKey = (ev: KeyboardEvent): void => {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      if (ev.repeat) return;
      if (ev.code === 'Escape') {
        setWaiting(null);
        return;
      }
      const chord = chordToStore(ev);
      if (!chord) return;
      choose(waiting, chord);
      setWaiting(null);
      // The button has the focus, and would take the release of Space as a click.
      window.addEventListener('keyup', (up) => up.preventDefault(), { capture: true, once: true });
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  const row = (action: KeyAction) => {
    const keys = keysOf(settings, action);
    const own = LAYOUTS[layout][action][0]!;
    const name = t(`keys.action.${action}`);
    const changed = keys[0] !== own;
    return (
      <li key={action} className="tow-key-row" data-testid={`key-${action}`}>
        <span className="tow-key-name">{name}</span>
        <span className="tow-key-set">
          {changed && (
            <button type="button" className="tow-key-back" data-testid={`key-back-${action}`} aria-label={t('keys.resetOne', { key: label(own) })} title={t('keys.resetOne', { key: label(own) })} onClick={() => choose(action, own)}>
              <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" focusable="false">
                <path d="M3 3v4h4M3.4 7A5.2 5.2 0 1 1 3 9.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
          {/* The layout's other keys, which stay. */}
          {keys.slice(1).map((k) => <kbd key={k} className="tow-key-cap tow-key-also">{label(k)}</kbd>)}
          <button
            type="button"
            className={`tow-key-cap${waiting === action ? ' tow-key-waiting' : changed ? ' tow-key-own' : ''}`}
            data-testid={`key-set-${action}`}
            aria-label={`${t('keys.change', { action: name })}: ${label(keys[0]!)}`}
            onClick={() => { setProblem(null); setWaiting(waiting === action ? null : action); }}
            onBlur={() => setWaiting((w) => (w === action ? null : w))}
          >
            {waiting === action ? t('keys.press') : label(keys[0]!)}
          </button>
        </span>
        {problem?.action === action && <span className="tow-short tow-key-problem" role="alert" data-testid="key-problem">{problem.text}</span>}
      </li>
    );
  };

  const changes = Object.keys(keyChanges[layout] ?? {}).length > 0;
  return (
    <div className="tow-keys" data-testid="keys-list">
      {(Object.keys(KEY_GROUPS) as KeyGroup[]).map((g) => (
        <section key={g} className="tow-key-group">
          <h4 className="tow-key-head">{t(`keys.group.${g}`)}</h4>
          <ul>{KEY_GROUPS[g].map(row)}</ul>
        </section>
      ))}
      <section className="tow-key-group">
        <h4 className="tow-key-head">{t('keys.fixed')}</h4>
        <ul>
          {FIXED.map((f) => (
            <li key={f} className="tow-key-row">
              <span className="tow-key-name">{t(`keys.fixedText.${f}`)}</span>
              <kbd className="tow-key-cap tow-key-also">{t(`keys.fixedKey.${f}`)}</kbd>
            </li>
          ))}
        </ul>
      </section>
      {changes && (
        <button type="button" className="tow-songs-edit tow-keys-reset" data-testid="keys-reset" onClick={() => { setProblem(null); updateSettings({ keyChanges: { ...keyChanges, [layout]: {} } }); }}>
          {t('keys.reset')}
        </button>
      )}
    </div>
  );
}
