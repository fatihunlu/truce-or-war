/**
 * The title screen's scene, our own, in the game's low-poly look: a valley
 * at sunset under faceted, snow-capped mountains. On the left hill stands a
 * town at peace with its windows lit, on the right a fortress with red
 * banners and watch fires: truce and war. Dark pines frame it, mist and
 * clouds drift, birds cross the sky. Drawn once from a fixed seed, so it
 * looks the same on every visit; layers shift a little with the pointer
 * (`--px`, `--py` on an ancestor) for depth.
 */
import { memo } from 'react';

const W = 1600;
const H = 900;
/** Where the light comes from: the sun sits behind the logo. */
const SUN_X = 800;

type Pt = readonly [number, number];

/** A small fixed-seed generator, so the scene is the same each time. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** A ridge line across the scene: a few long waves and some noise. */
function ridge(seed: number, base: number, amp: number, step: number, waves: readonly [number, number, number][]): Pt[] {
  const r = rng(seed);
  const pts: Pt[] = [];
  for (let x = -60; x <= W + 60; x += step * (0.7 + r() * 0.6)) {
    let y = base;
    for (const [len, a, phase] of waves) y -= Math.sin((x / len) * Math.PI * 2 + phase) * a;
    y -= (r() - 0.5) * amp;
    pts.push([x, y]);
  }
  return pts;
}

function mix(a: readonly number[], b: readonly number[], t: number): string {
  const c = a.map((v, i) => Math.round(v + (b[i]! - v) * Math.max(0, Math.min(1, t))));
  return `rgb(${c[0]} ${c[1]} ${c[2]})`;
}

function poly(points: readonly Pt[]): string {
  return points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

/**
 * Faceted mountains or hills: each ridge segment makes two triangles down to a
 * jittered middle row, shaded by whether the face turns toward the sun; below
 * that a plain fill to the base.
 */
function Facets({ seed, pts, depth, bottom, dark, light, snowLine }: { seed: number; pts: readonly Pt[]; depth: number; bottom: number; dark: number[]; light: number[]; snowLine?: number }) {
  const r = rng(seed);
  const mid = pts.map(([x, y]) => [x + (r() - 0.5) * 30, y + depth * (0.55 + r() * 0.45)] as Pt);
  const tris: { p: Pt[]; fill: string }[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const ma = mid[i]!;
    const mb = mid[i + 1]!;
    // A face rising toward the sun is lit; one falling away is in shade.
    const slope = (a[1] - b[1]) / (b[0] - a[0]);
    const toward = Math.sign(SUN_X - (a[0] + b[0]) / 2) || 1;
    const lit = 0.5 - slope * toward * 1.6 + (r() - 0.5) * 0.18;
    tris.push({ p: [a, b, ma], fill: mix(dark, light, lit) });
    tris.push({ p: [b, mb, ma], fill: mix(dark, light, lit * 0.7 + 0.1) });
    if (snowLine !== undefined && Math.min(a[1], b[1]) < snowLine) {
      const top = a[1] < b[1] ? a : b;
      const w = 12 + r() * 14;
      const h = 14 + r() * 16;
      tris.push({ p: [top, [top[0] - w, top[1] + h], [top[0] + w * 0.8, top[1] + h * 0.9]], fill: mix([196, 204, 210], [246, 240, 226], lit) });
    }
  }
  const body: Pt[] = [...mid, [W + 60, bottom], [-60, bottom]];
  return (
    <g>
      <polygon points={poly(body)} fill={mix(dark, light, 0.25)} />
      {tris.map((tri, i) => (
        <polygon key={i} points={poly(tri.p)} fill={tri.fill} stroke={tri.fill} strokeWidth="0.6" />
      ))}
    </g>
  );
}

/** A dark pine: stacked triangles on a short trunk. */
function pine(x: number, y: number, h: number): string {
  const w = h * 0.36;
  const tiers = [0, 0.3, 0.55];
  return tiers
    .map((t, i) => {
      const top = y - h + h * t;
      const bw = w * (1 - i * 0.18);
      return `M${x} ${top}L${x + bw} ${top + h * 0.5}L${x - bw} ${top + h * 0.5}Z`;
    })
    .join('');
}

function Forest({ seed, from, to, ground, min, max }: { seed: number; from: number; to: number; ground: (x: number) => number; min: number; max: number }) {
  const r = rng(seed);
  let d = '';
  for (let x = from; x < to; x += 9 + r() * 14) d += pine(x, ground(x) + r() * 8, min + r() * (max - min));
  return <path d={d} className="tow-scene-pines" />;
}

/** The town at peace: houses with lit windows, a pillared hall with a green banner, olive trees. */
function Town() {
  const houses: [number, number, number, number][] = [
    [-120, 4, 34, 26], [-84, -6, 30, 30], [-50, 2, 26, 22], [44, 0, 30, 26], [78, -4, 34, 30], [116, 6, 28, 22], [-150, 12, 26, 20], [146, 14, 24, 18],
  ];
  return (
    <g className="tow-scene-town" transform={`translate(330 ${(nearY(330) + 8).toFixed(1)}) scale(1.2)`}>
      {houses.map(([x, y, w, h], i) => (
        <g key={i}>
          <path className="tow-scene-build" d={`M${x} ${y + 30}h${w}v${-h - 30}l${-w / 2} ${-h * 0.55}l${-w / 2} ${h * 0.55}z`} />
          <rect className="tow-scene-window" x={x + w * 0.3} y={y - h * 0.62} width="4" height="5" />
          {i % 2 === 0 && <rect className="tow-scene-window" x={x + w * 0.62} y={y - h * 0.62} width="4" height="5" />}
        </g>
      ))}
      {/* The hall: steps, columns, a pediment. */}
      <path className="tow-scene-build" d="M-34 0h68v-6h-4v-4h-60v4h-4z" />
      <path className="tow-scene-build" d="M-28 -10h6v-34h-6zM-14 -10h6v-34h-6zM0 -10h6v-34h-6zM14 -10h6v-34h-6z" />
      <path className="tow-scene-build" d="M-34 -44h68l-34 -20z" />
      <path className="tow-scene-window tow-scene-glow" d="M-22 -12h36v-30h-36z" opacity="0.35" />
      <path className="tow-scene-pole" d="M0 -64v-34" />
      <path className="tow-scene-banner tow-scene-banner-truce" d="M1 -97h22l-5 7 5 7h-22z" />
      {/* Olive trees */}
      {[-180, -104, 104, 178].map((x, i) => (
        <g key={x}>
          <path className="tow-scene-build" d={`M${x - 1.5} ${14 + (i % 2) * 4}v-14h3v14z`} />
          <ellipse className="tow-scene-olive" cx={x} cy={-4 + (i % 2) * 4} rx="13" ry="9" />
        </g>
      ))}
      {/* Chimney smoke */}
      <path className="tow-scene-smoke" d="M-70 -44c-6 -14 8 -20 0 -34s6 -20 2 -30" />
      <path className="tow-scene-smoke tow-scene-smoke-2" d="M95 -40c-6 -12 8 -18 0 -30s6 -18 2 -26" />
    </g>
  );
}

/** The fortress at war: a curtain wall, towers, a keep, red banners and watch fires. */
function Fortress() {
  const crenels = (x: number, y: number, w: number) => {
    let d = '';
    for (let cx = x; cx < x + w - 4; cx += 9) d += `M${cx} ${y}h5v-6h-5z`;
    return d;
  };
  return (
    <g className="tow-scene-fort" transform={`translate(1270 ${(nearY(1270) + 10).toFixed(1)})`}>
      {/* Curtain wall */}
      <path className="tow-scene-build" d="M-150 40v-66h300v66z" />
      <path className="tow-scene-build" d={crenels(-150, -26, 300)} />
      {/* Towers with conical roofs */}
      {[-150, 120].map((x) => (
        <g key={x}>
          <path className="tow-scene-build" d={`M${x - 6} 40v-104h42v104z`} />
          <path className="tow-scene-build" d={`M${x - 10} -64h50l-25 -34z`} />
          <rect className="tow-scene-window" x={x + 11} y="-46" width="5" height="9" />
          <circle className="tow-scene-fire" cx={x + 15} cy="-70" r="4" />
        </g>
      ))}
      {/* The keep */}
      <path className="tow-scene-build" d="M-40 -26v-92h80v92z" />
      <path className="tow-scene-build" d={crenels(-40, -118, 80)} />
      <path className="tow-scene-build" d="M-12 -124v-34h24v34z" />
      <path className="tow-scene-build" d={crenels(-12, -158, 24)} />
      <rect className="tow-scene-window" x="-24" y="-96" width="6" height="11" />
      <rect className="tow-scene-window" x="18" y="-96" width="6" height="11" />
      <rect className="tow-scene-window" x="-3" y="-66" width="6" height="11" />
      <path className="tow-scene-gate" d="M-14 14v-26a14 14 0 0 1 28 0v26z" />
      {/* Banners */}
      <path className="tow-scene-pole" d="M0 -164v-40M-129 -98v-30M141 -98v-30" />
      <path className="tow-scene-banner tow-scene-banner-war" d="M1 -203h26l-6 8 6 8h-26z" />
      <path className="tow-scene-banner tow-scene-banner-war tow-scene-banner-2" d="M-128 -127h18l-4 6 4 6h-18z" />
      <path className="tow-scene-banner tow-scene-banner-war tow-scene-banner-3" d="M142 -127h18l-4 6 4 6h-18z" />
    </g>
  );
}

/** A flock: a few birds as soft V strokes. */
function Flock() {
  const birds: [number, number, number][] = [[0, 0, 1], [22, 8, 0.8], [40, -4, 0.9], [-18, 12, 0.7], [60, 14, 0.75]];
  return (
    <g className="tow-scene-flock">
      {birds.map(([x, y, s], i) => (
        <path key={i} className="tow-scene-bird" d={`M${x - 7 * s} ${y - 3 * s}q${4 * s} ${-1 * s} ${7 * s} ${3 * s}q${3 * s} ${-4 * s} ${7 * s} ${-3 * s}`} />
      ))}
    </g>
  );
}

const BACK = ridge(5, 420, 24, 52, [[1300, 60, 2.2], [460, 30, 0.9]]);
const FAR = ridge(7, 470, 64, 34, [[900, 84, 0.6], [380, 40, 1.9], [170, 18, 0.2]]);
const MID = ridge(19, 560, 18, 70, [[1100, 34, 2.4], [420, 22, 0.4]]);
/** The near ground: a hill each side for the town and the fortress, the valley low between them. */
const NEAR: Pt[] = (() => {
  const r = rng(31);
  const hill = (x: number, at: number, h: number, w: number) => h * Math.exp(-(((x - at) / w) ** 2));
  const pts: Pt[] = [];
  for (let x = -60; x <= W + 60; x += 60 + r() * 50) pts.push([x, 730 - hill(x, 300, 160, 420) - hill(x, 1290, 170, 420) + (r() - 0.5) * 12]);
  return pts;
})();

/** The near ground's height at x, for the hills the town and fortress stand on and the pines. */
function nearY(x: number): number {
  for (let i = 0; i + 1 < NEAR.length; i++) {
    const [ax, ay] = NEAR[i]!;
    const [bx, by] = NEAR[i + 1]!;
    if (x >= ax && x <= bx) return ay + ((by - ay) * (x - ax)) / (bx - ax);
  }
  return NEAR[NEAR.length - 1]![1];
}

/** The whole scene, drawn once. */
export const TitleScene = memo(function TitleScene({ className }: { className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      <div className="tow-scene-sky" />
      <div className="tow-scene-rays" />
      <svg className="tow-scene-layer tow-scene-far" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" focusable="false">
        <defs>
          <linearGradient id="tow-scene-haze" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="rgb(240 170 104)" stopOpacity="0" />
            <stop offset="1" stopColor="rgb(240 170 104)" stopOpacity="0.55" />
          </linearGradient>
          <radialGradient id="tow-scene-lake" cx="0.5" cy="0.4" r="0.6">
            <stop offset="0" stopColor="rgb(255 226 160)" />
            <stop offset="0.5" stopColor="rgb(222 140 86)" />
            <stop offset="1" stopColor="rgb(70 60 70)" />
          </radialGradient>
          <linearGradient id="tow-scene-mist" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="rgb(230 176 128)" stopOpacity="0" />
            <stop offset="0.6" stopColor="rgb(230 176 128)" stopOpacity="0.3" />
            <stop offset="1" stopColor="rgb(230 176 128)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g className="tow-scene-clouds">
          <ellipse cx="240" cy="180" rx="200" ry="14" />
          <ellipse cx="330" cy="168" rx="110" ry="12" />
          <ellipse cx="1300" cy="140" rx="230" ry="15" />
          <ellipse cx="1180" cy="156" rx="120" ry="10" />
        </g>
        <Facets seed={2} pts={BACK} depth={90} bottom={H} dark={[104, 92, 116]} light={[224, 164, 128]} snowLine={360} />
        <rect fill="url(#tow-scene-haze)" x="-60" y="330" width={W + 120} height="180" />
        <Facets seed={3} pts={FAR} depth={110} bottom={H} dark={[48, 52, 74]} light={[196, 132, 100]} snowLine={392} />
        <rect fill="url(#tow-scene-haze)" x="-60" y="420" width={W + 120} height="200" />
      </svg>
      <svg className="tow-scene-layer tow-scene-mid" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" focusable="false">
        <Facets seed={11} pts={MID} depth={70} bottom={H} dark={[24, 40, 34]} light={[104, 112, 64]} />
        <ellipse fill="url(#tow-scene-lake)" cx="800" cy="612" rx="460" ry="30" />
        <path className="tow-scene-glint" d="M640 604h90M760 612h140M930 606h70M690 620h60M850 626h80" />
        <rect className="tow-scene-mist" fill="url(#tow-scene-mist)" x="-60" y="500" width={W + 120} height="140" />
        <g className="tow-scene-flock-path">
          <Flock />
        </g>
      </svg>
      <svg className="tow-scene-layer tow-scene-near" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" focusable="false">
        <Facets seed={23} pts={NEAR} depth={60} bottom={H} dark={[12, 20, 16]} light={[42, 56, 36]} />
        <Town />
        <Fortress />
        <Forest seed={41} from={-40} to={150} ground={(x) => nearY(x) + 40} min={70} max={150} />
        <Forest seed={43} from={1470} to={1650} ground={(x) => nearY(x) + 40} min={70} max={150} />
        <Forest seed={47} from={150} to={240} ground={(x) => nearY(x) + 20} min={30} max={60} />
        <Forest seed={53} from={1400} to={1470} ground={(x) => nearY(x) + 20} min={30} max={60} />
      </svg>
      <div className="tow-scene-shade" />
    </div>
  );
});

/** A corner of the menu's gold frame: a double line ending in a curl, drawn for the top left and turned for the others. */
export function FrameCorner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <path className="tow-frame-line" d="M3 46V16C3 8.8 8.8 3 16 3h30" />
      <path className="tow-frame-line tow-frame-thin" d="M9 46V18c0-5 4-9 9-9h28" />
      <path className="tow-frame-gold" d="M3 3l5 0 0 5-5 0z" transform="rotate(45 5.5 5.5)" />
      <path className="tow-frame-line" d="M15 15c4-4 9-2 9 2s-5 5-6 2" />
    </svg>
  );
}

/** The crest over the menu: a gold ring on dark green, an olive branch crossed with a sword. */
export function Crest({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true" focusable="false">
      <path className="tow-crest-wing" d="M6 40l14-9v18zM74 40l-14-9v18z" />
      <circle className="tow-crest-ring" cx="40" cy="40" r="27" />
      <circle className="tow-crest-field" cx="40" cy="40" r="23" />
      <g transform="rotate(40 40 40)">
        <path className="tow-crest-blade" d="M38.4 22h3.2v26h-3.2zM40 17l1.6 5h-3.2z" />
        <path className="tow-crest-gold" d="M33 48h14v3H33zM38.5 51h3v7h-3z" />
        <circle className="tow-crest-gold" cx="40" cy="60" r="2.4" />
      </g>
      <g transform="rotate(-40 40 40)">
        <path className="tow-crest-stem" d="M40 60V20" />
        {[24, 31, 38, 45, 52].map((y, i) => (
          <ellipse key={y} className="tow-crest-leaf" cx={i % 2 === 0 ? 35.5 : 44.5} cy={y} rx="5" ry="2" transform={`rotate(${i % 2 === 0 ? 35 : -35} ${i % 2 === 0 ? 35.5 : 44.5} ${y})`} />
        ))}
      </g>
      <circle className="tow-crest-knot" cx="40" cy="40" r="3.4" />
    </svg>
  );
}

/** Sparks rising from the watch fires: fixed places and timings, so nothing is random per render. */
const EMBERS: readonly (readonly [left: number, delay: number, dur: number, size: number, drift: number])[] = [
  [6, 0, 9, 3, 30], [11, 3.2, 11, 2, -20], [17, 6.1, 8, 2.5, 24], [24, 1.4, 12, 2, -16], [72, 2.2, 10, 3, 26],
  [77, 5.6, 9, 2, -24], [81, 0.8, 11, 2.5, 18], [86, 4.1, 8.5, 2, -30], [91, 7.3, 10, 3, 22], [95, 2.9, 12, 2, -14],
  [34, 8.2, 13, 1.6, 12], [63, 9.4, 12, 1.6, -12],
];

export function Embers({ className }: { className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      {EMBERS.map(([left, delay, dur, size, drift], i) => (
        <span
          key={i}
          style={{ left: `${left}%`, width: size, height: size, animationDelay: `${delay}s`, animationDuration: `${dur}s`, ['--drift' as string]: `${drift}px` }}
        />
      ))}
    </div>
  );
}
