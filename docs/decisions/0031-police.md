# 0031: Police

Status: accepted (M4). Code is in `packages/sim/src/systems/police.ts`; props and patrols are in `packages/render/src/buildings.ts`.

**Station.** One per city. Tier 1 comes with the building; `upgradePolice` buys tiers 2 and 3 (Timber 120 + Wealth 80, 30 s; Metal 120 + Wealth 140, 45 s). Tiers give 2 / 4 / 6 officers and +5 / +10 / +15 stability.

**Officers are real entities only during an event.** An event is a revolt, or a soldier of a side at war within 14 tiles of the city centre. It stays active for 10 s after the last threat. Outside events no officer entity exists, so patrols cost no simulation time and cannot affect the state hash.

**Control.** Officers have the `police` role. `ownedUnitSlots` drops them from every command, and the selection code skips them, so the player can neither select nor order them. The police system picks their targets inside the city's radius every 10 ticks, and walks them home when there is nothing to fight.

**Strength.** An officer's hit points and attack are 50% of the best trainable infantry for its owner's age, before age and research bonuses. After rounding this stays within the brief's 40-50% in every age (a test checks each age).

**Losses.** A dead officer returns after 30 s, one at a time. If the station is destroyed or the city changes hands, its officers stand down at once.

**Look.** The city centre and the station show the tier: barricades at tier 1, walls added at tier 2, watch posts added at tier 3 (inside the building's own footprint since decision 0062). The tier and the on-duty flag travel in the render snapshot's `extra` word. Patrols are drawn walking winding beats through the station's city (5-10 tiles from its city centre) on the frame clock, stepping around buildings, and hidden while officers are on duty.
