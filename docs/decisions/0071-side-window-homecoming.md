# 0071: The side window, homecoming after peace, and a weaker Easy army

Status: accepted (owner's request on 2026-12-09, with two screenshots:
- a click on an enemy unit should open a window saying which nation it belongs to;
- after peace, an opponent's army should get home easily, since it jammed at a shore between rocks near a Harbor;
- an Easy opponent should train far fewer soldiers).

## The side window

- A left click on a unit of another side opens a window about that side.
  - The window's head names the unit, as in "A unit of Russia, side 2".
  - Below the head is the same card the Diplomacy window shows for that side: flag, nation, stance, age, land, score, relation and the diplomatic actions. "All nations" opens the full Diplomacy window.
- The pick is `foreignUnitAt` in `apps/web/src/selection.ts`. It takes the nearest unit of another side within the click radius, with ships reached along their length.
  - It leaves out buildings, units inside a building, and remembered things.
  - It only fires when the click found no own unit and the side is known (it is listed in the digest).
  - The window does not select the unit, and it gives no order.
- The window opens at the right edge of the screen, so the unit that was clicked stays in view. Escape closes it, like any window.

## Homecoming

`packages/ai/src/homecoming.ts` runs first in the army manager, every army tick.

A **stray** is an own soldier or warship that is either:
- idle on land held by a side this one is not at war with; or
- still on an attack-move to a place on such land.

Before the change, peace ended the attack, and strays stayed where they stood. Standing on another side's land wears units down (attrition, decision 0024), so they died there slowly.

- **The same land.** Strays in the home land region march home with `move` in **column** formation. A crowd files through a gap between rocks or along a shore instead of pushing into it as one block.
- **Across the sea.** Strays on another land region go through the same ferry as an overseas attack (`ferry` in `naval.ts`), back to the home region. While a ferry is under way, the army manager starts no new overseas attack.
- **Loaded transports.** An own loaded transport left idle on such land unloads at home.
- **Warships** sail to the first own Harbor, or home.
- At war nothing is recalled. The army manager's usual work goes on with the units that are not on their way home.

## Two movement fixes behind the jam

The screenshot showed units walking in place on a shore. Two causes, both in `sim`:

- **A spot that cannot be reached.** A unit ordered to a place it can never reach, such as a rock or islet off its shore, walked in place against the shore for ever. When the path search finds no tile nearer the spot than where the unit stands (an empty path), the unit now stops where it is (`planUnit` in `nav/orders.ts`). There is no stuck detection for direct moves, so nothing else ended this.
- **Boarding a ship.** A unit boarding a transport walks to the ship. When the land nearest the ship was a rock the unit could not reach, the unit walked at the rock for ever. The unit now walks to the land tile nearest the ship within its own land region (`goalTileIn`). If its region has no such tile, it waits and keeps its order, so the ship can still come to it. Boarders repath every 20 ticks; the counter is now reset when the ship is called in.

## A weaker Easy army

The army's share of the population cap is now a difficulty value. Before, it was a constant in `military.ts`: 20% at peace, 45% at war, for every level.

| Level | At peace (`armyPeaceMilli`) | At war (`armyWarMilli`) |
|---|---|---|
| Easy | 10% | 25% |
| Normal | 20% | 45% |
| Hard | 20% | 45% |

The count of soldiers now includes those still in training queues, and the batch about to be queued. Before, an opponent with several barracks queued past its share; in a test, Easy ended at 21 soldiers where its share was 18.

The values live in `packages/content/src/diplomacy.ts` (`DIFFICULTIES`). They are saved with each AI's options (`AiSave`).

## Tests

- `apps/web/src/selection.test.ts` covers the side pick. It picks the nearest unit of another side, with its side and kind. It leaves out own units, buildings, units inside, and empty ground.
- `packages/ai/src/homecoming.test.ts` covers homecoming:
  - On the same land, strays march home in column, and every one arrives alive on own land.
  - At war, nothing is recalled.
  - Across the sea on Sapphire Isles, a transport ferries the strays home. All arrive alive, ashore, on own land.
- `packages/ai/src/ai.test.ts`: Easy keeps a smaller army than Normal, within its share of the cap, after six minutes at war.
- `packages/sim/src/systems/naval.test.ts`:
  - A soldier sent onto a rock it cannot reach stops on the nearest shore (regression).
  - A unit boards from its own shore when the land nearest the ship is a rock it cannot reach.
- The cross-browser determinism fixture was regenerated, since movement changed.

## Trade-offs

- An army at peace on another side's land goes home, even if the player who made peace wanted it to stay as a threat. The rule applies to opponents only; the player's own units are never moved.
- Allied land counts as peaceful land, so an opponent's army also leaves an ally's land once its war is over.
- A unit ordered to an unreachable spot now stops at once, where before it walked against the shore. A player who wants it nearer must give a new order.
- Easy at war now fields about half of Normal's army. Hard keeps Normal's share, and is stronger through its other values.
