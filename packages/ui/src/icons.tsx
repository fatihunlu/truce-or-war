/**
 * Our own flat icon set for the HUD: buildings and resources.
 * Two tones, driven by CSS: `.tow-ic-a` is the body, `.tow-ic-b` the shade, `.tow-ic-c` the accent.
 * All icons share a 48x48 grid; drawn by hand for this project.
 */

import type { ReactNode } from 'react';
function Svg({ children, className }: { children: ReactNode; className?: string | undefined }) {
  return (
    <svg viewBox="0 0 48 48" className={className ?? 'tow-icon'} aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

const BUILDINGS: Record<string, ReactNode> = {
  city_center: (
    <>
      <path className="tow-ic-b" d="M6 42V22h36v20z" />
      <path className="tow-ic-a" d="M6 22l4-5h28l4 5zM10 17V11h4v6zM34 17V11h4v6zM22 17V8h4v9z" />
      <path className="tow-ic-c" d="M24 8V3l6 2-6 2z" />
      <path className="tow-ic-b" d="M20 42V30h8v12z" />
      <path className="tow-ic-c" d="M12 28h4v5h-4zM32 28h4v5h-4z" />
    </>
  ),
  farm: (
    <>
      <path className="tow-ic-b" d="M4 40h40v4H4z" />
      <path className="tow-ic-a" d="M6 36c6-4 10 4 16 0s10 4 20 0v4H6zM6 29c6-4 10 4 16 0s10 4 20 0v4H6zM6 22c6-4 10 4 16 0s10 4 20 0v4H6z" />
      <path className="tow-ic-l" d="M24 21v-9" />
      <path className="tow-ic-c" d="M24 13c-4 0-6-3-6-6 4 0 6 3 6 6zM24 13c4 0 6-3 6-6-4 0-6 3-6 6zM24 17c-3 0-5-2-5-5 3 0 5 2 5 5zM24 17c3 0 5-2 5-5-3 0-5 2-5 5z" />
    </>
  ),
  woodcutter_camp: (
    <>
      <path className="tow-ic-b" d="M6 38h36v6H6z" />
      <ellipse className="tow-ic-a" cx="16" cy="38" rx="8" ry="4" />
      <path className="tow-ic-b" d="M8 38v-8h16v8z" />
      <ellipse className="tow-ic-a" cx="16" cy="30" rx="8" ry="4" />
      <ellipse className="tow-ic-c" cx="16" cy="30" rx="3.5" ry="1.8" />
      <path className="tow-ic-a" d="M36 10L22 24l3 3 14-14z" />
      <path className="tow-ic-c" d="M34 4l8 8-4 4-4-2-4-4z" />
    </>
  ),
  mine: (
    <>
      <path className="tow-ic-b" d="M4 44L16 22l8 6 6-10 14 26z" />
      <path className="tow-ic-a" d="M12 44l6-10 6 4 4-7 8 13z" />
      <circle className="tow-ic-c" cx="20" cy="38" r="1.8" />
      <circle className="tow-ic-c" cx="30" cy="40" r="1.6" />
      <circle className="tow-ic-c" cx="26" cy="33" r="1.4" />
      <path className="tow-ic-a" d="M40 6L26 20l-2-2L38 4z" />
      <path className="tow-ic-c" d="M30 4c6-2 12 2 14 8-4-2-8-2-12 0-2-4-2-6-2-8z" />
    </>
  ),
  university: (
    <>
      <path className="tow-ic-b" d="M4 40h40v4H4z" />
      <path className="tow-ic-a" d="M8 20h4v18H8zM16 20h4v18h-4zM28 20h4v18h-4zM36 20h4v18h-4z" />
      <path className="tow-ic-b" d="M6 16h36v4H6z" />
      <path className="tow-ic-a" d="M24 4L4 16h40z" />
      <circle className="tow-ic-c" cx="24" cy="12" r="2" />
      <path className="tow-ic-c" d="M22 24h4v14h-4z" />
    </>
  ),
  market: (
    <>
      <path className="tow-ic-b" d="M8 24h32v18H8z" />
      <path className="tow-ic-a" d="M4 14h40l-2 8c-3 3-7 3-10 0-3 3-7 3-10 0-3 3-7 3-10 0-3 3-5 3-8 0z" />
      <path className="tow-ic-c" d="M14 14h10l-1 8h-8zM34 14h10l-2 8h-8z" />
      <path className="tow-ic-a" d="M12 42V30h10v12z" />
      <circle className="tow-ic-c" cx="31" cy="32" r="3" />
      <circle className="tow-ic-c" cx="36" cy="35" r="2.4" />
    </>
  ),
  fort: (
    <>
      <path className="tow-ic-b" d="M4 44V14h8v30zM36 44V14h8v30z" />
      <path className="tow-ic-a" d="M4 14V8h3v3h2V8h3v6zM36 14V8h3v3h2V8h3v6zM12 44V22h24v22z" />
      <path className="tow-ic-b" d="M12 22v-5h4v3h4v-3h8v3h4v-3h4v5z" />
      <path className="tow-ic-b" d="M20 44V32h8v12z" />
      <path className="tow-ic-c" d="M23 26h2v3h-2z" />
    </>
  ),
  library: (
    <>
      <path className="tow-ic-b" d="M6 10c6-2 12-1 18 2 6-3 12-4 18-2v28c-6-2-12-1-18 2-6-3-12-4-18-2z" />
      <path className="tow-ic-a" d="M8 12c5-1 10 0 14 2v24c-4-2-9-3-14-2zM40 12c-5-1-10 0-14 2v24c4-2 9-3 14-2z" />
      <path className="tow-ic-l" d="M11 17h8M11 22h8M11 27h8M29 17h8M29 22h8M29 27h8" />
      <path className="tow-ic-b" d="M23 14h2v26h-2z" />
    </>
  ),
  barracks: (
    <>
      <path className="tow-ic-a" d="M8 6l16 20 16-20-2-2-14 18L10 4z" />
      <path className="tow-ic-c" d="M6 4l4 1 1 4zM42 4l-4 1-1 4z" />
      <path className="tow-ic-b" d="M12 16h24v14c0 8-6 12-12 16-6-4-12-8-12-16z" />
      <path className="tow-ic-a" d="M16 20h16v10c0 5-4 8-8 11-4-3-8-6-8-11z" />
      <path className="tow-ic-c" d="M22 24h4v10h-4zM19 27h10v4H19z" />
    </>
  ),
  stable: (
    <>
      <path className="tow-ic-b" d="M4 44h40v-4H4z" />
      <path className="tow-ic-a" d="M8 40V18l16-10 16 10v22h-8V26H16v14z" />
      <path className="tow-ic-b" d="M16 26h16v14h-4v-9h-8v9h-4z" />
      <path className="tow-ic-c" d="M24 8L6 20l-2-3L24 4l20 13-2 3z" />
      <path className="tow-ic-c" d="M22 12h4v6h-4z" />
    </>
  ),
  tower: (
    <>
      <path className="tow-ic-b" d="M14 44V12h20v32z" />
      <path className="tow-ic-a" d="M14 12V4h4v4h4V4h4v4h4V4h4v8z" />
      <path className="tow-ic-a" d="M17 44V16h14v28z" />
      <path className="tow-ic-b" d="M22 44V34h4v10zM22 20h4v6h-4z" />
      <path className="tow-ic-c" d="M10 44h28v2H10z" />
    </>
  ),
  culture_center: (
    <>
      <path className="tow-ic-a" d="M10 6c-2 10 0 22 8 30h12c8-8 10-20 8-30-4 2-8 3-14 3s-10-1-14-3z" />
      <path className="tow-ic-l" d="M14 14c2-1 4-1 6 0M28 14c2-1 4-1 6 0M18 26c2 4 10 4 12 0z" />
      <path className="tow-ic-c" d="M20 40v4h8v-4zM18 44h12v2H18z" />
      <circle className="tow-ic-b" cx="18" cy="19" r="2" />
      <circle className="tow-ic-b" cx="30" cy="19" r="2" />
    </>
  ),
  police_station: (
    <>
      <path className="tow-ic-b" d="M24 4L8 10v14c0 10 7 17 16 20 9-3 16-10 16-20V10z" />
      <path className="tow-ic-a" d="M24 8l-12 5v11c0 8 5 13 12 16 7-3 12-8 12-16V13z" />
      <path className="tow-ic-c" d="M24 14l2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8z" />
    </>
  ),
};

/** Icon for a building kind, by its content id. Unknown ids draw a plain block. */
export function BuildingIcon({ id, className }: { id: string; className?: string }) {
  return (
    <Svg className={className}>
      {BUILDINGS[id] ?? <path className="tow-ic-a" d="M8 40V16h32v24z" />}
    </Svg>
  );
}

const RESOURCES: Record<string, ReactNode> = {
  food: (
    <>
      <path className="tow-ic-a" d="M24 44c-10 0-16-8-16-18 0-6 4-10 8-10 3 0 5 1 8 3 3-2 5-3 8-3 4 0 8 4 8 10 0 10-6 18-16 18z" />
      <path className="tow-ic-c" d="M24 19c0-6 3-10 9-12-1 6-4 10-9 12z" />
    </>
  ),
  timber: (
    <>
      <path className="tow-ic-b" d="M10 16h26v18H10z" />
      <ellipse className="tow-ic-a" cx="36" cy="25" rx="6" ry="9" />
      <ellipse className="tow-ic-c" cx="36" cy="25" rx="2.5" ry="4" />
      <path className="tow-ic-a" d="M12 20h18v2H12zM12 28h18v2H12z" />
    </>
  ),
  metal: (
    <>
      <path className="tow-ic-b" d="M6 36l6-14h24l6 14z" />
      <path className="tow-ic-a" d="M12 22l4-8h16l4 8z" />
      <path className="tow-ic-c" d="M16 18h12v2H16z" />
    </>
  ),
  knowledge: (
    <>
      <path className="tow-ic-b" d="M10 8h24l6 6v26H10z" />
      <path className="tow-ic-a" d="M12 10h20v6h6v22H12z" />
      <path className="tow-ic-c" d="M16 20h16v2H16zM16 26h16v2H16zM16 32h10v2H16z" />
    </>
  ),
  wealth: (
    <>
      <circle className="tow-ic-b" cx="24" cy="24" r="18" />
      <circle className="tow-ic-a" cx="24" cy="24" r="13" />
      <path className="tow-ic-c" d="M20 16h8v4h-4v4h4v4h-4v4h-4z" />
    </>
  ),
  culture: (
    <>
      <path className="tow-ic-a" d="M12 8c-2 6-2 14 2 20h20c4-6 4-14 2-20-8 4-16 4-24 0z" />
      <path className="tow-ic-l" d="M18 16h4M26 16h4M19 22c2 2 8 2 10 0" />
      <path className="tow-ic-c" d="M22 30h4v8h-4zM18 38h12v2H18z" />
    </>
  ),
};

/** Small glyph for a resource, by its content id. */
export function ResourceIcon({ id, className }: { id: string; className?: string }) {
  return <Svg className={className ?? 'tow-icon tow-icon-sm'}>{RESOURCES[id] ?? <circle className="tow-ic-a" cx="24" cy="24" r="14" />}</Svg>;
}

const UNITS: Record<string, ReactNode> = {
  citizen: (
    <>
      <circle className="tow-ic-a" cx="24" cy="12" r="7" />
      <path className="tow-ic-b" d="M12 44V30c0-7 5-11 12-11s12 4 12 11v14z" />
      <path className="tow-ic-c" d="M34 6l4 2-10 24-3-1z" />
      <path className="tow-ic-a" d="M36 4l6 3-2 4-6-3z" />
    </>
  ),
  scout: (
    <>
      <circle className="tow-ic-a" cx="24" cy="11" r="6" />
      <path className="tow-ic-b" d="M14 44V30c0-6 4-10 10-10s10 4 10 10v14z" />
      <path className="tow-ic-c" d="M8 16l6-4 2 3-6 4z" />
      <circle className="tow-ic-l" cx="12" cy="24" r="5" />
      <path className="tow-ic-l" d="M16 28l6 6" />
    </>
  ),
  spearman: (
    <>
      <circle className="tow-ic-a" cx="22" cy="12" r="6" />
      <path className="tow-ic-b" d="M12 44V30c0-6 4-10 10-10s10 4 10 10v14z" />
      <path className="tow-ic-a" d="M36 44V12h2v32z" />
      <path className="tow-ic-c" d="M37 2l4 8h-8z" />
      <path className="tow-ic-c" d="M10 26h10v12c0 3-2 5-5 6-3-1-5-3-5-6z" />
    </>
  ),
  archer: (
    <>
      <circle className="tow-ic-a" cx="22" cy="12" r="6" />
      <path className="tow-ic-b" d="M12 44V30c0-6 4-10 10-10s10 4 10 10v14z" />
      <path className="tow-ic-l" d="M34 8c8 8 8 22 0 30" />
      <path className="tow-ic-a" d="M34 8v30h-1.5V8z" />
      <path className="tow-ic-c" d="M26 22h14M40 22l-4-3M40 22l-4 3" />
      <path className="tow-ic-l" d="M26 22h14M40 22l-4-3M40 22l-4 3" />
    </>
  ),
  swordsman: (
    <>
      <circle className="tow-ic-a" cx="22" cy="12" r="6" />
      <path className="tow-ic-b" d="M12 44V30c0-6 4-10 10-10s10 4 10 10v14z" />
      <path className="tow-ic-a" d="M35 4l4 4-12 24-4-4z" />
      <path className="tow-ic-c" d="M24 26l6 6-2 2-6-6zM23 34l4 4-4 4-4-4z" />
      <path className="tow-ic-c" d="M8 24h10v10c0 3-2 5-5 6-3-1-5-3-5-6z" />
    </>
  ),
  light_cavalry: (
    <>
      <path className="tow-ic-a" d="M8 40V26c0-6 4-10 10-10h12l8-8 4 4-6 8v20h-6V30h-4l-2 10h-6l1-10h-5v10z" />
      <path className="tow-ic-b" d="M30 16l8-8 4 4-6 8h-8z" />
      <circle className="tow-ic-c" cx="36" cy="12" r="1.5" />
      <path className="tow-ic-c" d="M14 16c-2-4-2-8 1-12 2 4 4 8 3 12z" />
      <path className="tow-ic-l" d="M6 44h36" />
    </>
  ),
  heavy_cavalry: (
    <>
      <path className="tow-ic-a" d="M6 40V26c0-6 4-10 10-10h14l8-8 4 4-6 8v20h-6V30h-4l-2 10h-6l1-10h-5v10z" />
      <path className="tow-ic-b" d="M32 16l8-8 4 4-6 8h-8zM16 20h16v6H16z" />
      <path className="tow-ic-c" d="M18 22h12v2H18zM12 16c-2-4-2-8 1-12 2 4 4 8 3 12z" />
      <path className="tow-ic-l" d="M4 44h40" />
    </>
  ),
  musketeer: (
    <>
      <circle className="tow-ic-a" cx="20" cy="12" r="6" />
      <path className="tow-ic-c" d="M12 8h16l-2-4H14z" />
      <path className="tow-ic-b" d="M10 44V30c0-6 4-10 10-10s10 4 10 10v14z" />
      <path className="tow-ic-a" d="M26 40L42 6l2 1-14 34z" />
      <path className="tow-ic-b" d="M24 44l4-8h4l-4 8z" />
    </>
  ),
  rebel: (
    <>
      <circle className="tow-ic-a" cx="24" cy="12" r="6" />
      <path className="tow-ic-b" d="M14 44V30c0-6 4-10 10-10s10 4 10 10v14z" />
      <path className="tow-ic-c" d="M34 44V10h2v34z" />
      <path className="tow-ic-c" d="M36 10h10l-3 5 3 5H36z" />
    </>
  ),
  officer: (
    <>
      <circle className="tow-ic-a" cx="24" cy="12" r="6" />
      <path className="tow-ic-c" d="M16 8h16l-2-4H18z" />
      <path className="tow-ic-b" d="M14 44V30c0-6 4-10 10-10s10 4 10 10v14z" />
      <path className="tow-ic-c" d="M24 24l1.5 3 3.5.5-2.5 2.4.6 3.4-3.1-1.6-3.1 1.6.6-3.4-2.5-2.4 3.5-.5z" />
    </>
  ),
};

/** Icon for a unit kind, by its content id. */
export function UnitIcon({ id, className }: { id: string; className?: string | undefined }) {
  return <Svg className={className}>{UNITS[id] ?? <circle className="tow-ic-a" cx="24" cy="24" r="14" />}</Svg>;
}

/** Line glyphs for HUD actions, drawn in the button's text colour (currentColor). */
const ACTIONS: Record<string, ReactNode> = {
  close: <path d="M14 14l20 20M34 14L14 34" />,
  stop: (
    <>
      <circle cx="24" cy="24" r="15" />
      <path d="M18 18l12 12M30 18L18 30" />
    </>
  ),
  demolish: (
    <>
      <path d="M8 40h32" />
      <path d="M12 40l3-9h7l2 4 3-6h6l3 11" />
      <path d="M27 8l10 10M32 13L20 25" />
      <path d="M24 6l8 2-2 2" />
    </>
  ),
  flag: (
    <>
      <path d="M14 42V6" />
      <path d="M14 8h20l-5 7 5 7H14" />
    </>
  ),
  cancelBuild: (
    <>
      <path d="M12 20h18a9 9 0 010 18H18" />
      <path d="M18 13l-7 7 7 7" />
    </>
  ),
  // A sword with an arrowhead: march there, fighting on the way.
  attackMove: (
    <>
      <path d="M9 39L31 17" />
      <path d="M23 13h12v12" />
      <path d="M10 28l10 10M8 40l4-4" />
    </>
  ),
  // Two crossed swords.
  attack: (
    <>
      <path d="M10 10l24 24M38 10L14 34" />
      <path d="M28 38l10-10M10 28l10 10" />
      <path d="M36 36l4 4M12 36l-4 4" />
    </>
  ),
  // Formations (decision 0063): soldiers as dots under the arrow of their facing.
  formationStandard: (
    <>
      <path d="M17 14l7-7 7 7" />
      <g fill="currentColor" stroke="none">
        <circle cx="10.5" cy="26" r="3.4" />
        <circle cx="19.5" cy="26" r="3.4" />
        <circle cx="28.5" cy="26" r="3.4" />
        <circle cx="37.5" cy="26" r="3.4" />
        <circle cx="10.5" cy="37" r="3.4" />
        <circle cx="19.5" cy="37" r="3.4" />
        <circle cx="28.5" cy="37" r="3.4" />
        <circle cx="37.5" cy="37" r="3.4" />
      </g>
    </>
  ),
  formationLine: (
    <>
      <path d="M17 17l7-7 7 7" />
      <g fill="currentColor" stroke="none">
        <circle cx="6" cy="32" r="3.4" />
        <circle cx="15" cy="32" r="3.4" />
        <circle cx="24" cy="32" r="3.4" />
        <circle cx="33" cy="32" r="3.4" />
        <circle cx="42" cy="32" r="3.4" />
      </g>
    </>
  ),
  formationColumn: (
    <>
      <path d="M17 11l7-7 7 7" />
      <g fill="currentColor" stroke="none">
        <circle cx="19.5" cy="17" r="3.2" />
        <circle cx="28.5" cy="17" r="3.2" />
        <circle cx="19.5" cy="25.5" r="3.2" />
        <circle cx="28.5" cy="25.5" r="3.2" />
        <circle cx="19.5" cy="34" r="3.2" />
        <circle cx="28.5" cy="34" r="3.2" />
        <circle cx="19.5" cy="42.5" r="3.2" />
        <circle cx="28.5" cy="42.5" r="3.2" />
      </g>
    </>
  ),
  // Load a save: a play mark, as in "carry on".
  load: <path d="M16 9l23 15-23 15z" />,
  // Delete a save: a bin with a lid.
  trash: (
    <>
      <path d="M9 13h30" />
      <path d="M19 13V8h10v5" />
      <path d="M13 13l2.5 27h17L35 13" />
      <path d="M21 20v13M27 20v13" />
    </>
  ),
  // A compass rose.
  explore: (
    <>
      <circle cx="24" cy="24" r="16" />
      <path d="M24 12l5 12-5 12-5-12z" />
    </>
  ),
  // A white flag on a pole.
  peace: (
    <>
      <path d="M13 42V6" />
      <path d="M13 9c5-3 9 2 14 0s7-2 9-1v14c-2-1-4-1-9 1s-9-3-14 0" />
    </>
  ),
  // Two linked rings.
  alliance: (
    <>
      <circle cx="18" cy="24" r="9" />
      <circle cx="30" cy="24" r="9" />
    </>
  ),
  // The rings pulled apart, with a crack.
  breakAlliance: (
    <>
      <path d="M20 16a9 9 0 100 16" />
      <path d="M28 16a9 9 0 110 16" />
      <path d="M24 10v6M24 32v6M21 24h6" />
    </>
  ),
  // Goods going both ways.
  trade: (
    <>
      <path d="M8 17h28l-7-7" />
      <path d="M40 31H12l7 7" />
    </>
  ),
  cancelTrade: (
    <>
      <path d="M8 17h28l-7-7" />
      <path d="M40 31H12l7 7" />
      <path d="M10 40L38 8" />
    </>
  ),
  accept: <path d="M10 25l9 9 19-19" />,
  // Two chevrons up: a level up.
  upgrade: (
    <>
      <path d="M13 24l11-11 11 11" />
      <path d="M13 36l11-11 11 11" />
    </>
  ),
  // A drawn bow with its arrow.
  archery: (
    <>
      <path d="M15 7c15 6 15 28 0 34" />
      <path d="M15 7v34" />
      <path d="M9 24h29" />
      <path d="M32 18l6 6-6 6" />
    </>
  ),
  // A round shot with a burning fuse.
  bombard: (
    <>
      <circle cx="21" cy="29" r="12" />
      <path d="M29 20l5-6" />
      <path d="M37 7l1 3M41 12l-3 1M36 12l-1 1" />
    </>
  ),
  decline: <path d="M14 14l20 20M34 14L14 34" />,
  // Crossed stakes on a rail: the first tier's barricades.
  barricade: (
    <>
      <path d="M8 20h32" />
      <path d="M12 38l12-26M36 38L24 12" />
      <path d="M8 34h32" />
    </>
  ),
  // A crenellated wall: the second tier.
  wall: (
    <>
      <path d="M8 40V20h6v-6h6v6h8v-6h6v6h6v20z" />
      <path d="M8 30h32M24 20v10M16 30v10M32 30v10" />
    </>
  ),
  // A raised post with a roof: the third tier's watch posts.
  watchPost: (
    <>
      <path d="M14 18l10-9 10 9z" />
      <path d="M16 18h16v8H16z" />
      <path d="M18 26l-4 15M30 26l4 15M16 36h16" />
    </>
  ),
};

export type ActionIconId =
  | 'close' | 'stop' | 'demolish' | 'cancelBuild' | 'flag' | 'attackMove' | 'attack' | 'explore' | 'peace' | 'alliance' | 'breakAlliance' | 'trade' | 'cancelTrade' | 'accept' | 'decline'
  | 'upgrade' | 'archery' | 'bombard' | 'barricade' | 'wall' | 'watchPost'
  | 'formationStandard' | 'formationLine' | 'formationColumn' | 'load' | 'trash';

export function ActionIcon({ id, className }: { id: ActionIconId; className?: string }) {
  return <Svg className={className ?? 'tow-icon tow-action-icon'}>{ACTIONS[id]}</Svg>;
}
