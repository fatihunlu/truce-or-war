/**
 * Every key of the game in one table (decision 0090). A key is written as a
 * chord: a physical key ("KeyG", "ArrowUp"), or the character itself for
 * punctuation (".", because its place differs between keyboards), with
 * "Ctrl+" and "Shift+" before it. No key does two things in one layout.
 *
 * Fixed and not in the table: 0-9 for groups, Escape, and what Shift and
 * Ctrl add to the mouse (apps/web/src/input.ts).
 */

export const KEY_LAYOUTS = ['wasd', 'classic'] as const;
export type KeyLayout = (typeof KEY_LAYOUTS)[number];
export const DEFAULT_LAYOUT: KeyLayout = 'wasd';

/** The actions, in the groups the settings list them in. */
export const KEY_GROUPS = {
  camera: ['cameraUp', 'cameraLeft', 'cameraDown', 'cameraRight', 'lastEvent'],
  orders: ['attackMove', 'stop', 'hold', 'patrol', 'explore'],
  tiles: ['tile1', 'tile2', 'tile3', 'tile4', 'tile5', 'tile6', 'tile7', 'nextTab'],
  select: ['idleCitizen', 'idleSoldier', 'armyOnScreen', 'armyAll'],
  match: ['pause', 'techTree', 'score', 'diplomacy'],
} as const;
export type KeyGroup = keyof typeof KEY_GROUPS;
export type KeyAction = (typeof KEY_GROUPS)[KeyGroup][number];
export const KEY_ACTIONS: readonly KeyAction[] = Object.values(KEY_GROUPS).flat();

/** Tiles of a dock that have a key: the first seven. */
export const TILE_ACTIONS = KEY_GROUPS.tiles.filter((a) => a !== 'nextTab') as readonly KeyAction[];

type Bindings = Readonly<Record<KeyAction, readonly string[]>>;

/** What both layouts share. */
const SHARED = {
  lastEvent: ['Backspace'],
  explore: ['KeyX'],
  nextTab: ['Tab'],
  idleCitizen: ['.'],
  idleSoldier: [','],
  armyOnScreen: ['Ctrl+KeyA'],
  armyAll: ['Ctrl+Shift+KeyA'],
  techTree: ['KeyT'],
  score: ['KeyL'],
  diplomacy: ['KeyO'],
} as const;

/** The first key of an action is the one its button shows, and the one the player can change. */
export const LAYOUTS: Readonly<Record<KeyLayout, Bindings>> = {
  wasd: {
    ...SHARED,
    cameraUp: ['KeyW', 'ArrowUp'], cameraLeft: ['KeyA', 'ArrowLeft'], cameraDown: ['KeyS', 'ArrowDown'], cameraRight: ['KeyD', 'ArrowRight'],
    attackMove: ['KeyG'], stop: ['KeyH'], hold: ['KeyB'], patrol: ['KeyN'],
    tile1: ['KeyQ'], tile2: ['KeyE'], tile3: ['KeyR'], tile4: ['KeyF'], tile5: ['KeyZ'], tile6: ['KeyC'], tile7: ['KeyV'],
    pause: ['KeyP', 'Space', 'Pause'],
  },
  classic: {
    ...SHARED,
    cameraUp: ['ArrowUp'], cameraLeft: ['ArrowLeft'], cameraDown: ['ArrowDown'], cameraRight: ['ArrowRight'],
    attackMove: ['KeyA'], stop: ['KeyS'], hold: ['KeyH'], patrol: ['KeyP'],
    tile1: ['KeyQ'], tile2: ['KeyW'], tile3: ['KeyE'], tile4: ['KeyR'], tile5: ['KeyZ'], tile6: ['KeyC'], tile7: ['KeyV'],
    pause: ['Space', 'Pause'],
  },
};

/** The player's own first keys, per layout. */
export type KeyChanges = { readonly [L in KeyLayout]?: { readonly [A in KeyAction]?: string } };

/** What decides the keys, as the settings hold it. */
export interface KeySettings {
  readonly keyLayout: KeyLayout;
  readonly keyChanges: KeyChanges;
}

/** The keys of an action now: the player's own first key, if any, then the layout's others. */
export function keysOf(s: KeySettings, action: KeyAction): readonly string[] {
  const base = LAYOUTS[s.keyLayout][action];
  const own = s.keyChanges[s.keyLayout]?.[action];
  return own === undefined ? base : [own, ...base.slice(1)];
}

/** What a KeyboardEvent tells; written out, so the table needs no browser. */
export interface KeyPress {
  readonly code: string;
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly metaKey: boolean;
}

/** The character of a punctuation key, or null for a letter, a digit or a named key. */
function punctuation(e: KeyPress): string | null {
  return e.key.length === 1 && !/[\p{L}\p{M}\p{N}\s]/u.test(e.key) ? e.key : null;
}

/** The chords a key press can mean, the most exact first. Shift alone changes nothing: it queues orders. */
export function chordsOf(e: KeyPress): string[] {
  if (e.altKey) return [];
  const ctrl = e.ctrlKey || e.metaKey ? 'Ctrl+' : '';
  const char = punctuation(e);
  const names = char ? [char, e.code] : [e.code];
  return [...(e.shiftKey ? names.map((n) => `${ctrl}Shift+${n}`) : []), ...names.map((n) => ctrl + n)];
}

/** The action a key press asks for, or null. */
export function actionOf(s: KeySettings, e: KeyPress): KeyAction | null {
  for (const chord of chordsOf(e)) {
    const action = KEY_ACTIONS.find((a) => keysOf(s, a).includes(chord));
    if (action) return action;
  }
  return null;
}

/** Keys the game or the browser keeps for itself: groups, Escape, Enter on a button, and closing or opening tabs. */
const RESERVED = /^(?:Ctrl\+)?(?:Shift\+)?(?:Digit\d|Numpad\d|Escape|Enter|NumpadEnter|F5|F11|F12)$|^Ctrl\+(?:Shift\+)?Key[WTNR]$/;
const MODIFIER = /^(?:Shift|Control|Alt|Meta|OS|CapsLock|NumLock|ScrollLock|Fn|AltGraph|ContextMenu)/;

/** The chord to store when the player presses a key for an action; null while only a modifier is down. */
export function chordToStore(e: KeyPress): string | null {
  if (e.code === '' || MODIFIER.test(e.code)) return null;
  const ctrl = e.ctrlKey || e.metaKey;
  return `${ctrl ? 'Ctrl+' : ''}${ctrl && e.shiftKey ? 'Shift+' : ''}${punctuation(e) ?? e.code}`;
}

export type KeyRefusal = { readonly code: 'reserved' } | { readonly code: 'camera' } | { readonly code: 'taken'; readonly by: KeyAction };

/** Why `chord` cannot be the key of `action`, or null when it can. */
export function refusal(s: KeySettings, action: KeyAction, chord: string): KeyRefusal | null {
  if (RESERVED.test(chord)) return { code: 'reserved' };
  // The camera moves while its key is held, and Ctrl is for orders then.
  if (isCamera(action) && chord.startsWith('Ctrl+')) return { code: 'camera' };
  const by = KEY_ACTIONS.find((a) => a !== action && keysOf(s, a).includes(chord));
  return by ? { code: 'taken', by } : null;
}

const CAMERA_MOVES: readonly KeyAction[] = ['cameraUp', 'cameraLeft', 'cameraDown', 'cameraRight'];

export function isCamera(action: KeyAction): boolean {
  return CAMERA_MOVES.includes(action);
}

/** The changes with `action` on `chord` in the current layout; the layout's own key drops the change. */
export function withKey(s: KeySettings, action: KeyAction, chord: string): KeyChanges {
  const own: { [A in KeyAction]?: string } = { ...s.keyChanges[s.keyLayout], [action]: chord };
  if (LAYOUTS[s.keyLayout][action][0] === chord) delete own[action];
  return { ...s.keyChanges, [s.keyLayout]: own };
}

/** Stored settings made safe: an unknown layout, action or key falls back, and so does a key that clashes. */
export function cleanKeys(layout: unknown, changes: unknown): KeySettings {
  const keyLayout = KEY_LAYOUTS.find((l) => l === layout) ?? DEFAULT_LAYOUT;
  let keyChanges: KeyChanges = {};
  for (const l of KEY_LAYOUTS) {
    const stored = typeof changes === 'object' && changes !== null ? (changes as Record<string, unknown>)[l] : null;
    if (typeof stored !== 'object' || stored === null) continue;
    const own: { [A in KeyAction]?: string } = {};
    for (const a of KEY_ACTIONS) {
      const chord = (stored as Record<string, unknown>)[a];
      if (typeof chord === 'string' && chord !== '' && chord !== LAYOUTS[l][a][0]) own[a] = chord;
    }
    // Judged together, as two keys may have changed places; a dropped one gives its action the layout's key back, so look again.
    let bad: KeyAction | undefined;
    do {
      bad = KEY_ACTIONS.find((a) => own[a] !== undefined && refusal({ keyLayout: l, keyChanges: { [l]: own } }, a, own[a]) !== null);
      if (bad) delete own[bad];
    } while (bad);
    if (Object.keys(own).length > 0) keyChanges = { ...keyChanges, [l]: own };
  }
  return { keyLayout, keyChanges };
}

const ARROWS: Readonly<Record<string, string>> = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
/** Keys with a name of their own, `keys.name.<id>` in the catalog. */
export const NAMED_KEYS = ['Space', 'Backspace', 'Tab', 'Pause', 'Insert', 'Delete', 'Home', 'End', 'PageUp', 'PageDown'] as const;

/** A key's character as a capital. A Turkish keyboard has two: ı on KeyI, and i on another key. */
function upper(char: string | undefined, key: string): string | undefined {
  return char === 'i' && key !== 'KeyI' ? 'İ' : char?.toLocaleUpperCase('en');
}

/**
 * A chord as shown to the player. `names`: what the player's own keyboard
 * prints on each physical key, where the browser tells; `named`: the words
 * for keys such as Space.
 */
export function chordLabel(chord: string, names: Readonly<Record<string, string>>, named: (key: string) => string): string {
  const parts = chord.split('+').filter((p) => p !== '');
  const key = chord.endsWith('+') ? '+' : parts.pop()!;
  const label = ARROWS[key]
    ?? ((NAMED_KEYS as readonly string[]).includes(key) ? named(key) : undefined)
    ?? upper(names[key], key)
    ?? key.replace(/^Key/, '').replace(/^Numpad/, 'Num ');
  return [...parts, label].join(' + ');
}
