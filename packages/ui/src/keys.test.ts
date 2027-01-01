import { describe, expect, it } from 'vitest';
import { BUILDING_KINDS } from '@truce-or-war/content';
import { BUILD_CATEGORIES, kindsInCategory } from './build-facts.js';
import en from './i18n/en.json';
import {
  DEFAULT_LAYOUT, KEY_ACTIONS, KEY_LAYOUTS, LAYOUTS, NAMED_KEYS, TILE_ACTIONS,
  actionOf, chordLabel, chordToStore, cleanKeys, isCamera, keysOf, refusal, withKey, type KeyPress, type KeySettings,
} from './keys.js';

const wasd: KeySettings = { keyLayout: 'wasd', keyChanges: {} };
const classic: KeySettings = { keyLayout: 'classic', keyChanges: {} };

/** A key press; `held` lists the modifiers, as in "Ctrl Shift". */
const press = (code: string, key: string, held = ''): KeyPress => ({
  code, key, ctrlKey: held.includes('Ctrl'), shiftKey: held.includes('Shift'), altKey: held.includes('Alt'), metaKey: held.includes('Meta'),
});

describe('the key layouts (decision 0090)', () => {
  it('starts with WASD', () => {
    expect(DEFAULT_LAYOUT).toBe('wasd');
    expect(actionOf(wasd, press('KeyW', 'w'))).toBe('cameraUp');
    expect(actionOf(wasd, press('KeyA', 'a'))).toBe('cameraLeft');
    expect(actionOf(wasd, press('ArrowUp', 'ArrowUp'))).toBe('cameraUp');
  });

  it('has the orders where other strategy games have them in the classic layout', () => {
    expect(['KeyA', 'KeyS', 'KeyH', 'KeyP'].map((k) => actionOf(classic, press(k, k.slice(3).toLowerCase())))).toEqual(['attackMove', 'stop', 'hold', 'patrol']);
    expect(actionOf(classic, press('ArrowLeft', 'ArrowLeft'))).toBe('cameraLeft');
  });

  it.each(KEY_LAYOUTS)('gives every action a key the player could choose, and no key two actions: %s', (keyLayout) => {
    const all = KEY_ACTIONS.flatMap((a) => LAYOUTS[keyLayout][a]);
    expect(all.length).toBeGreaterThanOrEqual(KEY_ACTIONS.length);
    expect(new Set(all).size).toBe(all.length);
    const settings = { keyLayout, keyChanges: {} };
    for (const a of KEY_ACTIONS) for (const chord of LAYOUTS[keyLayout][a]) expect(refusal(settings, a, chord), `${a} on ${chord}`).toBeNull();
  });

  it('has a tile key for every unit a building trains and every building of a tab', () => {
    for (const b of BUILDING_KINDS) expect(b.trains?.length ?? 0, b.id).toBeLessThanOrEqual(TILE_ACTIONS.length);
    for (const c of BUILD_CATEGORIES) expect(kindsInCategory(c).length, c).toBeLessThanOrEqual(TILE_ACTIONS.length);
  });
});

describe('what a key press means', () => {
  it('reads punctuation by its character, as its place differs between keyboards', () => {
    expect(actionOf(wasd, press('Period', '.'))).toBe('idleCitizen');
    // A Turkish keyboard has the full stop where others have the slash.
    expect(actionOf(wasd, press('Slash', '.'))).toBe('idleCitizen');
    expect(actionOf(wasd, press('Backslash', ','))).toBe('idleSoldier');
    expect(actionOf(wasd, press('Period', 'ç'))).toBeNull();
  });

  it('tells a key with Ctrl from the key alone, and lets Shift queue an order', () => {
    expect(actionOf(wasd, press('KeyA', 'a', 'Ctrl'))).toBe('armyOnScreen');
    expect(actionOf(wasd, press('KeyA', 'a', 'Meta'))).toBe('armyOnScreen');
    expect(actionOf(wasd, press('KeyA', 'A', 'Ctrl Shift'))).toBe('armyAll');
    expect(actionOf(wasd, press('KeyG', 'G', 'Shift'))).toBe('attackMove');
    expect(actionOf(wasd, press('KeyG', 'g', 'Ctrl'))).toBeNull();
    expect(actionOf(wasd, press('KeyG', 'g', 'Alt'))).toBeNull();
  });
});

describe('the player\'s own keys', () => {
  it('takes the place of the first key and keeps the others, in that layout only', () => {
    const own: KeySettings = { keyLayout: 'wasd', keyChanges: withKey(wasd, 'pause', 'KeyU') };
    expect(keysOf(own, 'pause')).toEqual(['KeyU', 'Space', 'Pause']);
    expect(actionOf(own, press('KeyP', 'p'))).toBeNull();
    expect(actionOf(own, press('KeyU', 'u'))).toBe('pause');
    expect(keysOf({ ...own, keyLayout: 'classic' }, 'pause')).toEqual(LAYOUTS.classic.pause);
    expect(withKey(own, 'pause', 'KeyP')).toEqual({ wasd: {} });
  });

  it('refuses keys that are taken, kept by the game or the browser, or no use to the camera', () => {
    expect(refusal(wasd, 'stop', 'KeyG')).toEqual({ code: 'taken', by: 'attackMove' });
    expect(refusal(wasd, 'stop', 'ArrowUp')).toEqual({ code: 'taken', by: 'cameraUp' });
    for (const chord of ['Digit1', 'Ctrl+Digit1', 'Escape', 'Enter', 'F5', 'Ctrl+KeyW', 'Ctrl+Shift+KeyT']) {
      expect(refusal(wasd, 'stop', chord), chord).toEqual({ code: 'reserved' });
    }
    expect(refusal(wasd, 'cameraUp', 'Ctrl+KeyU')).toEqual({ code: 'camera' });
    expect(refusal(wasd, 'stop', 'Ctrl+KeyU')).toBeNull();
    // A key its action gave up is free for another.
    expect(refusal({ keyLayout: 'wasd', keyChanges: { wasd: { attackMove: 'KeyU' } } }, 'stop', 'KeyG')).toBeNull();
  });

  it('stores the key pressed, and waits while only a modifier is down', () => {
    expect(chordToStore(press('KeyU', 'u'))).toBe('KeyU');
    expect(chordToStore(press('KeyU', 'U', 'Shift'))).toBe('KeyU');
    expect(chordToStore(press('KeyU', 'U', 'Ctrl Shift'))).toBe('Ctrl+Shift+KeyU');
    expect(chordToStore(press('Slash', '.'))).toBe('.');
    expect(chordToStore(press('ControlLeft', 'Control', 'Ctrl'))).toBeNull();
    expect(chordToStore(press('ShiftLeft', 'Shift', 'Shift'))).toBeNull();
  });

  it('survives storage, and drops what makes no sense there', () => {
    const own: KeySettings = { keyLayout: 'classic', keyChanges: withKey(classic, 'stop', 'KeyU') };
    const stored = JSON.parse(JSON.stringify(own)) as { keyLayout: unknown; keyChanges: unknown };
    expect(cleanKeys(stored.keyLayout, stored.keyChanges)).toEqual(own);
    expect(cleanKeys(undefined, undefined)).toEqual({ keyLayout: 'wasd', keyChanges: {} });
    expect(cleanKeys('other', 'text')).toEqual({ keyLayout: 'wasd', keyChanges: {} });
    expect(cleanKeys('wasd', { wasd: { stop: 'KeyG', hold: 7, gone: 'KeyU', patrol: 'KeyU' } })).toEqual({ keyLayout: 'wasd', keyChanges: { wasd: { patrol: 'KeyU' } } });
  });

  it('keeps two keys the player swapped, in whatever order they were chosen', () => {
    const swapped = { wasd: { attackMove: 'KeyH', stop: 'KeyG' } };
    expect(cleanKeys('wasd', swapped).keyChanges).toEqual(swapped);
  });
});

describe('the name of a key', () => {
  const named = (key: string): string => `<${key}>`;
  it('is what the player\'s keyboard prints', () => {
    expect(chordLabel('KeyG', {}, named)).toBe('G');
    expect(chordLabel('KeyQ', { KeyQ: 'a' }, named)).toBe('A');
    expect(chordLabel('KeyI', { KeyI: 'ı' }, named)).toBe('I');
    expect(chordLabel('Quote', { Quote: 'i' }, named)).toBe('İ');
    expect(chordLabel('ArrowUp', {}, named)).toBe('↑');
    expect(chordLabel('Space', {}, named)).toBe('<Space>');
    expect(chordLabel('Ctrl+Shift+KeyA', {}, named)).toBe('Ctrl + Shift + A');
    expect(chordLabel('.', {}, named)).toBe('.');
    expect(chordLabel('+', {}, named)).toBe('+');
    expect(chordLabel('Ctrl++', {}, named)).toBe('Ctrl + +');
  });

  it('has a word in the catalog for every named key', () => {
    expect(NAMED_KEYS.filter((k) => !(k in en.keys.name))).toEqual([]);
  });
});

it('moves the camera with four keys only', () => {
  expect(KEY_ACTIONS.filter(isCamera)).toHaveLength(4);
});
