/**
 * Minimap drawn on a 2D canvas: tile colours, fog, unit dots and the camera
 * view outline. One canvas pixel per tile, scaled by CSS. Pointer input is
 * reported in tile coordinates through callbacks the app provides.
 */
import { BUILDING_KINDS, GREAT_WORK_KIND, MINE_SITE_COLOR, TEAM_COLORS, TILE_COLORS, TILE_MINE_SITE, TILE_TYPE_MASK } from '@truce-or-war/content';
import {
  ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, ENT_Y, FOG_EXPLORED, FOG_VISIBLE, FX_SHIFT, META_FLAG_BUILDING, META_FLAG_SHIFT, metaInside, metaKind, metaOwner,
} from '@truce-or-war/protocol';

/** Share of the owner's colour over land it holds, and on its border tiles. */
const LAND_TINT = 0.28;
const BORDER_TINT = 0.85;
/** Pixels per side of a city centre's mark, of a Great Work's (decision 0092), and of anything else. */
const CITY_MARK = 4;
const GREAT_MARK = 5;
const MARK = 2;

export interface MinimapHandlers {
  /** Primary button pressed or dragged: move the camera there. */
  look(x: number, z: number): void;
  /** Secondary button: order the selection there. */
  order(x: number, z: number): void;
}

/** The dark rim of a city's mark, and the gold one of a Great Work's. */
const CITY_RIM = [20, 18, 14] as const;
const GREAT_RIM = [246, 206, 96] as const;

const rgb = (hex: number): [number, number, number] => [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff];

export class Minimap {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly base: Uint8ClampedArray;
  private readonly image: ImageData;
  private handlers: MinimapHandlers | null = null;

  /** `sides` is a colour per side index (content sideColors). */
  constructor(readonly width: number, readonly height: number, tiles: Uint8Array, private readonly sides: readonly number[] = TEAM_COLORS) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.canvas.className = 'tow-minimap-canvas';
    this.ctx = this.canvas.getContext('2d')!;
    this.image = this.ctx.createImageData(width, height);
    this.base = new Uint8ClampedArray(width * height * 3);
    this.setTiles(tiles);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('pointerdown', (e) => this.pointer(e, true));
    this.canvas.addEventListener('pointermove', (e) => {
      if (e.buttons & 1) this.pointer(e, false);
    });
  }

  /** Recolours the land from tile bytes (a new city clears the forest around it; decision 0070). */
  setTiles(tiles: Uint8Array): void {
    for (let i = 0; i < this.width * this.height; i++) {
      const b = tiles[i]!;
      const [r, g, bl] = rgb((b & TILE_MINE_SITE) !== 0 ? MINE_SITE_COLOR : TILE_COLORS[b & TILE_TYPE_MASK]!);
      this.base[i * 3] = r;
      this.base[i * 3 + 1] = g;
      this.base[i * 3 + 2] = bl;
    }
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

  /**
   * Redraws everything. `territory` is the owner per tile as the player knows
   * it (255 = nobody), so borders seen once stay as they were last seen;
   * `ents` holds remembered buildings too. `corners` outline the camera view
   * in tile units.
   */
  draw(fog: Uint8Array | null, ents: Int32Array, count: number, corners: readonly { x: number; z: number }[], territory: Uint8Array | null = null): void {
    const px = this.image.data;
    const w = this.width;
    for (let i = 0; i < w * this.height; i++) {
      const f = fog ? fog[i]! : FOG_VISIBLE;
      const k = f === FOG_VISIBLE ? 1 : f === FOG_EXPLORED ? 0.5 : 0.06;
      let r = this.base[i * 3]!;
      let g = this.base[i * 3 + 1]!;
      let b = this.base[i * 3 + 2]!;
      const owner = territory ? territory[i]! : 255;
      if (owner < 254) {
        const x = i % w;
        const edge = (x > 0 && territory![i - 1] !== owner) || (x < w - 1 && territory![i + 1] !== owner) || (i >= w && territory![i - w] !== owner) || (i + w < territory!.length && territory![i + w] !== owner);
        const t = edge ? BORDER_TINT : LAND_TINT;
        const [tr, tg, tb] = rgb(this.sides[owner % this.sides.length]!);
        r += (tr - r) * t;
        g += (tg - g) * t;
        b += (tb - b) * t;
      }
      // Borders stay readable under fog: they are what the player remembers.
      const kk = owner < 254 ? Math.max(k, 0.62) : k;
      px[i * 4] = r * kk;
      px[i * 4 + 1] = g * kk;
      px[i * 4 + 2] = b * kk;
      px[i * 4 + 3] = 255;
    }
    for (let s = 0; s < count; s++) {
      const o = s * ENT_STRIDE;
      const meta = ents[o + ENT_META]!;
      if (ents[o + ENT_HANDLE] === 0 || metaInside(meta)) continue;
      const building = ((meta >>> META_FLAG_SHIFT) & META_FLAG_BUILDING) !== 0;
      const city = building && BUILDING_KINDS[metaKind(meta)]?.category === 'city';
      const great = building && metaKind(meta) === GREAT_WORK_KIND;
      const size = great ? GREAT_MARK : city ? CITY_MARK : MARK;
      const edge = great ? GREAT_RIM : CITY_RIM;
      const x = (ents[o + ENT_X]! >> FX_SHIFT) - (size >> 1) + 1;
      const z = (ents[o + ENT_Y]! >> FX_SHIFT) - (size >> 1) + 1;
      const [r, g, b] = rgb(this.sides[metaOwner(meta) % this.sides.length]!);
      // A city is a block of its owner's colour with a dark rim, so it can be found again; a Great Work a larger one rimmed in gold.
      for (let dz = -1; dz <= size; dz++) {
        for (let dx = -1; dx <= size; dx++) {
          const rim = dx < 0 || dz < 0 || dx === size || dz === size;
          if (rim && !city && !great) continue;
          const xx = x + dx;
          const zz = z + dz;
          if (xx < 0 || zz < 0 || xx >= this.width || zz >= this.height) continue;
          const p = (zz * this.width + xx) * 4;
          px[p] = rim ? edge[0] : r;
          px[p + 1] = rim ? edge[1] : g;
          px[p + 2] = rim ? edge[2] : b;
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
