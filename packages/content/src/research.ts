/**
 * Ages, research fields and techs. All names and numbers are our own
 * initial values, tuned through testing.
 *
 * Growing to 12 ages is a data change: append ages, then techs whose `age`
 * names them. Lists are append only, because their index is used in state.
 */
import type { Cost, ResourceId } from './economy.js';

export interface AgeKind {
  readonly id: string;
  readonly nameKey: string;
  /** Advancing INTO this age (unused for the first age). */
  readonly advance: {
    readonly cost: Cost;
    readonly ticks: number;
    /** Completed techs needed in total. */
    readonly minTechs: number;
    /** ...spread over at least this many fields. */
    readonly minFields: number;
    /** ...with at least this many from the age just before this one. */
    readonly minFromPreviousAge: number;
  };
  /** Applied once when the side enters the age. */
  readonly effects: readonly TechEffect[];
}

export const AGES: readonly AgeKind[] = [
  {
    id: 'ancient', nameKey: 'age.ancient.name',
    advance: { cost: {}, ticks: 1, minTechs: 0, minFields: 0, minFromPreviousAge: 0 },
    effects: [],
  },
  {
    id: 'classical', nameKey: 'age.classical.name',
    advance: { cost: { food: 400, timber: 250 }, ticks: 600, minTechs: 2, minFields: 2, minFromPreviousAge: 2 },
    effects: [{ kind: 'popCap', add: 15 }, { kind: 'commerceAll', add: 50 }],
  },
  {
    id: 'medieval', nameKey: 'age.medieval.name',
    advance: { cost: { food: 800, timber: 400, metal: 200, wealth: 200, knowledge: 150 }, ticks: 900, minTechs: 5, minFields: 3, minFromPreviousAge: 1 },
    effects: [{ kind: 'popCap', add: 15 }, { kind: 'commerceAll', add: 75 }],
  },
  {
    id: 'gunpowder', nameKey: 'age.gunpowder.name',
    advance: { cost: { food: 1200, metal: 500, wealth: 500, knowledge: 400 }, ticks: 1200, minTechs: 9, minFields: 4, minFromPreviousAge: 2 },
    effects: [{ kind: 'popCap', add: 15 }, { kind: 'commerceAll', add: 100 }],
  },
  // About 1650 to 1750 (decision 0086).
  {
    id: 'discovery', nameKey: 'age.discovery.name',
    advance: { cost: { food: 1300, metal: 550, wealth: 600, knowledge: 400 }, ticks: 1500, minTechs: 13, minFields: 5, minFromPreviousAge: 1 },
    effects: [{ kind: 'popCap', add: 15 }, { kind: 'commerceAll', add: 125 }],
  },
];

export const RESEARCH_FIELDS = ['military', 'civic', 'commerce', 'science', 'culture'] as const;
export type ResearchField = (typeof RESEARCH_FIELDS)[number];

export function fieldNameKey(f: ResearchField): string {
  return `research.field.${f}`;
}

/** Unit classes that stat modifiers can target. Warships are 'naval' (decision 0069), engines 'siege' (decision 0072). Append only. */
export const UNIT_CLASSES = ['infantry', 'ranged', 'cavalry', 'naval', 'siege'] as const;
export type UnitClass = (typeof UNIT_CLASSES)[number];
export type UnitStat = 'hp' | 'attack' | 'speed';

/** Typed tech and age effects. Rates are per minute; modifiers are per mille. */
export type TechEffect =
  | { readonly kind: 'popCap'; readonly add: number }
  | { readonly kind: 'cityLimit'; readonly add: number }
  | { readonly kind: 'borderRange'; readonly add: number }
  | { readonly kind: 'farmsPerCity'; readonly add: number }
  | { readonly kind: 'commerce'; readonly resource: ResourceId; readonly add: number }
  | { readonly kind: 'commerceAll'; readonly add: number }
  | { readonly kind: 'gatherRate'; readonly resource: ResourceId; readonly addMilli: number }
  | { readonly kind: 'unitStat'; readonly unitClass: UnitClass | 'all'; readonly stat: UnitStat; readonly addMilli: number }
  | { readonly kind: 'buildingHp'; readonly addMilli: number }
  /** City stability bonus. */
  | { readonly kind: 'stability'; readonly add: number };

export interface TechKind {
  readonly id: string;
  readonly nameKey: string;
  readonly descKey: string;
  readonly field: ResearchField;
  /** Age id from which this tech can be researched. */
  readonly age: string;
  /** Tech ids that must be complete first; each must appear earlier in TECHS. */
  readonly requires: readonly string[];
  readonly cost: Cost;
  readonly ticks: number;
  readonly effects: readonly TechEffect[];
}

function tech(id: string, field: ResearchField, age: string, requires: readonly string[], cost: Cost, ticks: number, effects: readonly TechEffect[]): TechKind {
  return { id, nameKey: `tech.${id}.name`, descKey: `tech.${id}.desc`, field, age, requires, cost, ticks, effects };
}

export const TECHS: readonly TechKind[] = [
  // Ancient
  tech('drill', 'military', 'ancient', [], { food: 80, timber: 60 }, 400, [{ kind: 'unitStat', unitClass: 'infantry', stat: 'hp', addMilli: 100 }]),
  tech('bowcraft', 'military', 'ancient', [], { food: 40, timber: 100 }, 400, [{ kind: 'unitStat', unitClass: 'ranged', stat: 'attack', addMilli: 100 }]),
  tech('census', 'civic', 'ancient', [], { food: 120, timber: 60 }, 400, [{ kind: 'popCap', add: 10 }]),
  tech('land_survey', 'civic', 'ancient', [], { timber: 120, wealth: 40 }, 400, [{ kind: 'borderRange', add: 2 }]),
  tech('irrigation', 'commerce', 'ancient', [], { food: 50, timber: 100 }, 400, [
    { kind: 'commerce', resource: 'food', add: 100 }, { kind: 'gatherRate', resource: 'food', addMilli: 100 },
  ]),
  tech('lumber_trade', 'commerce', 'ancient', [], { food: 100, timber: 50 }, 400, [
    { kind: 'commerce', resource: 'timber', add: 100 }, { kind: 'gatherRate', resource: 'timber', addMilli: 100 },
  ]),
  tech('writing', 'science', 'ancient', [], { timber: 80, wealth: 40 }, 400, [
    { kind: 'gatherRate', resource: 'knowledge', addMilli: 150 }, { kind: 'commerce', resource: 'knowledge', add: 50 },
  ]),
  tech('oral_tradition', 'culture', 'ancient', [], { food: 80, wealth: 40 }, 400, [
    { kind: 'commerce', resource: 'culture', add: 50 }, { kind: 'stability', add: 3 },
  ]),
  // Classical
  tech('horse_breeding', 'military', 'classical', [], { food: 150, wealth: 60, knowledge: 60 }, 600, [
    { kind: 'unitStat', unitClass: 'cavalry', stat: 'hp', addMilli: 100 }, { kind: 'unitStat', unitClass: 'cavalry', stat: 'speed', addMilli: 50 },
  ]),
  tech('provinces', 'civic', 'classical', ['census'], { food: 200, wealth: 100, knowledge: 80 }, 600, [
    { kind: 'cityLimit', add: 1 }, { kind: 'popCap', add: 15 },
  ]),
  tech('coinage', 'commerce', 'classical', ['lumber_trade'], { timber: 150, wealth: 50, knowledge: 60 }, 600, [
    { kind: 'commerce', resource: 'metal', add: 100 }, { kind: 'commerce', resource: 'wealth', add: 100 },
  ]),
  tech('mathematics', 'science', 'classical', ['writing'], { wealth: 100, knowledge: 100 }, 600, [
    { kind: 'commerce', resource: 'knowledge', add: 100 }, { kind: 'buildingHp', addMilli: 100 },
  ]),
  tech('festivals', 'culture', 'classical', ['oral_tradition'], { food: 200, wealth: 80, knowledge: 40 }, 600, [
    { kind: 'stability', add: 5 }, { kind: 'commerce', resource: 'culture', add: 50 },
  ]),
  // Medieval
  tech('tempered_steel', 'military', 'medieval', ['drill'], { metal: 200, knowledge: 150 }, 800, [
    { kind: 'unitStat', unitClass: 'infantry', stat: 'attack', addMilli: 150 }, { kind: 'unitStat', unitClass: 'cavalry', stat: 'attack', addMilli: 100 },
  ]),
  tech('charters', 'civic', 'medieval', ['provinces', 'land_survey'], { food: 300, wealth: 200, knowledge: 150 }, 800, [
    { kind: 'cityLimit', add: 1 }, { kind: 'borderRange', add: 2 }, { kind: 'popCap', add: 15 },
  ]),
  tech('guilds', 'commerce', 'medieval', ['coinage'], { timber: 150, wealth: 200, knowledge: 150 }, 800, [
    { kind: 'commerce', resource: 'food', add: 100 }, { kind: 'commerce', resource: 'timber', add: 100 }, { kind: 'commerce', resource: 'metal', add: 100 },
  ]),
  tech('engineering', 'science', 'medieval', ['mathematics'], { timber: 250, metal: 100, knowledge: 150 }, 800, [
    { kind: 'buildingHp', addMilli: 150 }, { kind: 'gatherRate', resource: 'metal', addMilli: 100 },
  ]),
  tech('theatre', 'culture', 'medieval', ['festivals'], { wealth: 200, knowledge: 120 }, 800, [
    { kind: 'gatherRate', resource: 'culture', addMilli: 200 }, { kind: 'stability', add: 5 },
  ]),
  // Gunpowder
  tech('powder_drill', 'military', 'gunpowder', ['tempered_steel'], { metal: 300, wealth: 200, knowledge: 250 }, 1000, [
    { kind: 'unitStat', unitClass: 'ranged', stat: 'attack', addMilli: 150 }, { kind: 'unitStat', unitClass: 'all', stat: 'hp', addMilli: 50 },
  ]),
  tech('civil_service', 'civic', 'gunpowder', ['charters'], { wealth: 300, knowledge: 250 }, 1000, [{ kind: 'popCap', add: 35 }]),
  tech('banking', 'commerce', 'gunpowder', ['guilds'], { wealth: 300, knowledge: 200 }, 1000, [
    { kind: 'commerce', resource: 'wealth', add: 150 }, { kind: 'commerce', resource: 'knowledge', add: 100 },
  ]),
  tech('printing', 'science', 'gunpowder', ['engineering'], { timber: 200, wealth: 200, knowledge: 250 }, 1000, [
    { kind: 'gatherRate', resource: 'knowledge', addMilli: 200 }, { kind: 'commerce', resource: 'knowledge', add: 100 },
  ]),
  tech('humanism', 'culture', 'gunpowder', ['theatre'], { wealth: 250, knowledge: 200 }, 1000, [
    { kind: 'commerce', resource: 'culture', add: 100 }, { kind: 'stability', add: 5 }, { kind: 'borderRange', add: 2 },
  ]),
  // Discovery
  tech('volley_fire', 'military', 'discovery', ['powder_drill'], { metal: 400, wealth: 300, knowledge: 350 }, 1200, [
    { kind: 'unitStat', unitClass: 'ranged', stat: 'attack', addMilli: 100 }, { kind: 'unitStat', unitClass: 'all', stat: 'hp', addMilli: 50 },
  ]),
  tech('land_registry', 'civic', 'discovery', ['civil_service'], { food: 400, wealth: 350, knowledge: 350 }, 1200, [
    { kind: 'cityLimit', add: 1 }, { kind: 'borderRange', add: 2 },
  ]),
  tech('trading_houses', 'commerce', 'discovery', ['banking'], { timber: 300, wealth: 350, knowledge: 300 }, 1200, [
    { kind: 'commerce', resource: 'wealth', add: 150 }, { kind: 'commerce', resource: 'metal', add: 100 },
  ]),
  tech('navigation', 'science', 'discovery', ['printing'], { timber: 300, wealth: 300, knowledge: 350 }, 1200, [
    { kind: 'gatherRate', resource: 'knowledge', addMilli: 200 }, { kind: 'unitStat', unitClass: 'naval', stat: 'speed', addMilli: 100 },
  ]),
  tech('travellers_tales', 'culture', 'discovery', ['humanism'], { wealth: 350, knowledge: 300 }, 1200, [
    { kind: 'gatherRate', resource: 'culture', addMilli: 200 }, { kind: 'stability', add: 5 },
  ]),
];

export function techIndex(id: string): number {
  return TECHS.findIndex((t) => t.id === id);
}

export function ageIndex(id: string): number {
  return AGES.findIndex((a) => a.id === id);
}

/** Research settings. */
export const RESEARCH = {
  /** Only this building kind can research; each finished one runs one tech at a time (decision 0044). */
  building: 'library',
  /** Most techs a side may research at once, whatever its Libraries (bounds the side state). */
  slots: 16,
} as const;
