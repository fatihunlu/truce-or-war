import { describe, expect, it } from 'vitest';
import { movedSong, orderedSongs, songsToPlay } from './song-list.js';

const songs = ['a', 'b', 'c'].map((id) => ({ id }));
const ids = (list: readonly { readonly id: string }[]): string[] => list.map((s) => s.id);

describe('the player\'s song list (decision 0079)', () => {
  it('follows the player\'s order and leaves out songs turned off', () => {
    expect(ids(songsToPlay(songs, { musicOrder: [], musicOff: [] }))).toEqual(['a', 'b', 'c']);
    expect(ids(songsToPlay(songs, { musicOrder: ['c', 'a', 'b'], musicOff: ['a'] }))).toEqual(['c', 'b']);
    expect(ids(songsToPlay(songs, { musicOrder: [], musicOff: ['a', 'b', 'c'] }))).toEqual([]);
  });

  it('puts a song the player has not seen yet at the end, and forgets one that left or is listed twice', () => {
    expect(ids(orderedSongs(songs, ['b', 'gone', 'a', 'b']))).toEqual(['b', 'a', 'c']);
    expect(ids(songsToPlay(songs, { musicOrder: ['b', 'a'], musicOff: ['gone'] }))).toContain('c');
  });

  it('moves a song one place, and not past the ends', () => {
    expect(movedSong(['a', 'b', 'c'], 'c', -1)).toEqual(['a', 'c', 'b']);
    expect(movedSong(['a', 'b', 'c'], 'a', 1)).toEqual(['b', 'a', 'c']);
    expect(movedSong(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c']);
    expect(movedSong(['a', 'b', 'c'], 'c', 1)).toEqual(['a', 'b', 'c']);
  });
});
