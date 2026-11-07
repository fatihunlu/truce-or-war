# 0015: Gathering, commerce limit, production and smart citizens

Status: accepted (M2). Values are in `packages/content/src/economy.ts`.

**Income pipeline** (`systems/economy.ts`, every tick):
1. A side's raw rate per resource, in whole units per minute, is the sum of:
   - its working citizens: next to a finished building with worker slots, not moving, and within the slot cap, counted in ascending slot order;
   - passive income from finished buildings (Market: 30 Wealth per minute; 60 from M3, decision 0026).
2. The rate is capped at the side's **commerce limit** for that resource. It starts at Food 400, Timber 350, Metal 250, Knowledge 200, Wealth 200 and Culture 150 per minute; research raises it from M3.
3. It is converted to milli units per tick with an exact remainder: the side field `carry` holds `rate × 1000 mod 1200`. A per-minute rate therefore pays exactly its value every 1,200 ticks.

Resources never deplete.

**Worker buildings:**

| Building | Worker slots | Output per worker |
|---|---|---|
| Farm | 2 | 36 Food per minute |
| Woodcutter Camp | 5 | 30 Timber per minute |
| Mine | 5 | 24 Metal per minute |
| University | 5 | 18 Knowledge per minute |

Builders of a finished worker building switch straight to working there if a slot is free.

**Production** (`systems/production.ts`).
- Each building has a 5-entry queue, stored in plain columns `q0`..`q4` (unit kind + 1) plus `qProgress`, so hashing and snapshots cover it with no special code.
- `train` pays the terraced unit price and reserves population when it queues. The count for the terraced price includes units already queued.
- `cancelTrain` refunds the unit's **base** cost, so cancelling never returns more than was paid.
- A finished unit appears on the nearest open tile below the building.
- Population used is living units plus queued ones. The cap is the per-side `popCap` (starts at 30, raised by research), never above 125.

**Smart citizens.**
- A citizen with no task and no movement for 60 ticks looks within 14 tiles for its own side's buildings, ranked unfinished construction first, then free work slots, nearest first. It retries every 40 ticks.
- It is a per-side setting, on by default, toggled by the `setSmartCitizens` command, so it stays deterministic and replayable.
- Assigned-worker counts are computed once per tick, only when some citizen searches.

**New commands:** `train`, `cancelTrain`, `setSmartCitizens`.

**Measured** (`pnpm bench`, 500 units under heavy order load): 1.42 ms average tick, up from 1.16 ms before the economy systems.
