/**
 * Deterministic AI: one player built from managers that score their options.
 */
export { DEFAULT_AI, AiPlayer, WAR_STAGGER_TICKS, createOpponents, withDifficulty } from './ai.js';
export type { AiOptions } from './context.js';
export { createSave, loadSave, type LoadResult, type SaveCode } from './save.js';
