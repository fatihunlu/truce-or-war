/**
 * Great Works (decision 0092): the building that wins a match by Culture.
 * Every nation has three to choose from; a side raises one at a time. The
 * rules are the same for all of them: only names and looks differ.
 */
import { BUILDING_KINDS } from './economy.js';
import { NATIONS } from './nations.js';

export interface GreatWork {
  readonly id: string;
  readonly nameKey: string;
  /** One line of its history. */
  readonly descKey: string;
}

/** How many a nation can choose from. */
export const GREAT_WORK_CHOICES = 3;

const trio = (...ids: readonly [string, string, string]): readonly GreatWork[] => ids.map((id) => ({ id, nameKey: `greatWork.${id}.name`, descKey: `greatWork.${id}.desc` }));

/** By nation id, in the order they are offered. The place in the list is the choice stored in state. */
export const GREAT_WORKS: Readonly<Record<string, readonly GreatWork[]>> = {
  england: trio('tower_of_london', 'windsor_castle', 'hampton_court'),
  turkiye: trio('topkapi_palace', 'sultan_ahmed_mosque', 'hagia_sophia'),
  france: trio('chambord', 'louvre', 'carcassonne'),
  germany: trio('zwinger', 'heidelberg_castle', 'brandenburg_gate'),
  mongolia: trio('karakorum', 'shangdu', 'wagon_palace'),
  china: trio('jiayuguan', 'yellow_crane_tower', 'beijing_observatory'),
  japan: trio('himeji_castle', 'osaka_castle', 'nijo_castle'),
  russia: trio('kolomenskoye', 'peterhof', 'sukharev_tower'),
};

export const GREAT_WORK_KIND = BUILDING_KINDS.findIndex((b) => b.id === 'great_work');

/** The Great Works a nation (by index) can choose from; a side without a nation has none of its own and is offered the first nation's. */
export function greatWorksOf(nation: number): readonly GreatWork[] {
  return GREAT_WORKS[NATIONS[nation]?.id ?? NATIONS[0]!.id]!;
}

/** One Great Work of a nation by its place in the list. */
export function greatWork(nation: number, choice: number): GreatWork {
  const list = greatWorksOf(nation);
  return list[choice] ?? list[0]!;
}
