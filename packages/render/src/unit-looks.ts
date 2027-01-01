/**
 * What units look like and how they fight on screen: every common unit kind,
 * then every nation's special unit (decision 0083), then the clergy of every
 * religion and their missionaries (decision 0084). The snapshot says whether a unit is its side's
 * special one; which one that is, and how its clergy and missionaries dress, follows from the nation.
 */
import { AGES, CLERGY_KIND, MISSIONARY_KIND, NATIONS, RELIGIONS, UNIT_FORMS, UNIT_KINDS, peopleId, religionOf, unitForm, type EntityKind } from '@truce-or-war/content';
import { extraSpecial } from '@truce-or-war/protocol';

const SPECIALS = NATIONS.flatMap((n, nation) => {
  const sp = n.special;
  if (!sp) return [];
  const kind = UNIT_KINDS.findIndex((k) => k.id === sp.replaces);
  return [{ nation, kind, form: { ...UNIT_KINDS[kind]!, ...sp.stats, id: sp.id, nameKey: sp.nameKey, age: sp.age } }];
});

/** The clergy's dress per religion: model `unit:clergy_<religion>`. */
const CLERGY_LOOKS = RELIGIONS.map((r) => ({ ...UNIT_KINDS[CLERGY_KIND]!, id: `clergy_${r}` }));
/** The missionaries' travelling dress per religion: model `unit:missionary_<religion>`. */
const MISSIONARY_LOOKS = RELIGIONS.map((r) => ({ ...UNIT_KINDS[MISSIONARY_KIND]!, id: `missionary_${r}` }));

/** Looks by index: common kinds keep their kind index, special units follow, then clergy and missionaries by religion. */
export const UNIT_LOOKS: readonly EntityKind[] = [...UNIT_KINDS, ...SPECIALS.map((s) => s.form), ...CLERGY_LOOKS, ...MISSIONARY_LOOKS];
/** The names a look's models may go by: one for each nation or city-state, or its own. Before the side's nation is known, any nation's will do. */
const names = (look: string, nation: number | undefined): readonly string[] => [`${look}_${peopleId(nation ?? 0) ?? NATIONS[0]!.id}`, look];
/**
 * The soldier's model for a look, by its side's nation and age and the levels its side has bought
 * (decisions 0085, 0086): '<look>_<nation>@<age>.<level>', or '<look>@<age>.<level>' for a special unit,
 * which has one nation; '.<level>' only from the first. The age is its dress, or the nearest there is a
 * model of; the level is its gear. Or the look's one model. Null when there is none.
 */
export function soldierModel(look: string, nation: number | undefined, age: number, level: number, has: (model: string) => boolean): string | null {
  const ages = [...Array.from({ length: age + 1 }, (_, i) => age - i), ...Array.from({ length: Math.max(0, AGES.length - 1 - age) }, (_, i) => age + 1 + i)];
  for (const a of ages) for (const id of names(look, nation)) if (has(`${id}@${a}`)) return level > 0 ? `${id}@${a}.${level}` : `${id}@${a}`;
  return has(look) ? look : null;
}
/**
 * The model of an engine or a ship, by the level bought: '<look>@<level>' or '<look>_<nation>@<level>', the best
 * there is up to its own. One that has taken a new form with its side's age (content UNIT_FORMS) goes by the form's
 * name: an Archer Ship is a Sloop in the Age of Discovery.
 */
export function machineModel(look: string, nation: number | undefined, age: number, level: number, has: (model: string) => boolean): string | null {
  const forms = (UNIT_FORMS[look] ?? []).filter((f) => AGES.findIndex((a) => a.id === f.age) <= age).map((f) => f.id);
  for (const form of [...forms.reverse(), look]) for (let l = level; l >= 0; l--) for (const id of names(form, nation)) if (has(`${id}@${l}`)) return `${id}@${l}`;
  return null;
}
const ARCHER = UNIT_KINDS.findIndex((k) => k.id === 'archer');
/** Whose look the people of an engine or a ship wear: archers aboard are the nation's own, its special ones from their age on. */
export const crewLook = (crew: 'crew' | 'archer' | 'gunner', nation: number | undefined, age: number): string => (crew === 'archer' ? unitForm(nation ?? 0, age, ARCHER)!.id : crew);
/** Every unit is drawn at this size, so people look right next to a 2x2 field. */
export const UNIT_SCALE = 0.8;
/** Military units grow a little with each bought level. */
export const levelScale = (level: number): number => UNIT_SCALE * (1 + level * 0.06);
/** Siege engines are drawn a little under their men's scale: at full size they would stand in each other's way in a column. */
export const ENGINE_SCALE = 0.9;
/** The common kind behind each look. */
export const LOOK_KIND: readonly number[] = [...UNIT_KINDS.map((_, k) => k), ...SPECIALS.map((s) => s.kind), ...CLERGY_LOOKS.map(() => CLERGY_KIND), ...MISSIONARY_LOOKS.map(() => MISSIONARY_KIND)];
const SPECIAL_LOOK = new Map(SPECIALS.map((s, i) => [s.nation, UNIT_KINDS.length + i]));
const CLERGY_LOOK = new Map<string, number>(RELIGIONS.map((r, i) => [r, UNIT_KINDS.length + SPECIALS.length + i]));
const MISSIONARY_LOOK = new Map<string, number>(RELIGIONS.map((r, i) => [r, UNIT_KINDS.length + SPECIALS.length + RELIGIONS.length + i]));

/** The look of a unit of `kind` in the snapshot whose side is of `nation`. */
export function unitLook(kind: number, extra: number, nation: number | undefined): number {
  if (kind === CLERGY_KIND || kind === MISSIONARY_KIND) {
    const religion = nation === undefined ? undefined : religionOf(nation);
    const looks = kind === CLERGY_KIND ? CLERGY_LOOK : MISSIONARY_LOOK;
    return religion ? (looks.get(religion) ?? kind) : kind;
  }
  return extraSpecial(extra) && nation !== undefined ? (SPECIAL_LOOK.get(nation) ?? kind) : kind;
}
