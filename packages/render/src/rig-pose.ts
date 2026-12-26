/** How the moving parts of an engine or a ship stand (decision 0085); machines.ts draws it. */
export interface RigPose {
  /** Angles in radians about the cross axis, positive forward from upright: a throwing arm or a barrel ... */
  arm: number;
  /** ... and on the arm, the counterweight and the sling, from the arm's own direction. */
  weight: number;
  sling: number;
  /** A ram's beam along the engine, a barrel on its carriage (tiles at scale 1). */
  slide: number;
  /** What comes and goes, 1 shown and 0 gone: a stone in the bowl or a net over the side; ... */
  stone: number;
  /** ... what lies about an engine on the ground, or how far a ship's white water spreads. */
  yard: number;
  /** How full the sails are, 1 as built. */
  fill: number;
  /** Oars: how far the blades reach forward and up, per tile of their length. */
  sweep: number;
  dip: number;
  /** The whole of it: nose down is positive; keeled to its left is positive; moved along its facing (tiles at scale 1). */
  pitch: number;
  roll: number;
  lunge: number;
}

const REST: Readonly<RigPose> = { arm: 0, weight: 0, sling: 0, slide: 0, stone: 0, yard: 0, fill: 1, sweep: 0, dip: 0, pitch: 0, roll: 0, lunge: 0 };
export const newRigPose = (): RigPose => ({ ...REST });
export const atRest = (out: RigPose): RigPose => Object.assign(out, REST);
