/**
 * Facts about a building kind for the build bar tooltip.
 * Pure data from `content`, turned into translation keys and parameters; no sim rules live here.
 */
import { BUILDING_KINDS, ECONOMY, HERO, VICTORY, heroAuraMilli, RESOURCES, UNIT_KINDS, resourceNameKey, type BuildingKind, type EntityKind } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';

export interface Fact {
  readonly key: string;
  readonly params?: Record<string, string | number>;
}

export const BUILD_CATEGORIES = ['economy', 'civic', 'military', 'city'] as const;

/** The tab a building is listed under: its category, but a Great Work stands with the cities (decision 0092). */
export function tabOf(k: BuildingKind): BuildingKind['category'] {
  return k.victory ? 'city' : k.category;
}

export function descriptionKey(k: BuildingKind): string {
  return `building.${k.id}.desc`;
}

/** Build time in whole seconds for one builder. */
export function buildSeconds(k: BuildingKind): number {
  return Math.ceil(k.buildTicks / TICK_RATE);
}

/** One line per notable property, in display order. Values are raw numbers; the caller formats them. */
export function buildingFacts(k: BuildingKind): Fact[] {
  const out: Fact[] = [];
  out.push({ key: 'build.fact.time', params: { seconds: buildSeconds(k) } });
  out.push({ key: 'build.fact.size', params: { size: k.size } });
  out.push({ key: 'build.fact.hp', params: { hp: k.hp } });
  if (k.workers) {
    out.push({
      key: k.workersInside ? 'build.fact.workersInside' : 'build.fact.workers',
      params: { count: k.workers.max, resource: resourceNameKey(k.workers.resource), rate: k.workers.ratePerMin },
    });
  }
  if (k.passiveIncome) {
    out.push({ key: 'build.fact.income', params: { resource: resourceNameKey(k.passiveIncome.resource), rate: k.passiveIncome.perMin } });
  }
  if (k.category === 'city') {
    const { incomePerMin, perAgeMilli } = ECONOMY.province;
    out.push({ key: 'build.fact.province', params: { rate: RESOURCES.reduce((sum, r) => sum + incomePerMin[r], 0), percent: perAgeMilli / 10 } });
  }
  if (k.territoryRadius) out.push({ key: 'build.fact.territory', params: { tiles: k.territoryRadius } });
  if (k.trains && k.trains.length > 0) {
    out.push({ key: 'build.fact.trains', params: { units: k.trains.map((id) => UNIT_KINDS.find((u) => u.id === id)?.nameKey ?? id).join('|') } });
  }
  if (k.attack) {
    out.push({ key: 'build.fact.attack', params: { damage: k.attack.damage, seconds: k.attack.attackTicks / TICK_RATE, range: k.attack.rangeTiles } });
  }
  if (k.placement?.kind === 'forestNearby') {
    out.push({ key: 'build.fact.forest', params: { trees: k.placement.forestTiles, radius: k.placement.radius } });
  } else if (k.placement?.kind === 'mineSite') {
    out.push({ key: 'build.fact.mineSite' });
  }
  if (k.capitalOnly) {
    out.push({ key: 'build.fact.capital' }, { key: 'build.fact.fallsWithCapital' });
    return out;
  }
  if (k.victory) out.push({ key: 'build.fact.wins', params: { minutes: VICTORY.greatWorkHoldTicks / TICK_RATE / 60 } });
  out.push({ key: k.needsEconomicRadius ? 'build.fact.inCity' : 'build.fact.anywhere' });
  if (k.onePerSide) out.push({ key: 'build.fact.onePerSide' }, { key: 'build.fact.fallsWithCity' });
  else if (k.perCity === 1) out.push({ key: 'build.fact.onePerCity' });
  else if (k.perCity > 1) out.push({ key: 'build.fact.perCity', params: { count: k.perCity } });
  return out;
}

/** Resource indices that a price mentions, in resource order. */
export function pricedResources(price: readonly number[]): number[] {
  return RESOURCES.map((_, i) => i).filter((i) => (price[i] ?? 0) > 0);
}

export function kindsInCategory(category: BuildingKind['category']): number[] {
  return BUILDING_KINDS.map((k, i) => (tabOf(k) === category ? i : -1)).filter((i) => i >= 0);
}

/** The category whose tab holds a build tile, from its test id (`build-<id>`), or null for other controls. */
export function categoryOfTarget(testId: string | undefined): BuildingKind['category'] | null {
  if (!testId?.startsWith('build-')) return null;
  const k = BUILDING_KINDS.find((x) => x.id === testId.slice(6));
  return k ? tabOf(k) : null;
}

export function unitDescriptionKey(u: EntityKind): string {
  return u.form ? `form.${u.form}.desc` : `unit.${u.id}.desc`;
}

/** Target classes a unit hits for at least 1.5x damage. */
export function strongAgainst(u: EntityKind): string[] {
  return Object.entries(u.bonus)
    .filter(([, milli]) => (milli ?? 0) >= 1500)
    .map(([cls]) => cls);
}

/** Facts for a unit's tooltip, in display order. Values are raw numbers; the caller formats them. */
/** `nation`: the side's nation, for what its powers change (the hero's aura, decision 0083). */
export function unitFacts(u: EntityKind, nation = -1): Fact[] {
  const out: Fact[] = [];
  out.push({ key: 'unit.fact.time', params: { seconds: Math.ceil(u.trainTicks / TICK_RATE) } });
  out.push({ key: 'unit.fact.pop', params: { pop: u.pop } });
  out.push({ key: 'unit.fact.hp', params: { hp: u.hp } });
  if (u.attack > 0) {
    out.push({ key: 'unit.fact.attack', params: { damage: u.attack, seconds: u.attackTicks / TICK_RATE } });
    if (u.rangeMilli >= 2000) out.push({ key: 'unit.fact.range', params: { tiles: u.rangeMilli / 1000 } });
    // A gunner with a blade (decision 0083).
    if (u.closeBonusMilli) out.push({ key: 'unit.fact.close', params: { percent: u.closeBonusMilli / 10 } });
    // Siege engines (decision 0072): what they strike, how close, how long to set up, how slow the shot.
    if (u.buildingsOnly) out.push({ key: 'unit.fact.buildingsOnly' });
    if (u.minRangeMilli) out.push({ key: 'unit.fact.minRange', params: { tiles: u.minRangeMilli / 1000 } });
    if (u.deployTicks) out.push({ key: 'unit.fact.setUp', params: { seconds: u.deployTicks / TICK_RATE, pack: (u.packTicks ?? 0) / TICK_RATE } });
    if (u.flightTicks) out.push({ key: 'unit.fact.flight', params: { seconds: u.flightTicks / TICK_RATE } });
  } else {
    out.push({ key: 'unit.fact.noAttack' });
  }
  // A hero (decision 0076): what it does for those around it, and that there is one at a time.
  if (u.hero) {
    out.push({ key: 'unit.fact.aura', params: { tiles: Math.floor(heroAuraMilli(nation) / 1000), percent: HERO.auraAttackMilli / 10, armor: HERO.auraArmor } });
    out.push({ key: 'unit.fact.heroGrows', params: { hp: HERO.perAge.hp, attack: HERO.perAge.attack, armor: HERO.perAge.armor } });
    out.push({ key: 'unit.fact.oneHero' });
  }
  // Ships (decision 0069): what a fishing boat brings in and what a transport carries.
  if (u.fishPerMin) out.push({ key: 'unit.fact.catch', params: { food: u.fishPerMin } });
  if (u.carry) out.push({ key: 'unit.fact.carry', params: { count: u.carry } });
  out.push({ key: 'unit.fact.speed', params: { speed: u.speedMilli / 1000 } });
  out.push({ key: 'unit.fact.sight', params: { tiles: u.sightTiles } });
  if (u.unitClass) out.push({ key: 'unit.fact.class', params: { class: `unitClass.${u.unitClass}` } });
  const strong = strongAgainst(u);
  if (strong.length > 0) out.push({ key: 'unit.fact.strong', params: { targets: strong.map((c) => `target.${c}`).join('|') } });
  out.push({ key: 'unit.fact.age', params: { age: `age.${u.age}.name` } });
  return out;
}
