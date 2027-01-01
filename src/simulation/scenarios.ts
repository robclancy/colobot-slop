import type {
  BotType,
  BuildingType,
  EnemyType,
  EntityState,
  MissionObjective,
  ObstacleType,
  ResourceType,
  ScenarioId,
  ScenarioInfo,
  WorldStats,
} from '../types/game';

export const SCENARIOS: ScenarioInfo[] = [
  {
    id: 'tutorial1',
    title: 'Tutorial 1: First Harvest',
    subtitle: 'Locate, gather, and refine Titanium Ore',
    description:
      'Program your WheeledGrabber to navigate around Martian rocks, pick up Titanium Ore, smelt it at the Converter, and collect the refined Titanium Cube.',
    briefing:
      'Welcome to AresCode! Select Grabber-1 and write a Python script using radar("TitaniumOre"), goto(), grab(), drop(), and wait() to smelt your first Titanium Cube.',
  },
  {
    id: 'tutorial2',
    title: 'Tutorial 2: Power Loop',
    subtitle: 'Manage battery levels and automate refining',
    description:
      'Grabber-1 starts with low battery (42%) and elevated power drain. Build an automated loop that recharges at the Power Station while refining 2 Titanium Cubes.',
    briefing:
      'Check bot.energy before long trips! Navigate to the PowerStation and call bot.recharge() whenever battery drops low, then keep feeding TitaniumOre into the Converter.',
  },
  {
    id: 'sandbox',
    title: 'Survival Sandbox',
    subtitle: 'Expand your base, build bots, and repel alien waves',
    description:
      'Command a full starter crew (Grabber, Scout, Builder, Shooter) across a 70m Martian sector. Refine Titanium, construct defenses or new bots, and survive escalating alien insect waves.',
    briefing:
      'Hostile AlienAnts and AlienWasps will attack every 35s starting at t=30s. Keep your Base Hub alive, refine Titanium Cubes, build a Defense Tower or Bot, and defeat Wave 1.',
  },
];

export function getScenarioInfo(id: ScenarioId): ScenarioInfo {
  const found = SCENARIOS.find((s) => s.id === id);
  return found ?? SCENARIOS[0];
}

export interface ScenarioBuildResult {
  worldSize: number;
  entities: EntityState[];
  energyDrainMultiplier: number;
  hasWaves: boolean;
  firstWaveDelay: number;
  waveInterval: number;
}

export interface ObjectiveContext {
  stats: WorldStats;
  entities: readonly EntityState[];
  cubePickedUp: boolean;
}

// ============================================================================
// Entity Factory Helpers
// ============================================================================

export function createBotEntity(
  id: string,
  type: BotType,
  name: string,
  x: number,
  y: number,
  overrides: Partial<EntityState> = {}
): EntityState {
  const specs: Record<
    BotType,
    { radius: number; maxHp: number; maxEnergy: number; speed: number; isFlying: boolean }
  > = {
    WheeledGrabber: { radius: 1.0, maxHp: 100, maxEnergy: 100, speed: 6.5, isFlying: false },
    ScoutDrone: { radius: 0.9, maxHp: 75, maxEnergy: 120, speed: 10.5, isFlying: true },
    WingedGrabber: { radius: 1.0, maxHp: 85, maxEnergy: 110, speed: 8.5, isFlying: true },
    Builder: { radius: 1.1, maxHp: 120, maxEnergy: 100, speed: 5.5, isFlying: false },
    Shooter: { radius: 1.1, maxHp: 130, maxEnergy: 120, speed: 6.2, isFlying: false },
  };

  const spec = specs[type];
  return {
    id,
    type,
    category: 'bot',
    name,
    x,
    y,
    z: spec.isFlying ? 3.2 : 0,
    angle: Math.PI / 2,
    radius: spec.radius,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    energy: spec.maxEnergy,
    maxEnergy: spec.maxEnergy,
    isFlying: spec.isFlying,
    speed: spec.speed,
    cargo: null,
    cargoEnergy: 0,
    scriptStatus: 'idle',
    activeLine: null,
    currentAction: undefined,
    aimAngle: Math.PI / 2,
    armProgress: 0,
    path: undefined,
    ...overrides,
  };
}

export function createBuildingEntity(
  id: string,
  type: BuildingType,
  name: string,
  x: number,
  y: number,
  overrides: Partial<EntityState> = {}
): EntityState {
  const specs: Record<BuildingType, { radius: number; maxHp: number; maxEnergy: number }> = {
    BaseHub: { radius: 2.5, maxHp: 500, maxEnergy: 1000 },
    Converter: { radius: 2.0, maxHp: 250, maxEnergy: 200 },
    PowerStation: { radius: 2.0, maxHp: 250, maxEnergy: 500 },
    BotFactory: { radius: 2.4, maxHp: 300, maxEnergy: 300 },
    DefenseTower: { radius: 1.6, maxHp: 220, maxEnergy: 300 },
  };

  const spec = specs[type];
  return {
    id,
    type,
    category: 'building',
    name,
    x,
    y,
    z: 0,
    angle: 0,
    radius: spec.radius,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    energy: spec.maxEnergy,
    maxEnergy: spec.maxEnergy,
    progress: 0,
    processingItem: null,
    inputSlot: null,
    outputSlot: null,
    cooldown: 0,
    aimAngle: 0,
    ...overrides,
  };
}

export function createResourceEntity(
  id: string,
  type: ResourceType,
  x: number,
  y: number,
  overrides: Partial<EntityState> = {}
): EntityState {
  const labels: Record<ResourceType, string> = {
    TitaniumOre: 'Titanium Ore',
    TitaniumCube: 'Titanium Cube',
    EnergyCrystal: 'Energy Crystal',
    PowerCell: 'Power Cell',
  };
  const hasEnergy = type === 'EnergyCrystal' || type === 'PowerCell';
  return {
    id,
    type,
    category: 'resource',
    name: labels[type],
    x,
    y,
    z: 0,
    angle: 0,
    radius: type === 'PowerCell' ? 0.55 : 0.6,
    hp: 60,
    maxHp: 60,
    energy: hasEnergy ? 100 : 0,
    maxEnergy: hasEnergy ? 100 : 0,
    ...overrides,
  };
}

export function createEnemyEntity(
  id: string,
  type: EnemyType,
  x: number,
  y: number,
  overrides: Partial<EntityState> = {}
): EntityState {
  const isWasp = type === 'AlienWasp';
  return {
    id,
    type,
    category: 'enemy',
    name: isWasp ? 'Alien Wasp' : 'Alien Ant',
    x,
    y,
    z: isWasp ? 2.8 : 0,
    angle: Math.atan2(-y, -x),
    radius: isWasp ? 0.85 : 0.95,
    hp: isWasp ? 55 : 70,
    maxHp: isWasp ? 55 : 70,
    energy: 100,
    maxEnergy: 100,
    isFlying: isWasp,
    speed: isWasp ? 5.8 : 3.8,
    attackDamage: isWasp ? 10 : 12,
    attackCooldown: 0,
    targetId: null,
    ...overrides,
  };
}

export function createObstacleEntity(
  id: string,
  type: ObstacleType,
  x: number,
  y: number,
  radius: number,
  seed: number
): EntityState {
  return {
    id,
    type,
    category: 'obstacle',
    name: type === 'Rock' ? 'Martian Rock' : 'Impact Crater',
    x,
    y,
    z: 0,
    angle: (seed * 1.37) % (Math.PI * 2),
    radius,
    hp: 9999,
    maxHp: 9999,
    energy: 0,
    maxEnergy: 0,
    scale: radius / (type === 'Rock' ? 1.4 : 2.2),
    seed,
  };
}

// ============================================================================
// Scenario World Builders
// ============================================================================

export function buildScenarioWorld(id: ScenarioId): ScenarioBuildResult {
  switch (id) {
    case 'tutorial1':
      return buildTutorial1();
    case 'tutorial2':
      return buildTutorial2();
    case 'sandbox':
      return buildSandbox();
  }
}

function buildTutorial1(): ScenarioBuildResult {
  const entities: EntityState[] = [
    createBuildingEntity('base-1', 'BaseHub', 'Base Hub', 0, 0),
    createBuildingEntity('converter-1', 'Converter', 'Converter-1', 6, 2),
    createBotEntity('grabber-1', 'WheeledGrabber', 'Grabber-1', 0, -4, {
      angle: Math.PI / 2,
    }),

    // 3 Titanium Ore deposits
    createResourceEntity('ore-1', 'TitaniumOre', -7, -5),
    createResourceEntity('ore-2', 'TitaniumOre', -10, 4),
    createResourceEntity('ore-3', 'TitaniumOre', 11, -6),

    // Light rock obstacles between start and ore
    createObstacleEntity('rock-1', 'Rock', -3.5, -4.5, 1.3, 11),
    createObstacleEntity('rock-2', 'Rock', -5.5, -1.0, 1.2, 23),
    createObstacleEntity('rock-3', 'Rock', 5.0, -5.0, 1.3, 37),
    createObstacleEntity('rock-4', 'Rock', -8.5, 0.5, 1.4, 51),
  ];

  return {
    worldSize: 44,
    entities,
    energyDrainMultiplier: 0.85,
    hasWaves: false,
    firstWaveDelay: 0,
    waveInterval: 0,
  };
}

function buildTutorial2(): ScenarioBuildResult {
  const entities: EntityState[] = [
    createBuildingEntity('base-1', 'BaseHub', 'Base Hub', 0, 0),
    createBuildingEntity('power-1', 'PowerStation', 'Power Station', -6, 2),
    createBuildingEntity('converter-1', 'Converter', 'Converter-1', 6, 2),
    createBotEntity('grabber-1', 'WheeledGrabber', 'Grabber-1', 0, -4, {
      angle: Math.PI / 2,
      energy: 42,
      maxEnergy: 100,
    }),

    // 4 Titanium Ore chunks
    createResourceEntity('ore-1', 'TitaniumOre', -10, -7),
    createResourceEntity('ore-2', 'TitaniumOre', 10, -7),
    createResourceEntity('ore-3', 'TitaniumOre', -12, 6),
    createResourceEntity('ore-4', 'TitaniumOre', 12, 7),

    // 2 Energy Crystals
    createResourceEntity('crystal-1', 'EnergyCrystal', -13, -1),
    createResourceEntity('crystal-2', 'EnergyCrystal', 2, 11),

    // Scattered Rocks
    createObstacleEntity('rock-1', 'Rock', -4.5, -5.5, 1.3, 13),
    createObstacleEntity('rock-2', 'Rock', 5.5, -5.0, 1.4, 29),
    createObstacleEntity('rock-3', 'Rock', -9.5, 2.5, 1.3, 41),
    createObstacleEntity('rock-4', 'Rock', 10.0, 2.0, 1.5, 59),
    createObstacleEntity('rock-5', 'Rock', -2.0, 7.5, 1.3, 71),
    createObstacleEntity('rock-6', 'Rock', 4.5, 9.0, 1.4, 83),
  ];

  return {
    worldSize: 48,
    entities,
    energyDrainMultiplier: 2.2,
    hasWaves: false,
    firstWaveDelay: 0,
    waveInterval: 0,
  };
}

function buildSandbox(): ScenarioBuildResult {
  const entities: EntityState[] = [
    // Base buildings
    createBuildingEntity('base-1', 'BaseHub', 'Base Hub', 0, 0),
    createBuildingEntity('power-1', 'PowerStation', 'Power Station', -7, 3),
    createBuildingEntity('converter-1', 'Converter', 'Converter-1', 7, 3),
    createBuildingEntity('factory-1', 'BotFactory', 'Bot Factory', 0, 8),

    // Starter bots
    createBotEntity('grabber-1', 'WheeledGrabber', 'Grabber-1', 3, -4),
    createBotEntity('scout-1', 'ScoutDrone', 'Scout-1', -3, -4),
    createBotEntity('builder-1', 'Builder', 'Builder-1', -6, -2),
    createBotEntity('shooter-1', 'Shooter', 'Shooter-1', 6, -2),

    // Titanium Ore clusters
    createResourceEntity('ore-1', 'TitaniumOre', -15, -11),
    createResourceEntity('ore-2', 'TitaniumOre', -17, -13),
    createResourceEntity('ore-3', 'TitaniumOre', -13, -14),
    createResourceEntity('ore-4', 'TitaniumOre', 16, -9),
    createResourceEntity('ore-5', 'TitaniumOre', 19, -11),
    createResourceEntity('ore-6', 'TitaniumOre', 17, -13),
    createResourceEntity('ore-7', 'TitaniumOre', 15, 14),
    createResourceEntity('ore-8', 'TitaniumOre', 18, 16),
    createResourceEntity('ore-9', 'TitaniumOre', 13, 17),

    // Energy Crystal clusters
    createResourceEntity('crystal-1', 'EnergyCrystal', -17, 11),
    createResourceEntity('crystal-2', 'EnergyCrystal', -20, 13),
    createResourceEntity('crystal-3', 'EnergyCrystal', -15, 14),
    createResourceEntity('crystal-4', 'EnergyCrystal', -1, -17),
    createResourceEntity('crystal-5', 'EnergyCrystal', 2, -19),
    createResourceEntity('crystal-6', 'EnergyCrystal', -3, -20),

    // 2 spare Power Cells near base
    createResourceEntity('cell-1', 'PowerCell', -4, 5),
    createResourceEntity('cell-2', 'PowerCell', -9, 0),

    // Rocks & Craters across the 70x70 sector (leaving base core clear)
    createObstacleEntity('rock-1', 'Rock', -11, -5, 1.5, 101),
    createObstacleEntity('rock-2', 'Rock', 12, -4, 1.6, 113),
    createObstacleEntity('rock-3', 'Rock', -12, 8, 1.4, 127),
    createObstacleEntity('rock-4', 'Rock', 11, 10, 1.5, 139),
    createObstacleEntity('rock-5', 'Rock', -6, -13, 1.7, 149),
    createObstacleEntity('rock-6', 'Rock', 8, -15, 1.6, 163),
    createObstacleEntity('rock-7', 'Rock', -22, -2, 1.9, 179),
    createObstacleEntity('rock-8', 'Rock', 23, 3, 1.8, 191),
    createObstacleEntity('rock-9', 'Rock', -4, 20, 1.7, 199),
    createObstacleEntity('rock-10', 'Rock', 7, 21, 1.5, 211),

    createObstacleEntity('crater-1', 'Crater', -19, -20, 2.6, 307),
    createObstacleEntity('crater-2', 'Crater', 21, -21, 2.5, 317),
    createObstacleEntity('crater-3', 'Crater', -23, 19, 2.7, 331),
    createObstacleEntity('crater-4', 'Crater', 24, 22, 2.4, 349),
    createObstacleEntity('crater-5', 'Crater', 0, 26, 2.5, 367),
  ];

  return {
    worldSize: 70,
    entities,
    energyDrainMultiplier: 1.0,
    hasWaves: true,
    firstWaveDelay: 30,
    waveInterval: 35,
  };
}

// ============================================================================
// Objective Evaluation
// ============================================================================

export function evaluateObjectives(
  scenarioId: ScenarioId,
  ctx: ObjectiveContext
): MissionObjective[] {
  const { stats, entities, cubePickedUp } = ctx;

  switch (scenarioId) {
    case 'tutorial1': {
      const hasCubeNow = entities.some(
        (e) => e.category === 'bot' && e.cargo === 'TitaniumCube'
      );
      return [
        {
          id: 'pick-ore',
          description: 'Pick up Titanium Ore',
          completed: stats.oreCollected >= 1,
          progressText: stats.oreCollected >= 1 ? 'Done' : '0/1',
        },
        {
          id: 'refine-cube',
          description: 'Refine a Titanium Cube at the Converter',
          completed: stats.cubesRefined >= 1,
          progressText: `${Math.min(stats.cubesRefined, 1)}/1`,
        },
        {
          id: 'pick-cube',
          description: 'Pick up the refined Titanium Cube',
          completed: cubePickedUp || hasCubeNow,
          progressText: cubePickedUp || hasCubeNow ? 'Done' : '0/1',
        },
      ];
    }

    case 'tutorial2': {
      return [
        {
          id: 'recharge-1',
          description: 'Recharge at Power Station',
          completed: stats.rechargesDone >= 1,
          progressText: `${Math.min(stats.rechargesDone, 1)}/1`,
        },
        {
          id: 'refine-2',
          description: 'Refine 2 Titanium Cubes',
          completed: stats.cubesRefined >= 2,
          progressText: `${Math.min(stats.cubesRefined, 2)}/2`,
        },
        {
          id: 'recharge-2',
          description: 'Complete 2 recharges',
          completed: stats.rechargesDone >= 2,
          progressText: `${Math.min(stats.rechargesDone, 2)}/2`,
        },
      ];
    }

    case 'sandbox': {
      const builtAny = stats.buildingsBuilt >= 1 || stats.botsBuilt >= 1;
      return [
        {
          id: 'refine-2',
          description: 'Refine 2 Titanium Cubes',
          completed: stats.cubesRefined >= 2,
          progressText: `${Math.min(stats.cubesRefined, 2)}/2`,
        },
        {
          id: 'expand',
          description: 'Build a Defense Tower or new Bot',
          completed: builtAny,
          progressText: builtAny ? 'Done' : '0/1',
        },
        {
          id: 'wave-1',
          description: 'Defeat Wave 1 (kill >= 3 aliens)',
          completed: stats.enemiesKilled >= 3,
          progressText: `${Math.min(stats.enemiesKilled, 3)}/3`,
        },
      ];
    }
  }
}
