/**
 * Heroes as figures (decisions 0076, 0085): 'unit:hero_<nation>@<age>:<part>',
 * rigs like the soldiers' and drawn by the same renderer, so a hero walks,
 * strikes and rides as they do. Limbs under the dress are the same models in
 * every look and are kept once in the built file. A mounted nation's hero
 * rides the cavalry's horse in trappings richer each age.
 */
import type { Part, Recipe } from './asset-recipes.js';
import { DUN, chestPlate, crinet, facePlate, horsePlume, neckPlates } from './cavalry-recipes.js';
import { DISCOVERY_HEROES } from './discovery-hero-recipes.js';
import { BLACK, BRONZE, CREAM, GOLD, HERO_LOOKS, LEATHER, S, STEEL, WHITE, taper, type HeroLook } from './hero-recipes.js';
import { DARK, bridle, horse, saddle, saddleCloth, type Coat, type Steed } from './horse-recipes.js';

const KHAN = '#2f6fa8';
const PEARL: Coat = { body: '#e6ddca', mane: '#b9ad94', socks: '#cfc5b2' };
const SORREL: Coat = { body: '#b06a34', mane: '#e8d2a0', socks: WHITE, blaze: true };
const RAVEN: Coat = { body: '#3a2f2a', mane: '#221a14', socks: WHITE, blaze: true };

/** Tassels hung along the chest strap and the crupper. */
const tassels = (color: string): Part[] => [-0.18, -0.06, 0.06, 0.18].map((x) => taper(0.03, 0.03, 0.07, 0.05, 0.13, color, x, 0.52, 0.53));

/** The steppe hero's horse per age: felt and leather, bronze and lamellar, the Khan's gilding, silk and gold, plates of gold over blue. */
const STEEDS: readonly Steed[] = [
  { coat: DUN, legs: '#8f6a42', boots: LEATHER, tack: [...saddleCloth(LEATHER, 0.66), ...saddle(LEATHER, BRONZE), ...tassels('#8a3a2a')], bridle: bridle(LEATHER, BRONZE) },
  { coat: DARK, legs: '#5a4030', boots: LEATHER, tack: [...saddleCloth(BRONZE, 0.72, 0.34), ...saddle(LEATHER, BRONZE), ...chestPlate('#7a4a2c', BRONZE)], bridle: [...bridle(LEATHER, BRONZE), ...crinet(BRONZE), ...facePlate(BRONZE, LEATHER)] },
  { coat: PEARL, legs: KHAN, boots: LEATHER, tack: [...saddleCloth(GOLD, 0.8, 0.38), ...saddle(LEATHER, GOLD), ...chestPlate(STEEL, GOLD)], bridle: [...bridle(LEATHER, GOLD), ...neckPlates(GOLD, KHAN), ...facePlate(GOLD, KHAN), ...horsePlume()] },
  { coat: RAVEN, legs: KHAN, boots: BLACK, tack: [...saddleCloth(GOLD, 0.8, 0.36), ...saddle('#7c2f2a', GOLD), ...tassels(CREAM)], bridle: [...bridle('#7c2f2a', GOLD), ...crinet(GOLD), ...horsePlume()] },
  { coat: SORREL, legs: '#c9382f', boots: BLACK, tack: [...saddleCloth(GOLD, 0.86, 0.4), ...saddle('#c9382f', GOLD), ...chestPlate(KHAN, GOLD), ...tassels('#c9382f')], bridle: [...bridle('#c9382f', GOLD), ...neckPlates(KHAN, GOLD), ...facePlate(GOLD, KHAN), ...horsePlume()] },
];

/** A gilded ring under the hero, the side's colour inside it: it reads from far above. */
const groundRing = (r: number): Part[] => [
  { lathe: [[r, 0.012], [r, 0.03], [r * 0.82, 0.03]], sides: 16, color: GOLD, open: true },
  { lathe: [[r * 0.84, 0.026]], sides: 16, color: WHITE, team: true },
  ...[0, 90, 180, 270].map((d) => taper(r * 0.3, r * 0.22, r * 0.1, 0.02, 0.03, GOLD, Math.sin((d * Math.PI) / 180) * r, 0.005, Math.cos((d * Math.PI) / 180) * r, { ry: d })),
];

function rig(nation: string, age: number, look: HeroLook, mounted: boolean): Recipe[] {
  const name = `hero_${nation}@${age}`;
  const id = `unit:${name}`;
  const limb = (joint: string, dress: readonly Part[] = []): Recipe[] => [
    // From the Age of Discovery on, hair lies flat under hats and wigs.
    { id: `${id}:${joint}`, parts: [{ glb: `mini:character-${look.face}`, pose: 'idle', s: S, joints: [joint], ...(age >= 4 && joint === 'head' ? { flat: 0.78 } : {}) }] },
    ...(dress.length > 0 ? [{ id: `${id}:${joint}+`, parts: dress }] : []),
  ];
  return [
    { id: `${id}:base`, parts: groundRing(mounted ? 0.82 : 0.56) },
    ...limb('torso', look.body), ...limb('head', look.head), ...limb('arm-left', look.arms?.(1)), ...limb('arm-right', look.arms?.(-1)),
    { id: `${id}:held-right`, parts: look.right },
    ...(look.left ? [{ id: `${id}:held-left`, parts: look.left }] : []),
    ...(mounted ? horse(name, STEEDS[age]!) : [...limb('leg-left'), ...limb('leg-right')]),
  ];
}

export const HEROES: readonly Recipe[] = Object.entries(HERO_LOOKS).flatMap(([nation, { mounted, ages }]) => [...ages, DISCOVERY_HEROES[nation]!].flatMap((look, age) => rig(nation, age, look, mounted === true)));
