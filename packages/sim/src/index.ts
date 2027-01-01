export * from './math/index.js';
export { createPrng, nextInt, nextU32, type Prng } from './prng.js';
export * from './ecs/columns.js';
export { handleOf, isAlive, slotOf, MAX_CAPACITY, type Handle } from './ecs/entities.js';
export { createWorld, firstStateSide, isStateSide, rebelSide, sideCount, openTerrain, spawnUnit, despawn, entityAlive, MAX_PLAYERS, type World, type WorldOptions, type UnitSpec } from './world.js';
export { submitCommand, scheduleCommand, compareScheduled } from './commands.js';
export { step, stepN } from './step.js';
export { hashState, snapshotWorld, restoreWorld, SNAPSHOT_VERSION } from './state.js';
export * from './map/index.js';
export * from './nav/index.js';
export { fogBytes, isExplored, isVisible, recomputeFog, type FogState } from './systems/fog.js';
export { kindSpeed, spawnStartingUnits } from './scenario.js';
export { writeRenderSnapshot } from './view.js';
export { createMatch, matchNations, contentFingerprint, ReplayRecorder, runReplay, verifyReplay, type ReplayResult, type ReplayVerification } from './replay.js';
export { scriptedOrders } from './scripted.js';
export { MILLI, SIDE_FIELD_NAMES, addStockMilli, canAfford, pay, refund, stockOf, terracedCost, type Sides } from './sides.js';
export { setupBases, setupEndingScenario, setupHarborScenario, setupSiegeScenario, setupUnrestScenario, setupWatchScenario, setupWorksScenario } from './scenario.js';
export * from './buildings/buildings.js';
export { checkPlacement, type PlacementCode, type PlacementResult } from './buildings/placement.js';
export { capitalSlot, citySlots, limitedCities, cityCovering, cityOutputMilli, isAssimilating, isCityCentre } from './buildings/cities.js';
export { TASK_NONE, TASK_BUILD, TASK_REPAIR, TASK_GATHER, assignWork, assignedWorkers, isCitizen, isSheltered } from './systems/tasks.js';
export { recomputeTerritory, territoryCounts } from './systems/territory.js';
export { NO_OWNER } from './world.js';
export { cappedRate, commerceLimit, economySystem, idleCitizens, provinceIncome, rawRates } from './systems/economy.js';
export { TRAIN_CODES, checkTrain, popCap, popUsed, queueBatches, queueKinds, queueLength, unitPrice, type TrainCode } from './systems/production.js';
export { buildDigest } from './digest.js';
export {
  activeResearch, ageOf, agePrice, cancelAdvance, cancelResearch, checkAdvance, checkResearch, hasTech, idleLibrary, libraries, startAdvance, startResearch, techPrice, techStatus,
  ADVANCE_CODES, RESEARCH_CODES, type AdvanceCode, type ResearchCode,
} from './systems/research.js';
export { batchSize, batchTicks, formOf, powerOf, unitAge, unitArmor, unitAttack, unitMaxHp, unitSpeed, unitStatBonus } from './units/stats.js';
export {
  UPGRADE_CODES, buildingAttack, buildingLevel, buildingLevelPrice, buildingPath, buildingPaths, cancelBuildingUpgrade, cancelUnitUpgrade, checkBuildingUpgrade, checkUnitUpgrade,
  startBuildingUpgrade, startUnitUpgrade, unitLevel, unitLevelCount, unitLevelPrice, unitUpgradeInProgress, type EffectiveAttack, type UpgradeCode,
} from './systems/upgrades.js';
export { ORDER_IDLE, ORDER_MOVE, ORDER_ATTACK, ORDER_ATTACK_MOVE, ORDER_EXPLORE, ORDER_HOLD, ORDER_PATROL, isHostileTo } from './systems/combat.js';
export { captureCity } from './systems/capture.js';
export { stabilityParts, type StabilityParts } from './systems/stability.js';
export { rebelsOf } from './systems/revolt.js';
export { GIFT_CODES, checkGift, giftPrice, guardSlots, guardsWanted, isBesieged, matchCityStates, type GiftCode } from './systems/city-states.js';
export { isFreeState, standingWith, stateCitySlot, statePower, stateTie, tieAmount, type StateTie } from './systems/state-powers.js';
export { OFFICER, POLICE_CODES, POLICE_STATION, checkPoliceUpgrade, policeActive, policeBonus, policeLevel, stationOf, upgradePrice, type PoliceCode } from './systems/police.js';
export { RELATION_ALLIANCE, RELATION_NEUTRAL, RELATION_WAR, atWar } from './sides.js';
export { DIPLOMACY_CODES, allied, checkBreakAlliance, checkCancelTrade, checkDeclareWar, formTeams, sameTeam, checkProposal, lastAnswer, pendingProposal, relationScore, trading, type DiplomacyCode } from './systems/diplomacy.js';
export { hasWon, isConquest, landTileCount, matchWinner, scoreOf, victoryReason, type Score } from './systems/victory.js';
export { SIEGE_WORKSHOP_KIND, DEPLOY_PACKING, deployState, sideRepairMilli, sideSiegeDamageMilli, trainTicksAt } from './systems/siege.js';
export { HARBOR_KIND, checkSeaTrade, harborBoats, harborCatchMilli, harborLevel, harborTowers, harborTrade, isHarbor, seaTradeMilli, seaTradePrice } from './systems/harbor.js';
export { addWorksCommerce, checkCityWork, cityWorkMilli, setWorkLevel, workAge, workGain, workInProgress, workLevel, workPrice, workAgeFor, workPriceFor } from './systems/city-works.js';
export { auraAttack, inHeroAura } from './systems/hero.js';
export { TEMPLE_KIND, bestTempleLevel, clergyArmor, clergyLimit, templeFaithMilli, templeLevel, worshippers } from './systems/religion.js';
export { FAITH_CODES, armyOf, checkGatherIntel, checkWinOver, intelCode, missionaryLimit, missionsAway, returnOdds, type FaithCode } from './systems/missionary.js';
export { TASK_FISH, TASK_WIN_OVER } from './systems/tasks.js';
export { EXPEDITION_CODES, checkExpedition, expeditionWealth, type ExpeditionCode } from './systems/expeditions.js';
export { partiesAway } from './systems/parties.js';
export { MISSION_SLOTS, NO_NATION, RELATION_WIDTH } from './sides.js';
export { assignFishing, fishersAt, isFisher, isFishing, shoalTiles } from './systems/fishing.js';
export { cargoOf, cargoPop, holdOf } from './systems/transport.js';
export { ORDER_BOARD, ORDER_UNLOAD } from './systems/combat.js';
export { onCoast } from './buildings/placement.js';
