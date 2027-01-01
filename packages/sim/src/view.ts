/**
 * Builds the render snapshot for one viewing side. Other sides' units are
 * included only on tiles the viewer can see right now, so the main thread
 * never receives information the player should not have.
 */
import {
  ENT_EXTRA, ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_WORKS, ENT_X, ENT_Y, UNIT_HOLDS, UNIT_PATROLS, packExtra, packGreatWork, packWorks, withCityState, META_FACING_SHIFT, META_FLAG_BUILDING, META_FLAG_CAPITAL, META_FLAG_CONSTRUCTING,
  META_FLAG_MOVING, META_FLAG_WORKING, META_WORK_SHIFT, WORK_BUILD, WORK_FISH, withCargo, WORK_CHOP, WORK_FARM, WORK_FORMATION, WORK_INSIDE, WORK_MINE, WORK_STUDY, packMeta, withCombat, withDeploy, withDress, withSpecial, withUpgrade,
} from '@truce-or-war/protocol';
import { fxLength } from './math/isqrt.js';
import { buildingAttack, buildingLevel, buildingPath, unitLevel } from './systems/upgrades.js';
import { buildingSlot, distanceToFootprint, isComplete, kindOf, maxHp } from './buildings/buildings.js';
import { FX_ONE } from './math/fixed.js';
import { fxAtan2 } from './math/trig.js';
import { TASK_FISH, TASK_NONE, isSheltered } from './systems/tasks.js';
import { isFishing } from './systems/fishing.js';
import { cargoOf } from './systems/transport.js';
import { ORDER_HOLD, ORDER_PATROL } from './systems/combat.js';
import { deployState } from './systems/siege.js';
import { C_BUILDING, C_CAPITAL, C_COMPLETE, C_MOVING, C_POSITION } from './ecs/columns.js';
import { handleOf, isAlive, slotOf } from './ecs/entities.js';
import { formOf, unitMaxHp } from './units/stats.js';
import { workLevel } from './systems/city-works.js';
import { BUILDING_KINDS, CITY_WORKS, UNIT_KINDS, VICTORY, isSpecialForm } from '@truce-or-war/content';
import { FX_SHIFT } from './math/fixed.js';
import { isVisible } from './systems/fog.js';
import { POLICE_STATION, policeActive, stationOf } from './systems/police.js';
import type { World } from './world.js';

const WORK_BY_RESOURCE: Readonly<Record<string, number>> = { food: WORK_FARM, timber: WORK_CHOP, metal: WORK_MINE, knowledge: WORK_STUDY, culture: WORK_STUDY, faith: WORK_STUDY };

/**
 * Cosmetic work flags for a citizen standing at its task building: the work
 * type and the facing toward the building. 0 when not working.
 */
function workFlags(w: World, s: number): number {
  const c = w.cols;
  if (c.task[s] === TASK_NONE || (c.mask[s]! & C_MOVING) !== 0) return 0;
  // A fishing boat at its shoal casts its nets (it keeps the heading it sailed in on).
  if (c.task[s] === TASK_FISH) return isFishing(w, s) ? META_FLAG_WORKING | (WORK_FISH << META_WORK_SHIFT) : 0;
  if (isSheltered(w, s)) return META_FLAG_WORKING | (WORK_INSIDE << META_WORK_SHIFT);
  const b = buildingSlot(w, c.taskTarget[s]!);
  if (b < 0 || distanceToFootprint(w, b, c.posX[s]!, c.posY[s]!) > FX_ONE) return 0;
  const gather = isComplete(w, b) && c.hp[b]! >= maxHp(w, b);
  const type = gather ? (WORK_BY_RESOURCE[kindOf(w, b).workers?.resource ?? ''] ?? 0) : WORK_BUILD;
  if (type === 0) return 0;
  // Angle units: 4096 per turn; 16 per facing step (256 per turn).
  const facing = fxAtan2(c.posY[b]! - c.posY[s]!, c.posX[b]! - c.posX[s]!) >> 4;
  return META_FLAG_WORKING | (type << META_WORK_SHIFT) | (facing << META_FACING_SHIFT);
}

/** A unit standing in formation (decision 0063): its formation's facing, for the renderer. 0 otherwise. */
function formationFlags(w: World, s: number): number {
  const face = w.cols.face[s]!;
  if (face === 0) return 0;
  return (WORK_FORMATION << META_WORK_SHIFT) | ((((face - 1) >> 4) & 0xff) << META_FACING_SHIFT);
}

/** Ticks after a hit during which a unit or building shows as striking. */
const STRIKE_TICKS = 6;

/** Combat as the renderer draws it. Cosmetic only. */
interface Combat {
  /** Holding a target in reach (standing, not chasing); facing points at it. */
  engaged: boolean;
  /** A hit has just landed (the first STRIKE_TICKS ticks of the cooldown). */
  striking: boolean;
  /** Facing toward the target, 1/256 turns. */
  facing: number;
  /** Distance to the target, in quarter tiles. */
  quarterTiles: number;
}

const combat: Combat = { engaged: false, striking: false, facing: 0, quarterTiles: 0 };

function combatView(w: World, s: number): Combat {
  const c = w.cols;
  const t = c.target[s]!;
  combat.engaged = false;
  combat.striking = false;
  if (t === 0 || !isAlive(w.entities, t)) return combat;
  const building = (c.mask[s]! & C_BUILDING) !== 0;
  const ticks = building ? buildingAttack(w, s)?.attackTicks : formOf(w, c.owner[s]!, c.kind[s]!)?.attackTicks;
  if (!ticks) return combat;
  // A unit chasing its target is moving; one that stands with a target is fighting it.
  combat.engaged = building || (c.mask[s]! & C_MOVING) === 0;
  combat.striking = c.cooldown[s]! + STRIKE_TICKS >= ticks;
  if (!combat.engaged && !combat.striking) return combat;
  const ts = slotOf(t);
  const dx = c.posX[ts]! - c.posX[s]!;
  const dy = c.posY[ts]! - c.posY[s]!;
  combat.facing = (fxAtan2(dy, dx) >> 4) & 0xff;
  combat.quarterTiles = (fxLength(dx, dy) * 4) >> FX_SHIFT;
  return combat;
}

/** What a unit keeps doing until told otherwise, for its owner's order buttons. */
function standingOrder(order: number): number {
  return order === ORDER_HOLD ? UNIT_HOLDS : order === ORDER_PATROL ? UNIT_PATROLS : 0;
}

/** The works word of a building: a city's works, or a Great Work's choice and progress. */
function buildingWorks(w: World, s: number): number {
  const c = w.cols;
  if (c.greatWork[s] !== 0) {
    const built = (c.mask[s]! & C_COMPLETE) !== 0 ? 1000 : Math.min(999, Math.floor((c.progress[s]! * 1000) / kindOf(w, s).buildTicks));
    return packGreatWork(c.greatWork[s]! - 1, built, Math.floor((c.holdTicks[s]! * 1000) / VICTORY.greatWorkHoldTicks));
  }
  const works = c.works0[s] !== 0 || c.works1[s] !== 0 || c.workNow[s] !== 0 ? packWorks(CITY_WORKS.length, (k) => workLevel(w, s, k), c.workNow[s]! - 1) : 0;
  // A City Center founded as a city-state shows its landmark, whoever holds it (decision 0093).
  const state = w.sides.cityState[c.origOwner[s]!] ?? 0;
  return state !== 0 && BUILDING_KINDS[c.kind[s]!]?.category === 'city' ? withCityState(works, state - 1) : works;
}

/** Fills `out` (capacity * ENT_STRIDE ints) and returns the slot count written. Viewer -1 sees everything. */
export function writeRenderSnapshot(w: World, viewer: number, out: Int32Array): number {
  const c = w.cols;
  const { alive, highWater } = w.entities;
  for (let s = 0; s < highWater; s++) {
    const o = s * ENT_STRIDE;
    const mask = c.mask[s]!;
    const owner = c.owner[s]!;
    const show =
      alive[s] === 1 &&
      (mask & C_POSITION) !== 0 &&
      (viewer < 0 || owner === viewer || isVisible(w, viewer, c.posX[s]! >> FX_SHIFT, c.posY[s]! >> FX_SHIFT));
    if (!show) {
      out[o + ENT_HANDLE] = 0;
      continue;
    }
    out[o + ENT_HANDLE] = handleOf(w.entities, s);
    out[o + ENT_X] = c.posX[s]!;
    out[o + ENT_Y] = c.posY[s]!;
    let flags = (mask & C_MOVING) !== 0 ? META_FLAG_MOVING : workFlags(w, s) || formationFlags(w, s);
    const fight = combatView(w, s);
    if (fight.engaged || fight.striking) flags = (flags & ~(0xff << META_FACING_SHIFT)) | (fight.facing << META_FACING_SHIFT);
    if ((mask & C_BUILDING) !== 0) {
      flags |= META_FLAG_BUILDING;
      if ((mask & C_COMPLETE) === 0) flags |= META_FLAG_CONSTRUCTING;
      if ((mask & C_CAPITAL) !== 0) flags |= META_FLAG_CAPITAL;
    }
    out[o + ENT_META] = packMeta(owner, c.kind[s]!, flags);
    const full = (mask & C_BUILDING) !== 0 ? maxHp(w, s) : unitMaxHp(w, owner, c.kind[s]!);
    let tier = 0;
    let onDuty = false;
    if ((mask & (C_BUILDING | C_COMPLETE)) === (C_BUILDING | C_COMPLETE)) {
      if (c.kind[s] === POLICE_STATION) {
        tier = c.policeLevel[s]! + 1;
        onDuty = policeActive(w, s);
      } else if (BUILDING_KINDS[c.kind[s]!]?.category === 'city') {
        const station = stationOf(w, c.city[s]!);
        if (station >= 0) tier = c.policeLevel[station]! + 1;
      }
    }
    // Units show their kind's upgrade level (decision 0050); buildings their path and level (decision 0051).
    // Buildings, citizens, officers and heroes take their side's age look (decisions 0053, 0076, 0078).
    const unit = UNIT_KINDS[c.kind[s]!];
    const byAge = (mask & C_BUILDING) !== 0 || unit?.role === 'citizen' || unit?.role === 'police' || unit?.hero === true;
    const look = byAge ? (w.sides.age[owner] ?? 0) : owner < w.playerCount ? unitLevel(w, owner, c.kind[s]!) : 0;
    let extra = packExtra(Math.floor((Math.max(0, c.hp[s]!) * 1000) / Math.max(1, full)), look, fight.striking, tier, onDuty);
    if ((mask & C_BUILDING) !== 0 && c.upPath[s] !== 0) extra = withUpgrade(extra, buildingPath(w, s), buildingLevel(w, s));
    // ... and a unit the age it is dressed for (decision 0086).
    if ((mask & C_BUILDING) === 0) extra = withDress(extra, w.sides.age[owner] ?? 0);
    // A nation's special unit looks its own way (decision 0083).
    if ((mask & C_BUILDING) === 0 && isSpecialForm(w.sides.nation[owner]!, w.sides.age[owner]!, c.kind[s]!)) extra = withSpecial(extra);
    // A transport shows how many units it carries (decision 0069); it never fights.
    const carry = (mask & C_BUILDING) === 0 ? (UNIT_KINDS[c.kind[s]!]?.carry ?? 0) : 0;
    if (carry > 0) extra = withCargo(extra, cargoOf(w, handleOf(w.entities, s)).length);
    // A trebuchet shows whether it is set up (decision 0072).
    if ((mask & C_BUILDING) === 0 && c.deploy[s] !== 0) extra = withDeploy(extra, deployState(w, s));
    out[o + ENT_EXTRA] = carry > 0 ? extra : withCombat(extra, fight.engaged || fight.striking, fight.quarterTiles);
    out[o + ENT_WORKS] = (mask & C_BUILDING) !== 0 ? buildingWorks(w, s) : viewer < 0 || owner === viewer ? standingOrder(c.order[s]!) : 0;
  }
  return highWater;
}
