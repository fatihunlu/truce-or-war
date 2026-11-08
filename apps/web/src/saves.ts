/**
 * Saved games in IndexedDB. Summaries and data are kept in separate stores,
 * so listing saves does not read every snapshot.
 */
import type { SaveGame } from '@truce-or-war/protocol';
import type { SaveSummary } from '@truce-or-war/ui';

const DB_NAME = 'truce-or-war';
const DB_VERSION = 1;
const SUMMARIES = 'summaries';
const DATA = 'data';
/** The single autosave slot: each autosave replaces the last. */
export const AUTOSAVE_ID = 'autosave';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(SUMMARIES, { keyPath: 'id' });
      req.result.createObjectStore(DATA);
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
