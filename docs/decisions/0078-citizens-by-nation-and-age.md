# 0078: Citizens dressed by nation and age

Status: **built, for the owner's review** (2026-12-20, `feature/v0.7.0`, not committed).

Owner's request: citizens look plain and the same in every nation, and wear a hard hat from the first age on. They should change with every age and be somewhat particular to each nation.

## Looks

Eight nations by four ages, each with a man's and a woman's headgear: 64 citizens, built in code over the limbs of the CC0 characters (`tools/src/worker-recipes.ts`). No new asset pack.

| Nation | What carries it, from the Ancient to the Gunpowder Age |
|---|---|
| England | brow band, falling felt cap, green hood and cape, broad cap and apron |
| Türkiye | fur-edged cap, tall white felt, wound cloth, red cap with waistcoat and sash |
| France | fair hair and a torc, pointed hood, straw hat, beret |
| Germany | knotted hair and a pelt, fur cap, red hood, green hat with a feather and a leather apron |
| Mongolia | cap with ear flaps, pointed felt, upturned blue brim, red crown on fox fur |
| China | topknot, square head cloth, black cap with two tails, bamboo cone |
| Japan | side loops of hair, tall black cap, knotted towel, sedge hat and straw cape |
| Russia | linen and a long beard, grey felt, red cap edged with fur, fur hat with a raised flap |

- The camera looks from above, so the headgear carries the look: its shape tells the nation, its making the age.
- The tunic always takes the side's colour, as do the base and the band on many hats.
- Nobody wears metal, so a citizen is never taken for a soldier.
- Tools follow the age and are the same for all nations: stone and bone, bronze, iron, steel. Scholars hold a clay tablet, a scroll, a book, and a book with gilt corners.
- A citizen's head is chosen from its handle, about half and half, and never changes. It means nothing in the rules.
- The sailor on the fishing boat lost the hard hat too.

## How it works

- The snapshot gives a citizen its side's age, as it does for officers and heroes (`packages/sim/src/view.ts`). The simulation's state is untouched: the determinism fixture, replays and saves stay valid as far as this change goes (decision 0080 in the same release does end them).
- All limbs turn about the joints of one kit character, so the same walk, work poses and tools fit every look.
- `packages/render/src/workers.ts` makes a look's meshes when it is first seen and joins the clothes to the limb under them. Meshes start with room for 64 and double when a crowd outgrows them.
- Two new options for kit parts: `dye` paints the clothes, `flat` presses hair down under a hat.

## Cost

- `models.bin` grew from 13.2 to 14.4 MB.
- Frame rate in the `?bench` run of the heroes scenario (594 units, High, four runs each, alternating with v0.6.0): 43.6 FPS on average before, 42.6 after. Single runs ranged from 35 to 57, so the difference is within the noise.

## Adding a nation or an age

`WORKER_LOOKS` needs an entry and `METALS` a material; `built-models.test.ts` fails until they are there. `?scenario=heroes` shows a side in each age, its citizens included.
