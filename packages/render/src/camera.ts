/**
 * Fixed-angle RTS camera: pan with keys, screen edges or a middle-button drag, zoom with the wheel.
 * Pitch and yaw never change.
 */
import { PerspectiveCamera } from 'three/webgpu';

const PITCH = (56 * Math.PI) / 180;
const MIN_DIST = 18;
const MAX_DIST = 230;
const EDGE_PX = 14;

export interface CameraState {
  readonly x: number;
  readonly z: number;
  readonly dist: number;
}

/** The keys that pan, as `KeyboardEvent.code`, or the character for punctuation (decision 0090). */
export interface CameraKeys {
  readonly up: readonly string[];
  readonly left: readonly string[];
  readonly down: readonly string[];
  readonly right: readonly string[];
}

const DEFAULT_KEYS: CameraKeys = { up: ['KeyW', 'ArrowUp'], left: ['KeyA', 'ArrowLeft'], down: ['KeyS', 'ArrowDown'], right: ['KeyD', 'ArrowRight'] };

export class CameraController {
  readonly camera = new PerspectiveCamera(40, 1, 0.5, 1200);
  private focusX: number;
  private focusZ: number;
  private dist: number;
  /** Whether the mouse at a screen edge moves the camera. */
  edgePan = true;
  panKeys: CameraKeys = DEFAULT_KEYS;
  /** Keys held down: the physical key, and the character it gave when pressed. */
  private readonly keys = new Map<string, string>();
  /** Where the middle button last held the ground, in client pixels; null while it is up. */
  private grab: { x: number; y: number } | null = null;
  private mouseX = -1;
  private mouseY = -1;
  private readonly abort = new AbortController();

  constructor(private readonly el: HTMLElement, private readonly mapW: number, private readonly mapH: number, overview: boolean) {
    this.dist = overview ? MAX_DIST : 90;
    this.focusX = mapW / 2;
    this.focusZ = mapH / 2;
    const signal = this.abort.signal;
    window.addEventListener('keydown', (e) => {
      // With Ctrl, Alt or Command a key is a command, such as Ctrl+A, and does not pan.
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      this.keys.set(e.code, e.key);
    }, { signal });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code), { signal });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.grab = null;
    }, { signal });
    el.addEventListener('mousedown', (e) => {
      if (e.button !== 1) return;
      // Also keeps the browser's own scrolling away.
      e.preventDefault();
      this.grab = { x: e.clientX, y: e.clientY };
    }, { signal });
    window.addEventListener('mousemove', (e) => {
      if (this.grab) this.drag(e.clientX, e.clientY);
    }, { signal });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 1) this.grab = null;
    }, { signal });
    el.addEventListener('mousemove', (e) => { this.mouseX = e.clientX; this.mouseY = e.clientY; }, { signal });
    el.addEventListener('mouseleave', () => { this.mouseX = -1; this.mouseY = -1; }, { signal });
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.dist = Math.min(MAX_DIST, Math.max(MIN_DIST, this.dist * Math.exp(e.deltaY * 0.0012)));
    }, { signal, passive: false });
    this.apply();
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  /** Advances panning by `dt` seconds. */
  update(dt: number): void {
    let dx = 0;
    let dz = 0;
    const chars = [...this.keys.values()];
    const held = (keys: readonly string[]): boolean => keys.some((k) => this.keys.has(k) || chars.includes(k));
    if (held(this.panKeys.left)) dx -= 1;
    if (held(this.panKeys.right)) dx += 1;
    if (held(this.panKeys.up)) dz -= 1;
    if (held(this.panKeys.down)) dz += 1;
    if (this.mouseX >= 0 && !this.grab) {
      const r = this.el.getBoundingClientRect();
      if (this.edgePan && this.mouseX - r.left < EDGE_PX) dx -= 1;
      if (this.edgePan && r.right - this.mouseX < EDGE_PX) dx += 1;
      if (this.edgePan && this.mouseY - r.top < EDGE_PX) dz -= 1;
      if (this.edgePan && r.bottom - this.mouseY < EDGE_PX) dz += 1;
    }
    if (dx !== 0 || dz !== 0) {
      const speed = this.dist * 1.1 * dt;
      this.focusX = Math.min(this.mapW, Math.max(0, this.focusX + Math.sign(dx) * speed));
      this.focusZ = Math.min(this.mapH, Math.max(0, this.focusZ + Math.sign(dz) * speed));
    }
    this.apply();
  }

  /** Moves the ground with the mouse: the point first grabbed stays under it, exactly so in the middle of the screen. */
  private drag(x: number, y: number): void {
    const grab = this.grab!;
    const perPixel = (2 * this.dist * Math.tan((this.camera.fov * Math.PI) / 360)) / Math.max(1, this.el.getBoundingClientRect().height);
    this.focusOn(this.focusX - (x - grab.x) * perPixel, this.focusZ - ((y - grab.y) * perPixel) / Math.sin(PITCH));
    this.grab = { x, y };
  }

  /** Centres the view on a world position in tile units. */
  focusOn(x: number, z: number): void {
    this.focusX = Math.min(this.mapW, Math.max(0, x));
    this.focusZ = Math.min(this.mapH, Math.max(0, z));
    this.apply();
  }

  /** Focus in tile units and distance, to put the view back after a reload. */
  state(): CameraState {
    return { x: this.focusX, z: this.focusZ, dist: this.dist };
  }

  setState(s: CameraState): void {
    this.dist = Math.min(MAX_DIST, Math.max(MIN_DIST, Number.isFinite(s.dist) ? s.dist : this.dist));
    this.focusOn(Number.isFinite(s.x) ? s.x : this.focusX, Number.isFinite(s.z) ? s.z : this.focusZ);
  }

  dispose(): void {
    this.abort.abort();
  }

  private apply(): void {
    this.camera.position.set(this.focusX, this.dist * Math.sin(PITCH), this.focusZ + this.dist * Math.cos(PITCH));
    this.camera.lookAt(this.focusX, 0, this.focusZ);
  }
}
