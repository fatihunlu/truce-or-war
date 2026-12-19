/**
 * The song list (docs/music.md), in order. To add a song, write it in
 * `songs/`, add it here and give it a row in the list.
 */
import type { Mood, Song, Tune } from './notes.js';
import { HEARTH_SONGS } from './songs/01-hearth-songs.js';
import { CANDLELIT_COURT } from './songs/02-candlelit-court.js';

export const SONGS: readonly Song[] = [HEARTH_SONGS, CANDLELIT_COURT];

/** The songs to play from: all of them, or only song `number` (1 is the first) when there is one. */
export function songsFor(number: number): readonly Song[] {
  const one = SONGS[number - 1];
  return one ? [one] : SONGS;
}

/** The next tune for a mood: any of it but the last one played. Songs without that mood play what they have. */
export function nextTune(mood: Mood, last: string | null, random: () => number, songs: readonly Song[] = SONGS): Tune {
  const all = songs.flatMap((s) => s.tunes);
  const fits = all.filter((t) => t.mood === mood);
  const pool = fits.length > 0 ? fits : all;
  const fresh = pool.filter((t) => t.id !== last);
  const from = fresh.length > 0 ? fresh : pool;
  return from[Math.min(from.length - 1, Math.floor(random() * from.length))]!;
}
