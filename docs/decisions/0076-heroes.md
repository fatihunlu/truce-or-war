# 0076: Heroes: one champion per nation, from a Hall in the capital

Status: **built, for the owner's review** (2026-12-19, `feature/heroes-and-trades`, not committed).

Owner's request: a building that stands only in a country's capital and produces heroes. One hero at a time for now. The look changes in every age and stays close to the identity of each nation. Military units near the hero get a small buff. A showy soldier that can die and be produced again; not cheap, but not very expensive either.

## Rules

- **Hall of Heroes** (`hero_hall`): 3 × 3, 160 Timber, 60 Food, 40 Wealth, 45 s with one builder, open from the first age. One per side, inside the area of the **capital** only (`capitalOnly`; codes `place.notCapital`, `place.perCityLimit`).
- **The capital is taken: the Hall falls.** The captor gets no Hall, and the loser can build one again only once it has its capital back. The hero itself lives on.
- **Hero** (`hero`): 150 Food, 60 Metal, 80 Wealth, 35 s, 2 population. One per side, the one in training included (`train.heroLimit`). When it falls another can be trained at the full price.
- It is strong, not an army: 420 hit points and 18 damage a second, about three soldiers of the first age. It buys no levels; each age gives it 90 hit points, 4 damage and 1 armor, so it needs no upkeep and never falls behind.
- **Aura** (`HERO`, `packages/content/src/hero.ts`): the side's own soldiers on foot and on horseback within 7 tiles do 12% more damage and take 1 less from every hit. Not ships, siege engines, citizens, the hero itself or allies, and two auras never add up.
- All values are our own.

The aura is worked out where a blow falls, from where the units stand, so nothing is kept in state or in saves. The list of heroes is found once per tick (`systems/hero.ts`). The content fingerprint covers `HERO`.

## Looks

Eight nations by four ages: 32 heroes and 32 Halls, all built in code (`tools/src/hero-recipes.ts`, `hero-hall-recipes.ts`), with no new asset packs.

| Nation | Title | What carries it |
|---|---|---|
| England | Banneret | winged helm, red-cross shield, great helm, plumed hat |
| Türkiye | Alp | sabre, horsetail standard, turbaned helmet, great turban |
| France | Paladin | blue and gold, crowned helmet, wide hat and rapier |
| Germany | Ritter | wolf pelt, golden helmet, winged great helm, slashed sleeves and a two-handed sword |
| Mongolia | Noyan | on horseback in every age, with a richer horse each time |
| China | Jiangjun | crescent blade, flags on the back, winged armor |
| Japan | Samurai | curved sword, banner on the back, crested helmets |
| Russia | Bogatyr | long axe or mace, pointed helmet, tall fur hat |

- The camera looks from above, so hats, standards and cloaks do the work. The standard and the base take the side's colour; the title comes from `hero.<nation>` in `en.json`.
- A hero is a rig like the city guards': it walks, looks about and strikes; a horse moves its legs. Meshes are made when a look is first seen.
- Every Hall keeps one plan, so it reads as the same building everywhere: a paved court, the side's carpet, a gilded statue of a hero, and behind it a hall in the nation's manner of that age. The nation's flag flies over it.
- A dashed ring shows how far the aura reaches. A gold mark lies under each soldier it helps.

The model file grew from 9.3 to 13.8 MB. Looks are drawn only where seen, so this costs download, not frame time.

## In the HUD

A button beside the idle citizens shows the hero's health; a click selects it and moves the camera there. The Hall's panel shows the hero's state and how many soldiers it helps now. The event list tells when a hero takes the field and when it falls.

## The AI

It builds the Hall once it has a Barracks, from the Classical age or sooner at war, trains a hero as soon as it can pay, and trains another when it falls. The hero marches with the waves and defends like any soldier.

60 AI matches with the same seeds, before and after: 29.5 and 29.4 minutes, 0.43 and 0.42 cities taken a match, 7 wins by capital in both. Ages come at the same minute. Each side had 1.4 to 1.5 heroes a match. Heroes help both sides, so they do not tip a match by themselves.

## Adding a nation or an age

`HERO_LOOKS` and the Halls' `LOOKS` need an entry, and `en.json` a title and a line. `built-models.test.ts` and the content schema fail until they are there. `?scenario=heroes` shows a Hall, a hero and an escort per side, each side in a different age.

## Open for the owner

- Whether more than one hero, choices between heroes, or abilities should come later. `HERO.limit` is the only place that says one.
- The titles: they are general words of each tradition, not named persons, on purpose.
