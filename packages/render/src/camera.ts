/**
 * Fixed-angle RTS camera: pan with keys or screen edges, zoom with the wheel.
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

export class CameraController {
  readonly camera = new PerspectiveCamera(40, 1, 0.5, 1200);
  private focusX: number;
  private focusZ: number;
  private dist: number;
  /** Whether the mouse at a screen edge moves the camera. */
  edgePan = true;
  private readonly keys = new Set<string>();
  private mouseX = -1;
  private mouseY = -1;
  private readonly abort = new AbortController();

  constructor(private readonly el: HTMLElement, private readonly mapW: number, private readonly mapH: number, overview: boolean) {
    this.dist = overview ? MAX_DIST : 90;
    this.focusX = mapW / 2;
    this.focusZ = mapH / 2;
    const signal = this.abort.signal;
    window.addEventListener('keydown', (e) => this.keys.add(e.code), { signal });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code), { signal });
    window.addEventListener('blur', () => this.keys.clear(), { signal });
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
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dz += 1;
    if (this.mouseX >= 0) {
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
