/**
 * Clergy (decision 0084), 'unit:clergy_<religion>' and the plain
 * 'unit:clergy'. Dressed with care as people of their faith dress, and told
 * apart from above by their headwear: the bare head and white collar of the
 * Western priest, the tall black hat and long beard of the Orthodox priest,
 * the white turban of the imam, the maroon and saffron robe of the lama, the
 * grey robe and saffron sash of the Buddhist monk, the tall black cap and
 * white robe of the Shinto priest. They carry no weapon, and no holy symbol
 * is shown: a book, a string of beads or a wand of paper streamers at most.
 */
import type { Part } from './asset-recipes.js';
import type { Kit } from './soldier-recipes.js';
import { BLACK, CREAM, HAND, LEATHER, TEAM, WHITE, WOOD, beard, box, skirts, sleeve, taper, turned } from './hero-recipes.js';

const SKIN = '#d9a77c';
const MAROON = '#7a2330';
const SAFFRON = '#e0a030';
const GREY = '#8c8a80';
const GREEN = '#2f5a3e';
const INDIGO = '#4b4f86';
const BOOK = '#5a3a22';

/** A band of the side's colour at the waist: the side shows without a uniform. */
const sash = (color = WHITE): Part => box(0.47, 0.06, 0.39, color, 0, 0.2, -0.03, TEAM);
/** A closed book in the right hand. */
const book = (color = BOOK): Part[] => [box(0.06, 0.18, 0.14, color, HAND[0], HAND[1] + 0.02, HAND[2]), box(0.065, 0.16, 0.005, CREAM, HAND[0], HAND[1] + 0.03, HAND[2] + 0.07)];
/** A shaven head: a cap the colour of skin over the hair. */
const shaven: Part = turned([[0.335, 0], [0.32, 0.12], [0.21, 0.24], [0, 0.275]], SKIN, [0, 0.68, -0.01]);
/** A string of beads hanging from the right hand. */
const beads = (color: string): Part[] => [0, 1, 2, 3, 4].map((i) => box(0.04, 0.04, 0.04, color, HAND[0], HAND[1] - 0.05 - i * 0.045, HAND[2] + 0.02));

/** A long black cassock with a white collar, bare-headed, a book in hand. */
const WESTERN: Kit = {
  body: [
    ...skirts(BLACK, BLACK, 0.26),
    box(0.44, 0.24, 0.36, BLACK, 0, 0.2, -0.03),
    sash(),
    box(0.12, 0.05, 0.02, WHITE, 0, 0.42, 0.18),
  ],
  arms: (x) => sleeve(x, BLACK, BLACK),
  right: [...book()],
};

/** A long black robe, a long beard, the tall black hat with its flat top, a book in hand. */
const ORTHODOX: Kit = {
  body: [
    ...skirts(BLACK, BLACK, 0.26),
    box(0.44, 0.24, 0.36, BLACK, 0, 0.2, -0.03),
    sash(),
  ],
  head: [beard('#6b6256', 0.24), turned([[0.31, 0], [0.32, 0.3], [0.36, 0.32], [0, 0.32]], BLACK, [0, 0.66, -0.01])],
  arms: (x) => sleeve(x, BLACK, BLACK),
  right: [...book('#4a2c1c')],
};

/** A long cream robe under a green cloak, a short beard, a white turban wound round a low cap. */
const ISLAM: Kit = {
  body: [
    ...skirts(CREAM, CREAM, 0.26),
    box(0.44, 0.24, 0.36, CREAM, 0, 0.2, -0.03),
    taper(0.5, 0.06, 0.4, 0.05, 0.42, GREEN, 0, 0.02, -0.25),
    sash(),
  ],
  head: [beard('#3c2d22', 0.12), turned([[0.35, 0], [0.37, 0.07], [0.35, 0.15], [0.28, 0.21], [0.12, 0.24], [0, 0.24]], WHITE, [0, 0.64, -0.01])],
  arms: (x) => sleeve(x, GREEN, CREAM),
  right: [...beads('#6b4a2f')],
};

/** A maroon robe with a saffron shirt, the robe's end thrown over the left shoulder, a shaven head. */
const TIBETAN: Kit = {
  body: [
    ...skirts(MAROON, MAROON, 0.26),
    box(0.44, 0.24, 0.36, SAFFRON, 0, 0.2, -0.03),
    box(0.16, 0.5, 0.4, MAROON, 0.13, 0.03, -0.03, { rz: -30 }),
    sash(),
  ],
  head: [shaven],
  arms: (x) => sleeve(x, x < 0 ? SAFFRON : MAROON, MAROON),
  right: [...beads('#b5651d')],
};

/** A grey robe, a saffron sash from the left shoulder, a shaven head, beads in hand. */
const BUDDHISM: Kit = {
  body: [
    ...skirts(GREY, GREY, 0.26),
    box(0.44, 0.24, 0.36, GREY, 0, 0.2, -0.03),
    box(0.12, 0.52, 0.4, SAFFRON, 0.12, 0.03, -0.03, { rz: -32 }),
    sash(),
  ],
  head: [shaven],
  arms: (x) => sleeve(x, GREY, GREY),
  right: [...beads('#5a3a22')],
};

/** A white robe with wide sleeves over indigo trousers, the tall black cap, a wand of paper streamers. */
const SHINTO: Kit = {
  body: [
    ...skirts(INDIGO, INDIGO, 0.24),
    box(0.44, 0.24, 0.36, WHITE, 0, 0.2, -0.03),
    sash(),
  ],
  head: [taper(0.22, 0.3, 0.16, 0.22, 0.34, BLACK, 0, 0.68, -0.04, { rx: -12 })],
  arms: (x) => sleeve(x, WHITE, WHITE),
  right: [box(0.035, 0.44, 0.035, LEATHER, HAND[0], HAND[1] - 0.06, HAND[2]), ...[-1, 0, 1].map((i) => box(0.09, 0.14, 0.012, WHITE, HAND[0] + i * 0.05, HAND[1] + 0.26, HAND[2], { rz: i * 22 }))],
};

/** Dress per religion; the plain kind wears the Western look. */
export const CLERGY_FOOT: readonly { readonly id: string; readonly model: string; readonly dress: Kit }[] = [
  { id: 'clergy', model: 'character-male-b', dress: WESTERN },
  { id: 'clergy_western', model: 'character-male-b', dress: WESTERN },
  { id: 'clergy_orthodox', model: 'character-male-b', dress: ORTHODOX },
  { id: 'clergy_islam', model: 'character-male-b', dress: ISLAM },
  { id: 'clergy_tibetan', model: 'character-male-b', dress: TIBETAN },
  { id: 'clergy_buddhism', model: 'character-male-b', dress: BUDDHISM },
  { id: 'clergy_shinto', model: 'character-male-b', dress: SHINTO },
];

/*
 * Missionaries (decision 0084), 'unit:missionary_<religion>' and the plain
 * 'unit:missionary': people of the same faiths dressed for the road, told
 * from the clergy by a walking staff and a bag at the hip, and each by its
 * travelling headwear. No weapon and no holy symbol.
 */
const STRAW = '#c9a86a';
const BROWN = '#6e4a2c';
const CAMEL = '#b08a5a';
const ROPE = '#d8c79a';

/** A walking staff taller than the traveller, in the right hand. */
const staff: Part = box(0.045, 1.0, 0.045, WOOD, HAND[0], HAND[1] + 0.18, HAND[2]);
/** A bag on a strap at the left hip. */
const bag = (color = LEATHER): Part[] => [box(0.16, 0.17, 0.09, color, 0.27, 0.06, 0.04), box(0.03, 0.42, 0.03, color, 0.12, 0.3, 0.17, { rz: 38 })];
/** A robe, the side's colour at the waist. */
const robe = (color: string, chest = color): Part[] => [
  ...skirts(color, color, 0.26),
  box(0.44, 0.24, 0.36, chest, 0, 0.2, -0.03),
  sash(),
];
/** A wide conical straw hat. */
const strawHat = (color = STRAW): Part => turned([[0.56, 0], [0.42, 0.06], [0.2, 0.15], [0, 0.2]], color, [0, 0.72, -0.01]);

/** A brown friar's habit, a rope belt and its hood up. */
const M_WESTERN: Kit = {
  body: [
    ...robe(BROWN),
    box(0.48, 0.04, 0.4, ROPE, 0, 0.13, -0.03),
    ...bag(),
  ],
  head: [turned([[0.37, 0], [0.37, 0.14], [0.3, 0.26], [0.14, 0.33], [0, 0.34]], BROWN, [0, 0.6, -0.04]), box(0.3, 0.22, 0.1, BROWN, 0, 0.5, -0.22)],
  arms: (x) => sleeve(x, BROWN, BROWN),
  right: [staff],
};

/** A black robe under a grey travelling cloak, the long beard, a soft round black cap. */
const M_ORTHODOX: Kit = {
  body: [
    ...robe(BLACK),
    taper(0.5, 0.06, 0.42, 0.05, 0.44, GREY, 0, 0.02, -0.25),
    ...bag('#4a2c1c'),
  ],
  head: [beard('#6b6256', 0.24), turned([[0.33, 0], [0.32, 0.13], [0.26, 0.2], [0, 0.22]], BLACK, [0, 0.66, -0.01])],
  arms: (x) => sleeve(x, BLACK, BLACK),
  right: [staff],
};

/** A long white robe under a camel cloak, and the tall felt hat of the dervish. */
const M_ISLAM: Kit = {
  body: [
    ...robe(WHITE, WHITE),
    taper(0.52, 0.06, 0.4, 0.05, 0.44, CAMEL, 0, 0.02, -0.25),
    ...bag(),
  ],
  head: [beard('#3c2d22', 0.12), turned([[0.27, 0], [0.26, 0.36], [0.2, 0.42], [0, 0.43]], CAMEL, [0, 0.66, -0.01])],
  arms: (x) => sleeve(x, WHITE, WHITE),
  right: [staff],
};

/** The maroon robe over saffron, a shaven head under a low saffron hat. */
const M_TIBETAN: Kit = {
  body: [
    ...robe(MAROON, SAFFRON),
    box(0.16, 0.5, 0.4, MAROON, 0.13, 0.03, -0.03, { rz: -30 }),
    ...bag(MAROON),
  ],
  head: [shaven, turned([[0.36, 0], [0.33, 0.1], [0.18, 0.2], [0, 0.22]], SAFFRON, [0, 0.7, -0.01])],
  arms: (x) => sleeve(x, MAROON, MAROON),
  right: [staff],
};

/** The grey robe and saffron sash under the wide straw hat of a pilgrim. */
const M_BUDDHISM: Kit = {
  body: [
    ...robe(GREY),
    box(0.12, 0.52, 0.4, SAFFRON, 0.12, 0.03, -0.03, { rz: -32 }),
    ...bag(),
  ],
  head: [shaven, strawHat()],
  arms: (x) => sleeve(x, GREY, GREY),
  right: [staff],
};

/** A white robe over indigo, a short straw cape, the black cap, a wand of paper streamers in the left hand. */
const M_SHINTO: Kit = {
  body: [
    ...skirts(INDIGO, INDIGO, 0.24),
    box(0.44, 0.24, 0.36, WHITE, 0, 0.2, -0.03),
    sash(),
    taper(0.54, 0.44, 0.44, 0.36, 0.16, STRAW, 0, 0.34, -0.03),
    ...bag(INDIGO),
  ],
  head: [taper(0.22, 0.3, 0.16, 0.22, 0.34, BLACK, 0, 0.68, -0.04, { rx: -12 })],
  arms: (x) => sleeve(x, WHITE, WHITE),
  right: [staff],
};

/** Travelling dress per religion; the plain kind wears the Western look. */
export const MISSIONARY_FOOT: readonly { readonly id: string; readonly model: string; readonly dress: Kit }[] = [
  { id: 'missionary', model: 'character-male-b', dress: M_WESTERN },
  { id: 'missionary_western', model: 'character-male-b', dress: M_WESTERN },
  { id: 'missionary_orthodox', model: 'character-male-b', dress: M_ORTHODOX },
  { id: 'missionary_islam', model: 'character-male-b', dress: M_ISLAM },
  { id: 'missionary_tibetan', model: 'character-male-b', dress: M_TIBETAN },
  { id: 'missionary_buddhism', model: 'character-male-b', dress: M_BUDDHISM },
  { id: 'missionary_shinto', model: 'character-male-b', dress: M_SHINTO },
];
