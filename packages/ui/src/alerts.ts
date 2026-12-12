/**
 * Event alerts: the event feed's entries, the places they point at, minimap
 * pings, and the "under attack" watch over render snapshots.
 *
 * All of this is cosmetic and runs on the main thread, so wall-clock time is
 * fine here. The simulation emits no text and knows nothing of alerts: the feed
 * is derived from digest changes, and attacks from hit points dropping in the
 * render snapshot near a hostile unit or building that is striking.
 */
import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import {
  ENT_EXTRA, ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, ENT_Y, FX_ONE, META_FLAG_BUILDING,
  extraAttacking, extraHpMilli, metaFlags, metaInside, metaKind, metaOwner,
} from '@truce-or-war/protocol';
import { UNIT_KINDS } from '@truce-or-war/content';
import { t } from './i18n/index.js';

/** A point on the map in tile units (x east, z south), as the camera and minimap use them. */
export interface Place {
  readonly x: number;
  readonly z: number;
}

/** 'danger' for losses and attacks (red), 'info' for everything else (gold). */
export type AlertTone = 'danger' | 'info';

export interface FeedItem {
  readonly text: string;
  readonly tone: AlertTone;
  /** Where the event happened, or null when it has no place (war, research, ages). */
  readonly place: Place | null;
}

export interface FeedEntry extends FeedItem {
  readonly id: number;
  readonly at: number;
}

export interface Ping extends Place {
  readonly id: number;
  readonly tone: AlertTone;
  readonly at: number;
}

export interface FeedState {
  readonly entries: readonly FeedEntry[];
  readonly pings: readonly Ping[];
  /** The newest event with a place, kept after its entry fades (Backspace jumps there). */
  readonly lastPlace: Place | null;
}

/** How long an entry stays in the feed, and how many show at once. */
export const FEED_MS = 12000;
export const FEED_MAX = 6;
/** How long a minimap ping shows (matches the CSS animation). */
export const PING_MS = 4000;

export const feedStore = createStore<FeedState>(() => ({ entries: [], pings: [], lastPlace: null }));

export function useFeed<T>(selector: (s: FeedState) => T): T {
  return useStore(feedStore, selector);
}

let nextId = 0;

/** Adds events to the feed; the ones with a place also ping the minimap. */
export function pushFeed(items: readonly FeedItem[], now: number): void {
  if (items.length === 0) return;
  const s = feedStore.getState();
  const entries = [...s.entries.filter((x) => now - x.at < FEED_MS), ...items.map((it) => ({ ...it, id: nextId++, at: now }))].slice(-FEED_MAX);
  const located = items.filter((it) => it.place !== null);
  const pings = [...s.pings.filter((x) => now - x.at < PING_MS), ...located.map((it) => ({ ...it.place!, tone: it.tone, id: nextId++, at: now }))];
  feedStore.setState({ entries, pings, lastPlace: located.length > 0 ? located[located.length - 1]!.place : s.lastPlace });
}

/** Drops entries and pings that have run their time. */
export function pruneFeed(now: number): void {
  const s = feedStore.getState();
  const entries = s.entries.filter((x) => now - x.at < FEED_MS);
  const pings = s.pings.filter((x) => now - x.at < PING_MS);
  if (entries.length !== s.entries.length || pings.length !== s.pings.length) feedStore.setState({ entries, pings });
}


/* -------------------------------------------------------------- attacks */

/** Feed lines for attack alerts. */
export function attackItems(alerts: readonly AttackAlert[]): FeedItem[] {
  return alerts.map((a) => ({ text: t(a.building ? 'event.attackBuilding' : 'event.attackUnits'), tone: 'danger', place: { x: a.x, z: a.z } }));
}

export interface AttackAlert extends Place {
  /** A building was hit (otherwise only units). */
  readonly building: boolean;
}

export interface AttackWatchOptions {
  /** A hostile striker this close (tiles) to the hit makes it an attack. */
  readonly radius: number;
  /** No new alert this close (tiles) to an earlier one within the cooldown. */
  readonly areaRadius: number;
  readonly cooldownMs: number;
}

export const ATTACK_WATCH: AttackWatchOptions = { radius: 12, areaRadius: 16, cooldownMs: 20000 };

/**
 * Notices the player's units and buildings losing hit points while a hostile
 * side strikes nearby. Feed it every render snapshot; it remembers hit points
 * from the last one. One alert per area per cooldown, buildings first.
 */
export class AttackWatch {
  private hp = new Map<number, number>();
  private spare = new Map<number, number>();
  private recent: { x: number; z: number; at: number }[] = [];

  constructor(private readonly opts: AttackWatchOptions = ATTACK_WATCH) {}


  update(ents: Int32Array, count: number, player: number, hostile: (owner: number) => boolean, now: number): AttackAlert[] {
    const strikers: number[] = [];
    for (let i = 0; i < count; i++) {
      const o = i * ENT_STRIDE;
      if (ents[o + ENT_HANDLE] === 0) continue;
      const meta = ents[o + ENT_META]!;
      const owner = metaOwner(meta);
      if (owner !== player && extraAttacking(ents[o + ENT_EXTRA]!) && hostile(owner)) strikers.push(ents[o + ENT_X]! / FX_ONE, ents[o + ENT_Y]! / FX_ONE);
    }
    const next = this.spare;
    next.clear();
    const hits: AttackAlert[] = [];
    const r2 = this.opts.radius * this.opts.radius;
    for (let i = 0; i < count; i++) {
      const o = i * ENT_STRIDE;
      const handle = ents[o + ENT_HANDLE]!;
      const meta = ents[o + ENT_META]!;
      if (handle === 0 || metaOwner(meta) !== player || metaInside(meta)) continue;
      const hp = extraHpMilli(ents[o + ENT_EXTRA]!);
      next.set(handle, hp);
      const before = this.hp.get(handle);
      if (before === undefined || hp >= before || strikers.length === 0) continue;
      const x = ents[o + ENT_X]! / FX_ONE;
      const z = ents[o + ENT_Y]! / FX_ONE;
      for (let k = 0; k < strikers.length; k += 2) {
        const dx = strikers[k]! - x;
        const dz = strikers[k + 1]! - z;
        if (dx * dx + dz * dz <= r2) {
          hits.push({ x, z, building: (metaFlags(meta) & META_FLAG_BUILDING) !== 0 });
          break;
        }
      }
    }
    this.spare = this.hp;
    this.hp = next;
    if (hits.length === 0) return [];
    hits.sort((a, b) => Number(b.building) - Number(a.building));
    this.recent = this.recent.filter((r) => now - r.at < this.opts.cooldownMs);
    const a2 = this.opts.areaRadius * this.opts.areaRadius;
    const out: AttackAlert[] = [];
    for (const h of hits) {
      if (this.recent.some((r) => (r.x - h.x) ** 2 + (r.z - h.z) ** 2 <= a2)) continue;
      this.recent.push({ x: h.x, z: h.z, at: now });
      out.push(h);
    }
    return out;
  }
}

/* ---------------------------------------------------------------- siege */

/** Unit kinds that are siege engines (decision 0072). */
const ENGINE = UNIT_KINDS.map((k) => k.unitClass === 'siege');

export interface SiegeWatchOptions {
  /** Hostile engines this close (tiles) to one of the player's buildings raise the alarm. */
  readonly radius: number;
  /** No new alarm this close (tiles) to an earlier one within the cooldown. */
  readonly areaRadius: number;
  readonly cooldownMs: number;
}

export const SIEGE_WATCH: SiegeWatchOptions = { radius: 16, areaRadius: 24, cooldownMs: 45000 };

/** Feed lines for siege alarms. */
export function siegeItems(places: readonly Place[]): FeedItem[] {
  return places.map((p) => ({ text: t('siege.alert'), tone: 'danger', place: p }));
}

/**
 * Notices hostile siege engines in sight near the player's buildings, before
 * they strike: engines outrange towers, so the alarm must come early. One
 * alarm per area per cooldown, at the engine nearest a building.
 */
export class SiegeWatch {
  private recent: { x: number; z: number; at: number }[] = [];

  constructor(private readonly opts: SiegeWatchOptions = SIEGE_WATCH) {}

  update(ents: Int32Array, count: number, player: number, hostile: (owner: number) => boolean, now: number): Place[] {
    const engines: number[] = [];
    const buildings: number[] = [];
    for (let i = 0; i < count; i++) {
      const o = i * ENT_STRIDE;
      if (ents[o + ENT_HANDLE] === 0) continue;
      const meta = ents[o + ENT_META]!;
      const owner = metaOwner(meta);
      const building = (metaFlags(meta) & META_FLAG_BUILDING) !== 0;
      if (building && owner === player) buildings.push(ents[o + ENT_X]! / FX_ONE, ents[o + ENT_Y]! / FX_ONE);
      else if (!building && owner !== player && ENGINE[metaKind(meta)] && hostile(owner)) engines.push(ents[o + ENT_X]! / FX_ONE, ents[o + ENT_Y]! / FX_ONE);
    }
    if (engines.length === 0 || buildings.length === 0) return [];
    this.recent = this.recent.filter((r) => now - r.at < this.opts.cooldownMs);
    const r2 = this.opts.radius * this.opts.radius;
    const a2 = this.opts.areaRadius * this.opts.areaRadius;
    const out: Place[] = [];
    for (let e = 0; e < engines.length; e += 2) {
      const x = engines[e]!;
      const z = engines[e + 1]!;
      let near = false;
      for (let b = 0; b < buildings.length && !near; b += 2) near = (buildings[b]! - x) ** 2 + (buildings[b + 1]! - z) ** 2 <= r2;
      if (!near || this.recent.some((r) => (r.x - x) ** 2 + (r.z - z) ** 2 <= a2)) continue;
      this.recent.push({ x, z, at: now });
      out.push({ x, z });
    }
    return out;
  }
}
