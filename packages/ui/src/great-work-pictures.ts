/** Pictures of the Great Works for the window that offers them, by content id: taken from the game's own models. */
const FILES = import.meta.glob<string>('./great-works/*.webp', { eager: true, query: '?url', import: 'default' });

export function greatWorkPicture(id: string): string | null {
  return FILES[`./great-works/${id}.webp`] ?? null;
}
