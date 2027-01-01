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
  // A domed hall on steps, its columns in front: a place of worship of any faith (decision 0084).
  temple: (
    <>
      <path className="tow-ic-b" d="M4 44h40v-4H4zM7 40h34v-3H7z" />
      <path className="tow-ic-a" d="M10 37V22h28v15z" />
      <path className="tow-ic-c" d="M13 24h3v13h-3zM20 24h3v13h-3zM25 24h3v13h-3zM32 24h3v13h-3z" />
      <path className="tow-ic-b" d="M8 22h32v-3H8z" />
      <path className="tow-ic-a" d="M12 19c0-8 5-12 12-12s12 4 12 12z" />
      <path className="tow-ic-c" d="M23 7V3h2v4z" />
    </>
  ),
  // A quay with its crane, a moored sail and the water.
  harbor: (
    <>
      <path className="tow-ic-b" d="M4 30h22v6H4z" />
      <path className="tow-ic-a" d="M6 30V18l7-6 7 6v12z" />
      <path className="tow-ic-b" d="M11 30v-6h4v6z" />
      <path className="tow-ic-a" d="M24 30V8h3v22zM24 8h14v3H24z" />
      <path className="tow-ic-l" d="M36 11v8" />
      <path className="tow-ic-c" d="M33 19h6v4h-6z" />
      <path className="tow-ic-a" d="M30 34l2-6h12l-2 6z" />
      <path className="tow-ic-c" d="M37 28V18l5 8z" />
      <path className="tow-ic-l" d="M4 41c4-3 7 3 11 0s7 3 11 0 7 3 11 0 7 3 7 0" />
    </>
  ),
  // A timber shed, a spoked wheel at its side and a throwing arm on the trestle (decision 0072).
  siege_workshop: (
    <>
      <path className="tow-ic-b" d="M2 44h44v-3H2z" />
      <path className="tow-ic-a" d="M5 41V21l12-10 12 10v20h-5V28H10v13z" />
      <path className="tow-ic-c" d="M17 11L4 22l-2-2.4L17 7l15 12.6-2 2.4z" />
      <path className="tow-ic-b" d="M10 28h14v13h-3v-9h-8v9h-3z" />
      <path className="tow-ic-c" d="M28 21L43 9l1.8 2.2L29.8 23.2z" />
      <circle className="tow-ic-b" cx="37" cy="34" r="7.5" />
      <path className="tow-ic-l" d="M37 26.5v15M29.5 34h15M31.7 28.7l10.6 10.6M42.3 28.7L31.7 39.3" />
      <circle className="tow-ic-a" cx="37" cy="34" r="2.2" />
    </>
  ),
  // A columned hall with a gilded hero, sword raised, over its pediment (decision 0076).
  hero_hall: (
    <>
      <path className="tow-ic-b" d="M3 44h42v-4H3z" />
      <path className="tow-ic-b" d="M8 25h32v15H8z" />
      <path className="tow-ic-a" d="M9 26h5v14H9zM17 26h4v14h-4zM27 26h4v14h-4zM34 26h5v14h-5z" />
      <path className="tow-ic-a" d="M24 14L5 24v3h38v-3z" />
      <path className="tow-ic-b" d="M24 18l-10 5.4h20z" />
      <path className="tow-ic-c" d="M21.5 15V9h5v6zM24 8.4A2.7 2.7 0 1 1 24 3a2.7 2.7 0 0 1 0 5.4zM26 10l5-7 1.4 1-5 7.6z" />
    </>
  ),
  // A house of maps: a globe on its stand before the door, a flag over the roof (decision 0086).
  explorers_guild: (
    <>
      <path className="tow-ic-b" d="M4 44h40v-3H4z" />
      <path className="tow-ic-a" d="M7 41V20h34v21z" />
      <path className="tow-ic-b" d="M4 21L24 8l20 13z" />
      <path className="tow-ic-l" d="M24 9V2" />
      <path className="tow-ic-c" d="M25 2h9l-2.6 2.6L34 7.2h-9z" />
      <circle className="tow-ic-c" cx="24" cy="29" r="7.5" />
      <path className="tow-ic-l" d="M16.5 29h15M24 21.5c-5 4-5 11 0 15M24 21.5c5 4 5 11 0 15M20 40h8M24 36.5V40" />
    </>
  ),
  // Domes over a colonnade, rays of glory behind it (decision 0092).
  great_work: (
    <>
      <path className="tow-ic-l" d="M24 1v6M9 6l4 5M39 6l-4 5M3 19l6 1M45 19l-6 1" />
      <path className="tow-ic-b" d="M2 45h44v-4H2zM5 41h38v-3H5z" />
      <path className="tow-ic-a" d="M7 26h34v12H7z" />
      <path className="tow-ic-b" d="M10 29h4v9h-4zM18 29h4v9h-4zM26 29h4v9h-4zM34 29h4v9h-4z" />
      <path className="tow-ic-c" d="M13 26c0-8 5-13 11-13s11 5 11 13z" />
      <path className="tow-ic-b" d="M5 26h38v-2.500H5z" />
      <path className="tow-ic-c" d="M23 13V8h2v5zM5 23.500c0-4 2-6 4.500-6S14 19.500 14 23.500zM34 23.500c0-4 2-6 4.500-6s4.500 2 4.500 6z" />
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

/** City works (decision 0073), by content id. */
const WORKS: Record<string, ReactNode> = {
  // A round loaf with its cuts, steam above.
  bakery: (
    <>
      <path className="tow-ic-b" d="M4 36c0-11 9-17 20-17s20 6 20 17c0 4-3 6-6 6H10c-3 0-6-2-6-6z" />
      <path className="tow-ic-a" d="M7 34c1-8 8-12 17-12s16 4 17 12c0 2-1 4-4 4H11c-3 0-4-2-4-4z" />
      <path className="tow-ic-c" d="M14 25l4 7-3 1-4-6zM23 23l3 8h-3l-3-8zM32 24l2 8-3 0-2-8z" />
      <path className="tow-ic-l" d="M17 14c-3-3 3-5 0-9M25 14c-3-3 3-5 0-9M33 14c-3-3 3-5 0-9" />
    </>
  ),
  // A toothed round blade over a log.
  sawmill: (
    <>
      <path className="tow-ic-b" d="M4 32h40v11H4z" />
      <path className="tow-ic-a" d="M4 34h34v7H4z" />
      <ellipse className="tow-ic-c" cx="40" cy="37.5" rx="4" ry="5.5" />
      <path className="tow-ic-b" d="M24 3l3 4 5-2 1 5 5 0-1 5 5 2-3 4 3 4-5 2v5H11v-5l-5-2 3-4-3-4 5-2-1-5 5 0 1-5 5 2z" />
      <path className="tow-ic-a" d="M12 32a12.5 12.5 0 1 1 24 0z" />
      <circle className="tow-ic-c" cx="24" cy="22" r="3.5" />
    </>
  ),
  // An anvil with sparks.
  foundry: (
    <>
      <path className="tow-ic-b" d="M14 42h22v-5l-5-3v-6h-12v6l-5 3z" />
      <path className="tow-ic-a" d="M4 17h12v-2h28v6c-6 0-9 3-11 8H18c-1-5-7-8-14-9z" />
      <path className="tow-ic-c" d="M28 12l2-8 2 8zM20 11l-3-6 6 4zM36 12l5-5-2 7z" />
    </>
  ),
  // A printed sheet over the press's bar.
  printing_house: (
    <>
      <path className="tow-ic-b" d="M6 6h36v7H6zM8 13h5v28H8zM35 13h5v28h-5zM4 40h40v4H4z" />
      <path className="tow-ic-a" d="M22 13h4v8h-4zM15 20h18v5H15z" />
      <path className="tow-ic-c" d="M15 27h18v12H15z" />
      <path className="tow-ic-l" d="M18 30h12M18 33h12M18 36h8" />
    </>
  ),
  // Stacks of coins.
  mint: (
    <>
      <path className="tow-ic-b" d="M4 34h18v9H4zM24 22h20v21H24z" />
      <path className="tow-ic-a" d="M4 33h18v3H4zM4 38h18v3H4zM24 22h20v3H24zM24 28h20v3H24zM24 34h20v3H24zM24 40h20v3H24z" />
      <circle className="tow-ic-b" cx="15" cy="16" r="12" />
      <circle className="tow-ic-a" cx="15" cy="16" r="9.5" />
      <path className="tow-ic-c" d="M15 9l5 7-5 7-5-7z" />
    </>
  ),
  // A stage between its curtains.
  playhouse: (
    <>
      <path className="tow-ic-b" d="M4 5h40v6H4zM4 37h40v7H4z" />
      <path className="tow-ic-a" d="M5 11h13c0 11-4 18-13 22zM43 11H30c0 11 4 18 13 22z" />
      <path className="tow-ic-c" d="M18 24c4 2 8 2 12 0 0 6-2 11-6 11s-6-5-6-11z" />
      <path className="tow-ic-l" d="M21 28h1M26 28h1M22 31c1 1 3 1 4 0" />
    </>
  ),
};

/** Icon for a city work, by its content id. Unknown ids draw a plain house. */
export function WorkIcon({ id, className }: { id: string; className?: string }) {
  return <Svg className={className}>{WORKS[id] ?? <path className="tow-ic-a" d="M6 24L24 8l18 16v18H6z" />}</Svg>;
}

/*
 * Resource glyphs: bold silhouettes that still read at 12 px, each in its own
 * colour (set per resource in ui.css through `.tow-res-<id>`), so Food, Timber
 * and Metal never look alike in a price.
 */
const RESOURCES: Record<string, ReactNode> = {
  // A red apple with a stem and a green leaf.
  food: (
    <>
      <path className="tow-ic-b" d="M24 45c-11 0-18-9-18-20 0-7 5-12 10-12 3 0 6 1 8 3 2-2 5-3 8-3 5 0 10 5 10 12 0 11-7 20-18 20z" />
      <path className="tow-ic-a" d="M24 42c-9 0-15-7-15-17 0-5 3-9 7-9 3 0 5 1 8 3 3-2 5-3 8-3 4 0 7 4 7 9 0 10-6 17-15 17z" />
      <path className="tow-ic-h" d="M15 22c1-2 3-3 5-3-2 2-3 5-3 8-2-1-3-3-2-5z" />
      <path className="tow-ic-b" d="M23 17c0-4 0-7 1-10h3c-1 3-1 6-1 10z" />
      <path className="tow-ic-c" d="M27 12c2-5 7-8 13-7-2 5-7 8-13 7z" />
    </>
  ),
  // A stack of three logs seen end-on, with growth rings.
  timber: (
    <>
      <circle className="tow-ic-b" cx="14" cy="32" r="11" />
      <circle className="tow-ic-b" cx="34" cy="32" r="11" />
      <circle className="tow-ic-b" cx="24" cy="15" r="11" />
      <circle className="tow-ic-a" cx="14" cy="32" r="8.5" />
      <circle className="tow-ic-a" cx="34" cy="32" r="8.5" />
      <circle className="tow-ic-a" cx="24" cy="15" r="8.5" />
      <circle className="tow-ic-r" cx="14" cy="32" r="4.5" />
      <circle className="tow-ic-r" cx="34" cy="32" r="4.5" />
      <circle className="tow-ic-r" cx="24" cy="15" r="4.5" />
      <circle className="tow-ic-c" cx="14" cy="32" r="1.6" />
      <circle className="tow-ic-c" cx="34" cy="32" r="1.6" />
      <circle className="tow-ic-c" cx="24" cy="15" r="1.6" />
    </>
  ),
  // Two stacked ingots with a bright bevel.
  metal: (
    <>
      <path className="tow-ic-b" d="M3 42l5-12h32l5 12z" />
      <path className="tow-ic-a" d="M9 30l3-7h24l3 7z" />
      <path className="tow-ic-b" d="M11 23l5-12h16l5 12z" />
      <path className="tow-ic-a" d="M16 14h16l3 7H13z" />
      <path className="tow-ic-c" d="M18 16h12l1 2H17zM11 34h26l1 2H10z" />
    </>
  ),
  // An open book with written lines.
  knowledge: (
    <>
      <path className="tow-ic-b" d="M3 10c7-3 14-2 21 2 7-4 14-5 21-2v30c-7-3-14-2-21 2-7-4-14-5-21-2z" />
      <path className="tow-ic-a" d="M6 12c6-2 11-1 16 2v24c-5-3-10-4-16-2zM42 12c-6-2-11-1-16 2v24c5-3 10-4 16-2z" />
      <path className="tow-ic-l" d="M10 18h8M10 23h8M10 28h6M30 18h8M30 23h8M30 28h6" />
    </>
  ),
  // A gold coin with a raised rim and a diamond stamp.
  wealth: (
    <>
      <circle className="tow-ic-b" cx="24" cy="24" r="20" />
      <circle className="tow-ic-a" cx="24" cy="24" r="16.5" />
      <circle className="tow-ic-r" cx="24" cy="24" r="12" />
      <path className="tow-ic-c" d="M24 15l7 9-7 9-7-9z" />
      <path className="tow-ic-h" d="M12 18c2-4 6-7 10-8-3 2-6 5-7 9z" />
    </>
  ),
  // An oil lamp with its flame: Faith (decision 0084), the sign of no one religion.
  faith: (
    <>
      <path className="tow-ic-b" d="M6 30c4 6 12 9 22 9 6 0 11-2 14-6l-6-1c-2-3-6-4-10-4H8z" />
      <path className="tow-ic-a" d="M9 31c4 4 10 6 18 6 5 0 8-1 11-3-3-1-6-3-10-3z" />
      <path className="tow-ic-c" d="M16 39h14v4H16z" />
      <path className="tow-ic-r" d="M14 28c-4-5-3-11 2-17 0 5 4 7 4 11 0 3-2 5-6 6z" />
      <path className="tow-ic-h" d="M15 26c-2-3-1-6 1-9 0 3 2 4 2 6 0 2-1 3-3 3z" />
    </>
  ),
  // A theatre mask: two eyes and a smile.
  culture: (
    <>
      <path className="tow-ic-b" d="M7 6c-3 9-2 21 4 29 4 5 9 8 13 8s9-3 13-8c6-8 7-20 4-29-11 5-23 5-34 0z" />
      <path className="tow-ic-a" d="M10 10c-2 8-1 17 4 23 3 4 7 7 10 7s7-3 10-7c5-6 6-15 4-23-9 4-19 4-28 0z" />
      <path className="tow-ic-c" d="M14 19c2-2 6-2 8 0-2 3-6 3-8 0zM26 19c2-2 6-2 8 0-2 3-6 3-8 0zM16 28c4 5 12 5 16 0-2 6-14 6-16 0z" />
    </>
  ),
};

/** Glyph for a resource, by its content id, in that resource's own colours (`.tow-res-<id>` in ui.css). */
export function ResourceIcon({ id, className }: { id: string; className?: string }) {
  return <Svg className={`${className ?? 'tow-icon tow-icon-sm'} tow-res tow-res-${id}`}>{RESOURCES[id] ?? <circle className="tow-ic-a" cx="24" cy="24" r="14" />}</Svg>;
}

const UNITS: Record<string, ReactNode> = {
  // Nations' special units (decision 0083): a wide iron hat and a tall bow; a tall folded hat and a long gun; a rider drawing a bow;
  // a plumed rider with a couched lance; a feathered beret and a long sword; a straw hat and a crossbow; a hood and a glaive; a tall hat and a crescent axe.
  longbowman: (
    <>
      <circle className="tow-ic-a" cx="19" cy="14" r="5.5" />
      <path className="tow-ic-c" d="M8 12c3-1 5-6 11-6s8 5 11 6z" />
      <path className="tow-ic-b" d="M9 44V31c0-6 4-10 10-10s10 4 10 10v13z" />
      <path className="tow-ic-c" d="M17.5 24h3v16h-3zM12 29h14v3H12z" />
      <path className="tow-ic-l" d="M33 2c12 11 12 33 0 44M33 2v44" />
      <path className="tow-ic-l" d="M24 24h20M44 24l-4-3M44 24l-4 3" />
    </>
  ),
  janissary: (
    <>
      <path className="tow-ic-c" d="M12 13V5c0-3 12-3 12 0v3c5 2 5 10 4 17h-4V13z" />
      <circle className="tow-ic-a" cx="18" cy="17" r="5.5" />
      <path className="tow-ic-b" d="M12 12h12v3H12z" />
      <path className="tow-ic-b" d="M7 46V34c0-6 5-10 11-10s11 4 11 10v12z" />
      <path className="tow-ic-c" d="M7 36h22v3H7z" />
      <path className="tow-ic-a" d="M26 42L42 6l2.4 1-14 36z" />
      <path className="tow-ic-b" d="M24 46l4-9h4l-4 9z" />
    </>
  ),
  horse_archer: (
    <>
      <path className="tow-ic-a" d="M5 44V33c0-5 3-8 8-8h12l8-7 4 4-5 7v15h-5V36h-4l-2 8h-5l1-8h-5v8z" />
      <path className="tow-ic-b" d="M14 27v-6c0-4 2-6 5-6s5 2 5 6v6z" />
      <circle className="tow-ic-a" cx="19" cy="11" r="4" />
      <path className="tow-ic-c" d="M14 10c0-2 3-7 5-7s5 5 5 7z" />
      <path className="tow-ic-l" d="M30 6c6 5 6 13 0 18M30 6v18M23 15h16" />
    </>
  ),
  gendarme: (
    <>
      <path className="tow-ic-a" d="M5 44V33c0-5 3-8 8-8h12l8-7 4 4-5 7v15h-5V36h-4l-2 8h-5l1-8h-5v8z" />
      <path className="tow-ic-b" d="M13 27v-7c0-4 3-6 6-6s6 2 6 6v7z" />
      <path className="tow-ic-a" d="M14 13V8c0-3 2-4 5-4s5 1 5 4v5z" />
      <path className="tow-ic-c" d="M15 9h8v1.6h-8zM18 3c2-3 7-3 9 0-3-1-6 0-9 2z" />
      <path className="tow-ic-c" d="M22 22L45 10l1.2 2.2-23 12z" />
    </>
  ),
  landsknecht: (
    <>
      <path className="tow-ic-c" d="M6 12c2-4 8-6 14-6s11 2 12 6z" />
      <path className="tow-ic-l" d="M24 7c3-4 8-5 12-3M27 9c3-2 7-2 10 0" />
      <circle className="tow-ic-a" cx="19" cy="16" r="5.5" />
      <path className="tow-ic-b" d="M7 46V33c0-6 5-10 12-10s12 4 12 10v13z" />
      <path className="tow-ic-c" d="M11 27h3v15h-3zM17.5 25h3v17h-3zM24 27h3v15h-3z" />
      <path className="tow-ic-a" d="M38 2h3v32h-3z" />
      <path className="tow-ic-c" d="M33 34h13v3H33zM38 37h3v8h-3z" />
    </>
  ),
  repeating_crossbow: (
    <>
      <path className="tow-ic-c" d="M4 13L20 4l16 9z" />
      <circle className="tow-ic-a" cx="20" cy="17" r="5" />
      <path className="tow-ic-b" d="M9 46V33c0-6 5-10 11-10s11 4 11 10v13z" />
      <path className="tow-ic-a" d="M24 30h20v4H24z" />
      <path className="tow-ic-c" d="M30 22h7v8h-7z" />
      <path className="tow-ic-l" d="M42 22c3 3 3 17 0 20M42 22v20" />
    </>
  ),
  warrior_monk: (
    <>
      <path className="tow-ic-c" d="M10 22V13c0-6 4-10 9-10s9 4 9 10v9z" />
      <path className="tow-ic-a" d="M14 13h10v5H14z" />
      <path className="tow-ic-b" d="M7 46V34c0-6 5-10 12-10s12 4 12 10v12z" />
      <path className="tow-ic-c" d="M12 26l3-2 14 18-3 2z" />
      <path className="tow-ic-a" d="M37 14h3v32h-3z" />
      <path className="tow-ic-c" d="M37 14c0-5 3-10 8-12-1 4-3 8-5 12z" />
    </>
  ),
  strelets: (
    <>
      <path className="tow-ic-c" d="M12 12c0-6 3-10 7-10s7 4 7 10z" />
      <path className="tow-ic-b" d="M11 11h16v4H11z" />
      <circle className="tow-ic-a" cx="19" cy="18" r="5" />
      <path className="tow-ic-c" d="M7 46V34c0-6 5-10 12-10s12 4 12 10v12z" />
      <path className="tow-ic-b" d="M15 29h8v2h-8zM15 34h8v2h-8z" />
      <path className="tow-ic-a" d="M37 8h2.6v38H37z" />
      <path className="tow-ic-a" d="M39 6c6 3 7 11 4 17l-4-2z" />
    </>
  ),
  // A plumed helmet over a cloak, a sword raised at the side (decision 0076).
  hero: (
    <>
      <path className="tow-ic-b" d="M7 44c0-11 6-17 15-17s15 6 15 17z" />
      <path className="tow-ic-c" d="M17 28h10l-5 12z" />
      <path className="tow-ic-a" d="M12 25v-7c0-6 4-10 10-10s10 4 10 10v7l-4 4H16z" />
      <path className="tow-ic-b" d="M15 18h14v4h-5v7h-4v-7h-5z" />
      <path className="tow-ic-c" d="M22 9c-3-5 1-7 8-6 4 1 6 4 6 8-4-4-8-5-14-2z" />
      <path className="tow-ic-a" d="M39.5 12L42 8l2.5 4v19h-5z" />
      <path className="tow-ic-c" d="M36 31h12v3H36zM40.5 34h3v7h-3z" />
    </>
  ),
  // Clergy (decision 0084): a long robe, hands held before it with a small lamp; no holy symbol.
  clergy: (
    <>
      <path className="tow-ic-b" d="M10 46l5-24c1-4 4-6 9-6s8 2 9 6l5 24z" />
      <circle className="tow-ic-a" cx="24" cy="10" r="6" />
      <path className="tow-ic-c" d="M18 15c2 2 4 3 6 3s4-1 6-3l1 4c-2 2-4 3-7 3s-5-1-7-3z" />
      <path className="tow-ic-c" d="M23 22h2v22h-2z" />
      <path className="tow-ic-a" d="M18 29h12l-2 5h-8z" />
      <path className="tow-ic-c" d="M24 20c2 2 3 4 3 6s-1 3-3 3-3-1-3-3 1-4 3-6z" />
    </>
  ),
  // A missionary (decision 0084): a travelling cloak and hood, a staff and a bag; no holy symbol.
  missionary: (
    <>
      <path className="tow-ic-b" d="M11 46l4-22c1-5 4-8 9-8s8 3 9 8l4 22z" />
      <path className="tow-ic-a" d="M16 18c0-6 3-10 8-10s8 4 8 10l-3-2c-1 3-3 4-5 4s-4-1-5-4z" />
      <circle className="tow-ic-c" cx="24" cy="15" r="4" />
      <path className="tow-ic-c" d="M38 6h3v40h-3z" />
      <path className="tow-ic-a" d="M8 30h9v9H8z" />
      <path className="tow-ic-c" d="M12 24l3 6h-2l-3-5z" />
    </>
  ),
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
  // A small boat with a lugsail and its net.
  fishing_boat: (
    <>
      <path className="tow-ic-b" d="M8 32h30l-5 7H13z" />
      <path className="tow-ic-a" d="M22 32V8h2.5v24z" />
      <path className="tow-ic-c" d="M25 10l12 18H25z" />
      <path className="tow-ic-l" d="M10 30c-3 2-4 6-2 9M8 39c3 0 5-1 6-3" />
      <path className="tow-ic-l" d="M6 44c4-2 7 2 11 0s7 2 11 0 7 2 11 0" />
    </>
  ),
  // A broad hull under two square sails.
  transport_ship: (
    <>
      <path className="tow-ic-b" d="M4 31h40l-6 9H10z" />
      <path className="tow-ic-a" d="M15 31V6h2.5v25zM31 31V10h2.5v21z" />
      <path className="tow-ic-c" d="M9 9h14l-1 12H10zM26 13h13l-1 11H27z" />
      <path className="tow-ic-a" d="M18 27h4v4h-4zM24 27h4v4h-4z" />
      <path className="tow-ic-l" d="M4 45c4-2 7 2 11 0s7 2 11 0 7 2 11 0 7 2 7 0" />
    </>
  ),
  // A galley: shields along the side, one tall sail, an arrow.
  archer_ship: (
    <>
      <path className="tow-ic-b" d="M4 32h40l-7 8H11z" />
      <path className="tow-ic-a" d="M23 32V5h2.5v27z" />
      <path className="tow-ic-c" d="M13 9h22l-2 15H15z" />
      <circle className="tow-ic-c" cx="12" cy="34" r="2.4" />
      <circle className="tow-ic-c" cx="20" cy="34" r="2.4" />
      <circle className="tow-ic-c" cx="28" cy="34" r="2.4" />
      <circle className="tow-ic-c" cx="36" cy="34" r="2.4" />
      <path className="tow-ic-l" d="M30 28l12-6M42 22l-4 0M42 22l-2 3" />
    </>
  ),
  // A gunship: a high stern, guns run out of its side, a ball in flight.
  bombard_ship: (
    <>
      <path className="tow-ic-b" d="M4 30h40l-6 10H10z" />
      <path className="tow-ic-b" d="M4 30v-6h9v6z" />
      <path className="tow-ic-a" d="M18 30V6h2.5v24zM31 30V10h2.5v20z" />
      <path className="tow-ic-c" d="M12 9h15l-1 12H13zM26 13h12l-1 10H27z" />
      <path className="tow-ic-a" d="M12 34h5v2.5h-5zM21 34h5v2.5h-5zM30 34h5v2.5h-5z" />
      <circle className="tow-ic-a" cx="42" cy="12" r="2.6" />
    </>
  ),
  // Siege engines (decision 0072). A ram: an iron-headed log under a pitched roof, on wheels.
  ram: (
    <>
      <path className="tow-ic-a" d="M10 28V20l7-8h14l7 8v8z" />
      <path className="tow-ic-c" d="M3 22h33v5H3z" />
      <path className="tow-ic-b" d="M2 20h4v9H2z" />
      <path className="tow-ic-b" d="M8 28h32v5H8z" />
      <circle className="tow-ic-b" cx="15" cy="37" r="5" />
      <circle className="tow-ic-b" cx="33" cy="37" r="5" />
      <circle className="tow-ic-a" cx="15" cy="37" r="1.8" />
      <circle className="tow-ic-a" cx="33" cy="37" r="1.8" />
    </>
  ),
  // A catapult: its arm thrown up from the trestle, a stone leaving the cup.
  catapult: (
    <>
      <path className="tow-ic-b" d="M5 32h34v5H5z" />
      <path className="tow-ic-a" d="M13 32l6-12h4l6 12z" />
      <path className="tow-ic-c" d="M19.5 25L36 9.5l2.6 2.6L22.1 27.6z" />
      <path className="tow-ic-c" d="M34 6h7v6h-7z" />
      <circle className="tow-ic-a" cx="43" cy="4" r="3" />
      <circle className="tow-ic-b" cx="11" cy="40" r="5" />
      <circle className="tow-ic-b" cx="33" cy="40" r="5" />
      <circle className="tow-ic-a" cx="11" cy="40" r="1.8" />
      <circle className="tow-ic-a" cx="33" cy="40" r="1.8" />
    </>
  ),
  // A trebuchet: a tall frame, the long arm with its sling, the counterweight.
  trebuchet: (
    <>
      <path className="tow-ic-b" d="M2 41h44v3H2z" />
      <path className="tow-ic-a" d="M9 41l13-27h4l13 27h-5L24 20l-10 21z" />
      <path className="tow-ic-c" d="M8 23L41 3.5l1.5 2.6L9.5 25.6z" />
      <path className="tow-ic-b" d="M3 25h10v9H3z" />
      <path className="tow-ic-l" d="M42 5v10" />
      <circle className="tow-ic-c" cx="42" cy="17.5" r="2.6" />
      <circle className="tow-ic-a" cx="24" cy="14.5" r="2" />
    </>
  ),
  // A field gun: a slim barrel between two high wheels, and grapeshot flying (decision 0086).
  field_gun: (
    <>
      <path className="tow-ic-b" d="M3 41l15-12 4 3-14 11z" />
      <path className="tow-ic-a" d="M12 25l25-6 1.2 4.6-25 6z" />
      <circle className="tow-ic-b" cx="22" cy="32" r="10" />
      <path className="tow-ic-l" d="M22 22v20M12 32h20M15 25l14 14M29 25L15 39" />
      <circle className="tow-ic-a" cx="22" cy="32" r="2.4" />
      <circle className="tow-ic-c" cx="42" cy="13" r="2" />
      <circle className="tow-ic-c" cx="44.5" cy="19.5" r="2" />
      <circle className="tow-ic-c" cx="42" cy="26" r="2" />
    </>
  ),
  // A siege cannon: a long barrel on a wheeled carriage.
  siege_cannon: (
    <>
      <path className="tow-ic-b" d="M4 38l11-9h14l-2 9z" />
      <path className="tow-ic-a" d="M11 27l26-10 2.6 6.6-26 10z" />
      <path className="tow-ic-c" d="M37 15.5l4.2-1.6 3 8-4.2 1.6z" />
      <circle className="tow-ic-b" cx="21" cy="35" r="8" />
      <path className="tow-ic-l" d="M21 27v16M13 35h16M15.3 29.3l11.4 11.4M26.7 29.3L15.3 40.7" />
      <circle className="tow-ic-a" cx="21" cy="35" r="2.4" />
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
  // Hold position (decision 0091): a shield planted on the ground.
  hold: (
    <>
      <path d="M24 6l13 4v11c0 8-5 13-13 16-8-3-13-8-13-16V10z" />
      <path d="M24 13v17M17 20h14" />
      <path d="M10 43h28" />
    </>
  ),
  // Patrol: there and back between two posts.
  patrol: (
    <>
      <path d="M10 17h26M30 10l7 7-7 7" />
      <path d="M38 33H12M18 26l-7 7 7 7" />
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
  up: <path d="M11 30l13-13 13 13" />,
  down: <path d="M11 18l13 13 13-13" />,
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
  // A ship's hull on the waves: harbor works.
  harborWorks: (
    <>
      <path d="M8 26h32l-5 9H13z" />
      <path d="M24 26V8M24 10l10 12H24" />
      <path d="M6 41c4-2 7 2 11 0s7 2 11 0 7 2 11 0" />
    </>
  ),
  // Coins and a sail: trade by sea.
  seaTrade: (
    <>
      <path d="M20 10v20M20 12l12 15H20" />
      <path d="M8 30h28l-4 6H12z" />
      <circle cx="37" cy="14" r="5" />
      <path d="M6 42c4-2 7 2 11 0s7 2 11 0 7 2 11 0" />
    </>
  ),
  // Out of the boat onto the beach.
  unload: (
    <>
      <path d="M6 22h22l-4 7H10z" />
      <path d="M26 34h16" />
      <path d="M30 14l8 8-8 8" />
      <path d="M38 22H22" />
    </>
  ),
  // A fish.
  fish: (
    <>
      <path d="M8 24c8-9 20-9 28 0-8 9-20 9-28 0z" />
      <path d="M36 24l7-6v12z" />
      <circle cx="15" cy="22" r="1.2" />
    </>
  ),
  decline: <path d="M14 14l20 20M34 14L14 34" />,
  // A mallet over a spoked wheel: the Siege Workshop's works (decision 0072).
  siegeWorks: (
    <>
      <circle cx="30" cy="31" r="11" />
      <path d="M30 20v22M19 31h22" />
      <path d="M7 19l12-12 5 5-12 12z" />
      <path d="M16 16l9 9" />
    </>
  ),
  // A dome rising over steps: the temple's works (decision 0084).
  templeWorks: (
    <>
      <path d="M8 40h32M11 34h26" />
      <path d="M13 34c0-9 5-14 11-14s11 5 11 14" />
      <path d="M24 20v-6M24 14l-4 4M24 14l4 4" />
    </>
  ),
  // An open scroll with an eye-shaped mark: a report brought back (decision 0084).
  gatherIntel: (
    <>
      <path d="M12 10h22v28H12z" />
      <path d="M8 10c0-3 2-4 4-4h22c2 0 4 1 4 4" />
      <path d="M16 24c4-5 10-5 14 0-4 5-10 5-14 0z" />
      <circle cx="23" cy="24" r="1.5" />
      <path d="M16 32h14" />
    </>
  ),
  // Two hands meeting: a soldier won over (decision 0084).
  winOver: (
    <>
      <path d="M6 22l9-7 7 3 5-2 9 6" />
      <path d="M36 22l6-2v10l-8 3-9 7-4-3" />
      <path d="M6 22v10l6 3 8 6 3-2-7-6" />
      <path d="M22 18l-5 6 2 2 6-4 5 4" />
    </>
  ),
  // A padlock: a building that opens in a later age.
  lock: (
    <>
      <path d="M13 22h22v19H13z" />
      <path d="M17 22v-6a7 7 0 0 1 14 0v6" />
      <path d="M24 29v5" />
    </>
  ),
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
  | 'close' | 'stop' | 'demolish' | 'cancelBuild' | 'flag' | 'attackMove' | 'hold' | 'patrol' | 'attack' | 'explore' | 'peace' | 'alliance' | 'breakAlliance' | 'trade' | 'cancelTrade' | 'accept' | 'decline'
  | 'upgrade' | 'archery' | 'bombard' | 'barricade' | 'wall' | 'watchPost' | 'harborWorks' | 'seaTrade' | 'unload' | 'fish' | 'siegeWorks' | 'templeWorks' | 'gatherIntel' | 'winOver' | 'lock'
  | 'formationStandard' | 'formationLine' | 'formationColumn' | 'load' | 'trash' | 'up' | 'down';

export function ActionIcon({ id, className }: { id: ActionIconId; className?: string }) {
  return <Svg className={className ?? 'tow-icon tow-action-icon'}>{ACTIONS[id]}</Svg>;
}
