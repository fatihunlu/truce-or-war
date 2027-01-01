/**
 * The song list in the sound settings (decision 0079): turn songs off, change
 * their order, or hear one at once.
 */
import { useState } from 'react';
import { formatNumber, t } from './i18n/index.js';
import { hudActions, useGame, type SongInfo } from './game-store.js';
import { ActionIcon } from './icons.js';
import { updateSettings } from './settings.js';
import { movedSong, orderedSongs } from './song-list.js';

function SongRow({ song, place, ids, silent }: { song: SongInfo; place: number; ids: readonly string[]; silent: boolean }) {
  const off = useGame((s) => s.settings.musicOff);
  const playing = useGame((s) => s.nowPlaying === song.id);
  const on = !off.includes(song.id);
  const name = t(`song.${song.id}.name`);
  const move = (by: -1 | 1, label: string, testId: string) => {
    const end = movedSong(ids, song.id, by) === ids;
    return (
      <button
        type="button"
        className="tow-song-btn"
        data-testid={testId}
        aria-label={label}
        title={label}
        aria-disabled={end}
        onClick={(ev) => {
          if (end) return;
          const button = ev.currentTarget;
          updateSettings({ musicOrder: movedSong(ids, song.id, by) });
          // The row moves in the page, which can take the focus away; keyboard players press again.
          requestAnimationFrame(() => button.focus());
        }}
      >
        <ActionIcon id={by < 0 ? 'up' : 'down'} className="tow-icon tow-action-icon tow-song-btn-icon" />
      </button>
    );
  };
  return (
    <li className={on ? 'tow-song' : 'tow-song tow-song-off'} data-testid={`song-${song.id}`}>
      <input
        type="checkbox"
        className="tow-switch"
        data-testid={`song-on-${song.id}`}
        aria-label={t('settings.songOn', { name })}
        checked={on}
        onChange={(ev) => updateSettings({ musicOff: ev.target.checked ? off.filter((id) => id !== song.id) : [...off, song.id] })}
      />
      <span className="tow-song-text">
        <span className="tow-song-name">{t('settings.songPlace', { place: formatNumber(place), name })}</span>
        {playing
          ? <span className="tow-song-playing" data-testid="song-playing">{t('settings.songPlaying')}</span>
          : <span className="tow-hint">{song.battle ? t(song.calm ? 'settings.songWithBattle' : 'settings.songForBattle', { desc: t(`song.${song.id}.desc`) }) : t(`song.${song.id}.desc`)}</span>}
      </span>
      <span className="tow-song-buttons">
        <button
          type="button"
          className="tow-song-btn"
          data-testid={`song-play-${song.id}`}
          aria-label={t('settings.songListen', { name })}
          title={silent ? t('settings.songListenOff') : t('settings.songListen', { name })}
          disabled={silent}
          aria-disabled={silent || playing}
          onClick={() => { if (!playing) hudActions.playSong?.(song.id); }}
        >
          <ActionIcon id="load" className="tow-icon tow-action-icon tow-song-btn-icon" />
        </button>
        {move(-1, t('settings.songUp', { name }), `song-up-${song.id}`)}
        {move(1, t('settings.songDown', { name }), `song-down-${song.id}`)}
      </span>
    </li>
  );
}

export function MusicList() {
  const [open, setOpen] = useState(false);
  const songs = useGame((s) => s.songs);
  const { musicOrder, musicOff, music, musicVolume } = useGame((s) => s.settings);
  if (songs.length === 0) return null;
  const list = orderedSongs(songs, musicOrder);
  const ids = list.map((s) => s.id);
  const on = list.filter((s) => !musicOff.includes(s.id));
  const changed = musicOff.length > 0 || ids.some((id, i) => id !== songs[i]!.id);
  return (
    <div className="tow-songs">
      <div className="tow-songs-head">
        <span className="tow-toggle-text">
          <span>{t('settings.songs')}</span>
          <span className="tow-hint" data-testid="songs-count">{t('settings.songsOn', { on: formatNumber(on.length), all: formatNumber(list.length) })}</span>
        </span>
        <button type="button" className="tow-songs-edit" data-testid="songs-edit" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? t('settings.songsDone') : t('settings.songsEdit')}
        </button>
      </div>
      {open && (
        <>
          <ol className="tow-song-list" data-testid="song-list">
            {list.map((s, i) => <SongRow key={s.id} song={s} place={i + 1} ids={ids} silent={!music || musicVolume === 0} />)}
          </ol>
          <div className="tow-songs-foot">
            <span className="tow-hint" data-testid="songs-note">
              {on.length === 0 ? t('settings.songsNone') : on.some((s) => s.battle) ? t('settings.songsHint') : t('settings.songsNoBattle')}
            </span>
            {changed && (
              <button type="button" className="tow-songs-edit" data-testid="songs-reset" onClick={() => updateSettings({ musicOrder: [], musicOff: [] })}>
                {t('settings.songsReset')}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
