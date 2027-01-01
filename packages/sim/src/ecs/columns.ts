/**
 * Component data as typed-array columns indexed by entity slot.
 *
 * Adding a component means adding columns here and a mask bit below; hashing
 * and snapshots iterate this table, so they pick new columns up automatically.
 * The key order is the hash and snapshot order: append only.
 */
export const COLUMN_DEFS = {
  mask: Uint32Array,
  kind: Uint16Array,
  owner: Uint8Array,
  /** Position, Q16.16 tiles. */
  posX: Int32Array,
  posY: Int32Array,
  /** Final movement destination, Q16.16 tiles. Valid while C_MOVING is set. */
  moveX: Int32Array,
  moveY: Int32Array,
  /** Movement speed, Q16.16 tiles per tick. */
  speed: Int32Array,
  /** Navigation mode (NAV_* in nav/orders.ts). */
  navMode: Uint8Array,
  /** Index of the current waypoint in NAV_PATH mode. */
  pathCursor: Uint16Array,
  /** Flow field id in NAV_FLOW mode. */
  flowId: Int32Array,
  /** Hit points (buildings now; units from M3). */
  hp: Int32Array,
  /** Building: construction progress in builder-ticks (complete at the kind's buildTicks). */
  progress: Int32Array,
  /** Building: footprint origin tile. */
  tileX: Int16Array,
  tileY: Int16Array,
  /** Building: handle of the city it belongs to (a city centre stores its own handle). */
  city: Int32Array,
  /** Citizen task (TASK_* in systems/tasks.ts) and its target building handle. */
  task: Uint8Array,
  taskTarget: Int32Array,
  /** Ticks a citizen has been without orders or work (smart citizens). */
  idleTicks: Uint16Array,
  /** Building production queue: unit kind + 1 per entry, 0 = empty; q0 is in progress. */
  q0: Uint8Array,
  q1: Uint8Array,
  q2: Uint8Array,
  q3: Uint8Array,
  q4: Uint8Array,
  /** Ticks of training done on q0. */
  qProgress: Int32Array,
  /** Citizen: claimed work tile next to its task building, as tile index + 1 (0 = none). */
  workSpot: Int32Array,
  /** Unit order (ORDER_* in systems/combat.ts). */
  order: Uint8Array,
  /** Handle of the unit or building being attacked (units and shooting buildings). */
  target: Int32Array,
  /** Ticks until the next hit. */
  cooldown: Uint16Array,
  /** Order destination (move and attack-move), Q16.16 tiles. */
  destX: Int32Array,
  destY: Int32Array,
  /** Ticks until a chasing unit re-plans its path. */
  repath: Uint8Array,
  /** Queued waypoints: count, attack-move bits (bit i = waypoint i), then positions. */
  wpCount: Uint8Array,
  wpMode: Uint8Array,
  wp0x: Int32Array,
  wp0y: Int32Array,
  wp1x: Int32Array,
  wp1y: Int32Array,
  wp2x: Int32Array,
  wp2y: Int32Array,
  wp3x: Int32Array,
  wp3y: Int32Array,
  /** City centre: the side that founded it (capital victory). */
  origOwner: Uint8Array,
  /** City centre: ticks of assimilation left after a capture (0 = none). */
  assimilate: Uint16Array,
  /** City centre: ticks a capturer has held this capital (capital victory). Great Work: ticks it has stood finished. */
  holdTicks: Uint16Array,
  /** Moving unit: ticks without getting closer to its destination, and the closest distance so far (Q16.16). */
  stuck: Uint8Array,
  bestDist: Int32Array,
  /** City centre: stability, 0-100. */
  stability: Uint8Array,
  /** City centre: ticks of conquest pressure left after a capture. */
  conquest: Uint16Array,
  /** City centre: ticks this revolt has lasted (0 = not in revolt). */
  revolt: Uint16Array,
  /** City centre: ticks its current event (revolt or attack) stays active. */
  cityEvent: Uint16Array,
  /** A building with upgrade paths (decision 0051): its path + 1 (0 = none yet), levels done, ticks left on the one in progress. */
  upPath: Uint8Array,
  upTier: Uint8Array,
  upTimer: Uint16Array,
  /** Police Station: upgrades finished (0-2), ticks left on the one in progress. */
  policeLevel: Uint8Array,
  policeTimer: Uint16Array,
  /** Police Station: officers on duty at the last check, officers dead and not yet back, and ticks until the next returns. */
  policeOut: Uint8Array,
  policeLost: Uint8Array,
  policeReturn: Uint16Array,
  /** Training building: rally point, Q16.16 tiles (both 0 = none), and an own building there (0 = ground). */
  rallyX: Int32Array,
  rallyY: Int32Array,
  rallyTarget: Int32Array,
  /** Unit: the way its formation faces, as a 4096-unit angle + 1 (0 = none; decision 0063). */
  face: Uint16Array,
  /** Unit aboard a transport (decision 0069): the transport's handle (0 = not aboard). */
  carrier: Int32Array,
  /**
   * Siege engine that sets up (decision 0072): 0 = packed; 1..deployTicks =
   * setting up, set up at deployTicks; DEPLOY_PACKING + n = packing up, n ticks left.
   * It does not move while this is not 0.
   */
  deploy: Uint16Array,
  /**
   * City centre (decision 0073): levels of its city works, four bits each
   * (works 0-7, then 8-15), and the work in progress + 1 (0 = none) with the ticks left.
   */
  works0: Int32Array,
  works1: Int32Array,
  workNow: Uint8Array,
  workTimer: Uint16Array,
  /** City centre: the works waiting after it, paid for, in order: work + 1 in four bits each, eight a column. */
  workQ0: Int32Array,
  workQ1: Int32Array,
  /** Explorers' Guild (decision 0086): what its party went for + 1 (0 = nobody away), how far, and the ticks until it is home. */
  partyGoal: Uint8Array,
  partyTrip: Uint8Array,
  partyTimer: Uint16Array,
  /** Great Work (decision 0092): which of its nation's it is + 1 (0 = not one). How long it has stood is in `holdTicks`. */
  greatWork: Uint8Array,
} as const;

export type ColumnName = keyof typeof COLUMN_DEFS;
export type Columns = { [K in ColumnName]: InstanceType<(typeof COLUMN_DEFS)[K]> };
export type Column = Columns[ColumnName];

export const COLUMN_NAMES = Object.keys(COLUMN_DEFS) as ColumnName[];

/** Component mask bits. */
export const C_POSITION = 1 << 0;
export const C_OWNED = 1 << 1;
export const C_MOVER = 1 << 2;
export const C_MOVING = 1 << 3;
/** A player-commandable unit. */
export const C_UNIT = 1 << 4;
/** A building; `kind` indexes BUILDING_KINDS instead of UNIT_KINDS. */
export const C_BUILDING = 1 << 5;
/** A building whose construction is finished. */
export const C_COMPLETE = 1 << 6;
/** A city centre that is its side's capital. */
export const C_CAPITAL = 1 << 7;
/**
 * A unit aboard a transport (decision 0069). While aboard it has no position,
 * unit or mover bit: it is not drawn, cannot be hit or ordered, and takes no
 * part in the world until it is put ashore. It still counts toward population.
 */
export const C_CARRIED = 1 << 8;

export function createColumns(capacity: number): Columns {
  const cols = {} as Record<ColumnName, Column>;
  for (const name of COLUMN_NAMES) cols[name] = new COLUMN_DEFS[name](capacity);
  return cols as Columns;
}

/** Zeroes every column of a slot, so freed slots never leak into hashes. */
export function clearSlot(cols: Columns, slot: number): void {
  for (const name of COLUMN_NAMES) cols[name][slot] = 0;
}
