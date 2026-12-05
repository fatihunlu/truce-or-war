/**
 * Emblems of diplomacy, our own, on the shared 48x48 grid and in the field
 * emblems' classes (`.tow-fi-*`): they sit on the same medallion
 * (`.tow-tt-medal`), coloured by a `.tow-dip-tone-<id>` that sets `--field`
 * and `--field-deep`.
 */
import type { ReactNode } from 'react';

export type DipEmblemId = 'war' | 'peace' | 'alliance' | 'breakAlliance' | 'trade' | 'cancelTrade' | 'neutral';

function sword(angle: number): ReactNode {
  return (
    <g transform={`rotate(${angle} 24 24)`}>
      <path className="tow-fi-a" d="M21.8 6L24 1.5 26.2 6V30h-4.4z" />
      <path className="tow-fi-b" d="M15 29.5h18v3.6H15zM22.3 33h3.4v7h-3.4z" />
      <circle className="tow-fi-c" cx="24" cy="42.5" r="2.8" />
    </g>
  );
}

const EMBLEMS: Record<DipEmblemId, ReactNode> = {
  // Two swords crossed.
  war: (
    <>
      {sword(-42)}
      {sword(42)}
    </>
  ),
  // An olive branch.
  peace: (
    <>
      <path className="tow-fi-l tow-fi-thick" d="M11 41C17 31 25 21 38 8" />
      {[
        [17, 31, -70, 1],
        [22, 25, 20, -1],
        [26, 20, -64, 1],
        [30, 15, 26, -1],
        [34, 11, -60, 1],
      ].map(([x, y, r, side], i) => (
        <ellipse key={i} className="tow-fi-a" cx={x! + side! * 4} cy={y! - 2} rx="6.4" ry="2.6" transform={`rotate(${r} ${x! + side! * 4} ${y! - 2})`} />
      ))}
      <circle className="tow-fi-b" cx="19" cy="36" r="2.6" />
      <circle className="tow-fi-b" cx="29" cy="25" r="2.3" />
    </>
  ),
  // Two rings linked, a star over them.
  alliance: (
    <>
      <circle className="tow-fi-l tow-fi-thick" cx="18" cy="28" r="9.5" />
      <circle className="tow-fi-l tow-fi-thick" cx="30" cy="28" r="9.5" />
      <path className="tow-fi-c" d="M24 3l2 5.2 5.4.3-4.2 3.4 1.4 5.3L24 14.2l-4.6 3 1.4-5.3-4.2-3.4 5.4-.3z" />
    </>
  ),
  // The rings pulled apart, a crack between them.
  breakAlliance: (
    <>
      <path className="tow-fi-l tow-fi-thick" d="M18 18.5a9.5 9.5 0 1 0 0 19M30 18.5a9.5 9.5 0 1 1 0 19" />
      <path className="tow-fi-c" d="M25.5 7l-4.5 9 4 2-4 8 4 2-3.5 9 7-11-4-2 4-8-4-2 2-7z" />
    </>
  ),
  // Two coins changing hands.
  trade: (
    <>
      <path className="tow-fi-l" d="M8 17c3-6 9-9 16-9M40 31c-3 6-9 9-16 9" />
      <path className="tow-fi-c" d="M24 4l4 4-4 4zM24 36l-4 4 4 4z" />
      <circle className="tow-fi-coin" cx="17" cy="27" r="8" />
      <circle className="tow-fi-ld" cx="17" cy="27" r="5" />
      <circle className="tow-fi-coin" cx="31" cy="21" r="8" />
      <circle className="tow-fi-ld" cx="31" cy="21" r="5" />
    </>
  ),
  // A coin struck through.
  cancelTrade: (
    <>
      <circle className="tow-fi-coin" cx="24" cy="24" r="12" />
      <circle className="tow-fi-ld" cx="24" cy="24" r="8" />
      <path className="tow-fi-l tow-fi-thick" d="M10 38L38 10" />
    </>
  ),
  // A plain shield at rest.
  neutral: (
    <>
      <path className="tow-fi-a" d="M24 6l14 5v12c0 10-6 16-14 19-8-3-14-9-14-19V11z" />
      <path className="tow-fi-b" d="M15 21.5h18v4H15z" />
    </>
  ),
};

export function DipEmblem({ id, className }: { id: DipEmblemId; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className ?? 'tow-icon tow-field-icon'} aria-hidden="true" focusable="false">
      {EMBLEMS[id]}
    </svg>
  );
}
