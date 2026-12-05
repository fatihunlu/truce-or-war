/**
 * Unexplored land under clouds (terrain look plan, phase 6). Cosmetic only.
 *
 * - One flat layer of stylised cloud floats over the map at CLOUD_HEIGHT,
 *   above every mountain, tree and building. Each pixel of the layer looks up
 *   the fog of war where the camera's ray through it meets open ground, so
 *   the clouds sit over unexplored land as the camera sees it, not shifted by
 *   the height of the layer.
 * - The edge billows with the clouds' own density and thins out softly over
 *   the explored ground beside it, like mist.
 * - Soft greys close to the sky's own colour, a little lighter where they
 *   face the sun and darker in their hollows, so the cover reads as mist. They drift slowly on the view's animation
 *   clock, so they stop while the game is paused.
 * - Every terrain material paints unexplored ground with the same cloud
 *   colour, read from the same point on the layer (`veil`). Where something
 *   tall pokes out from under the layer's edge, it is painted as cloud, so
 *   nothing of unexplored land shows, not even a silhouette.
 * - The layer writes depth where it is drawn, so ambient occlusion sees a
 *   flat sheet there, not the woods under it.
 * - Over an unexplored edge the clouds spill past the map, over the land
 *   that still carries on the map's own shapes there (apron.ts). Farther out
 *   the deck breaks up into scattered clouds over the land beyond, and the
 *   tallest peaks there rise above it.
 */
import { Mesh, MeshBasicNodeMaterial, type Node, PlaneGeometry, type Texture } from 'three/webgpu';
import { cameraPosition, color, float, max, min, mix, positionWorld, smoothstep, texture, uniform, vec2 } from 'three/tsl';
import { noShadow, SUN_DIRECTION } from './lighting.js';

/** Height of the cloud layer: above the tallest mountain, tree or flag on the map. */
export const CLOUD_HEIGHT = 11;
/** Height of open ground, where the layer looks up the fog of war. */
const LOOKUP_HEIGHT = 0.3;
/** Past an unexplored map edge the deck stays whole for this many tiles (over the land that carries on the map's shapes), then thins out. */
export const SPILL = 16;
/** ...until, this far out, it has thinned to the cover of the land beyond. */
const THIN_OUT = 80;
/** Hollows, body, sunward and shaded sides (sRGB): soft greys near the sky's own colour, so the cover reads as mist, not bright cloud. */
const HOLLOW = 0x949fa7;
const BODY = 0x9ea8b0;
const LIGHT = 0xa8b1b7;
const SHADE = 0x929da6;
/** Cover of the scattered clouds over the land beyond the edge (0.5: about half the sky). */
const FAR_COVER = 0.44;

export interface CloudOptions {
  readonly width: number;
  readonly height: number;
  /** Fog of war per tile, blurred: red is "explored" (0..1). Read with uv = world xz / map size. */
  readonly fog: Texture;
  /** A tiling noise texture with four independent channels in [0, 1]. */
  readonly noise: Texture;
}

export interface CloudLayer {
  /** The layer itself, drawn after everything else. */
  readonly mesh: Mesh;
  /** The cloud colour seen through this pixel, for terrain materials to paint unexplored ground with. */
  readonly veil: Node<'vec3'>;
  /** Animation clock in seconds. */
  setTime(time: number): void;
}

/** Where the camera's ray through this pixel crosses height `h` (world units). */
function onRay(h: number): Node<'vec3'> {
  const dir = positionWorld.sub(cameraPosition);
  const t = float(h).sub(cameraPosition.y).div(min(dir.y, -1e-4));
  return cameraPosition.add(dir.mul(t));
}

/** Distance from a world point to the map rectangle; 0 inside. */
export function outsideNode(xz: Node<'vec2'>, size: Node<'vec2'>): Node<'float'> {
  return max(max(xz.negate(), xz.sub(size)), vec2(0, 0)).length();
}

export function createClouds(opts: CloudOptions): CloudLayer {
  const time = uniform(0);
  const size = vec2(opts.width, opts.height);
  const drift = vec2(time.mul(0.12), time.mul(0.05));
  /**
   * Cloud density at a point of the layer, about 0..1: billows about 40 tiles across, puffs of about 12 on them, a little
   * detail of about 4 (the noise channels have 8, 16 and 32 cells per repeat).
   */
  const density = (p: Node<'vec2'>): Node<'float'> =>
    texture(opts.noise, p.add(drift).div(320)).r.mul(0.6)
      .add(texture(opts.noise, p.add(drift.mul(1.5)).div(190)).g.mul(0.28))
      .add(texture(opts.noise, p.add(drift.mul(2.2)).div(120)).b.mul(0.12));
  const p = onRay(CLOUD_HEIGHT).xz;
  const dens = density(p);
  // Stylised light: the density a little way toward the sun; lower there means this side faces the sun.
  const sun = vec2(SUN_DIRECTION.x, SUN_DIRECTION.z).normalize().mul(3);
  const lit = dens.sub(density(p.add(sun)));
  // Soft, low-contrast greys: lighter puffs, darker hollows, a touch lighter on the sunward side.
  let veil: Node<'vec3'> = mix(color(HOLLOW), color(BODY), smoothstep(0.2, 0.7, dens));
  const facing = smoothstep(-0.05, 0.05, lit);
  veil = mix(veil, color(LIGHT), facing.sub(0.5).max(0).mul(0.8));
  veil = mix(veil, color(SHADE), float(0.5).sub(facing).max(0).mul(0.6));

  // The layer: opaque over unexplored ground (as the camera sees it), with a billowing edge that thins out like mist.
  const ground = onRay(LOOKUP_HEIGHT).xz;
  const explored = texture(opts.fog, ground.div(size)).r;
  const outside = outsideNode(ground, size);
  // Past an unexplored edge the deck runs on whole for a while, then thins out into the clouds over the land beyond.
  const deck = float(1).sub(explored).mul(float(1).sub(smoothstep(SPILL, THIN_OUT, outside).mul(1 - FAR_COVER)));
  const beyond = smoothstep(SPILL * 0.6, THIN_OUT, outside).mul(FAR_COVER);
  const hidden = max(deck, beyond);
  const v = hidden.add(dens.sub(0.5).mul(0.6));
  // A long, soft edge: the mist thins out over explored land instead of ending in a line.
  const alpha = smoothstep(0.28, 0.64, v);

  const mat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: true });
  mat.colorNode = veil;
  mat.opacityNode = alpha;
  // Nothing drawn (or depth written) where the sky is clear.
  mat.alphaTest = 0.01;

  // Out to where the haze has taken the land past the edge.
  const margin = 160;
  const geometry = new PlaneGeometry(opts.width + margin * 2, opts.height + margin * 2)
    .rotateX(-Math.PI / 2)
    .translate(opts.width / 2, CLOUD_HEIGHT, opts.height / 2);
  const mesh = noShadow(new Mesh(geometry, mat));
  mesh.name = 'clouds';
  mesh.renderOrder = 5;
  return {
    mesh,
    veil,
    setTime(t) {
      time.value = t;
    },
  };
}
