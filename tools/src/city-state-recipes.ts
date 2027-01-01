/**
 * The City Centers of the city-states (decision 0093): `city_state:<id>` is
 * the look of that city in every age and whoever holds it. Its town stands
 * where a nation's stands (city-recipes.ts), so works, defences and the flag
 * have their places as in any city.
 */
import type { Part, Recipe } from './asset-recipes.js';
import { SQUARE, cityGround } from './city-recipes.js';
import { KANO, KILWA, MALACCA, SAMARKAND } from './city-states-east.js';
import { CARTHAGE, PALMYRA, RAGUSA, VENICE } from './city-states-west.js';
import { box } from './hero-hall-recipes.js';

/** A town, with the colours of its paving, of the ground round it and of the streets. */
type Town = readonly [paving: string, ground: string, street: string, parts: readonly Part[]];

const TOWNS: Readonly<Record<string, Town>> = {
  carthage: ['#dcc79c', '#b9a273', '#d9c69c', CARTHAGE],
  palmyra: ['#d3ab76', '#bf9a66', '#ead3a4', PALMYRA],
  venice: ['#c9836b', '#a99e8a', '#ddd2bd', VENICE],
  ragusa: ['#d8cfbc', '#a8a48f', '#e6dece', RAGUSA],
  samarkand: ['#d9c291', '#b59f6c', '#e2cfa2', SAMARKAND],
  malacca: ['#c9a873', '#8f9a58', '#d8bd8b', MALACCA],
  kilwa: ['#dccaa2', '#c0ab7e', '#ecdfbf', KILWA],
  kano: ['#b4744a', '#a96f45', '#d8a878', KANO],
};

export const CITY_STATE_MODELS: readonly Recipe[] = Object.entries(TOWNS).map(([id, [paving, ground, street, parts]]) => ({
  id: `city_state:${id}`,
  parts: cityGround(ground, street, [box(SQUARE[0], 0.1, SQUARE[1], paving, 0, 0, 0), ...parts]),
}));
