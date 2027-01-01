/**
 * Mouse and keyboard input on the game canvas: selection, box select,
 * double-click select-same-kind, right-click move and control groups.
 * Sends commands to the Worker; never touches simulation state directly.
 *
 * Controls
 *   left click / drag        select (Shift: toggle / add)
 *   double click             select all own units of that kind on screen
 *   left click building      select a building (shows its panel)
 *   left click another unit  the window about its side: nation, standing, diplomacy (decision 0071)
 *   right click              move selection; on an own building: citizens build, repair or work there;
 *                            on an enemy at war: attack it. With only a training building selected:
 *                            set its rally flag (on an own building: work there; on itself: remove it)
 *   Shift + right click      add a waypoint (after the current orders)
 *   Ctrl + right click       attack-move (Ctrl + Shift: queued)
 *   attack-move, patrol      button or key, then left click the ground: there
 *   middle drag              move the camera
 *   every other key          the table in packages/ui/src/keys.ts (decision 0090)
 *   Ctrl+0..9 or Alt+0..9    assign control group (Chrome reserves Ctrl+1..8 for tabs)
 *   0..9                     recall group; press twice quickly to centre the camera
 *   Escape                   clear selection (or cancel placement)
 *   placement mode           left click builds (Shift: keep placing), right click cancels
 */
import { BUILDING_KINDS, MISSIONARY_KIND, UNIT_KINDS } from '@truce-or-war/content';
import { ENT_HANDLE, ENT_STRIDE, ENT_X, ENT_Y, FX_ONE, type Command } from '@truce-or-war/protocol';
import type { GameView } from '@truce-or-war/render';
import { gameStore } from '@truce-or-war/ui';
import { isHostile } from './hostile.js';
import { sceneCursor } from './scene-cursor.js';
import {
  ControlGroups, UnitGrid, applyPick, armyOf, attackTarget, centroid, citizenTarget, countByKind, foreignUnitAt, forEachOwnUnit, isLandAt, ownTransportAt, ownerOf, pickBuilding, pickOther, prune, seaSelection, selectedOfKind, standingOf, unitsInRect, winOverSplit,
  type SnapshotView,
} from './selection.js';

const DRAG_THRESHOLD_PX = 5;
const PICK_RADIUS_TILES = 0.9;
const DOUBLE_TAP_MS = 350;

export interface InputDeps {
  readonly canvas: HTMLCanvasElement;
  readonly view: GameView;
  readonly owner: number;
  readonly map: { readonly width: number; readonly height: number };
  /** Tile bytes of the map (land or water under a right click, decision 0069). */
  readonly tiles: Uint8Array;
  readonly capacity: number;
  /** Current render snapshot. */
  snapshot(): SnapshotView;
  send(command: Command): void;
  /** Ask the Worker to describe a building in the digest (0 = none). */
  inspect(handle: number): void;
  /** Ask the Worker whether a building can be placed; answered via onPlacementResult(). */
  queryPlacement(id: number, building: number, tileX: number, tileY: number): void;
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
  private readonly unwatchModes: () => void;
  /** Placement mode: building kind being placed (-1 = off), current origin and the latest answer. */
  private placing = -1;
  private placeChoice: number | undefined;
  private placeX = -1;
  private placeY = -1;
  private placeQuery = 0;
  private placeCode = '';
  private readonly idleCursor = { citizen: 0, soldier: 0 };
  /** Last cursor position over the canvas (null when outside), for the hover highlight. */
  private cursor: { x: number; y: number } | null = null;
  private hoverKey = '';
  /** What a right click under the cursor would do (null = nothing special), for the cursor. */
  private hoverAction: string | null = null;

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
    c.addEventListener('mouseleave', () => {
      this.cursor = null;
      this.updateHover();
    }, { signal });
    // Placing and attack-move also start and end from buttons and keys, with the mouse still.
    this.unwatchModes = gameStore.subscribe((s, before) => {
      if (s.placing !== before.placing || s.orderMode !== before.orderMode) this.updateCursor();
    });
  }

  dispose(): void {
    this.abort.abort();
    this.unwatchModes();
  }

  /** `choice`: which of its nation's Great Works is being placed (decision 0092). */
  startPlacing(building: number, choice?: number): void {
    this.placing = building;
    this.placeChoice = choice;
    this.placeX = -1;
    this.placeY = -1;
    this.placeCode = '';
    gameStore.setState({ placing: { building, code: 'place.outOfBounds', ...this.choiceOf() } });
  }

  private choiceOf(): { choice?: number } {
    return this.placeChoice === undefined ? {} : { choice: this.placeChoice };
  }

  stopPlacing(): void {
    if (this.placing < 0) return;
    this.placing = -1;
    this.d.view.setGhost(-1, 0, 0, false);
    gameStore.setState({ placing: null });
  }

  /** The Worker answered a placement query; stale answers are ignored. */
  onPlacementResult(id: number, code: string): void {
    if (this.placing < 0 || id !== this.placeQuery) return;
    this.placeCode = code;
    this.d.view.setGhost(this.placing, this.placeX, this.placeY, code === 'ok', this.placeChoice);
    gameStore.setState({ placing: { building: this.placing, code, ...this.choiceOf() } });
  }

  private updatePlacement(clientX: number, clientY: number): void {
    const p = this.d.view.pickGround(clientX, clientY);
    if (!p) return;
    const size = BUILDING_KINDS[this.placing]!.size;
    const x = Math.floor(p.x - size / 2 + 0.5);
    const y = Math.floor(p.z - size / 2 + 0.5);
    if (x === this.placeX && y === this.placeY) return;
    this.placeX = x;
    this.placeY = y;
    this.d.view.setGhost(this.placing, x, y, this.placeCode === 'ok', this.placeChoice);
    this.d.queryPlacement(++this.placeQuery, this.placing, x, y);
  }

  /** Idle-citizen button: the next idle citizen (centring the camera), or all of them. Idle soldiers take turns of their own. */
  selectIdle(idle: readonly number[], all: boolean, who: 'citizen' | 'soldier' = 'citizen'): void {
    if (idle.length === 0) return;
    if (all) {
      this.setSelection(new Set(idle));
      return;
    }
    const h = idle[this.idleCursor[who]++ % idle.length]!;
    this.setSelection(new Set([h]));
    const c = centroid(this.d.snapshot(), this.d.owner, new Set([h]));
    if (c) this.d.view.focusOn(c.x, c.z);
  }

  /** Selects the army on screen, or all of it: soldiers, warships, and the clergy and missionaries with them. */
  selectArmy(all: boolean): void {
    const r = this.d.canvas.getBoundingClientRect();
    const army = armyOf(this.d.snapshot(), this.d.owner, all ? null : { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }, this.d.view.toScreen);
    if (army.length > 0) this.setSelection(new Set(army));
  }

  /** Orders the selection to a ground point in tile units (attack-move and queueing optional). */
  orderMove(x: number, z: number, attackMove = false, queue = false): void {
    if (this.selection.size === 0) return;
    const fx = (v: number, max: number): number => Math.min(max * FX_ONE - 1, Math.max(0, Math.floor(v * FX_ONE)));
    const formation = gameStore.getState().formation;
    const cmd = {
      kind: attackMove ? ('attackMove' as const) : ('move' as const),
      units: [...this.selection],
      x: fx(x, this.d.map.width),
      y: fx(z, this.d.map.height),
      ...(queue ? { queue: true } : {}),
      ...(formation !== 0 ? { formation } : {}),
    };
    this.d.send(cmd);
  }

  /** Chooses the formation for group moves (decision 0063) and re-forms the selected soldiers in it. */
  setFormation(formation: number): void {
    gameStore.setState({ formation });
    if (this.selection.size > 1) this.d.send({ kind: 'formation', units: [...this.selection], formation });
  }

  /**
   * With a training building selected: right-click sets its rally flag. On
   * an own building the flag points at it (citizens work there); on the
   * selected building itself it removes the flag.
   */
  private setRally(x: number, z: number): void {
    const b = this.selectedBuilding;
    const info = gameStore.getState().economy?.inspected;
    if (b === 0 || !info || info.handle !== b || !info.rallyable) return;
    const target = pickBuilding(this.d.snapshot(), this.d.owner, x, z);
    if (target === b) {
      this.d.send({ kind: 'setRally', units: [], building: b, x: 0, y: 0, target: 0 });
      return;
    }
    const fx = (v: number, max: number): number => Math.min(max * FX_ONE - 1, Math.max(1, Math.floor(v * FX_ONE)));
    this.d.send({ kind: 'setRally', units: [], building: b, x: fx(x, this.d.map.width), y: fx(z, this.d.map.height), target });
  }

  /** Button or key: the next left click on the ground orders an attack-move, or a patrol there and back. */
  toggleOrderMode(mode: 'attackMove' | 'patrol'): void {
    const on = gameStore.getState().orderMode !== mode && this.selection.size > 0 && !(mode === 'patrol' && !this.hasSoldiers());
    gameStore.setState({ orderMode: on ? mode : null });
  }

  /** Only soldiers, engines and warships hold and patrol (decision 0091). */
  private hasSoldiers(): boolean {
    return countByKind(this.d.snapshot(), this.d.owner, this.selection).some(([k]) => UNIT_KINDS[k]?.role === 'military');
  }

  /** Sends the selected soldiers back and forth between here and a ground point in tile units. */
  patrol(x: number, z: number): void {
    if (!this.hasSoldiers()) return;
    const fx = (v: number, max: number): number => Math.min(max * FX_ONE - 1, Math.max(0, Math.floor(v * FX_ONE)));
    const formation = gameStore.getState().formation;
    this.d.send({ kind: 'patrol', units: [...this.selection], x: fx(x, this.d.map.width), y: fx(z, this.d.map.height), ...(formation !== 0 ? { formation } : {}) });
  }

  hold(): void {
    if (this.selection.size > 0) this.d.send({ kind: 'hold', units: [...this.selection] });
  }

  stop(): void {
    if (this.selection.size > 0) this.d.send({ kind: 'stop', units: [...this.selection] });
  }

  /** Loaded transports in the selection put everyone ashore where they are (decision 0069). */
  unload(): void {
    const snap = this.d.snapshot();
    const sea = seaSelection(snap, this.d.owner, this.selection);
    for (const h of sea.loaded) {
      for (let i = 0; i < snap.count; i++) {
        const o = i * ENT_STRIDE;
        if (snap.ents[o + ENT_HANDLE] === h) this.d.send({ kind: 'unload', units: [h], x: snap.ents[o + ENT_X]!, y: snap.ents[o + ENT_Y]! });
      }
    }
  }

  explore(): void {
    if (this.selection.size > 0) this.d.send({ kind: 'explore', units: [...this.selection] });
  }

  /** The selected missionaries leave to gather intelligence on side `target` (decision 0084). */
  gatherIntel(target: number): void {
    const missionaries = selectedOfKind(this.d.snapshot(), this.d.owner, this.selection, MISSIONARY_KIND);
    if (missionaries.length > 0) this.d.send({ kind: 'gatherIntel', units: missionaries, target });
  }

  /** True when a side is at war with us, per the latest digest; rebels always are. */
  private atWarWith(p: number): boolean {
    const e = gameStore.getState().economy;
    return e !== null && p >= 0 && isHostile(e, p);
  }

  /** The window about another side opens on a click on it: on a nation's unit (decision 0071), on anything of a city-state's (decision 0093). */
  private openSide(owner: number, kind: number): boolean {
    const e = gameStore.getState().economy;
    if (!e || owner === this.d.owner || !(e.cityStates.some((s) => s.side === owner) || (kind >= 0 && e.sides.some((s) => s.player === owner)))) return false;
    gameStore.setState({ modal: 'side', sideView: { player: owner, kind } });
    return true;
  }

  /** Called on every new snapshot: drops dead units and refreshes the UI digest. */
  refresh(): void {
    const snap = this.d.snapshot();
    const present = new Set<number>();
    forEachOwnUnit(snap, this.d.owner, (h) => present.add(h));
    this.selection = prune(this.selection, present);
    this.groups.pruneAll(present);
    const byKind = countByKind(snap, this.d.owner, this.selection);
    const sea = seaSelection(snap, this.d.owner, this.selection);
    gameStore.setState({ selection: { count: this.selection.size, byKind, aboard: sea.aboard, hold: sea.hold, standing: standingOf(snap, this.d.owner, this.selection) } });
    // The building under a still cursor can change: the camera pans, workers come and go.
    this.updateHover();
  }

  /**
   * What a right click under the cursor would do, shown before the click:
   * over an own building, the work the selected citizens would take (build,
   * repair or gather; red when every place is taken); over an enemy of a side
   * at war, with soldiers selected, an attack (crossed swords and the
   * target's name).
   */
  private updateHover(): void {
    const at = this.cursor;
    const p = at && this.placing < 0 && !this.dragging ? this.d.view.pickGround(at.x, at.y) : null;
    const snap = this.d.snapshot();
    const target = p ? citizenTarget(snap, this.d.owner, this.selection, p.x, p.z, gameStore.getState().economy?.workPlaces ?? []) : null;
    const enemy = p && !target && this.selection.size > 0 ? attackTarget(snap, this.d.owner, this.selection, p.x, p.z, PICK_RADIUS_TILES, (side) => this.atWarWith(side)) : null;
    const key = target ? `${target.handle}:${target.action}:${target.workers}/${target.slots}` : enemy ? `attack:${enemy.handle}` : '';
    const current = gameStore.getState().hover;
    if ((target || enemy) && at && (current?.x !== at.x || current.y !== at.y || key !== this.hoverKey)) {
      gameStore.setState({
        hover: target
          ? { x: at.x, y: at.y, kind: target.kind, action: target.action, workers: target.workers, slots: target.slots }
          : { x: at.x, y: at.y, kind: enemy!.kind, action: 'attack', owner: enemy!.owner, unit: !enemy!.building, workers: 0, slots: 0 },
      });
    }
    if (key === this.hoverKey) return;
    this.hoverKey = key;
    if (!target && !enemy) gameStore.setState({ hover: null });
    if (enemy?.building) this.d.view.setHover(enemy.handle, 'blocked');
    else this.d.view.setHover(target?.handle ?? 0, target?.action === 'work' ? 'work' : target?.action === 'full' ? 'blocked' : 'help');
    this.hoverAction = target?.action ?? (enemy ? 'attack' : null);
    this.updateCursor();
  }

  private updateCursor(): void {
    const { placing, orderMode } = gameStore.getState();
    this.d.canvas.dataset['cursor'] = sceneCursor({ placing: placing !== null, ordering: orderMode !== null, action: this.hoverAction });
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
    // The middle button drags the camera (packages/render/src/camera.ts).
    if (e.button === 1) return;
    if (this.placing >= 0) {
      if (e.button === 2) {
        this.stopPlacing();
        return;
      }
      if (e.button !== 0) return;
      this.updatePlacement(e.clientX, e.clientY);
      if (this.placeCode === 'ok') {
        this.d.send({ kind: 'build', building: this.placing, tileX: this.placeX, tileY: this.placeY, units: [...this.selection], ...this.choiceOf() });
        if (!e.shiftKey || BUILDING_KINDS[this.placing]!.onePerSide) this.stopPlacing();
        else {
          // The spot is now taken; ask again so the ghost turns red.
          this.placeCode = '';
          this.d.queryPlacement(++this.placeQuery, this.placing, this.placeX, this.placeY);
        }
      }
      return;
    }
    const { orderMode } = gameStore.getState();
    if (orderMode) {
      // Attack-move or patrol: left click orders, right click cancels.
      gameStore.setState({ orderMode: null });
      if (e.button !== 0) return;
      const p = this.d.view.pickGround(e.clientX, e.clientY);
      if (p && orderMode === 'patrol') this.patrol(p.x, p.z);
      else if (p) this.orderMove(p.x, p.z, true, e.shiftKey);
      return;
    }
    if (e.button === 0) {
      this.dragStart = { x: e.clientX, y: e.clientY };
      this.dragging = false;
    } else if (e.button === 2) {
      const p = this.d.view.pickGround(e.clientX, e.clientY);
      if (!p) return;
      if (this.selection.size === 0) {
        this.setRally(p.x, p.z);
        return;
      }
      const snap = this.d.snapshot();
      if (!e.ctrlKey) {
        const enemy = pickOther(snap, this.d.owner, p.x, p.z, PICK_RADIUS_TILES);
        if (enemy !== 0 && this.atWarWith(ownerOf(snap, enemy))) {
          // Missionaries win a soldier over; everyone else attacks it (decision 0084). The missionaries get the attack
          // first, so those who cannot win anyone over now (temple level, resting) go along with the army.
          const split = winOverSplit(snap, this.d.owner, this.selection, enemy);
          if (split.others.length > 0) this.d.send({ kind: 'attack', units: [...this.selection], target: enemy });
          if (split.missionaries.length > 0) this.d.send({ kind: 'winOver', units: split.missionaries, target: enemy });
          return;
        }
        const target = pickBuilding(snap, this.d.owner, p.x, p.z);
        if (target !== 0) {
          this.d.send({ kind: 'work', units: [...this.selection], target });
          return;
        }
        // The sea (decision 0069): land units board an own transport; loaded transports sent to land put their army ashore.
        const sea = seaSelection(snap, this.d.owner, this.selection);
        const ship = sea.land.length > 0 ? ownTransportAt(snap, this.d.owner, p.x, p.z, PICK_RADIUS_TILES * 1.6) : 0;
        if (ship !== 0) {
          this.d.send({ kind: 'board', units: sea.land, target: ship });
          return;
        }
        if (sea.loaded.length > 0 && isLandAt(this.d.tiles, this.d.map.width, this.d.map.height, p.x, p.z)) {
          this.d.send({ kind: 'unload', units: sea.loaded, x: Math.floor(p.x * FX_ONE), y: Math.floor(p.z * FX_ONE) });
          const rest = [...this.selection].filter((h) => !sea.loaded.includes(h));
          if (rest.length > 0) this.d.send({ kind: 'move', units: rest, x: Math.floor(p.x * FX_ONE), y: Math.floor(p.z * FX_ONE) });
          return;
        }
      }
      this.orderMove(p.x, p.z, e.ctrlKey, e.shiftKey);
    }
  }

  private onMove(e: MouseEvent): void {
    this.cursor = e.target === this.d.canvas ? { x: e.clientX, y: e.clientY } : null;
    this.updateHover();
    if (this.placing >= 0) {
      this.updatePlacement(e.clientX, e.clientY);
      return;
    }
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
    // Another side's unit: the window about its side (decision 0071). The selection stays.
    const other = p ? foreignUnitAt(snap, this.d.owner, p.x, p.z, PICK_RADIUS_TILES) : null;
    if (other && this.openSide(other.owner, other.kind)) return;
    const b = p ? pickBuilding(snap, -1, p.x, p.z) : 0;
    this.setSelection(new Set());
    this.selectBuilding(b);
    if (b !== 0) this.openSide(ownerOf(snap, b), -1);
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
      if (gameStore.getState().orderMode) {
        gameStore.setState({ orderMode: null });
        return;
      }
      if (this.placing >= 0) {
        this.stopPlacing();
        return;
      }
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
