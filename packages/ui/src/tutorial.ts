/**
 * The guided first match: an ordered list of steps over a real match. A step
 * ends when the player has done what it asks, read from the digest, or with
 * Next on steps that only explain. Text is in the catalog at `tutorial.<id>`.
 */
import { BUILDING_KINDS, RESOURCES } from '@truce-or-war/content';
import type { DigestMessage } from '@truce-or-war/protocol';

export interface TutorialContext {
  readonly e: DigestMessage;
  /** Units selected now. */
  readonly selected: number;
}

export interface TutorialStep {
  readonly id: string;
  /** data-testid of the control to highlight, if any. */
  readonly target?: string;
  /** Offers a button that selects some citizens (needed before building). */
  readonly citizens?: boolean;
  /** Finished when true; without it the step ends with Next. */
  readonly done?: (c: TutorialContext) => boolean;
}

const kind = (id: string): number => BUILDING_KINDS.findIndex((k) => k.id === id);
const placed = (e: DigestMessage, id: string): boolean => (e.placed[kind(id)] ?? 0) > 0;
const built = (e: DigestMessage, id: string): boolean => (e.built[kind(id)] ?? 0) > 0;
const rate = (e: DigestMessage, resource: (typeof RESOURCES)[number]): number => e.rates[RESOURCES.indexOf(resource)] ?? 0;

/** Citizens and the scout a side starts with. */
const STARTING_POPULATION = 7;

/** Who the guide selects: idle citizens first, then the most recently trained, so earlier work carries on. */
export function citizensToSelect(e: DigestMessage): number[] {
  const busy = e.citizens.filter((h) => !e.idle.includes(h)).reverse();
  return [...e.idle, ...busy].slice(0, 3);
}

export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  { id: 'welcome' },
  { id: 'selectCitizens', target: 'idle-citizens', citizens: true, done: (c) => c.selected > 0 },
  { id: 'farm', target: 'build-farm', citizens: true, done: (c) => placed(c.e, 'farm') },
  { id: 'camp', target: 'build-woodcutter_camp', citizens: true, done: (c) => placed(c.e, 'woodcutter_camp') },
  { id: 'income', target: 'resource-bar', done: (c) => rate(c.e, 'food') > 0 && rate(c.e, 'timber') > 0 },
  { id: 'train', done: (c) => c.e.pop > STARTING_POPULATION },
  { id: 'library', target: 'build-library', citizens: true, done: (c) => placed(c.e, 'library') },
  { id: 'research', target: 'open-tech-tree', done: (c) => built(c.e, 'library') && c.e.research.active.length > 0 },
  { id: 'stability', target: 'city-list' },
  { id: 'culture', target: 'build-culture_center', citizens: true, done: (c) => placed(c.e, 'culture_center') },
  { id: 'artists', done: (c) => rate(c.e, 'culture') > 0 },
  { id: 'police', target: 'build-police_station', citizens: true, done: (c) => built(c.e, 'police_station') },
  { id: 'policeDuty' },
  { id: 'diplomacy', target: 'open-diplomacy', done: (c) => c.e.sides.some((s) => s.trading) },
  { id: 'finish' },
];
