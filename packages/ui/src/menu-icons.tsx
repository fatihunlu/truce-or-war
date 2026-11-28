/**
 * Main menu artwork: nation flags, difficulty marks and small card glyphs.
 * Flags come from the content layers; everything else is our own.
 */
import type { ReactNode } from 'react';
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

const GLYPHS: Record<string, ReactNode> = {
  // Crossed banners under a laurel: the game's own mark.
  emblem: (
    <>
      <path className="tow-ic-b" d="M10 6l8 2-2 34-4 1z" />
      <path className="tow-ic-b" d="M38 6l-8 2 2 34 4 1z" />
      <path className="tow-ic-a" d="M14 8l14 30-3 2L12 10zM34 8L20 38l3 2 13-30z" />
      <path className="tow-ic-c" d="M24 12l3 6 6 1-4.5 4 1 6.5L24 26l-5.5 3.5 1-6.5-4.5-4 6-1z" />
      <path className="tow-ic-l" d="M6 40c6 4 30 4 36 0" />
    </>
  ),
  compass: (
    <>
      <circle className="tow-ic-b" cx="24" cy="24" r="18" />
      <circle className="tow-ic-a" cx="24" cy="24" r="14" />
      <path className="tow-ic-c" d="M24 10l4 12-4 12-4-12z" />
      <path className="tow-ic-b" d="M24 24l4-2-4-12z" />
      <circle className="tow-ic-b" cx="24" cy="24" r="2" />
    </>
  ),
  scroll: (
    <>
      <path className="tow-ic-b" d="M10 10h26v6H10z" />
      <path className="tow-ic-a" d="M12 12h24v28H12z" />
      <path className="tow-ic-c" d="M16 20h16v2H16zM16 26h16v2H16zM16 32h10v2H16z" />
      <path className="tow-ic-b" d="M10 36h28v4H10z" />
    </>
  ),
  // Three bars: the in-game menu (saves, settings, leaving the match).
  menu: (
    <>
      <rect className="tow-ic-a" x="7" y="10" width="34" height="5" rx="2.5" />
      <rect className="tow-ic-a" x="7" y="21.5" width="34" height="5" rx="2.5" />
      <rect className="tow-ic-a" x="7" y="33" width="34" height="5" rx="2.5" />
      <circle className="tow-ic-c" cx="9.5" cy="12.5" r="2.5" />
      <circle className="tow-ic-c" cx="9.5" cy="24" r="2.5" />
      <circle className="tow-ic-c" cx="9.5" cy="35.5" r="2.5" />
    </>
  ),
  gear: (
    <>
      <path
        className="tow-ic-a"
        d="M21 4h6l1 5 3 1 4-3 4 4-3 4 1 3 5 1v6l-5 1-1 3 3 4-4 4-4-3-3 1-1 5h-6l-1-5-3-1-4 3-4-4 3-4-1-3-5-1v-6l5-1 1-3-3-4 4-4 4 3 3-1z"
      />
      <circle className="tow-ic-b" cx="24" cy="24" r="7" />
      <circle className="tow-ic-c" cx="24" cy="24" r="3" />
    </>
  ),
  speaker: (
    <>
      <path className="tow-ic-a" d="M8 18h8l10-8v28l-10-8H8z" />
      <path className="tow-ic-l" d="M32 18c3 3 3 9 0 12M37 13c6 6 6 16 0 22" />
    </>
  ),
  sword: (
    <>
      <path className="tow-ic-a" d="M34 6l6 6-18 20-6-6z" />
      <path className="tow-ic-c" d="M14 28l6 6-3 3-6-6zM10 36l4 4-4 4-4-4z" />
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
  // A branching tree of knowledge.
  tree: (
    <>
      <path className="tow-ic-b" d="M23 44V22h2v22z" />
      <path className="tow-ic-l" d="M24 24l-10-8M24 24l10-8M14 16l-6-4M14 16l-2-8M34 16l6-4M34 16l2-8" />
      <circle className="tow-ic-c" cx="24" cy="26" r="4" />
      <circle className="tow-ic-a" cx="14" cy="16" r="3" />
      <circle className="tow-ic-a" cx="34" cy="16" r="3" />
      <circle className="tow-ic-a" cx="8" cy="12" r="2.2" />
      <circle className="tow-ic-a" cx="12" cy="8" r="2.2" />
      <circle className="tow-ic-a" cx="40" cy="12" r="2.2" />
      <circle className="tow-ic-a" cx="36" cy="8" r="2.2" />
    </>
  ),
  trophy: (
    <>
      <path className="tow-ic-c" d="M14 6h20v12c0 7-4 12-10 12S14 25 14 18z" />
      <path className="tow-ic-l" d="M14 10H8c0 7 3 11 8 12M34 10h6c0 7-3 11-8 12" />
      <path className="tow-ic-b" d="M22 30h4v6h-4z" />
      <path className="tow-ic-a" d="M16 36h16v4H16zM14 40h20v3H14z" />
    </>
  ),
  // Two clasped rings: a pact.
  pact: (
    <>
      <circle className="tow-ic-l" cx="18" cy="24" r="10" />
      <circle className="tow-ic-l" cx="30" cy="24" r="10" />
      <circle className="tow-ic-c" cx="24" cy="24" r="2.5" />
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
