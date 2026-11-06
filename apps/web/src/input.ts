/**
 * Mouse and keyboard input on the game canvas: selection, box select,
 * double-click select-same-kind, right-click move and control groups.
 * Sends commands to the Worker; never touches simulation state directly.
 *
 * Controls
 *   left click / drag        select (Shift: toggle / add)
 *   double click             select all own units of that kind on screen
 *   left click building      select a building (shows its panel)
 *   right click              move selection; on an own building: citizens build, repair or work there
 *   Ctrl+0..9 or Alt+0..9    assign control group (Chrome reserves Ctrl+1..8 for tabs)
 *   0..9                     recall group; press twice quickly to centre the camera
 *   Escape                   clear selection
 */
import { FX_ONE, type Command } from '@truce-or-war/protocol';
import type { GameView } from '@truce-or-war/render';
import { gameStore } from '@truce-or-war/ui';
import {
  ControlGroups, UnitGrid, applyPick, centroid, countByKind, forEachOwnUnit, pickBuilding, prune, unitsInRect, type SnapshotView,
} from './selection.js';

const DRAG_THRESHOLD_PX = 5;
const PICK_RADIUS_TILES = 0.9;
const DOUBLE_TAP_MS = 350;

export interface InputDeps {
  readonly canvas: HTMLCanvasElement;
  readonly view: GameView;
  readonly owner: number;
  readonly map: { readonly width: number; readonly height: number };
  readonly capacity: number;
  /** Current render snapshot. */
  snapshot(): SnapshotView;
  send(command: Command): void;
  /** Ask the Worker to describe a building in the digest (0 = none). */
  inspect(handle: number): void;
}

export class InputController {
  selection: Set<number> = new Set();
  /** Selected building handle (0 = none); exclusive with unit selection. */
  selectedBuilding = 0;
  private readonly groups = new ControlGroups();
  private readonly grid: UnitGrid;
  private dragStart: { x: number; y: number } | null = null;
  private dragging = false;
  private lastTap = { group: -1, at: 0 };
  private readonly abort = new AbortController();

  constructor(private readonly d: InputDeps) {
    this.grid = new UnitGrid(d.map.width, d.map.height, d.capacity);
    const signal = this.abort.signal;
    const c = d.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    c.addEventListener('mousedown', (e) => this.onDown(e), { signal });
    window.addEventListener('mousemove', (e) => this.onMove(e), { signal });
    window.addEventListener('mouseup', (e) => this.onUp(e), { signal });
    c.addEventListener('dblclick', (e) => this.onDoubleClick(e), { signal });
    window.addEventListener('keydown', (e) => this.onKey(e), { signal });
  }

  dispose(): void {
    this.abort.abort();
  }

  /** Orders the selection to a ground point in tile units. */
  orderMove(x: number, z: number): void {
    if (this.selection.size === 0) return;
    const fx = (v: number, max: number): number => Math.min(max * FX_ONE - 1, Math.max(0, Math.floor(v * FX_ONE)));
    this.d.send({ kind: 'move', units: [...this.selection], x: fx(x, this.d.map.width), y: fx(z, this.d.map.height) });
  }

  /** Called on every new snapshot: drops dead units and refreshes the UI digest. */
  refresh(): void {
    const snap = this.d.snapshot();
    const present = new Set<number>();
    forEachOwnUnit(snap, this.d.owner, (h) => present.add(h));
    this.selection = prune(this.selection, present);
    this.groups.pruneAll(present);
    const byKind = countByKind(snap, this.d.owner, this.selection);
    gameStore.setState({ selection: { count: this.selection.size, byKind } });
  }

  private setSelection(next: Set<number>): void {
    this.selection = next;
    if (next.size > 0) this.selectBuilding(0);
    this.refresh();
  }

  private selectBuilding(handle: number): void {
    if (this.selectedBuilding === handle) return;
    this.selectedBuilding = handle;
    this.d.inspect(handle);
  }

  private onDown(e: MouseEvent): void {
    if (e.button === 0) {
      this.dragStart = { x: e.clientX, y: e.clientY };
      this.dragging = false;
    } else if (e.button === 2) {
      const p = this.d.view.pickGround(e.clientX, e.clientY);
      if (!p || this.selection.size === 0) return;
      const target = pickBuilding(this.d.snapshot(), this.d.owner, p.x, p.z);
      if (target !== 0) this.d.send({ kind: 'work', units: [...this.selection], target });
      else this.orderMove(p.x, p.z);
    }
  }

  private onMove(e: MouseEvent): void {
    const s = this.dragStart;
    if (!s) return;
    if (!this.dragging && Math.hypot(e.clientX - s.x, e.clientY - s.y) >= DRAG_THRESHOLD_PX) this.dragging = true;
    if (this.dragging) gameStore.setState({ drag: { x0: s.x, y0: s.y, x1: e.clientX, y1: e.clientY } });
  }

  private onUp(e: MouseEvent): void {
    const s = this.dragStart;
    if (e.button !== 0 || !s) return;
    this.dragStart = null;
    const snap = this.d.snapshot();
    if (this.dragging) {
      this.dragging = false;
      gameStore.setState({ drag: null });
      const picked = unitsInRect(snap, this.d.owner, { x0: s.x, y0: s.y, x1: e.clientX, y1: e.clientY }, this.d.view.toScreen);
      this.setSelection(applyPick(this.selection, picked, e.shiftKey));
      return;
    }
    const p = this.d.view.pickGround(e.clientX, e.clientY);
    let h = 0;
    if (p) {
      this.grid.build(snap, this.d.owner);
      h = this.grid.nearest(p.x, p.z, PICK_RADIUS_TILES);
    }
    if (h !== 0) {
      this.setSelection(applyPick(this.selection, [h], e.shiftKey));
      return;
    }
    if (e.shiftKey) return;
    const b = p ? pickBuilding(snap, -1, p.x, p.z) : 0;
    this.setSelection(new Set());
    this.selectBuilding(b);
  }

  private onDoubleClick(e: MouseEvent): void {
    const p = this.d.view.pickGround(e.clientX, e.clientY);
    if (!p) return;
    const snap = this.d.snapshot();
    this.grid.build(snap, this.d.owner);
    const h = this.grid.nearest(p.x, p.z, PICK_RADIUS_TILES);
    if (h === 0) return;
    let kind = -1;
    forEachOwnUnit(snap, this.d.owner, (u, k) => {
      if (u === h) kind = k;
    });
    const r = this.d.canvas.getBoundingClientRect();
    const sameKind = unitsInRect(snap, this.d.owner, { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }, this.d.view.toScreen, kind);
    this.setSelection(applyPick(this.selection, sameKind, e.shiftKey));
  }

  private onKey(e: KeyboardEvent): void {
    if (e.code === 'Escape') {
      this.setSelection(new Set());
      this.selectBuilding(0);
      return;
    }
    const m = /^Digit(\d)$/.exec(e.code);
    if (!m) return;
    const group = Number(m[1]);
    if (e.ctrlKey || e.altKey) {
      e.preventDefault();
      this.groups.assign(group, this.selection);
      return;
    }
    const units = this.groups.get(group);
    if (units.size === 0) return;
    const now = performance.now();
    if (this.lastTap.group === group && now - this.lastTap.at < DOUBLE_TAP_MS) {
      const c = centroid(this.d.snapshot(), this.d.owner, units);
      if (c) this.d.view.focusOn(c.x, c.z);
    }
    this.lastTap = { group, at: now };
    this.setSelection(applyPick(this.selection, [...units], e.shiftKey));
  }
}
