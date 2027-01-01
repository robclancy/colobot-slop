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
    id: 'ch1',
    chapterNumber: 1,
    codeName: 'OP-01 // OUTPOST DAWN',
    sector: 'Vale of First Steel',
    title: 'Ch. 1 — Outpost Dawn',
    subtitle: 'Mine Gold Ore and forge your first Steel Bar',
    description:
      'The Stronghold is raised in the Vale of First Steel. Program your Worker rig to navigate around mossy boulders, mine raw Gold Ore, smelt it at the Armory Forge, and recover the forged Steel Bar.',
    transmissionFrom: 'LEGION COMMAND // STRONGHOLD ALPHA',
    briefing:
      'Welcome to Newerth, Commander. The Beast Horde is massing beyond the treeline. Upload your first Python battle order to Worker-1 using radar(Resources.GoldOre), goto(), grab(), drop(), and wait() to forge our first Steel Bar at Buildings.Armory.',
    epilogue:
      'First Steel Bar forged! Our frontier Armory is hot and ready. Advancing Legion telemetry to Timber Ridge.',
    unlockedFeature: 'Enums (Resources, Buildings, Result), radar(), goto(), grab(), drop()',
  },
  {
    id: 'ch2',
    chapterNumber: 2,
    codeName: 'OP-02 // STEAM & STAMINA',
    sector: 'Timber Ridge',
    title: 'Ch. 2 — Steam & Stamina',
    subtitle: 'Automate steam-cell recharge loops',
    description:
      'Steep highland grades drain Worker steam cells at 2.2× normal rate. Write a resilient while True: loop that checks get_energy() and recharges at Buildings.Generator while forging 2 Steel Bars.',
    transmissionFrom: 'CHIEF ENGINEER // TIMBER RIDGE',
    briefing:
      'Worker-1 deployed at 42% steam pressure. If a rig hits 0% energy in the field, it stalls cold. Monitor get_energy(), route to radar(Buildings.Generator), and call recharge() between Gold Ore runs.',
    epilogue:
      'Steam loop stabilized! Automated recharge cycles keep our frontier rigs running non-stop across the highlands.',
    unlockedFeature: 'get_energy(), recharge(), while True: loops, Colony Memory',
  },
  {
    id: 'ch3',
    chapterNumber: 3,
    codeName: 'OP-03 // THE REDSTONE RUSH',
    sector: 'Crimson Gorge',
    title: 'Ch. 3 — The Redstone Rush',
    subtitle: 'Coordinate ground Worker & airborne Sky Hauler',
    description:
      'Glowing crimson Redstone crystals lie behind impassable mossy crags. Coordinate your ground Worker (Gold forging) and airborne Sky Hauler (Redstone harvesting) to condense 2 Redstone Cores and 2 Steel Bars.',
    transmissionFrom: 'SCOUT CAPTAIN // CRIMSON GORGE',
    briefing:
      'Every battle on Newerth is won by the Redstone rush! Ground rigs cannot cross the gorge boulders — fly Wing-1 straight over the rocks to collect Resources.Redstone and drop it at Buildings.Stronghold to forge Redstone Cores.',
    epilogue:
      'Redstone Cores pressurized! Wait — lookouts just spotted Beast Stalkers moving along the northern ridge!',
    unlockedFeature: 'Multi-unit coordination, Sky Hauler (airborne), Resources.Redstone -> RedstoneCore',
  },
  {
    id: 'ch4',
    chapterNumber: 4,
    codeName: 'OP-04 // SIEGE OF THE HORDE',
    sector: 'Ironwood Crossing',
    title: 'Ch. 4 — Siege of the Horde',
    subtitle: 'Build Guard Towers & repel the Beast Horde',
    description:
      'Ophelia’s Beast Horde is raiding Ironwood Crossing! Command Engineer-1 to erect a Guard Tower, assemble a reinforcement Ballista at the Siege Workshop, and program Ballista-1 to repel 2 Beast raids.',
    transmissionFrom: 'LEGION COMMAND // HORDE ALERT',
    briefing:
      'Beast Stalkers and winged Tempests hit in 28 seconds! Use build(Buildings.GuardTower), produce(Bots.Shooter) at Buildings.Workshop, and wire your Ballista with radar(Enemies.Any), aim(), and fire().',
    epilogue:
      'Ironwood Crossing held! Two Beast Horde raids shattered against our iron ramparts. One final ridge stands between us and victory.',
    unlockedFeature: 'build(Buildings.GuardTower), produce(), aim(), fire(), Enemies.Any',
  },
  {
    id: 'ch5',
    chapterNumber: 5,
    codeName: 'OP-05 // THE BATTLE FOR NEWERTH',
    sector: 'Citadel Ridge',
    title: 'Ch. 5 — The Battle for Newerth',
    subtitle: 'Fortify Citadel Ridge & break the 3-wave siege',
    description:
      'Final battle! Erect 2 Guard Towers on the flanks, forge 2 Redstone Cores to ignite the Stronghold spire, and defend against 3 escalating Beast Horde waves without losing the Stronghold!',
    transmissionFrom: 'HIGH COMMAND // CITADEL RIDGE',
    briefing:
      'This is it, Commander. Direct your full 5-unit Legion detachment to construct 2 Guard Towers, condense 2 Redstone Cores, and neutralize 12+ Beast Horde raiders across 3 relentless waves. Hold the Stronghold!',
    epilogue:
      'NEWERTH IS OURS! The Beast Horde breaks and retreats into the forest as the Legion Stronghold spire blazes crimson across Citadel Ridge.',
    unlockedFeature: 'Full 5-unit Legion command, mixed Beast Horde siege, Campaign Finale',
  },
  {
    id: 'endless',
    codeName: 'ENDLESS // NEWERTH FRONTIER',
    sector: 'Newerth Frontier',
    title: 'Endless Horde Siege',
    subtitle: 'Infinite Beast waves, respawning mines, high score',
    description:
      'Open Newerth valley with full Legion infrastructure, replenishing Gold & Redstone veins every 2 waves, and infinitely escalating Beast Horde raids. How many waves can your Python scripts survive?',
    transmissionFrom: 'LEGION COMMAND // FRONTIER ARCHIVE',
    briefing:
      'Full autonomous command authorized. Optimize your Python harvesters, builders, and Ballista defense scripts using shared Memory and 3D Visuals to push your highest Horde wave record.',
    epilogue: 'Frontier siege record archived in Stronghold command logs.',
    unlockedFeature: 'All Enums, Colony Memory, 3D Visuals, infinite Beast waves',
    isEndless: true,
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
  waveNumber: number;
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
    EnergyCrystal: 'Aether Crystal',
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
    name: isWasp ? 'Krix Stinger' : 'Krix Swarmer',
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
    name: type === 'Rock' ? 'Helios Basalt' : 'Impact Crater',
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
    case 'ch1':
      return buildChapter1();
    case 'ch2':
      return buildChapter2();
    case 'ch3':
      return buildChapter3();
    case 'ch4':
      return buildChapter4();
    case 'ch5':
      return buildChapter5();
    case 'endless':
      return buildEndless();
  }
}

function buildChapter1(): ScenarioBuildResult {
  const entities: EntityState[] = [
    createBuildingEntity('base-1', 'BaseHub', 'Base Hub', 0, 0),
    createBuildingEntity('converter-1', 'Converter', 'Converter-1', 6, 2),
    createBotEntity('grabber-1', 'WheeledGrabber', 'Grabber-1', 0, -4, {
      angle: Math.PI / 2,
    }),

    createResourceEntity('ore-1', 'TitaniumOre', -7, -5),
    createResourceEntity('ore-2', 'TitaniumOre', -10, 4),
    createResourceEntity('ore-3', 'TitaniumOre', 11, -6),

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

function buildChapter2(): ScenarioBuildResult {
  const entities: EntityState[] = [
    createBuildingEntity('base-1', 'BaseHub', 'Base Hub', 0, 0),
    createBuildingEntity('power-1', 'PowerStation', 'Power Station', -6, 2),
    createBuildingEntity('converter-1', 'Converter', 'Converter-1', 6, 2),
    createBotEntity('grabber-1', 'WheeledGrabber', 'Grabber-1', 0, -4, {
      angle: Math.PI / 2,
      energy: 42,
      maxEnergy: 100,
    }),

    createResourceEntity('ore-1', 'TitaniumOre', -10, -7),
    createResourceEntity('ore-2', 'TitaniumOre', 10, -7),
    createResourceEntity('ore-3', 'TitaniumOre', -12, 6),
    createResourceEntity('ore-4', 'TitaniumOre', 12, 7),

    createResourceEntity('crystal-1', 'EnergyCrystal', -13, -1),
    createResourceEntity('crystal-2', 'EnergyCrystal', 2, 11),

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

function buildChapter3(): ScenarioBuildResult {
  const entities: EntityState[] = [
    createBuildingEntity('base-1', 'BaseHub', 'Base Hub', 0, 0),
    createBuildingEntity('power-1', 'PowerStation', 'Power Station', -6.5, 2.5),
    createBuildingEntity('converter-1', 'Converter', 'Converter-1', 6.5, 2.5),

    // Ground & Aerial duo
    createBotEntity('grabber-1', 'WheeledGrabber', 'Grabber-1', 3, -4.5),
    createBotEntity('wing-1', 'WingedGrabber', 'Wing-1', -3, -4.5),

    // Accessible Titanium Ore on south/east plains
    createResourceEntity('ore-1', 'TitaniumOre', 12, -7),
    createResourceEntity('ore-2', 'TitaniumOre', 15, -4),
    createResourceEntity('ore-3', 'TitaniumOre', 9, -12),
    createResourceEntity('ore-4', 'TitaniumOre', 16, 6),

    // Aether Crystals nested behind northern boulder ridge (ideal for WingedGrabber!)
    createResourceEntity('crystal-1', 'EnergyCrystal', -15, 14),
    createResourceEntity('crystal-2', 'EnergyCrystal', -18, 11),
    createResourceEntity('crystal-3', 'EnergyCrystal', -10, 17),
    createResourceEntity('crystal-4', 'EnergyCrystal', -17, -11),

    // Basalt canyon ridge separating the crystal pockets
    createObstacleEntity('rock-1', 'Rock', -11, 8, 1.9, 101),
    createObstacleEntity('rock-2', 'Rock', -8, 11, 1.8, 113),
    createObstacleEntity('rock-3', 'Rock', -14, 6, 1.8, 127),
    createObstacleEntity('rock-4', 'Rock', -5, 13, 1.7, 139),
    createObstacleEntity('rock-5', 'Rock', 9, -4, 1.4, 149),
    createObstacleEntity('rock-6', 'Rock', -11, -8, 1.7, 163),
    createObstacleEntity('crater-1', 'Crater', -14, 1, 2.5, 211),
    createObstacleEntity('crater-2', 'Crater', 13, 11, 2.6, 229),
  ];

  return {
    worldSize: 58,
    entities,
    energyDrainMultiplier: 1.15,
    hasWaves: false,
    firstWaveDelay: 0,
    waveInterval: 0,
  };
}

function buildChapter4(): ScenarioBuildResult {
  const entities: EntityState[] = [
    createBuildingEntity('base-1', 'BaseHub', 'Base Hub', 0, 0),
    createBuildingEntity('power-1', 'PowerStation', 'Power Station', -7, 3),
    createBuildingEntity('converter-1', 'Converter', 'Converter-1', 7, 3),
    createBuildingEntity('factory-1', 'BotFactory', 'Bot Factory', 0, 8),

    createBotEntity('grabber-1', 'WheeledGrabber', 'Grabber-1', 3, -4),
    createBotEntity('builder-1', 'Builder', 'Builder-1', -5, -3),
    createBotEntity('shooter-1', 'Shooter', 'Shooter-1', 6, -2),

    // Starter Titanium Cubes near base so player can immediately build/produce
    createResourceEntity('cube-start-1', 'TitaniumCube', -3.5, -6),
    createResourceEntity('cube-start-2', 'TitaniumCube', 2.5, 5.5),

    // Ore veins
    createResourceEntity('ore-1', 'TitaniumOre', -14, -10),
    createResourceEntity('ore-2', 'TitaniumOre', -16, -12),
    createResourceEntity('ore-3', 'TitaniumOre', 15, -9),
    createResourceEntity('ore-4', 'TitaniumOre', 18, -11),
    createResourceEntity('ore-5', 'TitaniumOre', 14, 13),

    // Crystals & PowerCell
    createResourceEntity('crystal-1', 'EnergyCrystal', -16, 10),
    createResourceEntity('crystal-2', 'EnergyCrystal', -19, 12),
    createResourceEntity('cell-1', 'PowerCell', -4.5, 5),

    // Obstacles
    createObstacleEntity('rock-1', 'Rock', -11, -4, 1.5, 301),
    createObstacleEntity('rock-2', 'Rock', 11, -4, 1.5, 313),
    createObstacleEntity('rock-3', 'Rock', -12, 8, 1.5, 331),
    createObstacleEntity('rock-4', 'Rock', 11, 10, 1.4, 347),
    createObstacleEntity('crater-1', 'Crater', -18, -17, 2.5, 401),
    createObstacleEntity('crater-2', 'Crater', 19, -18, 2.4, 419),
  ];

  return {
    worldSize: 66,
    entities,
    energyDrainMultiplier: 1.0,
    hasWaves: true,
    firstWaveDelay: 28,
    waveInterval: 34,
  };
}

function buildChapter5(): ScenarioBuildResult {
  const entities: EntityState[] = [
    createBuildingEntity('base-1', 'BaseHub', 'Base Hub', 0, 0),
    createBuildingEntity('power-1', 'PowerStation', 'Power Station', -7.5, 3),
    createBuildingEntity('converter-1', 'Converter', 'Converter-1', 7.5, 3),
    createBuildingEntity('factory-1', 'BotFactory', 'Bot Factory', 0, 8.5),

    // Full 5-bot Valkyrie strike fleet
    createBotEntity('grabber-1', 'WheeledGrabber', 'Grabber-1', 3.5, -4),
    createBotEntity('wing-1', 'WingedGrabber', 'Wing-1', -3.5, -4),
    createBotEntity('builder-1', 'Builder', 'Builder-1', -6.5, -2),
    createBotEntity('shooter-1', 'Shooter', 'Shooter-1', 6.5, -2),
    createBotEntity('scout-1', 'ScoutDrone', 'Scout-1', 0, -6.5),

    // Starter cubes for immediate defensive expansion
    createResourceEntity('cube-start-1', 'TitaniumCube', -4.5, -6),
    createResourceEntity('cube-start-2', 'TitaniumCube', 4.5, -6),

    // Rich Titanium Ore veins
    createResourceEntity('ore-1', 'TitaniumOre', -16, -12),
    createResourceEntity('ore-2', 'TitaniumOre', -19, -14),
    createResourceEntity('ore-3', 'TitaniumOre', 17, -10),
    createResourceEntity('ore-4', 'TitaniumOre', 20, -12),
    createResourceEntity('ore-5', 'TitaniumOre', 16, 15),
    createResourceEntity('ore-6', 'TitaniumOre', 19, 17),

    // Aether Crystal deposits for the Valkyrie Beacon
    createResourceEntity('crystal-1', 'EnergyCrystal', -18, 12),
    createResourceEntity('crystal-2', 'EnergyCrystal', -21, 14),
    createResourceEntity('crystal-3', 'EnergyCrystal', -16, 16),
    createResourceEntity('crystal-4', 'EnergyCrystal', 1, -18),
    createResourceEntity('crystal-5', 'EnergyCrystal', -2, -20),

    // Emergency power cells
    createResourceEntity('cell-1', 'PowerCell', -4.5, 5.5),
    createResourceEntity('cell-2', 'PowerCell', 4.5, 5.5),

    // Helios Summit terrain
    createObstacleEntity('rock-1', 'Rock', -12, -5, 1.6, 503),
    createObstacleEntity('rock-2', 'Rock', 12, -5, 1.6, 521),
    createObstacleEntity('rock-3', 'Rock', -13, 8, 1.5, 541),
    createObstacleEntity('rock-4', 'Rock', 12, 10, 1.5, 557),
    createObstacleEntity('rock-5', 'Rock', -6, -14, 1.7, 569),
    createObstacleEntity('rock-6', 'Rock', 8, -15, 1.6, 587),
    createObstacleEntity('crater-1', 'Crater', -22, -21, 2.7, 601),
    createObstacleEntity('crater-2', 'Crater', 23, -21, 2.6, 617),
    createObstacleEntity('crater-3', 'Crater', -24, 20, 2.7, 631),
    createObstacleEntity('crater-4', 'Crater', 24, 22, 2.5, 647),
  ];

  return {
    worldSize: 74,
    entities,
    energyDrainMultiplier: 1.0,
    hasWaves: true,
    firstWaveDelay: 26,
    waveInterval: 32,
  };
}

function buildEndless(): ScenarioBuildResult {
  const entities: EntityState[] = [
    createBuildingEntity('base-1', 'BaseHub', 'Base Hub', 0, 0),
    createBuildingEntity('power-1', 'PowerStation', 'Power Station', -7, 3),
    createBuildingEntity('converter-1', 'Converter', 'Converter-1', 7, 3),
    createBuildingEntity('factory-1', 'BotFactory', 'Bot Factory', 0, 8),

    createBotEntity('grabber-1', 'WheeledGrabber', 'Grabber-1', 3, -4),
    createBotEntity('wing-1', 'WingedGrabber', 'Wing-1', -3, -4),
    createBotEntity('builder-1', 'Builder', 'Builder-1', -6, -2),
    createBotEntity('shooter-1', 'Shooter', 'Shooter-1', 6, -2),
    createBotEntity('scout-1', 'ScoutDrone', 'Scout-1', 0, -6.5),

    createResourceEntity('cube-start-1', 'TitaniumCube', -3.5, -6),

    createResourceEntity('ore-1', 'TitaniumOre', -15, -11),
    createResourceEntity('ore-2', 'TitaniumOre', -17, -13),
    createResourceEntity('ore-3', 'TitaniumOre', -13, -14),
    createResourceEntity('ore-4', 'TitaniumOre', 16, -9),
    createResourceEntity('ore-5', 'TitaniumOre', 19, -11),
    createResourceEntity('ore-6', 'TitaniumOre', 17, -13),
    createResourceEntity('ore-7', 'TitaniumOre', 15, 14),
    createResourceEntity('ore-8', 'TitaniumOre', 18, 16),

    createResourceEntity('crystal-1', 'EnergyCrystal', -17, 11),
    createResourceEntity('crystal-2', 'EnergyCrystal', -20, 13),
    createResourceEntity('crystal-3', 'EnergyCrystal', -15, 14),
    createResourceEntity('crystal-4', 'EnergyCrystal', -1, -17),
    createResourceEntity('crystal-5', 'EnergyCrystal', 2, -19),

    createResourceEntity('cell-1', 'PowerCell', -4, 5),
    createResourceEntity('cell-2', 'PowerCell', -9, 0),

    createObstacleEntity('rock-1', 'Rock', -11, -5, 1.5, 101),
    createObstacleEntity('rock-2', 'Rock', 12, -4, 1.6, 113),
    createObstacleEntity('rock-3', 'Rock', -12, 8, 1.4, 127),
    createObstacleEntity('rock-4', 'Rock', 11, 10, 1.5, 139),
    createObstacleEntity('rock-5', 'Rock', -6, -13, 1.7, 149),
    createObstacleEntity('rock-6', 'Rock', 8, -15, 1.6, 163),
    createObstacleEntity('rock-7', 'Rock', -22, -2, 1.9, 179),
    createObstacleEntity('rock-8', 'Rock', 23, 3, 1.8, 191),
    createObstacleEntity('crater-1', 'Crater', -19, -20, 2.6, 307),
    createObstacleEntity('crater-2', 'Crater', 21, -21, 2.5, 317),
    createObstacleEntity('crater-3', 'Crater', -23, 19, 2.7, 331),
    createObstacleEntity('crater-4', 'Crater', 24, 22, 2.4, 349),
  ];

  return {
    worldSize: 74,
    entities,
    energyDrainMultiplier: 1.0,
    hasWaves: true,
    firstWaveDelay: 28,
    waveInterval: 34,
  };
}

// ============================================================================
// Objective Evaluation
// ============================================================================

export function evaluateObjectives(
  scenarioId: ScenarioId,
  ctx: ObjectiveContext
): MissionObjective[] {
  const { stats, entities, cubePickedUp, waveNumber } = ctx;

  switch (scenarioId) {
    case 'ch1': {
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
          description: 'Secure the refined Titanium Cube',
          completed: cubePickedUp || hasCubeNow,
          progressText: cubePickedUp || hasCubeNow ? 'Done' : '0/1',
        },
      ];
    }

    case 'ch2': {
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

    case 'ch3': {
      return [
        {
          id: 'forged-cells',
          description: 'Forge 2 Power Cells (deliver Aether Crystals)',
          completed: stats.crystalsCollected >= 2,
          progressText: `${Math.min(stats.crystalsCollected, 2)}/2`,
        },
        {
          id: 'refine-2',
          description: 'Refine 2 Titanium Cubes',
          completed: stats.cubesRefined >= 2,
          progressText: `${Math.min(stats.cubesRefined, 2)}/2`,
        },
      ];
    }

    case 'ch4': {
      const towers = entities.filter((e) => e.type === 'DefenseTower').length;
      return [
        {
          id: 'build-tower',
          description: 'Construct a Defense Tower',
          completed: towers >= 1,
          progressText: `${Math.min(towers, 1)}/1`,
        },
        {
          id: 'produce-bot',
          description: 'Fabricate a new Bot at Bot Factory',
          completed: stats.botsBuilt >= 1,
          progressText: `${Math.min(stats.botsBuilt, 1)}/1`,
        },
        {
          id: 'repel-krix',
          description: 'Repel 2 Krix waves (neutralize 6+ Krix)',
          completed: stats.enemiesKilled >= 6,
          progressText: `${Math.min(stats.enemiesKilled, 6)}/6`,
        },
      ];
    }

    case 'ch5': {
      const towers = entities.filter((e) => e.type === 'DefenseTower').length;
      return [
        {
          id: 'build-2-towers',
          description: 'Construct 2 Defense Towers',
          completed: towers >= 2,
          progressText: `${Math.min(towers, 2)}/2`,
        },
        {
          id: 'beacon-cells',
          description: 'Forge 2 Aether Power Cells for Beacon',
          completed: stats.crystalsCollected >= 2,
          progressText: `${Math.min(stats.crystalsCollected, 2)}/2`,
        },
        {
          id: 'siege-waves',
          description: 'Survive Krix Siege (neutralize 12+ Krix)',
          completed: stats.enemiesKilled >= 12,
          progressText: `${Math.min(stats.enemiesKilled, 12)}/12`,
        },
      ];
    }

    case 'endless': {
      return [
        {
          id: 'endless-wave',
          description: `Survive escalating Krix waves (Current: Wave ${waveNumber})`,
          completed: false,
          progressText: `W${waveNumber}`,
        },
        {
          id: 'endless-kills',
          description: 'Krix Neutralized',
          completed: false,
          progressText: `${stats.enemiesKilled}`,
        },
        {
          id: 'endless-cubes',
          description: 'Titanium Cubes Refined',
          completed: false,
          progressText: `${stats.cubesRefined}`,
        },
      ];
    }
  }
}
