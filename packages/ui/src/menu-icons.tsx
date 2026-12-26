/**
 * Main menu artwork: nation flags, difficulty marks and small card glyphs.
 * Flags come from the content layers; everything else is our own.
 */
import { useId, type ReactNode } from 'react';
import { FLAG_HEIGHT, FLAG_WIDTH, NATIONS, starPoints, type FlagLayer, type MatchFormat } from '@truce-or-war/content';

function Glyph({ children, className }: { children: ReactNode; className?: string | undefined }) {
  return (
    <svg viewBox="0 0 48 48" className={className ?? 'tow-icon'} aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

function FlagLayerSvg({ l, i }: { l: FlagLayer; i: number }) {
  switch (l.kind) {
    case 'field':
      return <rect key={i} width={FLAG_WIDTH} height={FLAG_HEIGHT} fill={l.color} />;
    case 'hstripes': {
      const h = FLAG_HEIGHT / l.colors.length;
      return <g key={i}>{l.colors.map((c, j) => <rect key={j} y={j * h} width={FLAG_WIDTH} height={h + 0.2} fill={c} />)}</g>;
    }
    case 'vstripes': {
      const w = FLAG_WIDTH / l.colors.length;
      return <g key={i}>{l.colors.map((c, j) => <rect key={j} x={j * w} width={w + 0.2} height={FLAG_HEIGHT} fill={c} />)}</g>;
    }
    case 'rect':
      return <rect key={i} x={l.x} y={l.y} width={l.w} height={l.h} fill={l.color} />;
    case 'disc':
      return <circle key={i} cx={l.cx} cy={l.cy} r={l.r} fill={l.color} />;
    case 'star':
      return <polygon key={i} points={starPoints(l.cx, l.cy, l.r, l.turn).map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')} fill={l.color} />;
  }
}

/** A nation's flag at a 3:2 ratio, drawn from the content layers. Unknown ids show a plain banner. */
export function NationFlag({ id, className }: { id: string; className?: string | undefined }) {
  const layers = NATIONS.find((n) => n.id === id)?.flag ?? [{ kind: 'field', color: '#8a8f98' } as const];
  return (
    <svg viewBox={`0 0 ${FLAG_WIDTH} ${FLAG_HEIGHT}`} className={className ?? 'tow-flag'} aria-hidden="true" focusable="false">
      {layers.map((l, i) => (
        <FlagLayerSvg key={i} l={l} i={i} />
      ))}
    </svg>
  );
}

/** The "let the seed decide" choice: a dashed flag with a question mark, drawn on the flag canvas. */
export function RandomFlag({ className }: { className?: string | undefined }) {
  return (
    <svg viewBox={`0 0 ${FLAG_WIDTH} ${FLAG_HEIGHT}`} className={className ?? 'tow-flag'} aria-hidden="true" focusable="false">
      <rect width={FLAG_WIDTH} height={FLAG_HEIGHT} fill="#2a3230" />
      <rect x="4" y="4" width={FLAG_WIDTH - 8} height={FLAG_HEIGHT - 8} fill="none" stroke="#e8c872" strokeWidth="3" strokeDasharray="7 5" />
      {/* A question mark drawn as strokes, centred on the flag. */}
      <path d="M36 24c0-6 4-10 9-10s9 3.5 9 8.5c0 4-2.5 6-5.5 8-2 1.4-3 2.8-3 5.5" fill="none" stroke="#e8c872" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="45.5" cy="45" r="3" fill="#e8c872" />
    </svg>
  );
}

/** Chevron tops, bottom first: a difficulty shows as many lit rank chevrons as its level. */
const CHEVRON_Y = [36, 25, 14];

/** A rank badge of three chevrons with `level` of them lit, from the bottom up. */
export function DifficultyIcon({ level, className }: { level: number; className?: string | undefined }) {
  return (
    <Glyph className={className}>
      {CHEVRON_Y.map((y, i) => (
        <path key={i} className={i < level ? 'tow-ic-c' : 'tow-rank-off'} d={`M8 ${y + 6}L24 ${y - 3}l16 9v6l-16-9-16 9z`} />
      ))}
    </Glyph>
  );
}

const INK = '#241a0c';
type Stops = readonly [top: string, bottom: string];
const GOLD: Stops = ['#ffe9a6', '#c48a1c'];
const BRASS: Stops = ['#c19560', '#6a4724'];
const LEAF: Stops = ['#b6d67e', '#4f7c31'];
const CRIMSON: Stops = ['#e8705c', '#8c2a20'];

/** A top-to-bottom shade for one drawing; `id` must be unique on the page. */
function Shade({ id, stops }: { id: string; stops: Stops }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={stops[0]} />
      <stop offset="1" stopColor={stops[1]} />
    </linearGradient>
  );
}

/** A gold band with a dark edge, as a curved line. */
function Band({ d, width }: { d: string; width: number }) {
  return (
    <>
      <path d={d} fill="none" stroke={INK} strokeWidth={width + 2.4} strokeLinecap="round" />
      <path d={d} fill="none" stroke="#e8b94a" strokeWidth={width} strokeLinecap="round" />
    </>
  );
}

function ArmillaryArt() {
  const id = useId();
  const [gold, brass] = [`url(#${id}g)`, `url(#${id}b)`];
  const edge = { stroke: INK, strokeWidth: 1.6, strokeLinejoin: 'round' } as const;
  return (
    <>
      <defs>
        <Shade id={`${id}g`} stops={GOLD} />
        <Shade id={`${id}b`} stops={BRASS} />
      </defs>
      <path d="M14 44h20l-3-4H17zM22 34h4v7h-4z" fill={brass} {...edge} />
      <Band d="M24 4a16 16 0 1 0 .01 0z" width={3} />
      <Band d="M8.5 24c4 6 27 6 31 0" width={2.4} />
      <Band d="M14 8c9 6 16 20 19 29" width={2.4} />
      <circle cx="24" cy="20" r="6.5" fill="#5b8fd6" {...edge} />
      <path d="M20 18c3 1 5-2 8 0" fill="none" stroke="#cfe2ff" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="24" cy="4" r="2.6" fill={gold} {...edge} />
    </>
  );
}

/** Leaves of one side of the wreath: where each pair grows and how it leans. */
const WREATH: readonly (readonly [number, number, number])[] = [[15, 40, 200], [10, 35, 235], [7, 28, 262], [7, 21, 285], [10, 14, 310]];

function LaurelArt() {
  const id = useId();
  const [gold, leaf, red] = [`url(#${id}g)`, `url(#${id}l)`, `url(#${id}r)`];
  const edge = { stroke: INK, strokeLinejoin: 'round' } as const;
  const side = WREATH.flatMap(([x, y, turn]) => [`translate(${x} ${y}) rotate(${turn})`, `translate(${x + 1} ${y - 1}) rotate(${turn + 62})`]).map((at) => (
    <path key={at} transform={at} d="M0 0C3-3 7-3 10 0 7 3 3 3 0 0z" fill={leaf} strokeWidth="1.2" {...edge} />
  ));
  return (
    <>
      <defs>
        <Shade id={`${id}g`} stops={GOLD} />
        <Shade id={`${id}l`} stops={LEAF} />
        <Shade id={`${id}r`} stops={CRIMSON} />
      </defs>
      {side}
      <g transform="translate(48 0) scale(-1 1)">{side}</g>
      <path d="M24 8l4.4 9.5 10.4 1.2-7.7 7 2.1 10.3L24 30.8 14.8 36l2.1-10.3-7.7-7 10.4-1.2z" fill={gold} strokeWidth="1.6" {...edge} />
      <path d="M18 41h12l-2 5-4-3-4 3z" fill={red} strokeWidth="1.6" {...edge} />
    </>
  );
}

const PARCHMENT: Stops = ['#fff8e4', '#d3ba8c'];

function GateArt() {
  const id = useId();
  const [gold, brass, stone] = [`url(#${id}g)`, `url(#${id}b)`, `url(#${id}p)`];
  const edge = { stroke: INK, strokeWidth: 1.6, strokeLinejoin: 'round' } as const;
  return (
    <>
      <defs>
        <Shade id={`${id}g`} stops={GOLD} />
        <Shade id={`${id}b`} stops={BRASS} />
        <Shade id={`${id}p`} stops={PARCHMENT} />
      </defs>
      <path d="M4 45V17l4-3V7h7v5h5V5h8v7h5V7h7v7l4 3v28z" fill={stone} {...edge} />
      <path d="M12 45V28c0-7 5-12 12-12s12 5 12 12v17z" fill={brass} {...edge} />
      <path d="M18 19v26M24 16v29M30 19v26" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12 27h24v4H12zM12 37h24v4H12z" fill={gold} {...edge} strokeWidth="1.1" />
      {[29, 39].flatMap((y) => [16, 32].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.7" fill={gold} {...edge} strokeWidth="0.9" />))}
    </>
  );
}

const GLYPHS: Record<string, ReactNode> = {
  // A compass rose in a brass ring: the guided match shows the way.
  compass: (
    <>
      <circle className="tow-ic-b" cx="24" cy="24" r="21" />
      <circle className="tow-ic-a" cx="24" cy="24" r="17" />
      <path className="tow-ic-b" d="M35 13l-7.5 11L24 20.5zM35 35l-11-7.5 3.5-3.5zM13 35l7.5-11 3.5 3.5zM13 13l11 7.5-3.5 3.5z" />
      <path className="tow-ic-c" d="M24 4l5 20h-5zM44 24l-20 5v-5zM24 44l-5-20h5zM4 24l20-5v5z" />
      <path className="tow-ic-b" d="M24 4l-5 20h5zM44 24l-20-5v5zM24 44l5-20h-5zM4 24l20 5v-5z" />
      <circle className="tow-ic-c" cx="24" cy="24" r="3.6" />
      <circle className="tow-ic-b" cx="24" cy="24" r="1.6" />
    </>
  ),
  // A rolled charter under a wax seal: the saved matches.
  scroll: (
    <>
      <path className="tow-ic-a" d="M11 10h26v30H11z" />
      <path className="tow-ic-b" d="M16 17h16v2.4H16zM16 23h16v2.4H16zM16 29h9v2.4h-9z" />
      <rect className="tow-ic-c" x="6" y="5" width="36" height="8" rx="4" />
      <circle className="tow-ic-b" cx="10" cy="9" r="2" />
      <circle className="tow-ic-b" cx="38" cy="9" r="2" />
      <rect className="tow-ic-c" x="8" y="37" width="28" height="7" rx="3.5" />
      <path className="tow-ic-s" d="M31 37l-3 10 4-2 2 3 3-9zM37 37l3 10-4-2-2 3-1-9z" />
      <circle className="tow-ic-s" cx="35" cy="34" r="8" />
      <circle className="tow-ic-c" cx="35" cy="34" r="3.4" />
    </>
  ),
  // A barred castle gate between its towers: the way out to the in-game menu.
  menu: <GateArt />,
  // A millwright's cogwheel with square teeth and four spokes: the settings.
  gear: (
    <>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((turn) => (
        <rect key={turn} className="tow-ic-c" x="20" y="2.5" width="8" height="10" rx="1.2" transform={`rotate(${turn} 24 24)`} />
      ))}
      <circle className="tow-ic-c" cx="24" cy="24" r="16" />
      <circle className="tow-ic-b" cx="24" cy="24" r="11.5" />
      <path className="tow-ic-a" d="M22 12.5h4v23h-4zM12.5 22h23v4h-23z" />
      <circle className="tow-ic-a" cx="24" cy="24" r="5.5" />
      <circle className="tow-ic-b" cx="24" cy="24" r="2.2" />
    </>
  ),
  speaker: (
    <>
      <path className="tow-ic-a" d="M8 18h8l10-8v28l-10-8H8z" />
      <path className="tow-ic-l" d="M32 18c3 3 3 9 0 12M37 13c6 6 6 16 0 22" />
    </>
  ),
  // A doorway with its door swung open and an arrow on the way out: leaving the match.
  exit: (
    <>
      <path className="tow-ic-b" d="M6 6h24v12h-4v-8H10v28h16v-8h4v12H6z" />
      <path className="tow-ic-a" d="M10 10l14 4v30l-14-6z" />
      <circle className="tow-ic-b" cx="20" cy="27" r="1.8" />
      <path className="tow-ic-c" d="M28 21h8v-6l10 9-10 9v-6h-8z" />
    </>
  ),
  // Waves on open water.
  water: (
    <>
      <path className="tow-ic-a" d="M4 14c5-4 9-4 14 0s9 4 14 0 9-4 12 0v8c-3-4-7-4-12 0s-9 4-14 0-9-4-14 0z" />
      <path className="tow-ic-c" d="M4 28c5-4 9-4 14 0s9 4 14 0 9-4 12 0v8c-3-4-7-4-12 0s-9 4-14 0-9-4-14 0z" />
    </>
  ),
  // A globe with its lines: the game's language.
  globe: (
    <>
      <circle className="tow-ic-a" cx="24" cy="24" r="20" />
      <path d="M4 24h40M24 4v40M24 4c-13 10-13 30 0 40M24 4c13 10 13 30 0 40" fill="none" stroke="rgb(0 0 0 / 55%)" strokeWidth="3" />
    </>
  ),
  // An open eye: what is drawn on screen.
  eye: (
    <>
      <path className="tow-ic-a" d="M3 24C9 14 16 10 24 10s15 4 21 14c-6 10-13 14-21 14S9 34 3 24z" />
      <circle className="tow-ic-b" cx="24" cy="24" r="8.5" />
      <circle className="tow-ic-c" cx="24" cy="24" r="3.5" />
    </>
  ),
  // A sheet with a quill over it: writing the match down.
  quill: (
    <>
      <path className="tow-ic-a" d="M6 10h24v32H6z" />
      <path className="tow-ic-b" d="M10 18h14v2.5H10zM10 24h12v2.5H10zM10 30h8v2.5h-8z" />
      <path className="tow-ic-c" d="M44 3C32 6 24 15 21 31l3.5 1.5C28 20 35 12 44 3z" />
      <path className="tow-ic-b" d="M21 31l-3 9 6.5-7.5z" />
    </>
  ),
  // A shield split in two: the match is lost.
  fallen: (
    <>
      <path className="tow-ic-c" d="M4 6h18l-4 11 6 7-6 9 3 12C11 40 4 33 4 24z" />
      <path className="tow-ic-b" d="M8 10h9l-3 8 6 6-6 9 1 6C10 35 8 30 8 24z" />
      <g transform="rotate(9 34 40)">
        <path className="tow-ic-c" d="M27 5h18v18c0 9-7 17-18 22l-3-12 6-9-6-7z" />
        <path className="tow-ic-b" d="M30 9h11v14c0 7-4 12-11 16l-1-6 6-9-6-7z" />
      </g>
    </>
  ),
  // Two crossed swords: a skirmish.
  sword: (
    <>
      {[45, -45].map((turn) => (
        <g key={turn} transform={`rotate(${turn} 24 24)`}>
          <path className="tow-ic-a" d="M21 8l3-7 3 7v25h-6z" />
          <path className="tow-ic-b" d="M23.2 9h1.6v22h-1.6z" />
          <rect className="tow-ic-c" x="15" y="32" width="18" height="4" rx="2" />
          <path className="tow-ic-b" d="M22 36h4v6h-4z" />
          <circle className="tow-ic-c" cx="24" cy="44" r="3" />
        </g>
      ))}
    </>
  ),
  // A war banner on its lance, flying onward: continue the march.
  resume: (
    <>
      <path className="tow-ic-b" d="M9 9h4v37H9z" />
      <path className="tow-ic-c" d="M11 1l4.5 6L11 11 6.500 7z" />
      <path className="tow-ic-a" d="M13 10h31l-8 11 8 11H13z" />
      <path className="tow-ic-c" d="M13 10h31l-2.200 3H13zM13 29h28.800l2.200 3H13z" />
      <path className="tow-ic-b" d="M21 14.500L33 21l-12 6.500z" />
    </>
  ),
};

export function MenuGlyph({ id, className }: { id: string; className?: string | undefined }) {
  return <Glyph className={className}>{GLYPHS[id] ?? null}</Glyph>;
}

const AGE: Record<string, ReactNode> = {
  // A flint spearhead bound to a shaft.
  ancient: (
    <>
      <path className="tow-ic-b" d="M22 44V20h4v24z" />
      <path className="tow-ic-a" d="M24 4c6 6 8 12 6 18-2 2-4 3-6 3s-4-1-6-3c-2-6 0-12 6-18z" />
      <path className="tow-ic-c" d="M20 20h8v3h-8zM20 25h8v3h-8z" />
    </>
  ),
  // A column with capital and base.
  classical: (
    <>
      <path className="tow-ic-b" d="M8 40h32v4H8zM10 8h28v4H10z" />
      <path className="tow-ic-a" d="M12 12h24v4H12zM14 16h20v24H14z" />
      <path className="tow-ic-c" d="M18 18h2v20h-2zM23 18h2v20h-2zM28 18h2v20h-2z" />
    </>
  ),
  // A crenellated keep.
  medieval: (
    <>
      <path className="tow-ic-b" d="M8 44V16h32v28z" />
      <path className="tow-ic-a" d="M8 16V8h5v4h5V8h6v4h6V8h5v4h5V8h0v8z" />
      <path className="tow-ic-a" d="M12 44V20h24v24z" />
      <path className="tow-ic-b" d="M20 44V32h8v12zM16 24h4v5h-4zM28 24h4v5h-4z" />
      <path className="tow-ic-c" d="M23 12V4l6 2-6 2z" />
    </>
  ),
  // A cannon on its carriage.
  gunpowder: (
    <>
      <path className="tow-ic-a" d="M6 22l30-10 3 6-28 12z" />
      <path className="tow-ic-b" d="M20 26l10 12h-8l-6-8z" />
      <circle className="tow-ic-b" cx="30" cy="38" r="6" />
      <circle className="tow-ic-c" cx="30" cy="38" r="2.2" />
      <path className="tow-ic-c" d="M38 10l4-4 1 3-3 3z" />
    </>
  ),
};

export function AgeIcon({ id, className }: { id: string; className?: string | undefined }) {
  return <Glyph className={className}>{AGE[id] ?? <circle className="tow-ic-a" cx="24" cy="24" r="12" />}</Glyph>;
}

Object.assign(GLYPHS, {
  pause: (
    <>
      <path className="tow-ic-a" d="M12 8h8v32h-8zM28 8h8v32h-8z" />
    </>
  ),
  play: (
    <>
      <path className="tow-ic-a" d="M14 6l26 18-26 18z" />
    </>
  ),
  // An armillary sphere, the scholar's model of the heavens: the tech tree.
  tree: <ArmillaryArt />,
  // A star in a victor's laurel: the score.
  trophy: <LaurelArt />,
  // Two clasped rings: a pact.
  pact: (
    <>
      <circle className="tow-ic-l" cx="18" cy="24" r="10" />
      <circle className="tow-ic-l" cx="30" cy="24" r="10" />
      <circle className="tow-ic-c" cx="24" cy="24" r="2.5" />
    </>
  ),
  // Two shields side by side: the other players.
  players: (
    <>
      <path className="tow-ic-c" d="M22 3h23v19c0 9-5 15-11.500 18C27 37 22 31 22 22z" />
      <path className="tow-ic-b" d="M25 6h17v16c0 7-3.500 11.500-8.500 14.500-5-3-8.500-7.500-8.500-14.500z" />
      <path className="tow-ic-c" d="M3 11h25v20c0 9-5.500 14-12.500 16C8.500 45 3 40 3 31z" />
      <path className="tow-ic-a" d="M6 14h19v17c0 7-4 11-9.500 13C10 42 6 38 6 31z" />
      <path className="tow-ic-b" d="M6 33l9.500-10L25 33v-7l-9.500-10L6 26z" />
    </>
  ),
  // A folded map.
  map: (
    <>
      <path className="tow-ic-a" d="M6 12l12-4 12 4 12-4v28l-12 4-12-4-12 4z" />
      <path className="tow-ic-b" d="M18 8v28l12 4V12z" />
      <path className="tow-ic-l" d="M10 30c4-6 8-6 12-2s8 4 12-2" />
      <circle className="tow-ic-c" cx="36" cy="18" r="2.5" />
    </>
  ),
});

/** Team colours for the format diagram: the human's team first. */
const TEAM_FILLS = ['#e8b94a', '#8fc4e5', '#e8675e', '#8ee59a'];

/** A row of shields, one per side; sides on one team share a colour and stand together. */
export function FormatIcon({ format, className }: { format: MatchFormat; className?: string | undefined }) {
  const teams = format.teams ?? Array.from({ length: format.players }, (_, i) => i);
  const order = Array.from({ length: format.players }, (_, i) => i).sort((a, b) => teams[a]! - teams[b]! || a - b);
  const w = 64;
  const step = w / format.players;
  return (
    <svg viewBox={`0 0 ${w} 32`} className={className ?? 'tow-icon'} aria-hidden="true" focusable="false">
      {order.map((side, i) => {
        const x = step * i + step / 2;
        const gap = format.teams && i > 0 && teams[order[i - 1]!] !== teams[side] ? 1 : 0;
        return (
          <g key={side} transform={`translate(${x + gap * 2} 0)`}>
            {gap === 1 && <rect x={-step / 2 - 1} y={4} width={1.5} height={24} fill="rgba(255,255,255,0.35)" />}
            <path d="M-6 6h12v10c0 5-3 8-6 10-3-2-6-5-6-10z" fill={TEAM_FILLS[teams[side]! % TEAM_FILLS.length]} stroke="rgba(0,0,0,0.45)" strokeWidth="1" />
            {side === 0 && <circle cx="0" cy="14" r="2" fill="#1d1708" />}
          </g>
        );
      })}
    </svg>
  );
}
