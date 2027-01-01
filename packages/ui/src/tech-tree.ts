/**
 * Pure helpers behind the tech tree window: where each tech sits, how far a
 * side is in each field, what state an age and a card are in, and where to
 * scroll so an age sits in the middle of the view. No DOM, so they are tested
 * on their own.
 */
import { AGES, RESEARCH_FIELDS, TECHS, type ResearchField } from '@truce-or-war/content';

/** Content TECHS indices of one age's techs in one field, in content order. */
export function techsAt(ageId: string, field: ResearchField): number[] {
  const out: number[] = [];
  TECHS.forEach((tech, i) => {
    if (tech.age === ageId && tech.field === field) out.push(i);
  });
  return out;
}

/** Researched and total techs per field, from the per-tech status codes. */
export function fieldProgress(status: readonly string[]): Record<ResearchField, { done: number; total: number }> {
  const out = Object.fromEntries(RESEARCH_FIELDS.map((f) => [f, { done: 0, total: 0 }])) as Record<ResearchField, { done: number; total: number }>;
  TECHS.forEach((tech, i) => {
    const p = out[tech.field];
    p.total += 1;
    if (status[i] === 'research.done') p.done += 1;
  });
  return out;
}

/** One age's research: researched and total techs, techs ready to start, and the same per field. */
export interface AgeProgress {
  readonly done: number;
  readonly total: number;
  readonly open: number;
  readonly fields: Readonly<Record<ResearchField, { done: number; total: number; open: number }>>;
}

export function ageProgress(ageId: string, status: readonly string[]): AgeProgress {
  const fields = Object.fromEntries(RESEARCH_FIELDS.map((f) => [f, { done: 0, total: 0, open: 0 }])) as Record<ResearchField, { done: number; total: number; open: number }>;
  let done = 0;
  let total = 0;
  let open = 0;
  TECHS.forEach((tech, i) => {
    if (tech.age !== ageId) return;
    total += 1;
    fields[tech.field].total += 1;
    if (status[i] === 'research.done') {
      done += 1;
      fields[tech.field].done += 1;
    } else if (status[i] === 'ok') {
      open += 1;
      fields[tech.field].open += 1;
    }
  });
  return { done, total, open, fields };
}

/**
 * Techs the side can start right now: in its age, prerequisites met, a
 * Library free and the price in stock (the sim's 'ok'). The tech tree button
 * shows this count and glows while it is above zero.
 */
export function readyTechs(status: readonly string[]): number {
  let n = 0;
  for (const code of status) if (code === 'ok') n += 1;
  return n;
}

/** An age as seen from the side's current age: behind it, the current one, the next one, or further on. */
export type AgeState = 'past' | 'now' | 'next' | 'future';

export function ageState(index: number, current: number): AgeState {
  if (index < current) return 'past';
  if (index === current) return 'now';
  return index === current + 1 ? 'next' : 'future';
}

/** An age folds only once the side is past it and has researched all of it: until then its open techs stay in sight. */
export function ageFolds(index: number, current: number, progress: AgeProgress): boolean {
  return index < current && progress.done >= progress.total;
}

/** What a tech card shows: researched, under way, ready to start, waiting on something, or out of reach until a later age. */
export type CardState = 'done' | 'researching' | 'available' | 'waiting' | 'locked';

export function cardState(code: string, researching: boolean): CardState {
  if (code === 'research.done') return 'done';
  if (researching) return 'researching';
  if (code === 'ok') return 'available';
  return code === 'research.age' ? 'locked' : 'waiting';
}

/** Content TECHS index of a tech id (-1 when unknown). */
export function techIndex(id: string): number {
  return TECHS.findIndex((x) => x.id === id);
}

/** Every age index, first to last; the tree draws one band per age, so new ages need no UI change. */
export function ageIndices(): number[] {
  return AGES.map((_, i) => i);
}

/**
 * The scroll position that puts a block in the middle of a scroll box whose
 * top `header` pixels are covered by a sticky header. A block taller than the
 * free space is shown from its top. The result stays within 0..max.
 */
export function centredScrollTop(b: { top: number; height: number; view: number; header: number; max: number }): number {
  const free = b.view - b.header;
  const want = b.height >= free ? b.top - b.header : b.top - b.header - (free - b.height) / 2;
  return Math.round(Math.max(0, Math.min(b.max, want)));
}
