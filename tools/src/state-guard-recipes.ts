/**
 * The guards of the city-states (decision 0093): Spearman, Archer and
 * Swordsman of each of the eight cities in every age they stand guard in,
 * 'unit:<kind>_<city>@<age>'. They are put together like the soldiers of the
 * nations (foot-recipes.ts, discovery-army-recipes.ts), from the city's own
 * helmets, hats, shields and cloth. A city-state buys no levels, so there are
 * no pieces for them. The first four ages are drawn from what each city's
 * soldiers wore; the last is our own guess at what they would have come to.
 */
import { AGES, CITY_STATE } from '@truce-or-war/content';
import type { Part, Recipe } from './asset-recipes.js';
import { soldier, type Maker } from './army-gear.js';
import { bandolier, grenade, hanger, powderHorn } from './discovery-gear.js';
import { dressed, type Uniform } from './discovery-army-recipes.js';
import { BRASS, coat, crossBelts, cravat, kaftan } from './discovery-dress.js';
import { FOOT } from './foot-recipes.js';
import { BLACK, BRONZE, CREAM, DARK_FUR, FUR, GOLD, IRON, LEATHER, RED, STEEL, TEAM, WHITE, bowl, box, feather, neckGuard, nose, pair, sabre, spired, taper, turned } from './hero-recipes.js';
import { MAIL, bareHead, bascinet, bayonet, crest, morionBrim, over, straight, tuft, type Figure, type Nation } from './infantry-recipes.js';
import { musket } from './soldier-recipes.js';
import { BARE, band, browBand, brimmed, collar, crossed, fallingCap, furBrim, hood, locks, moustache, sash, softCap, tunic, wound } from './worker-recipes.js';

type Dress = readonly Part[];
type Four = readonly [Dress, Dress, Dress, Dress];

/** A city's dress: a nation's in the first four ages, and what its men wear in the last. */
interface CityDress {
  readonly nation: Pick<Nation, 'skin' | 'bearded' | 'trim' | 'sleeves' | 'legs' | 'laced' | 'square' | 'shields' | 'spearhead' | 'sword' | 'bow' | 'crest'> & { readonly helms: Four; readonly hats: Four };
  readonly last: { readonly uniform: Uniform; readonly hats: Readonly<Record<string, Dress>> };
}

const PURPLE = '#7d2a5c';
const INDIGO = '#27356e';
const INDIGO_PALE = '#4b62a8';
const TURQUOISE = '#2f9a94';
const BLUE_CLOTH = '#2f4f86';
const RATTAN = '#c9a25c';

/** Short black curls under a band in the side's colour. */
const CROPPED: Dress = [turned([[0.335, 0], [0.345, 0.08], [0.28, 0.18], [0.1, 0.23]], BLACK, [0, 0.66, -0.015]), ...browBand(WHITE, TEAM)];
/** A tall cap without a brim, wider at its top or narrower. */
const tallCap = (color: string, h: number, top: number, trim: string): Dress => [turned([[0.35, 0], [0.35, h * 0.45], [top, h], [top * 0.6, h + 0.03]], color, [0, 0.67, -0.01], { sides: 12 }), turned([[0.362, 0], [0.362, 0.05]], trim, [0, 0.67, -0.01], { sides: 12 })];
/** A helmet with a wide brim beaten down all round. */
const kettle = (metal: string, rim: string): Dress => [turned([[0.47, 0], [0.33, 0.09], [0.31, 0.2], [0.18, 0.3], [0, 0.33]], metal, [0, 0.66, -0.01], { sides: 12 }), turned([[0.48, 0], [0.475, 0.025]], rim, [0, 0.65, -0.01], { sides: 12 }), ...over(0.32, -70, 70, 0.05, 0.03, rim)];
/** A helmet that closes round the cheeks and leaves the face in a T. */
const barbute = (metal: string, rim: string): Dress => [turned([[0.335, 0], [0.34, 0.14], [0.25, 0.28], [0.06, 0.36]], metal, [0, 0.66, -0.02]), ...pair((x) => [box(0.17, 0.3, 0.1, metal, x * 0.21, 0.4, 0.21)]), box(0.05, 0.2, 0.05, rim, 0, 0.52, 0.29), ...neckGuard(metal)];
/** A cloth folded round the head and standing up in a point on one side, as the Malays tie it. */
const folded = (color: string, edge: string, tall = 0.24): Dress => [turned([[0.335, 0], [0.36, 0.06], [0.32, 0.15], [0.12, 0.18]], color, [0, 0.67, -0.01], { sides: 12 }), taper(0.3, 0.1, 0.02, 0.05, tall, color, 0.13, 0.77, 0.08, { rz: -16 }), taper(0.2, 0.05, 0.02, 0.03, tall * 0.8, edge, 0.13, 0.78, 0.145, { rz: -16 }), turned([[0.365, 0], [0.365, 0.03]], edge, [0, 0.7, -0.01], { sides: 12 })];
/** The turban of the Sahel, its end drawn over mouth and neck. */
const veiled = (cloth: string, cap: string, r = 0.41): Dress => [...wound(cloth, cap, r), box(0.5, 0.17, 0.06, cloth, 0, 0.4, 0.235), taper(0.62, 0.2, 0.5, 0.16, 0.24, cloth, 0, 0.4, -0.2)];
/** Squares of quilted cloth over breast and back, in several colours. */
const patches = (...colors: readonly string[]): Dress => [0.23, 0.32].flatMap((y, r) => [-0.12, 0, 0.12].flatMap((x, i) => [box(0.11, 0.08, 0.02, colors[(i + r) % colors.length]!, x, y, 0.162), box(0.11, 0.08, 0.02, colors[(i + r + 1) % colors.length]!, x, y, -0.222)]));

const DRESS: Readonly<Record<string, CityDress>> = {
  // Linen and bronze, the purple of its dyers, tall helmets and the falling cap of the Punic coast.
  carthage: {
    nation: {
      skin: 'tan', trim: PURPLE, sleeves: CREAM, legs: BARE.tan, laced: false,
      helms: [
        [...bowl(LEATHER, BRONZE, 0.24), ...moustache(BLACK), locks(BLACK)],
        [...spired(BRONZE, GOLD, 0.44), ...pair((x) => [box(0.05, 0.22, 0.17, BRONZE, x * 0.3, 0.46, 0.1)])],
        [...spired(BRONZE, PURPLE, 0.5), ...neckGuard(BRONZE), nose(GOLD)],
        [...spired(STEEL, GOLD, 0.54), ...neckGuard(MAIL), nose(GOLD)],
      ],
      hats: [bareHead(BLACK), [...fallingCap(PURPLE), band()], [...fallingCap(PURPLE), turned([[0.345, 0], [0.345, 0.05]], GOLD, [0, 0.67, -0.01])], [...bowl(BRONZE, GOLD, 0.26), ...neckGuard(PURPLE)]],
      crest: (t) => crest(0.36 + t * 0.03, GOLD, 0.17), shields: ['round', 'oval', 'round'], spearhead: 'leaf', sword: straight, bow: [0.66, 48, '#9a6236'],
    },
    last: {
      uniform: { legs: CREAM, sleeves: CREAM, coat: coat(CREAM, PURPLE, 0.2, PURPLE), over: [...cravat(CREAM), ...crossBelts(CREAM, BRASS)], cuff: PURPLE, wing: [PURPLE, GOLD] },
      hats: { spearman: [...fallingCap(PURPLE), band()], archer: [...brimmed(CREAM, 0.5, 0.2, PURPLE), band(0.31, 0.74, 0.05)], swordsman: [...spired(BRASS, PURPLE, 0.36), ...crest(0.36, BRASS, 0.2)] },
    },
  },
  // The desert riders' city: embroidered trousers, high felt caps, the short bow of the caravans.
  palmyra: {
    nation: {
      skin: 'tan', trim: '#c2542f', sleeves: '#5f8f88', legs: '#8a3a4a', laced: true,
      helms: [
        [...wound(CREAM, '#c2542f', 0.37), ...moustache(BLACK)], [...spired(BRONZE, '#c2542f', 0.36), ...neckGuard(LEATHER), ...moustache(BLACK)],
        [...spired(MAIL, BRONZE, 0.44), ...neckGuard(MAIL, 0.06), ...moustache(BLACK)], [...spired(STEEL, GOLD, 0.48), ...neckGuard(MAIL, 0.08), wound(CREAM, CREAM, 0.38)[0]!],
      ],
      hats: [bareHead(BLACK), [...tallCap('#e8d3a4', 0.26, 0.33, '#c2542f'), locks(BLACK), ...moustache(BLACK)], [...tallCap('#c2542f', 0.3, 0.3, GOLD), locks(BLACK), ...moustache(BLACK)], [...wound(CREAM, '#5f8f88', 0.4), taper(0.5, 0.07, 0.56, 0.09, 0.3, CREAM, 0, 0.4, -0.24)]],
      crest: (t) => tuft(0.94 + t * 0.04, GOLD), shields: ['round', 'oval', 'round'], spearhead: 'cross', sword: (t) => (t < 3 ? straight(t) : sabre()), bow: [0.58, 56, '#8a4a2c'],
    },
    last: {
      uniform: { legs: '#8a3a4a', sleeves: CREAM, coat: kaftan(CREAM, '#c2542f'), over: [...sash('#5f8f88'), ...bandolier('#8a4a2c', GOLD)], cuff: '#c2542f', wing: ['#c2542f', GOLD] },
      hats: { spearman: [...wound(CREAM, '#c2542f', 0.4), ...moustache(BLACK)], archer: [...wound('#e8d3a4', '#5f8f88', 0.37), taper(0.52, 0.07, 0.6, 0.1, 0.32, '#e8d3a4', 0, 0.38, -0.25), ...moustache(BLACK)], swordsman: [...tallCap('#c2542f', 0.44, 0.3, GOLD), band(0.35, 0.69, 0.08), ...moustache(BLACK)] },
    },
  },
  // Red hose and red caps, the steel helmets of the mainland captains, the crossbows of the galleys.
  venice: {
    nation: {
      skin: 'fair', trim: '#e0b040', sleeves: '#8c1c2b', legs: '#8c1c2b', laced: false,
      helms: [[...bowl(LEATHER, IRON, 0.24), locks('#5a3a22')], [...bowl(BRONZE, GOLD, 0.3), ...neckGuard(LEATHER)], [...barbute(MAIL, GOLD)], [...barbute(STEEL, GOLD), feather(0.1, 0.96, -0.1, 0.34, WHITE, -10, -30)]],
      hats: [bareHead('#5a3a22'), [softCap('#8c1c2b', 0.2), band(), locks('#5a3a22')], [...fallingCap('#8c1c2b'), locks('#5a3a22')], [turned([[0.33, 0], [0.42, 0.06], [0.4, 0.13], [0.1, 0.18]], '#8c1c2b', [0, 0.69, -0.02], { sides: 12, rz: 5 }), feather(0.26, 0.77, -0.04, 0.34, CREAM, -20, -30), locks('#5a3a22')]],
      crest: (t) => crest([0, 0.3, 0.35, 0.36][t]!, GOLD), shields: ['round', 'oval', 'heater'], spearhead: 'wings', sword: straight, bow: [0.78, 46, '#b98444'],
    },
    last: {
      uniform: { legs: CREAM, sleeves: CREAM, coat: coat('#8c1c2b', GOLD, 0.2, '#8c1c2b'), over: [...cravat(CREAM), ...crossBelts('#e8dcc0', BRASS)], cuff: '#8c1c2b', wing: ['#8c1c2b', GOLD] },
      hats: { spearman: [...bowl(STEEL, GOLD, 0.3), ...morionBrim(STEEL), ...over(0.3, -76, 84, 0.04, 0.09, GOLD), locks('#5a3a22')], archer: [...brimmed('#3a2a2c', 0.5, 0.22), band(0.31, 0.74, 0.06), feather(0.26, 0.78, -0.02, 0.34, '#8c1c2b', -20, -30), locks('#5a3a22')], swordsman: [...tallCap('#8c1c2b', 0.36, 0.24, GOLD), furBrim(DARK_FUR, 0.13), locks('#5a3a22')] },
    },
  },
  // White and blue, kettle hats behind the wall, and the fur caps of the hinterland.
  ragusa: {
    nation: {
      skin: 'fair', trim: '#f4f1e6', sleeves: '#e9e3d2', legs: BLUE_CLOTH, laced: false,
      helms: [[furBrim(FUR, 0.14), softCap(BLUE_CLOTH, 0.2), ...moustache('#5a3a22')], [...bowl(BRONZE, IRON, 0.28), locks('#5a3a22'), ...moustache('#5a3a22')], [...kettle(MAIL, BLUE_CLOTH), ...neckGuard(MAIL)], [...bascinet(BLUE_CLOTH)]],
      hats: [bareHead('#5a3a22'), [softCap(BLUE_CLOTH, 0.18), band(), ...moustache('#5a3a22')], [...hood(BLUE_CLOTH), band(0.36, 0.69, 0.05)], [...kettle(STEEL, IRON), locks('#5a3a22')]],
      crest: (t) => crest([0, 0.3, 0.34, 0.4][t]!, CREAM), shields: ['round', 'kite', 'heater'], spearhead: 'axe', sword: straight, bow: [0.72, 46, '#a8743c'],
    },
    last: {
      uniform: { legs: BLUE_CLOTH, sleeves: CREAM, coat: coat(BLUE_CLOTH, CREAM, 0.2, BLUE_CLOTH), over: [...sash('#b3302b'), ...cravat(CREAM), ...crossBelts(CREAM, BRASS)], cuff: BLUE_CLOTH, wing: [BLUE_CLOTH, CREAM] },
      hats: { spearman: [softCap('#b3302b', 0.16), turned([[0.34, 0], [0.34, 0.07]], BLACK, [0, 0.67, -0.01]), ...moustache('#5a3a22'), locks('#5a3a22')], archer: [...brimmed(BLUE_CLOTH, 0.48, 0.18), band(0.31, 0.74, 0.05), ...moustache('#5a3a22')], swordsman: [turned([[0.35, 0], [0.38, 0.14], [0.36, 0.36], [0.2, 0.42]], DARK_FUR, [0, 0.66, -0.01]), taper(0.05, 0.16, 0.05, 0.1, 0.3, '#b3302b', 0.36, 0.72, -0.02, { rz: 10 }), ...moustache('#5a3a22')] },
    },
  },
  // Steel spires and laced plates, turquoise silk, curved swords and the bow drawn from the saddle.
  samarkand: {
    nation: {
      skin: 'tan', trim: TURQUOISE, sleeves: '#e2cfa2', legs: '#5a4632', laced: true, square: true,
      helms: [
        [furBrim(DARK_FUR, 0.13), softCap(TURQUOISE, 0.24), ...moustache(BLACK)], [...spired(BRONZE, TURQUOISE, 0.42), ...neckGuard(LEATHER), ...moustache(BLACK)],
        [...spired(MAIL, GOLD, 0.54), ...neckGuard(MAIL, 0.06), ...moustache(BLACK)], [...spired(STEEL, GOLD, 0.6), ...neckGuard(MAIL, 0.08), turned([[0.36, 0], [0.36, 0.07]], TURQUOISE, [0, 0.67, -0.01], { sides: 12 }), ...moustache(BLACK)],
      ],
      hats: [bareHead(BLACK), [furBrim(DARK_FUR, 0.12), turned([[0.33, 0], [0.2, 0.18], [0.03, 0.34]], TURQUOISE, [0, 0.76, -0.01]), ...moustache(BLACK)], [...wound(CREAM, TURQUOISE, 0.41), ...moustache(BLACK)], [...wound(CREAM, TURQUOISE, 0.43), feather(0, 0.8, 0.38, 0.28, GOLD), ...moustache(BLACK)]],
      crest: (t) => tuft(1.02 + t * 0.05, GOLD), shields: ['round', 'round', 'round'], spearhead: 'hook', sword: (t) => (t < 2 ? straight(t) : sabre()), bow: [0.58, 56, '#7a3a26'],
    },
    last: {
      uniform: { legs: '#5a4632', sleeves: '#e2cfa2', coat: kaftan('#e2cfa2', TURQUOISE), over: [...sash('#c2542f'), ...bandolier('#6b4528', GOLD)], cuff: TURQUOISE, wing: [TURQUOISE, GOLD] },
      hats: { spearman: [...wound(CREAM, TURQUOISE, 0.43), ...moustache(BLACK)], archer: [furBrim(DARK_FUR, 0.17), softCap(TURQUOISE, 0.26), ...moustache(BLACK)], swordsman: [...tallCap('#3c2d22', 0.4, 0.31, TURQUOISE), feather(0, 0.86, 0.33, 0.3, GOLD), ...moustache(BLACK)] },
    },
  },
  // Cloths folded round the head, bare arms, checked sarongs, shields of rattan.
  malacca: {
    nation: {
      skin: 'tan', trim: '#e6b83a', sleeves: BARE.tan, legs: '#3f7d4f', laced: true,
      helms: [folded('#7c2f2a', '#e6b83a', 0.16), [...folded('#7c2f2a', '#e6b83a'), ...neckGuard(LEATHER)], [...bowl(BRONZE, GOLD, 0.3), ...folded('#a8322a', '#e6b83a').slice(1), ...neckGuard(LEATHER)], [...bowl(STEEL, GOLD, 0.32), ...folded('#a8322a', GOLD, 0.28).slice(1), ...neckGuard(MAIL)]],
      hats: [bareHead(BLACK), folded('#3f7d4f', '#e6b83a', 0.18), [turned([[0.46, 0], [0.44, 0.04], [0.2, 0.2], [0.03, 0.26]], RATTAN, [0, 0.68, 0], { sides: 12 }), band(0.36, 0.67, 0.05)], folded('#3f7d4f', '#e6b83a', 0.28)],
      crest: () => [feather(-0.1, 0.92, -0.02, 0.3, GOLD, 12, -14), feather(0.02, 0.94, -0.04, 0.34, WHITE, 0, -16)], shields: ['round', 'round', 'round'], spearhead: 'leaf', sword: straight, bow: [0.7, 48, '#9a6236'],
    },
    last: {
      uniform: { legs: '#3f7d4f', sleeves: '#e8dcc0', coat: tunic('#e6b83a', '#3f7d4f', 0.2), over: [...crossed('#e6b83a'), ...sash('#a8322a'), ...bandolier('#6b4528', GOLD)], cuff: '#e6b83a', wing: ['#a8322a', '#e6b83a'] },
      hats: { spearman: folded('#a8322a', '#e6b83a', 0.26), archer: [turned([[0.48, 0], [0.46, 0.04], [0.2, 0.2], [0.03, 0.26]], RATTAN, [0, 0.68, 0], { sides: 12 }), band(0.36, 0.67, 0.05)], swordsman: [...folded('#1f5f3f', GOLD, 0.4), feather(-0.12, 0.86, 0.02, 0.36, WHITE, 14, -10)] },
    },
  },
  // White cotton and small white caps, orange cloth, round shields of hide.
  kilwa: {
    nation: {
      skin: 'dark', trim: '#e07b39', sleeves: '#f4efe2', legs: '#f4efe2', laced: true,
      helms: [[...tallCap('#f4efe2', 0.19, 0.32, '#e07b39')], [...bowl(BRONZE, '#f4efe2', 0.28), wound('#f4efe2', '#f4efe2', 0.37)[0]!], [...spired(MAIL, GOLD, 0.38), wound('#f4efe2', '#f4efe2', 0.39)[0]!, ...neckGuard(MAIL)], [...spired(STEEL, GOLD, 0.44), wound('#e07b39', '#e07b39', 0.4)[0]!, ...neckGuard(MAIL)]],
      hats: [CROPPED, tallCap('#f4efe2', 0.2, 0.32, GOLD), wound('#f4efe2', '#e07b39', 0.4), wound('#e07b39', '#f4efe2', 0.42)],
      crest: (t) => [feather(0, 0.92 + t * 0.03, -0.02, 0.36, WHITE, 0, -18), feather(0.08, 0.9 + t * 0.03, -0.04, 0.3, '#e07b39', -16, -18)], shields: ['round', 'round', 'round'], spearhead: 'leaf', sword: (t) => (t < 3 ? straight(t) : sabre()), bow: [0.8, 44, '#7a4a2c'],
    },
    last: {
      uniform: { legs: '#f4efe2', sleeves: '#f4efe2', coat: kaftan('#f4efe2', GOLD), over: [...sash('#e07b39'), ...bandolier('#6b4528', GOLD)], cuff: '#e07b39', wing: ['#e07b39', GOLD] },
      hats: { spearman: tallCap('#f4efe2', 0.24, 0.31, '#e07b39'), archer: wound('#f4efe2', '#3d7fb5', 0.42), swordsman: [...wound('#e07b39', '#f4efe2', 0.43), feather(0, 0.8, 0.38, 0.36, GOLD), turned([[0.06, 0], [0.05, 0.03]], '#3d7fb5', [0, 0.75, 0.4], { rx: 90, sides: 8 })] },
    },
  },
  // Quilted armour of many colours, indigo turbans drawn over the face, tall shields of hide.
  kano: {
    nation: {
      skin: 'dark', trim: '#c9702f', sleeves: '#e6d2ad', legs: INDIGO, laced: true,
      helms: [veiled('#e6d2ad', '#c9702f', 0.38), [...bowl(BRONZE, '#c9702f', 0.3), ...veiled(INDIGO_PALE, INDIGO, 0.38).slice(0, 1), ...neckGuard('#c9702f', 0.06)], [...bowl(MAIL, BRONZE, 0.34), ...veiled(INDIGO, INDIGO, 0.4).slice(0, 1), ...neckGuard('#c9702f', 0.1), feather(0, 0.98, -0.02, 0.3, '#e6b83a', 0, -10)], [...bowl(STEEL, GOLD, 0.36), ...veiled(INDIGO, INDIGO, 0.41).slice(0, 1), ...neckGuard('#c9702f', 0.12), feather(0, 1, -0.02, 0.34, '#e6b83a', 0, -10)]],
      hats: [CROPPED, veiled(INDIGO_PALE, '#e6d2ad', 0.39), veiled(INDIGO, '#c9702f', 0.41), veiled(INDIGO, RED, 0.43)],
      crest: () => pair((x) => [feather(x * 0.09, 0.96, -0.02, 0.36, WHITE, -x * 18, -14)]), shields: ['oval', 'tall', 'round'], spearhead: 'cross', sword: straight, bow: [0.76, 46, '#6b4528'],
    },
    last: {
      uniform: { legs: INDIGO, sleeves: '#e6d2ad', coat: tunic('#c9702f', INDIGO, 0.21), over: [...patches('#c9702f', '#e6d2ad', INDIGO), collar(INDIGO), ...bandolier('#6b4528', GOLD)], cuff: '#c9702f', wing: ['#c9702f', '#e6b83a'] },
      hats: { spearman: veiled(INDIGO, RED, 0.42), archer: veiled('#e6d2ad', INDIGO, 0.41), swordsman: [...veiled(INDIGO, RED, 0.45), ...pair((x) => [taper(0.13, 0.05, 0.02, 0.03, 0.3, INDIGO_PALE, x * 0.12, 0.8, 0.02, { rz: -x * 26 })])] },
    },
  },
};

const NOTHING: Dress = [];
const nationOf = (d: CityDress): Nation => ({ ...d.nation, gild: NOTHING, gildHat: NOTHING, gunHat: NOTHING, gunPlume: NOTHING });
/** What the last age puts in their hands: a musket with its blade, a short gun, a hanger and a lit grenade. */
const LAST_ARMS: Readonly<Record<string, Pick<Figure, 'right' | 'left'>>> = {
  spearman: { right: [...musket(1.12), ...bayonet(1.12)] }, archer: { right: musket(0.94, '#9a6236') }, swordsman: { right: hanger(), left: grenade() },
};
const QUILTED = new Set(['kano']);
const KINDS = ['spearman', 'archer', 'swordsman'] as const;
const LAST = AGES.length - 1;

function guard(city: string, kind: string, age: number): Recipe[] {
  const d = DRESS[city]!;
  const id = `${kind}_${city}@${age}`;
  if (age === LAST) {
    const hat = { dress: d.last.hats[kind]! };
    return soldier(id, { figure: { ...dressed(d.nation, d.last.uniform, hat, kind === 'archer' ? powderHorn() : NOTHING), ...LAST_ARMS[kind]! }, gear: [] });
  }
  const make: Maker = FOOT[kind]!;
  const { figure } = make(nationOf(d), age, city);
  return soldier(id, { figure: QUILTED.has(city) && kind !== 'archer' && age > 0 ? { ...figure, body: [figure.body[0]!, [...(figure.body[1] ?? NOTHING), ...patches('#c9702f', '#e6d2ad', INDIGO)]] } : figure, gear: [] });
}

/** The cities that have a dress, and the kinds and ages there are looks for. */
export const GUARD_LOOKS: readonly { readonly id: string; readonly city: string; readonly kind: string; readonly age: number }[] = Object.keys(DRESS).flatMap((city) => AGES.flatMap((_, age) => KINDS.filter((k) => (CITY_STATE.guardKinds[age] as readonly string[]).includes(k)).map((kind) => ({ id: `${kind}_${city}@${age}`, city, kind, age }))));

export const STATE_GUARDS: readonly Recipe[] = GUARD_LOOKS.flatMap(({ city, kind, age }) => guard(city, kind, age));
