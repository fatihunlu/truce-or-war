/**
 * Where a floating tooltip goes next to the element it explains: on the
 * preferred side when it fits, else on the side with more room, and always
 * inside the window. Pure, so it is tested without a DOM.
 */

export interface TipBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface TipPlace {
  readonly left: number;
  readonly top: number;
  /** True when the tooltip sits under the element. */
  readonly below: boolean;
  /** The pointer's x inside the tooltip, aimed at the element's centre. */
  readonly caret: number;
}

const GAP = 8;
const EDGE = 6;
const CARET_MARGIN = 12;

export function placeTip(anchor: TipBox, size: { width: number; height: number }, view: { width: number; height: number }, prefer: 'above' | 'below' = 'above'): TipPlace {
  const roomAbove = anchor.top - GAP - EDGE;
  const roomBelow = view.height - (anchor.top + anchor.height) - GAP - EDGE;
  const below = prefer === 'below' ? !(roomBelow < size.height && roomAbove > roomBelow) : roomAbove < size.height && roomBelow > roomAbove;
  const rawTop = below ? anchor.top + anchor.height + GAP : anchor.top - GAP - size.height;
  const top = Math.max(EDGE, Math.min(rawTop, view.height - EDGE - size.height));
  const centre = anchor.left + anchor.width / 2;
  const left = Math.max(EDGE, Math.min(centre - size.width / 2, view.width - EDGE - size.width));
  const caret = Math.max(CARET_MARGIN, Math.min(centre - left, size.width - CARET_MARGIN));
  return { left: Math.round(left), top: Math.round(top), below, caret: Math.round(caret) };
}

/** Seconds as m:ss, for "about 0:12" style waits. */
export function waitClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Seconds until `missing` more arrives at `perMinute`, or null when nothing comes in. */
export function secondsUntil(missing: number, perMinute: number): number | null {
  if (missing <= 0) return 0;
  if (perMinute <= 0) return null;
  return Math.ceil((missing * 60) / perMinute);
}
