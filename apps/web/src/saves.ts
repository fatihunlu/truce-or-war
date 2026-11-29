/**
 * Saved games in IndexedDB. Summaries and data are kept in separate stores,
 * so listing saves does not read every snapshot.
 *
 * Resume saves (decision 0043) live in their own pair of stores: one per
 * match, written by the game Worker every few seconds so that a page reload
 * continues the match. They do not appear among the player's saves.
 */
import type { ResumeView, SaveGame } from '@truce-or-war/protocol';
import type { ResumeSummary, SaveSummary } from '@truce-or-war/ui';

const DB_NAME = 'truce-or-war';
const DB_VERSION = 2;
const SUMMARIES = 'summaries';
const DATA = 'data';
const RESUME = 'resume';
const RESUME_DATA = 'resumeData';
/** The single autosave slot: each autosave replaces the last. */
export const AUTOSAVE_ID = 'autosave';
/** Resume saves kept, newest first (matches in other tabs, or left for the menu). */
export const RESUME_KEEP = 3;

/** A resume save's summary and the view stored with it. */
export interface ResumeEntry extends ResumeSummary {
  readonly view: ResumeView | null;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      if (e.oldVersion < 1) {
        req.result.createObjectStore(SUMMARIES, { keyPath: 'id' });
        req.result.createObjectStore(DATA);
      }
      if (e.oldVersion < 2) {
        req.result.createObjectStore(RESUME, { keyPath: 'id' });
        req.result.createObjectStore(RESUME_DATA);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('indexedDB'));
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('indexedDB'));
    tx.onabort = () => reject(tx.error ?? new Error('indexedDB'));
  });
}

function result<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('indexedDB'));
  });
}

export async function writeSave(id: string, auto: boolean, save: SaveGame): Promise<void> {
  const db = await open();
  try {
    const tx = db.transaction([SUMMARIES, DATA], 'readwrite');
    const summary: SaveSummary = { id, auto, savedAt: Date.now(), tick: save.tick };
    tx.objectStore(SUMMARIES).put(summary);
    tx.objectStore(DATA).put(save, id);
    await done(tx);
  } finally {
    db.close();
  }
}

/** Saves, newest first. */
export async function listSaves(): Promise<SaveSummary[]> {
  const db = await open();
  try {
    const all = await result(db.transaction(SUMMARIES).objectStore(SUMMARIES).getAll() as IDBRequest<SaveSummary[]>);
    return all.sort((a, b) => b.savedAt - a.savedAt);
  } finally {
    db.close();
  }
}

export async function readSave(id: string): Promise<SaveGame | undefined> {
  const db = await open();
  try {
    return await result(db.transaction(DATA).objectStore(DATA).get(id) as IDBRequest<SaveGame | undefined>);
  } finally {
    db.close();
  }
}

export async function deleteSave(id: string): Promise<void> {
  const db = await open();
  try {
    const tx = db.transaction([SUMMARIES, DATA], 'readwrite');
    tx.objectStore(SUMMARIES).delete(id);
    tx.objectStore(DATA).delete(id);
    await done(tx);
  } finally {
    db.close();
  }
}

/** Stores a match's resume save, replacing its last one, and drops all but the newest RESUME_KEEP. */
export async function writeResume(entry: ResumeEntry, save: SaveGame): Promise<void> {
  const db = await open();
  try {
    const tx = db.transaction([RESUME, RESUME_DATA], 'readwrite');
    const summaries = tx.objectStore(RESUME);
    summaries.put(entry);
    tx.objectStore(RESUME_DATA).put(save, entry.id);
    const all = summaries.getAll() as IDBRequest<ResumeEntry[]>;
    all.onsuccess = () => {
      for (const old of all.result.sort((a, b) => b.savedAt - a.savedAt).slice(RESUME_KEEP)) {
        summaries.delete(old.id);
        tx.objectStore(RESUME_DATA).delete(old.id);
      }
    };
    await done(tx);
  } finally {
    db.close();
  }
}

/** The newest resume save's summary, if any. */
export async function latestResume(): Promise<ResumeEntry | undefined> {
  const db = await open();
  try {
    const all = await result(db.transaction(RESUME).objectStore(RESUME).getAll() as IDBRequest<ResumeEntry[]>);
    return all.sort((a, b) => b.savedAt - a.savedAt)[0];
  } finally {
    db.close();
  }
}

export async function readResume(id: string): Promise<{ entry: ResumeEntry; save: SaveGame } | undefined> {
  const db = await open();
  try {
    const tx = db.transaction([RESUME, RESUME_DATA]);
    const [entry, save] = await Promise.all([
      result(tx.objectStore(RESUME).get(id) as IDBRequest<ResumeEntry | undefined>),
      result(tx.objectStore(RESUME_DATA).get(id) as IDBRequest<SaveGame | undefined>),
    ]);
    return entry && save ? { entry, save } : undefined;
  } finally {
    db.close();
  }
}

export async function deleteResume(id: string): Promise<void> {
  const db = await open();
  try {
    const tx = db.transaction([RESUME, RESUME_DATA], 'readwrite');
    tx.objectStore(RESUME).delete(id);
    tx.objectStore(RESUME_DATA).delete(id);
    await done(tx);
  } finally {
    db.close();
  }
}
