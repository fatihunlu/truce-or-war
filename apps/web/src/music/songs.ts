/**
 * The song list (docs/music.md), in order. To add a song, write it in
 * `songs/`, add it here, give it its words in en.json (`song.<id>`) and a row
 * in the list. Players order the songs and turn them off in Settings
 * (decision 0079); a song they have not seen yet joins at the end, turned on.
 */
import type { Mood, Song, Tune } from './notes.js';
import { HEARTH_SONGS } from './songs/01-hearth-songs.js';
import { CANDLELIT_COURT } from './songs/02-candlelit-court.js';
import { AUTUMN_ORCHARD } from './songs/03-autumn-orchard.js';
import { FAIR_WINDS } from './songs/04-fair-winds.js';
import { BANNERS_AT_DAWN } from './songs/05-banners-at-dawn.js';

export const SONGS: readonly Song[] = [HEARTH_SONGS, CANDLELIT_COURT, AUTUMN_ORCHARD, FAIR_WINDS, BANNERS_AT_DAWN];

/** Only song `number` of the game's list (1 is the first), or null when there is no such song. */
export function onlySong(number: number): readonly Song[] | null {
  const one = SONGS[number - 1];
  return one ? [one] : null;
}

/** What was played last, so the songs take turns: the song per mood, and the tune per song and mood. */
export interface Turns {
  readonly song: Partial<Record<Mood, string>>;
  readonly tune: Readonly<Record<string, string>>;
}
export const NO_TURNS: Turns = { song: {}, tune: {} };
const key = (song: string, mood: Mood): string => `${song}/${mood}`;

/** The mood the songs can follow: without a battle tune among them, the calm ones play through a fight (and the other way round). */
export function moodFor(wanted: Mood, songs: readonly Song[]): Mood {
  const has = (mood: Mood): boolean => songs.some((s) => s.tunes.some((t) => t.mood === mood));
  const other = wanted === 'calm' ? 'battle' : 'calm';
  return !has(wanted) && has(other) ? other : wanted;
}

/** The next tune for a mood: the next song in the list that has one, and that song's next tune. Null when there is none. */
export function nextTune(mood: Mood, turns: Turns, songs: readonly Song[]): { readonly song: Song; readonly tune: Tune } | null {
  const last = songs.findIndex((s) => s.id === turns.song[mood]);
  for (let i = 1; i <= songs.length; i++) {
    const song = songs[(last + i) % songs.length]!;
    const tune = nextOf(song, mood, turns);
    if (tune) return { song, tune };
  }
  return null;
}

/** A song's next tune of a mood. */
export function nextOf(song: Song, mood: Mood, turns: Turns): Tune | null {
  const tunes = song.tunes.filter((t) => t.mood === mood);
  return tunes[(tunes.findIndex((t) => t.id === turns.tune[key(song.id, mood)]) + 1) % Math.max(1, tunes.length)] ?? null;
}

/** The turns after `tune` of `song` has begun. */
export function took(turns: Turns, song: Song, tune: Tune): Turns {
  return { song: { ...turns.song, [tune.mood]: song.id }, tune: { ...turns.tune, [key(song.id, tune.mood)]: tune.id } };
}

/** The turns when the list changes from `before` to `after`: a song that left hands its turn to the one before it, so the list goes on from there. */
export function keptTurns(turns: Turns, before: readonly Song[], after: readonly Song[]): Turns {
  const song: Partial<Record<Mood, string>> = {};
  for (const mood of ['calm', 'battle'] as const) {
    let i = before.findIndex((s) => s.id === turns.song[mood]);
    while (i >= 0 && !after.some((s) => s.id === before[i]!.id)) i--;
    if (i >= 0) song[mood] = before[i]!.id;
  }
  return { song, tune: turns.tune };
}
