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

export function createColumns(capacity: number): Columns {
  const cols = {} as Record<ColumnName, Column>;
  for (const name of COLUMN_NAMES) cols[name] = new COLUMN_DEFS[name](capacity);
  return cols as Columns;
}

/** Zeroes every column of a slot, so freed slots never leak into hashes. */
export function clearSlot(cols: Columns, slot: number): void {
  for (const name of COLUMN_NAMES) cols[name][slot] = 0;
}
