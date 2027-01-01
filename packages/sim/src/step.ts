/**
 * The fixed tick. Order is part of the rules: commands first, then systems
 * in a fixed sequence. AI systems will run here too, with their own streams.
 */
import { runDueCommands } from './commands.js';
import { movementSystem } from './systems/movement.js';
import { fogSystem } from './systems/fog.js';
import { separationSystem } from './systems/separation.js';
import { taskSystem } from './systems/tasks.js';
import { economySystem } from './systems/economy.js';
import { productionSystem } from './systems/production.js';
import { expeditionSystem } from './systems/expeditions.js';
import { researchSystem } from './systems/research.js';
import { upgradeSystem } from './systems/upgrades.js';
import { fishingSystem } from './systems/fishing.js';
import { transportSystem } from './systems/transport.js';
import { seaTradeSystem } from './systems/harbor.js';
import { cityWorkSystem } from './systems/city-works.js';
import { siegeSystem } from './systems/siege.js';
import { combatSystem } from './systems/combat.js';
import { clergySystem } from './systems/religion.js';
import { missionarySystem } from './systems/missionary.js';
import { captureSystem } from './systems/capture.js';
import { stabilitySystem } from './systems/stability.js';
import { revoltSystem } from './systems/revolt.js';
import { cityStateSystem } from './systems/city-states.js';
import { policeSystem } from './systems/police.js';
import { diplomacySystem } from './systems/diplomacy.js';
import { matchWinner, victorySystem } from './systems/victory.js';
import type { World } from './world.js';

const SYSTEMS: readonly ((w: World) => void)[] = [taskSystem, fishingSystem, transportSystem, movementSystem, separationSystem, combatSystem, clergySystem, missionarySystem, captureSystem, stabilitySystem, revoltSystem, cityStateSystem, policeSystem, diplomacySystem, economySystem, productionSystem, expeditionSystem, researchSystem, upgradeSystem, seaTradeSystem, cityWorkSystem, siegeSystem, victorySystem, fogSystem];

export function step(w: World): void {
  // A finished match stands still: no commands or systems, only the clock.
  if (matchWinner(w) >= 0) {
    w.tick++;
    return;
  }
  runDueCommands(w);
  for (const system of SYSTEMS) system(w);
  w.tick++;
}

export function stepN(w: World, ticks: number): void {
  for (let i = 0; i < ticks; i++) step(w);
}
