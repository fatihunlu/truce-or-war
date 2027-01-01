/**
 * The Great Works (decision 0092): three per nation, 'great_work:<work id>'.
 * The side's colour runs as the carpet to the gate and flies from the flags
 * and banners.
 */
import type { Recipe } from './asset-recipes.js';
import { EAST } from './great-works-east.js';
import { MIDDLE } from './great-works-middle.js';
import { WEST } from './great-works-west.js';

export const GREAT_WORK_MODELS: readonly Recipe[] = Object.entries({ ...WEST, ...MIDDLE, ...EAST }).map(([id, parts]) => ({ id: `great_work:${id}`, parts }));
