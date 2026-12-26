/**
 * The player's song list (decision 0079): the game's songs in the order the
 * player chose, some turned off. Only ids are stored, so a song added to the
 * game later joins at the end, turned on, and one that left is forgotten.
 */
export interface SongChoice {
  readonly musicOrder: readonly string[];
  readonly musicOff: readonly string[];
}

/** The songs in the player's order; ones the player has not placed keep the game's order at the end. */
export function orderedSongs<T extends { readonly id: string }>(songs: readonly T[], order: readonly string[]): readonly T[] {
  const placed = order.flatMap((id, i) => (order.indexOf(id) === i ? songs.filter((s) => s.id === id) : []));
  return [...placed, ...songs.filter((s) => !order.includes(s.id))];
}

/** The songs to play, in order. */
export function songsToPlay<T extends { readonly id: string }>(songs: readonly T[], choice: SongChoice): readonly T[] {
  return orderedSongs(songs, choice.musicOrder).filter((s) => !choice.musicOff.includes(s.id));
}

/** The order after song `id` moves by `by` places; the same at the ends of the list. */
export function movedSong(ids: readonly string[], id: string, by: -1 | 1): readonly string[] {
  const from = ids.indexOf(id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}
