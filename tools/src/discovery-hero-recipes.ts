/**
 * Heroes of the Age of Discovery (decisions 0076, 0086): generals of about
 * 1700, one look per nation. Hats tell the nation from above, the silk on the
 * back and the coat the side; hero-rigs.ts puts the dress on figures as for
 * the ages before.
 */
import type { Part } from './asset-recipes.js';
import { BRASS, BUFF, FELT_BLACK, OXBLOOD, POWDER, baldric, baton, chart, coat, cockade, colours, cravat, cuffed, epaulette, featherEdge, gorget, jingasa, kaftan, kataginu, kavuk, lyingPlume, palash, periwig, queue, smallSword, spontoon, spyglass, tricorn } from './discovery-dress.js';
import {
  BLACK, CREAM, DARK_FUR, FUR, GOLD, HAND, STEEL, TEAM, WHITE, arc, backFlags, beard, blade, box, disc, feather, frogs, hilt, horsetail, katana, lamellar, neckGuard, pair, pole, sabre, shoulder, skirts, sleeve, spired, squareShoulder, taper, tassel, turned, type HeroLook,
} from './hero-recipes.js';

const KHAN = '#2f6fa8';
const PINE = '#2f5a41';
const NAVY = '#2f3550';
const PEACOCK = '#2f8f7a';
const LACQUER = '#1f1d24';

/** A cloak thrown back over the shoulders in the side's colour, with a collar and a gold hem. */
const mantleOf = (lining: string, long = 0.42): Part[] => [
  taper(0.66, 0.05, 0.44, 0.05, long, WHITE, 0, 0.43 - long, -0.3 - long * 0.16, { rx: 11, ...TEAM }), taper(0.675, 0.055, 0.64, 0.055, 0.05, GOLD, 0, 0.425 - long, -0.303 - long * 0.16, { rx: 11 }), taper(0.52, 0.4, 0.4, 0.3, 0.07, lining, 0, 0.405, -0.05),
];
/** Three horsetails, the mark of a vizier: the tallest under its crescent, one leaning out on each side. */
const tugs: readonly Part[] = [...horsetail(CREAM, true, 1.5), ...pair((x) => horsetail('#c9302c', false, 1.12).slice(0, 4).map((p): Part => ({ ...p, p: [(p.p?.[0] ?? 0) + x * (0.1 + ((p.p?.[1] ?? 0) - 0.2) * 0.2), p.p?.[1] ?? 0, (p.p?.[2] ?? 0) - 0.03], rz: -x * 11 })))];
export const DISCOVERY_HEROES: Readonly<Record<string, HeroLook>> = {
  // A captain-general: full wig, hat laced in gold, a spyglass.
  england: {
    face: 'male-d', head: [...tricorn(FELT_BLACK, GOLD, { r: 0.57 }), ...cockade(), ...periwig('#8a5a34')],
    body: [...coat(BUFF, GOLD, 0.21), ...baldric(WHITE, GOLD, 1, { team: true }), ...cravat(), ...gorget(STEEL), ...mantleOf(OXBLOOD), ...colours(CREAM)],
    arms: (s) => [...cuffed(s, BUFF, GOLD), ...epaulette(s, GOLD)], right: smallSword(0.74), left: spyglass(),
  },
  // A vizier of the Tulip Era: the tall white cap with its band of gold, a robe lined with sable.
  turkiye: {
    face: 'male-b', head: [...kavuk(0.56, CREAM, OXBLOOD, GOLD), turned([[0.06, 0], [0.05, 0.03]], '#2f9a6a', [0.2, 0.84, 0.3], { rx: 80, ry: 34, sides: 7 }), feather(0.21, 0.88, 0.29, 0.4, CREAM, -8, -8), feather(0.19, 0.88, 0.3, 0.3, '#c9302c', 6, -8), beard('#3a2a20', 0.2)],
    body: [...kaftan('#f0e2b8', DARK_FUR, 0.22), ...frogs(0.13), box(0.485, 0.08, 0.395, '#c9302c', 0, 0.19, -0.03), box(0.12, 0.1, 0.03, GOLD, 0, 0.18, 0.18), taper(0.62, 0.48, 0.42, 0.34, 0.1, DARK_FUR, 0, 0.375, -0.04), ...mantleOf(DARK_FUR, 0.42), ...tugs],
    arms: (s) => sleeve(s, '#f0e2b8', DARK_FUR), right: sabre(), left: [box(0.03, 0.34, 0.03, GOLD, 0.37, -0.02, 0.06), turned([[0.03, 0], [0.09, 0.05], [0.09, 0.11], [0.03, 0.17]], GOLD, [0.37, 0.3, 0.06], { sides: 8 })],
  },
  // A marshal: hat edged in white feathers, breastplate over blue and gold, the baton of lilies.
  france: {
    face: 'male-b', head: [...tricorn('#2f3a63', GOLD, { r: 0.57 }), ...featherEdge(CREAM, 0.57), ...cockade(0.24, 0.79, 0.2, 50), ...periwig('#cfc6b4', 0.46), taper(0.02, 0.04, 0.12, 0.05, 0.03, '#5a4632', 0, 0.485, 0.24)],
    body: [...coat(CREAM, GOLD, 0.22), taper(0.45, 0.375, 0.49, 0.39, 0.2, STEEL, 0, 0.235, -0.03), box(0.48, 0.03, 0.395, GOLD, 0, 0.41, -0.03), ...([[-0.12, 0.33], [0.12, 0.33], [0, 0.26]] as const).map(([x, y]) => taper(0.03, 0.02, 0.085, 0.02, 0.075, GOLD, x, y, 0.17)), box(0.5, 0.08, 0.41, WHITE, 0, 0.175, -0.03, TEAM), ...cravat(), ...mantleOf(CREAM), ...colours(GOLD)],
    arms: (s) => [...cuffed(s, '#2f3a63', GOLD), ...epaulette(s, GOLD)], right: smallSword(0.76), left: baton('#2f4f9e'),
  },
  // A general of the drill square: powdered queue, silver-laced hat, gorget and half-pike.
  germany: {
    face: 'male-b', head: [...tricorn(FELT_BLACK, '#d9dee4', { r: 0.5 }), ...cockade(0.2, 0.78, 0.24, 40), ...lyingPlume('#b3302b', -1), ...queue(POWDER), ...pair((x) => [box(0.12, 0.045, 0.05, POWDER, x * 0.07, 0.49, 0.22, { rz: -x * 10 })])],
    body: [...coat(BUFF, '#d9dee4', 0.21, BUFF), ...pair((x) => [taper(0.15, 0.03, 0.1, 0.03, 0.2, '#a8322a', x * 0.15, 0.225, 0.158, { rz: x * 5 })]), ...baldric(WHITE, '#d9dee4', -1, { team: true }), ...gorget(BRASS), turned([[0.05, 0], [0.045, 0.02]], GOLD, [0.14, 0.3, 0.18], { rx: 90, sides: 8 }), ...mantleOf('#a8322a'), ...colours(BLACK)],
    arms: (s) => [...cuffed(s, '#a8322a', '#d9dee4'), ...epaulette(s, '#d9dee4')], right: spontoon(1.2), left: [box(0.05, 0.05, 0.4, CREAM, 0.37, 0.08, 0.1), box(0.1, 0.07, 0.12, BUFF, 0.37, 0.06, -0.06)],
  },
  // A khan of the high steppe, mounted: a hat of sable and red silk with a peacock's plume, gilded scales over blue.
  mongolia: {
    face: 'male-f', head: [turned([[0.34, 0], [0.45, 0.08], [0.47, 0.2]], DARK_FUR, [0, 0.67, 0], { sides: 12 }), turned([[0.465, 0], [0.34, -0.05]], DARK_FUR, [0, 0.865, 0], { sides: 12, open: true }), turned([[0.4, 0], [0.3, 0.12], [0.12, 0.28], [0.04, 0.34]], '#c9382f', [0, 0.79, 0]), ...[0, 60, 120, 180, 240, 300].map((d) => { const a = (d * Math.PI) / 180; return box(0.025, 0.3, 0.02, GOLD, Math.sin(a) * 0.33, 0.8, Math.cos(a) * 0.33, { ry: d, rx: -48 }); }), turned([[0.045, 0], [0.07, 0.04], [0.03, 0.1], [0.012, 0.17]], GOLD, [0, 1.12, 0], { sides: 7 }), taper(0.05, 0.03, 0.15, 0.02, 0.4, PEACOCK, 0, 1.0, -0.1, { rx: -112 }), beard(BLACK, 0.12), taper(0.09, 0.07, 0.1, 0.08, 0.34, BLACK, 0, 0.2, -0.3, { rx: 5 })],
    body: [...lamellar(GOLD, KHAN), disc(0.13, STEEL), ...skirts(KHAN, GOLD, 0.2), box(0.49, 0.07, 0.4, '#d98a2b', 0, 0.19, -0.03), taper(0.6, 0.46, 0.42, 0.34, 0.09, CREAM, 0, 0.385, -0.04), ...mantleOf(CREAM), ...colours(GOLD, 1.45)],
    arms: (s) => [...sleeve(s, KHAN, CREAM), ...squareShoulder(s, GOLD, KHAN)], right: pole(1.2, tassel(0.98, '#c9382f'), box(0.1, 0.05, 0.09, GOLD, HAND[0], 1.1, HAND[2]), ...blade([HAND[0], 1.13, HAND[2]], 0.32, 3, 10, 0.09, 0.01)), left: arc([0.17, 0.3, 0.22], 0.33, 12, 168, 8, 0.05, '#a8542f'),
  },
  // A banner commander: the spiked helmet with its tall red tube, a studded coat with gilt dragons, round shoulder plates.
  china: {
    face: 'male-f', head: [...spired('#33333c', GOLD, 0.42), ...[0, 60, 120, 180, 240, 300].map((d) => { const a = ((d + 30) * Math.PI) / 180; return box(0.03, 0.26, 0.02, GOLD, Math.sin(a) * 0.32, 0.72, Math.cos(a) * 0.32 - 0.01, { ry: d + 30, rx: -30 }); }), turned([[0.06, 0], [0.08, 0.04], [0.03, 0.09]], GOLD, [0, 1.06, -0.01], { sides: 8 }), turned([[0.022, 0], [0.022, 0.34]], GOLD, [0, 1.12, -0.01], { sides: 6 }), turned([[0.03, 0], [0.11, 0.05], [0.1, 0.17], [0.03, 0.24]], '#c9302c', [0, 1.26, -0.01], { sides: 8 }), taper(0.03, 0.02, 0, 0.02, 0.14, GOLD, 0, 1.46, -0.01), box(0.34, 0.035, 0.12, GOLD, 0, 0.7, 0.32, { rx: 14 }), ...neckGuard('#e3b23c', 0.12), beard(BLACK, 0.16)],
    body: [taper(0.5, 0.4, 0.46, 0.37, 0.24, '#e3b23c', 0, 0.21, -0.03), ...[0.25, 0.32, 0.39].flatMap((y) => [-0.18, -0.06, 0.06, 0.18].map((x) => box(0.026, 0.026, 0.02, GOLD, x, y, 0.166))), disc(0.12, STEEL), turned([[0.135, 0], [0.135, 0.02]], GOLD, [0, 0.34, 0.153], { rx: 90 }), { lathe: [[0.34, 0], [0.25, 0.21]], sides: 10, color: WHITE, team: true, open: true, p: [0, 0.02, -0.03] }, { lathe: [[0.355, 0], [0.34, 0.05]], sides: 10, color: '#e3b23c', open: true, p: [0, 0.012, -0.03] }, box(0.49, 0.06, 0.41, KHAN, 0, 0.2, -0.03), box(0.17, 0.2, 0.03, '#e3b23c', 0, 0.04, 0.255, { rx: -20 }), ...mantleOf('#c9302c'), ...backFlags(5)],
    arms: (s) => [...sleeve(s, '#e3b23c', KHAN), ...shoulder(s, '#33333c', GOLD), turned([[0.17, 0], [0.16, 0.03]], GOLD, [s * 0.23, 0.3, -0.01], { sides: 10 })], right: [...hilt(0.15, GOLD), box(0.03, 0.14, 0.03, '#c9302c', HAND[0], -0.16, HAND[2] + 0.03), ...blade([HAND[0], 0.19, HAND[2]], 0.72, 4, 9, 0.075, 0.008)],
  },
  // A lord of Edo: black war hat, a surcoat with stiff wings, two swords and a signal tassel.
  japan: {
    face: 'male-f', head: [...jingasa(LACQUER, '#b5392c', 0.45, GOLD), ...neckGuard(NAVY, 0.08)],
    body: [...lamellar(NAVY, GOLD), ...skirts('#e9e2d2', GOLD, 0.2), ...kataginu(WHITE, GOLD, { team: true }), box(0.49, 0.07, 0.4, '#e9e2d2', 0, 0.19, -0.03), ...pair((x) => [turned([[0.05, 0], [0.045, 0.02]], GOLD, [x * 0.11, 0.36, 0.175], { rx: 90, sides: 8 })]), box(0.035, 0.035, 0.56, LACQUER, 0.24, 0.17, -0.12, { rx: 12, ry: -10 }), box(0.035, 0.035, 0.4, '#7c2f2a', 0.25, 0.21, -0.06, { rx: 10, ry: -8 }), ...mantleOf('#d9a032', 0.42), ...colours(CREAM, 1.4)],
    arms: (s) => [...sleeve(s, CREAM, NAVY), ...squareShoulder(s, NAVY, GOLD).slice(2)], right: katana(), left: [box(0.035, 0.36, 0.035, LACQUER, 0.37, -0.02, 0.06), box(0.06, 0.04, 0.06, GOLD, 0.37, 0.32, 0.06), turned([[0.04, 0], [0.11, 0.08], [0.13, 0.26], [0.06, 0.3]], '#f4efe2', [0.37, 0.34, 0.06], { sides: 8 })],
  },
  // A reforming general: green and red, the light-blue ribbon, a chart of new seas under his arm.
  russia: {
    face: 'male-b', head: [...tricorn('#2f4c38', GOLD, { r: 0.56 }), ...cockade(), ...lyingPlume(CREAM, -1), taper(0.6, 0.12, 0.58, 0.12, 0.26, '#3a2a20', 0, 0.44, -0.25), ...pair((x) => [box(0.05, 0.22, 0.2, '#3a2a20', x * 0.315, 0.46, -0.08), box(0.14, 0.045, 0.05, '#3a2a20', x * 0.07, 0.5, 0.225, { rz: x * 12 })])],
    body: [...coat('#b23a2c', GOLD, 0.22, '#7a4a2c'), taper(0.2, 0.04, 0.14, 0.04, 0.1, PINE, 0, 0.335, 0.15), ...baldric('#8fc1df', CREAM, 1), turned([[0.075, 0], [0.07, 0.02]], '#e6eaee', [-0.13, 0.3, 0.175], { rx: 90, sides: 8 }), box(0.03, 0.12, 0.012, BLACK, -0.13, 0.24, 0.198), taper(0.6, 0.46, 0.42, 0.34, 0.08, FUR, 0, 0.39, -0.04), ...mantleOf(FUR), ...colours('#e8f0f6')],
    arms: (s) => [...cuffed(s, '#b23a2c', GOLD), ...epaulette(s, GOLD)], right: palash(), left: chart(),
  },
};
