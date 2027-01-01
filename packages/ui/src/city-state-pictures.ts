/** Pictures of the city-states for the window about one, by content id: taken from the game's own models. */
const FILES = import.meta.glob<string>('./city-states/*.webp', { eager: true, query: '?url', import: 'default' });

export function cityStatePicture(id: string): string | null {
  return FILES[`./city-states/${id}.webp`] ?? null;
}
