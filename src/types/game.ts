/**
 * Shared types and contracts for AresCode (Colobot-inspired 3D bot programming game).
 *
 * Coordinate System Convention:
 * - Logical simulation uses (x, y, z):
 *   - x: East (+) / West (-) on ground plane
 *   - y: North (+) / South (-) on ground plane
 *   - z: Altitude above ground (0 for ground entities, ~3.2 for flyers)
 *   - angle: Radians on XY plane (0 = +X, PI/2 = +Y)
 * - Three.js 3D Renderer maps logical (x, y, z) -> Three.js (x, z, -y)
 *   and logical angle -> Three.js rotation.y = angle.
 */

export interface Vec2 {
  x: number;
  y: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type BotType =
  | 'WheeledGrabber'
  | 'ScoutDrone'
  | 'WingedGrabber'
  | 'Builder'
  | 'Shooter';

export type BuildingType =
  | 'BaseHub'
  | 'Converter'
  | 'PowerStation'
  | 'BotFactory'
  | 'DefenseTower';

export type ResourceType =
  | 'TitaniumOre'
  | 'TitaniumCube'
  | 'EnergyCrystal'
  | 'PowerCell';

export type EnemyType = 'AlienAnt' | 'AlienWasp';

export type ObstacleType = 'Rock' | 'Crater';

export type EntityCategory = 'bot' | 'building' | 'resource' | 'enemy' | 'obstacle';

export type EntityType =
  | BotType
  | BuildingType
  | ResourceType
  | EnemyType
  | ObstacleType;

export type ScriptStatus = 'idle' | 'running' | 'paused' | 'error' | 'completed';

export type ScenarioId = 'peaceful' | 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5' | 'endless';

export type SimSpeed = 0 | 1 | 2 | 5;

export interface EntityState {
  id: string;
  type: EntityType;
  category: EntityCategory;
  name: string;
  x: number;
  y: number;
  z: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;

  // Bot-specific fields
  isFlying?: boolean;
  speed?: number;
  cargo?: ResourceType | null;
  cargoEnergy?: number;
  scriptStatus?: ScriptStatus;
  activeLine?: number | null;
  currentAction?: string;
  aimAngle?: number;
  armProgress?: number; // 0 = retracted, 1 = extended
  path?: Vec2[];

  // Building-specific fields
  progress?: number; // 0..1 smelting / factory build progress
  processingItem?: string | null;
  inputSlot?: ResourceType | null;
  outputSlot?: ResourceType | null;
  cooldown?: number;

  // Enemy-specific fields
  attackDamage?: number;
  attackCooldown?: number;
  targetId?: string | null;

  // Obstacle-specific fields
  scale?: number;
  seed?: number;
}

export interface LaserBeam {
  id: string;
  from: Vec3;
  to: Vec3;
  color: string;
  ttl: number;
  maxTtl: number;
}

export interface ParticleBurst {
  id: string;
  pos: Vec3;
  color: string;
  count: number;
  ttl: number;
  maxTtl: number;
}

export interface ConsoleLogEntry {
  id: string;
  botId: string;
  botName: string;
  timestamp: number;
  level: 'info' | 'warn' | 'error' | 'system';
  message: string;
}

export interface MissionObjective {
  id: string;
  description: string;
  completed: boolean;
  progressText?: string;
}

export interface ScenarioInfo {
  id: ScenarioId;
  chapterNumber?: number;
  codeName: string;
  sector: string;
  title: string;
  subtitle: string;
  description: string;
  briefing: string;
  transmissionFrom: string;
  epilogue: string;
  unlockedFeature: string;
  isEndless?: boolean;
}

export interface WorldStats {
  oreCollected: number;
  cubesRefined: number;
  crystalsCollected: number;
  buildingsBuilt: number;
  botsBuilt: number;
  enemiesKilled: number;
  rechargesDone: number;
}

export interface WorldSnapshot {
  scenarioId: ScenarioId;
  simTime: number;
  speed: SimSpeed;
  paused: boolean;
  waveNumber: number;
  nextWaveIn: number | null;
  worldSize: number;
  entities: EntityState[];
  beams: LaserBeam[];
  bursts: ParticleBurst[];
  objectives: MissionObjective[];
  missionComplete: boolean;
  missionFailed: boolean;
  failReason?: string;
  stats: WorldStats;
}

export interface RadarResult {
  id: string;
  type: string;
  name: string;
  x: number;
  y: number;
  z: number;
  energy: number;
  max_energy: number;
  hp: number;
  max_hp: number;
  distance: number;
}

export interface BotActionResult {
  ok: boolean;
  message?: string;
}

export type TargetInput =
  | { x: number; y: number; z?: number; id?: string }
  | [number, number]
  | [number, number, number];

/**
 * Contract exposed by SimulationEngine (implemented in src/simulation/)
 * and consumed by PythonRuntime (src/python/), Renderer3D (src/renderer/), and UI (src/components/).
 */
export interface ISimulationEngine {
  getSnapshot(): WorldSnapshot;
  subscribe(listener: (snapshot: WorldSnapshot) => void): () => void;
  onLog(listener: (entry: ConsoleLogEntry) => void): () => void;

  // Scenario & simulation controls
  loadScenario(scenarioId: ScenarioId): void;
  resetScenario(): void;
  setSpeed(speed: SimSpeed): void;
  setPaused(paused: boolean): void;
  step(realDeltaSeconds: number): void;

  // Bot status & logging hooks (called by Python runtime)
  setBotScriptStatus(botId: string, status: ScriptStatus, activeLine?: number | null): void;
  addLog(botId: string, message: string, level?: ConsoleLogEntry['level']): void;

  // Bot API (non-blocking promises that resolve when simulation completes the action)
  radar(botId: string, targetType: string, maxDist?: number): RadarResult | null;
  radarAll(botId: string, targetType: string, maxDist?: number): RadarResult[];
  getBotState(botId: string): EntityState | null;

  cmdGoto(botId: string, target: TargetInput, signal: AbortSignal): Promise<BotActionResult>;
  cmdMove(botId: string, distance: number, signal: AbortSignal): Promise<BotActionResult>;
  cmdTurn(botId: string, angleDeg: number, signal: AbortSignal): Promise<BotActionResult>;
  cmdGrab(botId: string, signal: AbortSignal): Promise<BotActionResult>;
  cmdDrop(botId: string, signal: AbortSignal): Promise<BotActionResult>;
  cmdRecharge(botId: string, signal: AbortSignal): Promise<BotActionResult>;
  cmdBuild(botId: string, buildingType: BuildingType, signal: AbortSignal): Promise<BotActionResult>;
  cmdProduce(botId: string, botType: BotType, signal: AbortSignal): Promise<BotActionResult>;
  cmdAim(botId: string, target: TargetInput, signal: AbortSignal): Promise<BotActionResult>;
  cmdFire(botId: string, signal: AbortSignal): Promise<BotActionResult>;
  cmdWait(botId: string, seconds: number, signal: AbortSignal): Promise<BotActionResult>;

  // Manual override helper for quick debugging
  manualProduceBot(botType: BotType): BotActionResult;
}

export const BUILDING_COSTS: Record<BuildingType, { resource: ResourceType; count: number; label: string }> = {
  BaseHub: { resource: 'TitaniumCube', count: 0, label: 'Base Hub' },
  Converter: { resource: 'TitaniumOre', count: 1, label: 'Converter (1 Titanium Ore)' },
  PowerStation: { resource: 'TitaniumCube', count: 1, label: 'Power Station (1 Titanium Cube)' },
  BotFactory: { resource: 'TitaniumCube', count: 1, label: 'Bot Factory (1 Titanium Cube)' },
  DefenseTower: { resource: 'TitaniumCube', count: 1, label: 'Defense Tower (1 Titanium Cube)' },
};

export const BOT_COSTS: Record<BotType, { resource: ResourceType; count: number; label: string }> = {
  WheeledGrabber: { resource: 'TitaniumCube', count: 1, label: 'Wheeled Grabber (1 Titanium Cube)' },
  ScoutDrone: { resource: 'TitaniumCube', count: 1, label: 'Scout Drone (1 Titanium Cube)' },
  WingedGrabber: { resource: 'TitaniumCube', count: 1, label: 'Winged Grabber (1 Titanium Cube)' },
  Builder: { resource: 'TitaniumCube', count: 1, label: 'Builder Bot (1 Titanium Cube)' },
  Shooter: { resource: 'TitaniumCube', count: 1, label: 'Shooter Bot (1 Titanium Cube)' },
};
