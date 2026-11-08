/**
 * Minimap drawn on a 2D canvas: tile colours, fog, unit dots and the camera
 * view outline. One canvas pixel per tile, scaled by CSS. Pointer input is
 * reported in tile coordinates through callbacks the app provides.
 */
import { MINE_SITE_COLOR, TEAM_COLORS, TILE_COLORS, TILE_MINE_SITE, TILE_TYPE_MASK } from '@truce-or-war/content';
import { ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, ENT_Y, FOG_EXPLORED, FOG_VISIBLE, FX_SHIFT, metaInside, metaOwner } from '@truce-or-war/protocol';

export interface MinimapHandlers {
  /** Primary button pressed or dragged: move the camera there. */
  look(x: number, z: number): void;
  /** Secondary button: order the selection there. */
  order(x: number, z: number): void;
}

const rgb = (hex: number): [number, number, number] => [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff];

export class Minimap {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly base: Uint8ClampedArray;
  private readonly image: ImageData;
  private handlers: MinimapHandlers | null = null;

  constructor(private readonly width: number, private readonly height: number, tiles: Uint8Array) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.canvas.className = 'tow-minimap-canvas';
    this.ctx = this.canvas.getContext('2d')!;
    this.image = this.ctx.createImageData(width, height);
    this.base = new Uint8ClampedArray(width * height * 3);
    for (let i = 0; i < width * height; i++) {
      const b = tiles[i]!;
      const [r, g, bl] = rgb((b & TILE_MINE_SITE) !== 0 ? MINE_SITE_COLOR : TILE_COLORS[b & TILE_TYPE_MASK]!);
      this.base[i * 3] = r;
      this.base[i * 3 + 1] = g;
      this.base[i * 3 + 2] = bl;
    }
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('pointerdown', (e) => this.pointer(e, true));
    this.canvas.addEventListener('pointermove', (e) => {
      if (e.buttons & 1) this.pointer(e, false);
    });
  }

  setHandlers(h: MinimapHandlers): void {
    this.handlers = h;
  }

  private pointer(e: PointerEvent, down: boolean): void {
    const r = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * this.width;
    const z = ((e.clientY - r.top) / r.height) * this.height;
    e.preventDefault();
    if (down && e.button === 2) this.handlers?.order(x, z);
    else if (e.buttons & 1) this.handlers?.look(x, z);
  }

  /** Redraws everything. `corners` outline the camera view in tile units. */
  draw(fog: Uint8Array | null, ents: Int32Array, count: number, corners: readonly { x: number; z: number }[]): void {
    const px = this.image.data;
    for (let i = 0; i < this.width * this.height; i++) {
      const f = fog ? fog[i]! : FOG_VISIBLE;
      const k = f === FOG_VISIBLE ? 1 : f === FOG_EXPLORED ? 0.5 : 0.06;
      px[i * 4] = this.base[i * 3]! * k;
      px[i * 4 + 1] = this.base[i * 3 + 1]! * k;
      px[i * 4 + 2] = this.base[i * 3 + 2]! * k;
      px[i * 4 + 3] = 255;
    }
    for (let s = 0; s < count; s++) {
      const o = s * ENT_STRIDE;
      if (ents[o + ENT_HANDLE] === 0 || metaInside(ents[o + ENT_META]!)) continue;
      const x = ents[o + ENT_X]! >> FX_SHIFT;
      const z = ents[o + ENT_Y]! >> FX_SHIFT;
      const [r, g, b] = rgb(TEAM_COLORS[metaOwner(ents[o + ENT_META]!) % TEAM_COLORS.length]!);
      for (let dz = 0; dz < 2; dz++) {
        for (let dx = 0; dx < 2; dx++) {
          const xx = x + dx;
          const zz = z + dz;
          if (xx >= this.width || zz >= this.height) continue;
          const p = (zz * this.width + xx) * 4;
          px[p] = r;
          px[p + 1] = g;
          px[p + 2] = b;
        }
      }
    }
    this.ctx.putImageData(this.image, 0, 0);
    if (corners.length === 4) {
      this.ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      this.ctx.lineWidth = 1;
      this.ctx.beginPath();
      corners.forEach((c, i) => (i === 0 ? this.ctx.moveTo(c.x, c.z) : this.ctx.lineTo(c.x, c.z)));
      this.ctx.closePath();
      this.ctx.stroke();
    }
  }
}
