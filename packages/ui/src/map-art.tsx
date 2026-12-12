/**
 * Small drawn views of each land for the map picker (decision 0068): the
 * land's character at a glance, our own art. The real map follows the seed.
 */
import type { ReactNode } from 'react';

/** Tree clumps: a dark crown with a lighter top, at fixed spots. */
function Trees({ at, r = 3.2 }: { at: readonly (readonly [number, number])[]; r?: number }) {
  return (
    <>
      {at.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle className="tow-ma-tree" cx={x} cy={y} r={r} />
          <circle className="tow-ma-tree-top" cx={x - r * 0.3} cy={y - r * 0.35} r={r * 0.5} />
        </g>
      ))}
    </>
  );
}

const ART: Record<string, ReactNode> = {
  // Fields and meadows, a few groves, a lake and a rocky hill.
  heartland: (
    <>
      <rect className="tow-ma-land" width="120" height="80" />
      <path className="tow-ma-field" d="M8 50l18-6 8 14-18 6zM78 12l16-4 6 12-16 4zM84 58l20-4 4 12-20 4z" />
      <path className="tow-ma-field-alt" d="M30 14l14-3 4 9-14 3zM52 60l14-2 2 10-14 2z" />
      <path className="tow-ma-water" d="M50 30c6-6 18-5 22 1s-2 13-11 13-17-8-11-14z" />
      <path className="tow-ma-shine" d="M56 33c4-2 8-2 11 0" />
      <path className="tow-ma-rock" d="M96 30c4-6 12-6 16 0l4 10H92z" />
      <path className="tow-ma-rock-top" d="M100 30c3-4 7-4 10 0l-2 3h-6z" />
      <Trees at={[[18, 24], [23, 29], [14, 31], [40, 46], [44, 51], [70, 52], [104, 50], [10, 68]]} />
    </>
  ),
  // Forest from edge to edge, with clearings and a pond.
  wildwood: (
    <>
      <rect className="tow-ma-forest" width="120" height="80" />
      <Trees
        r={7}
        at={[
          [6, 6], [20, 4], [34, 8], [50, 4], [64, 8], [78, 4], [92, 8], [106, 4], [118, 10],
          [4, 22], [46, 22], [60, 24], [74, 20], [88, 24], [102, 20], [116, 26],
          [6, 40], [20, 44], [34, 40], [48, 42], [62, 40], [104, 40], [118, 44],
          [4, 58], [18, 62], [32, 58], [46, 62], [60, 58], [74, 76], [110, 62],
          [8, 76], [24, 78], [40, 76], [56, 78], [90, 78], [106, 78], [120, 76],
        ]}
      />
      <path className="tow-ma-land" d="M14 20c4-6 16-6 20 0s-2 12-10 12-14-6-10-12zM74 50c5-7 20-7 24 0s-3 14-12 14-16-7-12-14z" />
      <path className="tow-ma-water" d="M82 54c3-2 8-2 9 1s-3 6-6 5-5-4-3-6z" />
    </>
  ),
  // A wide sea in the middle with an island, lakes around it, the shore all round.
  silver_sea: (
    <>
      <rect className="tow-ma-land" width="120" height="80" />
      <path className="tow-ma-shallow" d="M30 24c10-14 46-16 60-4s10 34-6 42-44 6-54-6-10-20 0-32z" />
      <path className="tow-ma-water" d="M34 27c10-11 40-13 52-3s8 29-6 35-38 5-46-5-8-17 0-27z" />
      <path className="tow-ma-shine" d="M44 34c8-3 18-3 26 0M48 46c6-2 14-2 20 0" />
      <path className="tow-ma-land" d="M62 38c3-2 7-1 7 2s-4 4-6 3-3-3-1-5z" />
      <path className="tow-ma-water" d="M6 8c3-3 9-2 10 1s-3 6-7 5-5-4-3-6zM104 66c3-3 9-2 10 1s-3 6-7 5-5-4-3-6z" />
      <Trees at={[[10, 40], [14, 46], [104, 16], [110, 22], [22, 70], [96, 46]]} />
    </>
  ),
  // Mountain chains across the land, a pass in each, metal in the rock.
  iron_ridges: (
    <>
      <rect className="tow-ma-land" width="120" height="80" />
      <path className="tow-ma-hill" d="M-4 30c14-10 26-2 36-8M48 18c14-8 30 2 44-4s20-4 32-8M-4 62c12-6 26-2 40-8s22 4 34 0M84 52c12-4 22-2 40-8" />
      <path className="tow-ma-rock" d="M-4 32l8-10 6 6 7-12 6 9 6-7 6 10H-4zM46 22l7-11 6 7 8-13 7 10 6-6 7 9 7-8 6 9 6-6 8 8H46zM-4 64l7-9 6 5 8-11 7 9 6-6 7 8 6-7 6 11H-4zM82 56l7-10 6 6 8-11 7 9 6-5 8 11H82z" />
      <path className="tow-ma-rock-top" d="M15 16l3 4-3-1-3 1zM61 7l3 5-3-1-3 1zM74 13l3 4-2-1-3 1zM19 48l3 5-3-1-3 1zM103 41l3 5-3-1-3 1z" />
      <circle className="tow-ma-ore" cx="26" cy="34" r="2.6" />
      <circle className="tow-ma-ore" cx="80" cy="25" r="2.6" />
      <circle className="tow-ma-ore" cx="40" cy="66" r="2.6" />
      <circle className="tow-ma-ore" cx="100" cy="58" r="2.6" />
      <Trees at={[[38, 42], [60, 46], [110, 30], [8, 46]]} />
    </>
  ),
  // Islands in the open sea, one per nation, islets between; a sail on the water.
  sapphire_isles: (
    <>
      <rect className="tow-ma-deep" width="120" height="80" />
      <path className="tow-ma-shallow" d="M4 22c2-14 30-18 36-6s-2 28-18 28S2 36 4 22zM80 46c4-12 32-12 36 2s-6 30-22 30-18-20-14-32z" />
      <path className="tow-ma-land" d="M8 22c2-10 24-13 28-4s-2 22-14 22S6 32 8 22zM84 48c3-9 26-9 28 2s-5 23-17 23-14-15-11-25z" />
      <path className="tow-ma-shallow" d="M56 34c2-5 12-5 13 0s-4 8-7 8-7-3-6-8zM94 8c2-3 8-3 9 0s-3 6-5 6-5-3-4-6zM16 62c2-3 8-3 9 0s-3 5-5 5-5-2-4-5z" />
      <path className="tow-ma-land" d="M58 34c2-3 8-3 9 0s-3 6-5 6-5-2-4-6zM96 8c1-2 5-2 6 0s-2 4-3 4-3-2-3-4zM18 62c1-2 5-2 6 0s-2 3-3 3-3-1-3-3z" />
      <path className="tow-ma-shine" d="M42 52c6-2 12-2 18 0M66 16c6-2 12-2 18 0M30 72c5-2 10-2 15 0" />
      <path className="tow-ma-hull" d="M70 60h12l-2 3h-8z" />
      <path className="tow-ma-sail" d="M75.5 60V51l5 7z" />
      <Trees at={[[16, 24], [22, 30], [28, 22], [92, 56], [100, 62], [104, 52]]} />
    </>
  ),
  // Wide lands cut apart by the sea, a bay reaching into each; ships cross between them.
  sundered_realms: (
    <>
      <rect className="tow-ma-land" width="120" height="80" />
      <path className="tow-ma-field" d="M10 12l16-4 6 12-16 4zM84 58l18-4 4 12-18 4zM14 58l12-2 3 9-12 2z" />
      <path className="tow-ma-shallow" d="M52 -2c-4 14 6 26 2 40s-8 28-2 44h18c-6-16-2-30 2-44s-6-26-2-40z" />
      <path className="tow-ma-water" d="M56 -2c-4 14 6 26 2 40s-8 28-2 44h10c-6-16-2-30 2-44s-6-26-2-40z" />
      <path className="tow-ma-water" d="M58 38c-10-2-18 2-24 8-3 3-8 3-9 0s4-6 9-9c7-4 16-5 24-4zM64 40c9-1 17-6 23-12 3-3 8-2 8 1s-4 6-9 8c-7 3-15 5-22 5z" />
      <path className="tow-ma-shine" d="M60 14c2 4 2 8 0 12M58 56c2 4 2 8 0 12" />
      <path className="tow-ma-hull" d="M57 44h10l-2 3h-6z" />
      <path className="tow-ma-sail" d="M61.5 44v-8l5 6z" />
      <Trees at={[[18, 34], [24, 40], [12, 44], [36, 64], [96, 14], [102, 20], [90, 22], [104, 42]]} />
    </>
  ),
};

/**
 * The "let the seed decide" land: up to four lands as a dimmed mosaic under a
 * dashed gold frame (inside a 2:1 crop) and a question mark, so it keeps working as lands are added.
 */
export function RandomMapArt({ ids, className }: { ids: readonly string[]; className?: string }) {
  const tiles = ids.slice(0, 4);
  return (
    <svg viewBox="0 0 120 80" className={className} aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid slice">
      {tiles.map((id, i) => (
        <svg key={id} x={(i % 2) * 60} y={Math.floor(i / 2) * 40} width="60" height="40" viewBox="0 0 120 80" preserveAspectRatio="xMidYMid slice">
          {ART[id] ?? ART.heartland}
        </svg>
      ))}
      <rect className="tow-ma-veil" width="120" height="80" />
      <path className="tow-ma-seam" d="M60 0v80M0 40h120" />
      <rect className="tow-ma-frame" x="5" y="12" width="110" height="56" rx="4" />
      <circle className="tow-ma-badge" cx="60" cy="40" r="13" />
      <path className="tow-ma-mark" d="M54.5 35.5c0-3.4 2.5-5.8 5.6-5.8s5.5 2.1 5.5 5.1c0 2.4-1.5 3.6-3.3 4.8-1.2.8-1.8 1.7-1.8 3.3" />
      <circle className="tow-ma-dot" cx="60.5" cy="48" r="1.8" />
    </svg>
  );
}

export function MapArt({ id, className }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 120 80" className={className} aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid slice">
      {ART[id] ?? ART.heartland}
    </svg>
  );
}
