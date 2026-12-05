/**
 * Emblems of the five research fields, our own, on the shared 48x48 grid.
 * They sit on a medallion in the field's colour (`.tow-tt-medal` inside a
 * `.tow-field-<field>`, which sets `--field` and `--field-deep`). CSS paints
 * `.tow-fi-a` (cream body), `.tow-fi-b` (deep shade), `.tow-fi-c` (bright
 * highlight), `.tow-fi-l` / `.tow-fi-ld` (light / deep strokes), and two
 * fixed colours: `.tow-fi-wax` (a red seal) and `.tow-fi-coin` (gold).
 */
import type { ReactNode } from 'react';
import type { ResearchField } from '@truce-or-war/content';

function Svg({ children, className }: { children: ReactNode; className?: string | undefined }) {
  return (
    <svg viewBox="0 0 48 48" className={className ?? 'tow-icon tow-field-icon'} aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

const FIELDS: Record<ResearchField, ReactNode> = {
  // A round shield over a crossed sword and spear.
  military: (
    <>
      <g transform="rotate(-45 24 24)">
        <path className="tow-fi-b" d="M22.4 10h3.2v36h-3.2z" />
        <path className="tow-fi-c" d="M24 0l6 11h-12z" />
      </g>
      <g transform="rotate(45 24 24)">
        <path className="tow-fi-c" d="M21.6 5L24 0.5 26.4 5V31h-4.8z" />
        <path className="tow-fi-b" d="M14.5 30h19v4h-19zM22.2 34h3.6v7h-3.6z" />
        <circle className="tow-fi-c" cx="24" cy="43" r="3" />
      </g>
      <circle className="tow-fi-a" cx="24" cy="25" r="9.5" />
      <circle className="tow-fi-ld" cx="24" cy="25" r="6.2" />
      <circle className="tow-fi-b" cx="24" cy="25" r="2.6" />
    </>
  ),
  // A charter between its rollers, closed with a wax seal.
  civic: (
    <>
      <path className="tow-fi-a" d="M12 10h24v26H12z" />
      <path className="tow-fi-b" d="M10 6h26a3.5 3.5 0 0 1 0 7H10a3.5 3.5 0 0 1 0-7z" />
      <path className="tow-fi-b" d="M12 33h26a3.5 3.5 0 0 1 0 7H12a3.5 3.5 0 0 1 0-7z" />
      <path className="tow-fi-b" d="M16 17h16v2.2H16zM16 22h16v2.2H16zM16 27h9v2.2h-9z" />
      <path className="tow-fi-wax" d="M29.5 39l-2 8 3.5-2 1.5 2.5 1-8.5zM35 39l1 8.5 1.5-2.5 3.5 2-2-8z" />
      <circle className="tow-fi-wax" cx="34" cy="35" r="6.5" />
      <circle className="tow-fi-l" cx="34" cy="35" r="3.4" />
    </>
  ),
  // A merchant's balance, a coin on one pan.
  commerce: (
    <>
      <path className="tow-fi-b" d="M22.8 10h2.4v29h-2.4zM15 40h18l2 4H13z" />
      <path className="tow-fi-a" d="M6 11.5h36v3H6z" />
      <circle className="tow-fi-c" cx="24" cy="9" r="3" />
      <path className="tow-fi-l" d="M9 14.5L4.5 27M9 14.5L13.5 27M39 14.5L34.5 27M39 14.5L43.5 27" />
      <path className="tow-fi-a" d="M3 27h12a6 6 0 0 1-12 0zM33 27h12a6 6 0 0 1-12 0z" />
      <circle className="tow-fi-coin" cx="9" cy="24" r="3" />
    </>
  ),
  // An armillary sphere on its stand, with a star above.
  science: (
    <>
      <path className="tow-fi-b" d="M22.5 39h3v4h-3zM15 43h18v3H15z" />
      <circle className="tow-fi-l tow-fi-thick" cx="23" cy="25" r="14" />
      <ellipse className="tow-fi-l" cx="23" cy="25" rx="14" ry="5.5" transform="rotate(-28 23 25)" />
      <ellipse className="tow-fi-l" cx="23" cy="25" rx="5.5" ry="14" transform="rotate(-28 23 25)" />
      <circle className="tow-fi-a" cx="23" cy="25" r="4.5" />
      <path className="tow-fi-c" d="M40 2l1.6 4.8L46.4 8.4l-4.8 1.6L40 14.8l-1.6-4.8L33.6 8.4l4.8-1.6z" />
    </>
  ),
  // A lyre: two horns, a crossbar, strings over a sound box.
  culture: (
    <>
      <path className="tow-fi-l tow-fi-thick" d="M15 7c-6 7-6 17 3 23M33 7c6 7 6 17-3 23M11 13h26" />
      <path className="tow-fi-b" d="M19.2 13h1.6v17h-1.6zM23.2 13h1.6v17h-1.6zM27.2 13h1.6v17h-1.6z" />
      <path className="tow-fi-a" d="M15 29h18l-2.5 12h-13z" />
      <circle className="tow-fi-b" cx="24" cy="35" r="2.4" />
      <circle className="tow-fi-c" cx="15" cy="6.5" r="3" />
      <circle className="tow-fi-c" cx="33" cy="6.5" r="3" />
    </>
  ),
};

/** A research field's emblem. */
export function FieldIcon({ field, className }: { field: ResearchField; className?: string | undefined }) {
  return <Svg className={className}>{FIELDS[field]}</Svg>;
}

const MARKS = {
  // A tick: researched, or a requirement met.
  check: <path className="tow-mark-l" d="M11 25l8 8 18-18" />,
  // A padlock: needs a later age.
  lock: (
    <>
      <path className="tow-mark-l" d="M16 22v-6a8 8 0 0 1 16 0v6" />
      <path className="tow-mark-a" d="M11 22h26v20H11z" />
      <path className="tow-mark-b" d="M22.5 29h3v7h-3z" />
    </>
  ),
  // An hourglass: research under way.
  hourglass: (
    <>
      <path className="tow-mark-a" d="M12 6h24v4H12zM12 38h24v4H12z" />
      <path className="tow-mark-l" d="M15 10c0 9 9 10 9 14s-9 5-9 14M33 10c0 9-9 10-9 14s9 5 9 14" />
      <path className="tow-mark-a" d="M18 36c2-4 4-5 6-5s4 1 6 5z" />
    </>
  ),
  // An open circle: a requirement not met yet.
  open: <circle className="tow-mark-l" cx="24" cy="24" r="11" />,
} as const;

export type TreeMarkId = keyof typeof MARKS;

/** Small state marks on tech cards and requirements. */
export function TreeMark({ id, className }: { id: TreeMarkId; className?: string | undefined }) {
  return <Svg className={className ?? 'tow-icon tow-tree-mark'}>{MARKS[id]}</Svg>;
}
