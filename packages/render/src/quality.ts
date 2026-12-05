/**
 * Graphics quality (decision 0055). Cosmetic only: the simulation never sees it.
 *
 * - low: no shadows, no post-processing, pixel ratio 1. For software
 *   rendering and weak GPUs.
 * - medium: sun shadows, colour grading, MSAA.
 * - high: larger, softer shadow map, screen-space ambient occlusion, full
 *   pixel ratio, detailed scenery farther out.
 *
 * Tone mapping, haze and the baked ground shading are on at every level.
 * Water is simple on low (depth colour and one wave layer) and full above
 * it (sky reflection, sun glints, foam). Ground relief and the grass,
 * flowers and pebbles near the camera are on above low, and so are birds;
 * falling leaves only on high (chimney smoke is on at every level).
 */

export type QualityLevel = 'low' | 'medium' | 'high';

export interface QualityProfile {
  readonly level: QualityLevel;
  /** Sun shadow map edge in texels; 0 turns shadows off. */
  readonly shadowMapSize: number;
  /** Shadow edge blur in texels (percentage-closer filtering). */
  readonly shadowRadius: number;
  /** Screen-space ambient occlusion. */
  readonly ambientOcclusion: boolean;
  /** Render through the post-processing pipeline (grading, vignette, AO). */
  readonly post: boolean;
  /** MSAA samples for the scene pass when `post` is on. */
  readonly samples: number;
  /** Cap on the device pixel ratio. */
  readonly maxPixelRatio: number;
  /** Detailed scenery is drawn within this distance from the camera; farther chunks use simple trees. */
  readonly sceneryDistance: number;
  /** Water with sky reflection, sun glints and foam; otherwise depth colour and one wave layer. */
  readonly fullWater: boolean;
  /** Fine ground relief and grass, flowers and pebbles near the camera. */
  readonly groundDetail: boolean;
  /** Birds over woods and lakes. */
  readonly birds: boolean;
  /** Leaves falling from trees near the camera. */
  readonly leaves: boolean;
}

export const QUALITY: Readonly<Record<QualityLevel, QualityProfile>> = {
  low: { level: 'low', shadowMapSize: 0, shadowRadius: 0, ambientOcclusion: false, post: false, samples: 0, maxPixelRatio: 1, sceneryDistance: 120, fullWater: false, groundDetail: false, birds: false, leaves: false },
  medium: { level: 'medium', shadowMapSize: 2048, shadowRadius: 1.5, ambientOcclusion: false, post: true, samples: 4, maxPixelRatio: 1.5, sceneryDistance: 150, fullWater: true, groundDetail: true, birds: true, leaves: false },
  high: { level: 'high', shadowMapSize: 4096, shadowRadius: 2.5, ambientOcclusion: true, post: true, samples: 4, maxPixelRatio: 2, sceneryDistance: 190, fullWater: true, groundDetail: true, birds: true, leaves: true },
};

/** The starting level for "Auto": software rendering gets low, WebGL2 medium, WebGPU high. */
export function autoQuality(backend: 'webgpu' | 'webgl2', software: boolean): QualityLevel {
  if (software) return 'low';
  return backend === 'webgpu' ? 'high' : 'medium';
}

/** One level down, or null at the bottom. */
export function lowerQuality(level: QualityLevel): QualityLevel | null {
  return level === 'high' ? 'medium' : level === 'medium' ? 'low' : null;
}

/**
 * Watches frame times for "Auto": after a warm-up, an average frame (over
 * about the last 20 frames) slower than `slowFrame` for `hold` seconds in a row
 * asks for one level less. The odd hitch among fast frames does not count.
 * Restarts its warm-up after each step, so the new level is judged on its
 * own frames.
 */
export class FrameGovernor {
  private running = 0;
  private slowFor = 0;
  private average = 0;

  constructor(
    private readonly warmup = 4,
    private readonly slowFrame = 1 / 40,
    private readonly hold = 2,
  ) {}

  /** Feeds one frame's length in seconds; true when the level should drop. */
  sample(dt: number): boolean {
    this.running += dt;
    // Mean frame length over about the last 20 frames: what the frame rate feels like.
    this.average += (dt - this.average) * 0.05;
    if (this.running < this.warmup) return false;
    this.slowFor = this.average > this.slowFrame ? this.slowFor + dt : 0;
    if (this.slowFor < this.hold) return false;
    this.reset();
    return true;
  }

  reset(): void {
    this.running = 0;
    this.slowFor = 0;
    this.average = 0;
  }
}

/** Recognises software rasterisers from a GPU description (WebGL renderer string or WebGPU adapter info). */
export function isSoftwareRenderer(description: string): boolean {
  return /swiftshader|llvmpipe|softpipe|software|basic render driver|microsoft basic/i.test(description);
}
