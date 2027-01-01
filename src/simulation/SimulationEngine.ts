import {
  BOT_COSTS,
  BUILDING_COSTS,
  type BotActionResult,
  type BotType,
  type BuildingType,
  type ConsoleLogEntry,
  type EnemyType,
  type EntityState,
  type ISimulationEngine,
  type LaserBeam,
  type MissionObjective,
  type ParticleBurst,
  type RadarResult,
  type ResourceType,
  type ScenarioId,
  type ScriptStatus,
  type SimSpeed,
  type TargetInput,
  type Vec2,
  type WorldSnapshot,
  type WorldStats,
} from '../types/game';
import { findPath } from './pathfinding';
import {
  buildScenarioWorld,
  createBotEntity,
  createBuildingEntity,
  createEnemyEntity,
  createResourceEntity,
  evaluateObjectives,
} from './scenarios';

interface ActiveCommand {
  botId: string;
  signal: AbortSignal;
  onAbort: () => void;
  resolve: (result: BotActionResult) => void;
  update: (dt: number, bot: EntityState) => BotActionResult | null;
  cleanup?: (aborted: boolean) => void;
}

const DEFAULT_TURN_RATE = 5.5; // rad/s
const AIM_TURN_RATE = 8.5; // rad/s
const BASE_ENERGY_PER_UNIT = 0.9;
const FIRE_RANGE = 18;
const FIRE_DAMAGE = 35;
const FIRE_ENERGY_COST = 6;
const TOWER_RANGE = 16;
const TOWER_COOLDOWN = 1.1;
const TOWER_DAMAGE = 30;
const CONVERTER_SMELT_TIME = 2.8;
const RECHARGE_TIME = 1.6;
const BUILD_TIME = 2.0;
const PRODUCE_TIME = 2.2;

function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function rotateTowards(current: number, target: number, maxStep: number): number {
  const diff = normalizeAngle(target - current);
  if (Math.abs(diff) <= maxStep) return normalizeAngle(target);
  return normalizeAngle(current + Math.sign(diff) * maxStep);
}

function parseTarget(target: TargetInput): { x: number; y: number; id?: string } {
  if (Array.isArray(target)) {
    return { x: Number(target[0]) || 0, y: Number(target[1]) || 0 };
  }
  return {
    x: Number(target.x) || 0,
    y: Number(target.y) || 0,
    id: target.id,
  };
}

function emptyStats(): WorldStats {
  return {
    oreCollected: 0,
    cubesRefined: 0,
    crystalsCollected: 0,
    buildingsBuilt: 0,
    botsBuilt: 0,
    enemiesKilled: 0,
    rechargesDone: 0,
  };
}

export class SimulationEngine implements ISimulationEngine {
  private scenarioId: ScenarioId = 'ch1';
  private simTime = 0;
  private speed: SimSpeed = 1;
  private paused = false;
  private worldSize = 44;
  private energyDrainMultiplier = 1.0;

  private hasWaves = false;
  private waveInterval = 35;
  private waveNumber = 0;
  private nextWaveIn: number | null = null;

  private entities: EntityState[] = [];
  private beams: LaserBeam[] = [];
  private bursts: ParticleBurst[] = [];
  private stats: WorldStats = emptyStats();
  private cubePickedUp = false;
  private missionComplete = false;
  private missionFailed = false;
  private failReason: string | undefined = undefined;

  private idCounter = 1;
  private activeCommands = new Map<string, ActiveCommand>();
  private snapshotListeners = new Set<(snapshot: WorldSnapshot) => void>();
  private logListeners = new Set<(entry: ConsoleLogEntry) => void>();

  constructor(initialScenario: ScenarioId = 'ch1') {
    this.loadScenario(initialScenario);
  }

  private nextId(prefix: string): string {
    return `${prefix}-${this.idCounter++}`;
  }

  // ============================================================================
  // Subscriptions & Snapshots
  // ============================================================================

  getSnapshot(): WorldSnapshot {
    const objectives: MissionObjective[] = evaluateObjectives(this.scenarioId, {
      stats: this.stats,
      entities: this.entities,
      cubePickedUp: this.cubePickedUp,
      waveNumber: this.waveNumber,
    });
    const missionComplete =
      this.scenarioId !== 'endless' &&
      this.scenarioId !== 'peaceful' &&
      !this.missionFailed &&
      objectives.length > 0 &&
      objectives.every((o) => o.completed);
    this.missionComplete = missionComplete;

    return {
      scenarioId: this.scenarioId,
      simTime: this.simTime,
      speed: this.speed,
      paused: this.paused,
      waveNumber: this.waveNumber,
      nextWaveIn: this.nextWaveIn,
      worldSize: this.worldSize,
      entities: this.entities.map((e) => ({
        ...e,
        path: e.path ? e.path.map((p) => ({ x: p.x, y: p.y })) : undefined,
      })),
      beams: this.beams.map((b) => ({
        ...b,
        from: { ...b.from },
        to: { ...b.to },
      })),
      bursts: this.bursts.map((p) => ({
        ...p,
        pos: { ...p.pos },
      })),
      objectives,
      missionComplete,
      missionFailed: this.missionFailed,
      failReason: this.failReason,
      stats: { ...this.stats },
    };
  }

  subscribe(listener: (snapshot: WorldSnapshot) => void): () => void {
    this.snapshotListeners.add(listener);
    return () => {
      this.snapshotListeners.delete(listener);
    };
  }

  onLog(listener: (entry: ConsoleLogEntry) => void): () => void {
    this.logListeners.add(listener);
    return () => {
      this.logListeners.delete(listener);
    };
  }

  private emitSnapshot(): void {
    if (this.snapshotListeners.size === 0) return;
    const snap = this.getSnapshot();
    for (const listener of this.snapshotListeners) {
      listener(snap);
    }
  }

  addLog(botId: string, message: string, level: ConsoleLogEntry['level'] = 'info'): void {
    const entity = this.findEntity(botId);
    const entry: ConsoleLogEntry = {
      id: this.nextId('log'),
      botId,
      botName: entity ? entity.name : botId === 'system' ? 'System' : botId,
      timestamp: this.simTime,
      level,
      message,
    };
    for (const listener of this.logListeners) {
      listener(entry);
    }
  }

  // ============================================================================
  // Scenario & Simulation Controls
  // ============================================================================

  loadScenario(scenarioId: ScenarioId): void {
    this.cancelAllCommands('Scenario changed');
    this.scenarioId = scenarioId;

    const built = buildScenarioWorld(scenarioId);
    this.worldSize = built.worldSize;
    this.entities = built.entities;
    this.energyDrainMultiplier = built.energyDrainMultiplier;
    this.hasWaves = built.hasWaves;
    this.waveInterval = built.waveInterval;
    this.waveNumber = 0;
    this.nextWaveIn = built.hasWaves ? built.firstWaveDelay : null;

    this.simTime = 0;
    this.beams = [];
    this.bursts = [];
    this.stats = emptyStats();
    this.cubePickedUp = false;
    this.missionComplete = false;
    this.missionFailed = false;
    this.failReason = undefined;
    this.paused = false;

    this.emitSnapshot();
  }

  resetScenario(): void {
    this.cancelAllCommands('Scenario reset');
    this.loadScenario(this.scenarioId);
    this.addLog('system', 'Scenario reset.', 'system');
  }

  setSpeed(speed: SimSpeed): void {
    this.speed = speed;
    this.emitSnapshot();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.emitSnapshot();
  }

  setBotScriptStatus(botId: string, status: ScriptStatus, activeLine?: number | null): void {
    const bot = this.findEntity(botId);
    if (!bot || bot.category !== 'bot') return;
    bot.scriptStatus = status;
    if (activeLine !== undefined) {
      bot.activeLine = activeLine;
    }
    if (status === 'idle' || status === 'completed' || status === 'error') {
      bot.currentAction = undefined;
      bot.path = undefined;
    }
    this.emitSnapshot();
  }

  // ============================================================================
  // Simulation Step Loop
  // ============================================================================

  step(realDeltaSeconds: number): void {
    const clamped = Math.max(0, Math.min(realDeltaSeconds, 0.1));
    if (this.paused || this.speed === 0 || clamped === 0) {
      return;
    }

    const totalDt = clamped * this.speed;
    const maxSubStep = 0.05;
    let remaining = totalDt;

    while (remaining > 1e-6) {
      const dt = Math.min(remaining, maxSubStep);
      this.stepInternal(dt);
      remaining -= dt;
    }

    this.emitSnapshot();
  }

  private stepInternal(dt: number): void {
    this.simTime += dt;

    // 1. Update active bot commands
    this.updateCommands(dt);

    // 2. Update Converters (smelting)
    this.updateConverters(dt);

    // 3. Update Defense Towers (auto-fire)
    this.updateDefenseTowers(dt);

    // 4. Update Alien Waves & Enemy AI
    if (this.hasWaves && !this.missionFailed) {
      this.updateWaves(dt);
    }
    if (!this.missionFailed) {
      this.updateEnemies(dt);
    }

    // 5. Decay visual effects (beams & bursts)
    this.updateEffects(dt);
  }

  private updateCommands(dt: number): void {
    const entries = Array.from(this.activeCommands.entries());
    for (const [botId, cmd] of entries) {
      if (!this.activeCommands.has(botId)) continue;
      const bot = this.findEntity(botId);
      if (!bot || bot.hp <= 0) {
        this.finishCommand(botId, { ok: false, message: 'Bot destroyed' }, true);
        continue;
      }
      const result = cmd.update(dt, bot);
      if (result !== null) {
        this.finishCommand(botId, result, false);
      }
    }
  }

  private updateConverters(dt: number): void {
    for (const entity of this.entities) {
      if (entity.type !== 'Converter' || !entity.processingItem) continue;
      const nextProgress = (entity.progress ?? 0) + dt / CONVERTER_SMELT_TIME;
      if (nextProgress >= 1) {
        entity.progress = 0;
        entity.processingItem = null;
        entity.inputSlot = null;

        const spawnPos = this.findOpenSpotNear(entity.x, entity.y, entity.radius + 1.15);
        const cube = createResourceEntity(
          this.nextId('cube'),
          'TitaniumCube',
          spawnPos.x,
          spawnPos.y
        );
        this.entities.push(cube);
        this.stats.cubesRefined += 1;

        this.spawnBurst(entity.x, entity.y, 1.5, '#f59e0b', 14);
        this.addLog(entity.id, 'Refined a Titanium Cube!', 'system');
      } else {
        entity.progress = nextProgress;
      }
    }
  }

  private updateDefenseTowers(dt: number): void {
    const enemies = this.entities.filter((e) => e.category === 'enemy' && e.hp > 0);
    for (const tower of this.entities) {
      if (tower.type !== 'DefenseTower' || tower.hp <= 0) continue;
      tower.cooldown = Math.max(0, (tower.cooldown ?? 0) - dt);

      if (enemies.length === 0) continue;

      let nearest: EntityState | null = null;
      let nearestDist = TOWER_RANGE;
      for (const enemy of enemies) {
        if (enemy.hp <= 0) continue;
        const d = Math.hypot(enemy.x - tower.x, enemy.y - tower.y);
        if (d <= nearestDist) {
          nearestDist = d;
          nearest = enemy;
        }
      }

      if (!nearest) continue;
      tower.aimAngle = Math.atan2(nearest.y - tower.y, nearest.x - tower.x);

      if (tower.cooldown <= 0) {
        tower.cooldown = TOWER_COOLDOWN;
        this.spawnBeam(
          { x: tower.x, y: tower.y, z: 2.6 },
          { x: nearest.x, y: nearest.y, z: nearest.z + 0.6 },
          '#f43f5e',
          0.2
        );
        this.damageEntity(nearest, TOWER_DAMAGE, tower.id);
      }
    }
  }

  private updateWaves(dt: number): void {
    if (this.nextWaveIn === null) return;
    this.nextWaveIn -= dt;
    if (this.nextWaveIn <= 0) {
      this.waveNumber += 1;
      this.nextWaveIn = this.waveInterval;
      this.spawnWave(this.waveNumber);
      if (this.scenarioId === 'endless' && this.waveNumber % 2 === 0) {
        const angle = (this.waveNumber * 1.45) % (Math.PI * 2);
        const r = 18 + (this.waveNumber % 3) * 3;
        const oreSpot = this.findOpenSpotNear(Math.cos(angle) * r, Math.sin(angle) * r, 2.0);
        this.entities.push(createResourceEntity(this.nextId('ore'), 'TitaniumOre', oreSpot.x, oreSpot.y));
        const crysSpot = this.findOpenSpotNear(
          Math.cos(angle + Math.PI) * r,
          Math.sin(angle + Math.PI) * r,
          2.0
        );
        this.entities.push(
          createResourceEntity(this.nextId('crystal'), 'EnergyCrystal', crysSpot.x, crysSpot.y)
        );
        this.addLog('system', 'Seismic shift exposed new Titanium Ore & Aether Crystal deposits!', 'system');
      }
    }
  }

  private spawnWave(wave: number): void {
    const count = 2 + wave; // Wave 1 = 3, Wave 2 = 4, Wave 3 = 5, ...
    const spawnRadius = this.worldSize / 2 - 3.5;
    // Choose a base direction per wave so enemies arrive as a coherent pack
    const baseAngle = ((wave - 1) * 1.9 + 0.6) % (Math.PI * 2);

    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 0.18;
      const angle = baseAngle + spread;
      const sx = Math.cos(angle) * spawnRadius;
      const sy = Math.sin(angle) * spawnRadius;
      const enemyType: EnemyType = i % 3 === 2 ? 'AlienWasp' : 'AlienAnt';
      const enemy = createEnemyEntity(this.nextId('alien'), enemyType, sx, sy);
      this.entities.push(enemy);
    }

    this.addLog(
      'system',
      `Wave ${wave} incoming! ${count} alien hostiles detected on perimeter.`,
      'warn'
    );
  }

  private updateEnemies(dt: number): void {
    const targets = this.entities.filter(
      (e) => (e.category === 'bot' || e.category === 'building') && e.hp > 0
    );
    if (targets.length === 0) return;

    const enemies = this.entities.filter((e) => e.category === 'enemy' && e.hp > 0);
    for (const enemy of enemies) {
      enemy.attackCooldown = Math.max(0, (enemy.attackCooldown ?? 0) - dt);

      // Prefer close bots/towers within 10m, otherwise nearest building (or BaseHub)
      let target: EntityState | null = null;
      let bestScore = Infinity;

      for (const candidate of targets) {
        if (candidate.hp <= 0) continue;
        const d = Math.hypot(candidate.x - enemy.x, candidate.y - enemy.y);
        let score = d;
        if (candidate.type === 'BaseHub') score -= 3;
        if (candidate.type === 'DefenseTower' && d < 14) score -= 4;
        if (score < bestScore) {
          bestScore = score;
          target = candidate;
        }
      }

      if (!target) continue;
      enemy.targetId = target.id;

      const dx = target.x - enemy.x;
      const dy = target.y - enemy.y;
      const dist = Math.hypot(dx, dy);
      const desiredAngle = Math.atan2(dy, dx);
      enemy.angle = rotateTowards(enemy.angle, desiredAngle, 6.0 * dt);

      const isWasp = enemy.type === 'AlienWasp';
      const attackRange = isWasp ? 6.0 : enemy.radius + target.radius + 1.1;

      if (dist > attackRange) {
        const moveStep = (enemy.speed ?? 4.0) * dt;
        const nx = enemy.x + (dx / dist) * moveStep;
        const ny = enemy.y + (dy / dist) * moveStep;
        enemy.x = this.clampWorld(nx);
        enemy.y = this.clampWorld(ny);
      } else if (enemy.attackCooldown <= 0) {
        enemy.attackCooldown = 1.4;
        const dmg = enemy.attackDamage ?? 10;
        if (isWasp) {
          this.spawnBeam(
            { x: enemy.x, y: enemy.y, z: enemy.z },
            { x: target.x, y: target.y, z: target.z + 0.8 },
            '#c084fc',
            0.22
          );
        } else {
          this.spawnBurst(target.x, target.y, target.z + 0.7, '#ef4444', 8);
        }
        this.damageEntity(target, dmg, enemy.id);
      }
    }
  }

  private damageEntity(target: EntityState, amount: number, attackerId: string): void {
    if (target.hp <= 0) return;
    target.hp = Math.max(0, target.hp - amount);
    this.spawnBurst(target.x, target.y, target.z + 0.7, '#f97316', 10);

    if (target.hp > 0) return;

    if (target.category === 'enemy') {
      this.removeEntity(target.id);
      this.stats.enemiesKilled += 1;
      this.spawnBurst(target.x, target.y, target.z + 0.8, '#fb923c', 20);
      this.addLog(attackerId, `${target.name} destroyed!`, 'info');
      return;
    }

    if (target.type === 'BaseHub') {
      this.missionFailed = true;
      this.failReason = 'Base Hub was destroyed by alien forces!';
      this.spawnBurst(target.x, target.y, 1.5, '#ef4444', 28);
      this.addLog('system', this.failReason, 'error');
      this.cancelAllCommands('Mission failed');
      return;
    }

    if (target.category === 'bot') {
      this.finishCommand(target.id, { ok: false, message: 'Bot destroyed' }, true);
    }
    this.removeEntity(target.id);
    this.spawnBurst(target.x, target.y, target.z + 1.0, '#ef4444', 22);
    this.addLog('system', `${target.name} was destroyed!`, 'error');
  }

  private updateEffects(dt: number): void {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].ttl -= dt;
      if (this.beams[i].ttl <= 0) {
        this.beams.splice(i, 1);
      }
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      this.bursts[i].ttl -= dt;
      if (this.bursts[i].ttl <= 0) {
        this.bursts.splice(i, 1);
      }
    }
  }

  private spawnBeam(
    from: { x: number; y: number; z: number },
    to: { x: number; y: number; z: number },
    color: string,
    ttl = 0.22
  ): void {
    this.beams.push({
      id: this.nextId('beam'),
      from,
      to,
      color,
      ttl,
      maxTtl: ttl,
    });
  }

  private spawnBurst(x: number, y: number, z: number, color: string, count = 12, ttl = 0.45): void {
    this.bursts.push({
      id: this.nextId('burst'),
      pos: { x, y, z },
      color,
      count,
      ttl,
      maxTtl: ttl,
    });
  }

  // ============================================================================
  // Radar & Queries
  // ============================================================================

  getBotState(botId: string): EntityState | null {
    const bot = this.findEntity(botId);
    if (!bot || bot.category !== 'bot') return null;
    return {
      ...bot,
      path: bot.path ? bot.path.map((p) => ({ x: p.x, y: p.y })) : undefined,
    };
  }

  radar(botId: string, targetType: string, maxDist = 100): RadarResult | null {
    const results = this.radarAll(botId, targetType, maxDist);
    return results.length > 0 ? results[0] : null;
  }

  radarAll(botId: string, targetType: string, maxDist = 100): RadarResult[] {
    const bot = this.findEntity(botId);
    if (!bot) return [];

    const query = targetType.trim().toLowerCase();
    const matches: RadarResult[] = [];

    for (const e of this.entities) {
      if (e.id === botId) continue;

      const isMatch =
        e.type.toLowerCase() === query ||
        (query === 'enemy' && e.category === 'enemy') ||
        (query === 'resource' && e.category === 'resource') ||
        (query === 'building' && e.category === 'building') ||
        (query === 'bot' && e.category === 'bot') ||
        (query === 'obstacle' && e.category === 'obstacle') ||
        query === 'any' ||
        query === '*';

      if (!isMatch) continue;

      const dist = Math.hypot(e.x - bot.x, e.y - bot.y);
      if (dist > maxDist) continue;

      matches.push({
        id: e.id,
        type: e.type,
        name: e.name,
        x: Number(e.x.toFixed(2)),
        y: Number(e.y.toFixed(2)),
        z: Number(e.z.toFixed(2)),
        energy: Number(e.energy.toFixed(1)),
        max_energy: e.maxEnergy,
        hp: Number(e.hp.toFixed(1)),
        max_hp: e.maxHp,
        distance: Number(dist.toFixed(2)),
      });
    }

    matches.sort((a, b) => a.distance - b.distance);
    return matches;
  }

  // ============================================================================
  // Bot Command Lifecycle Helper
  // ============================================================================

  private enqueueCommand(
    botId: string,
    signal: AbortSignal,
    actionLabel: string,
    update: (dt: number, bot: EntityState) => BotActionResult | null,
    cleanup?: (aborted: boolean) => void
  ): Promise<BotActionResult> {
    if (signal.aborted) {
      return Promise.resolve({ ok: false, message: 'Aborted' });
    }
    const bot = this.findEntity(botId);
    if (!bot || bot.category !== 'bot') {
      return Promise.resolve({ ok: false, message: `Bot '${botId}' not found` });
    }

    // Cancel any previous active command for this bot
    if (this.activeCommands.has(botId)) {
      this.finishCommand(botId, { ok: false, message: 'Superseded by new command' }, true);
    }

    bot.currentAction = actionLabel;

    return new Promise<BotActionResult>((resolve) => {
      const onAbort = () => {
        this.finishCommand(botId, { ok: false, message: 'Aborted' }, true);
      };

      const cmd: ActiveCommand = {
        botId,
        signal,
        onAbort,
        resolve,
        update,
        cleanup,
      };

      this.activeCommands.set(botId, cmd);
      signal.addEventListener('abort', onAbort, { once: true });
    });
  }

  private finishCommand(botId: string, result: BotActionResult, aborted: boolean): void {
    const cmd = this.activeCommands.get(botId);
    if (!cmd) return;
    this.activeCommands.delete(botId);
    cmd.signal.removeEventListener('abort', cmd.onAbort);

    const bot = this.findEntity(botId);
    if (bot) {
      bot.currentAction = undefined;
      bot.path = undefined;
      bot.armProgress = 0;
    }

    if (cmd.cleanup) {
      cmd.cleanup(aborted);
    }
    cmd.resolve(result);
  }

  private cancelAllCommands(reason: string): void {
    const ids = Array.from(this.activeCommands.keys());
    for (const botId of ids) {
      this.finishCommand(botId, { ok: false, message: reason }, true);
    }
  }

  // ============================================================================
  // Bot Commands
  // ============================================================================

  cmdGoto(botId: string, target: TargetInput, signal: AbortSignal): Promise<BotActionResult> {
    if (signal.aborted) return Promise.resolve({ ok: false, message: 'Aborted' });
    const bot = this.findEntity(botId);
    if (!bot || bot.category !== 'bot') {
      return Promise.resolve({ ok: false, message: `Bot '${botId}' not found` });
    }
    if (bot.energy <= 0) {
      return Promise.resolve({ ok: false, message: 'Out of energy' });
    }

    const parsed = parseTarget(target);
    let targetEntity = parsed.id ? this.findEntity(parsed.id) : undefined;
    let tx = this.clampWorld(targetEntity ? targetEntity.x : parsed.x);
    let ty = this.clampWorld(targetEntity ? targetEntity.y : parsed.y);

    // If bare coordinates land directly on a building or resource, treat it as approaching that entity
    if (!targetEntity) {
      targetEntity = this.entities.find(
        (e) =>
          e.id !== botId &&
          (e.category === 'building' || e.category === 'resource') &&
          Math.hypot(e.x - tx, e.y - ty) <= Math.max(1.0, e.radius + 0.3)
      );
    }

    let stopDist = 0.35;
    if (targetEntity) {
      if (targetEntity.category === 'building') {
        stopDist = targetEntity.radius + bot.radius + 0.4;
      } else if (targetEntity.category === 'resource') {
        stopDist = 1.4;
      } else {
        stopDist = Math.max(1.4, targetEntity.radius + bot.radius + 0.4);
      }
    }

    const waypoints: Vec2[] = bot.isFlying
      ? [{ x: tx, y: ty }]
      : findPath(
          bot.x,
          bot.y,
          tx,
          ty,
          this.worldSize,
          this.entities,
          bot.radius,
          targetEntity?.id
        );

    bot.path = waypoints.map((p) => ({ ...p }));

    const label = targetEntity
      ? `Moving to ${targetEntity.name}`
      : `Moving to (${tx.toFixed(1)}, ${ty.toFixed(1)})`;

    return this.enqueueCommand(botId, signal, label, (dt, b) => {
      // Track moving entity if id was supplied
      if (targetEntity && (targetEntity.category === 'enemy' || targetEntity.category === 'bot')) {
        const live = this.findEntity(targetEntity.id);
        if (live) {
          tx = this.clampWorld(live.x);
          ty = this.clampWorld(live.y);
          if (waypoints.length > 0) {
            waypoints[waypoints.length - 1] = { x: tx, y: ty };
          }
        }
      }

      const distToFinal = Math.hypot(tx - b.x, ty - b.y);
      if (distToFinal <= stopDist) {
        if (targetEntity) {
          const faceAngle = Math.atan2(ty - b.y, tx - b.x);
          b.angle = faceAngle;
          b.aimAngle = faceAngle;
        }
        b.path = undefined;
        return { ok: true };
      }

      if (b.energy <= 0) {
        b.energy = 0;
        b.path = undefined;
        return { ok: false, message: 'Out of energy' };
      }

      while (waypoints.length > 1) {
        const wp = waypoints[0];
        if (Math.hypot(wp.x - b.x, wp.y - b.y) <= 0.4) {
          waypoints.shift();
        } else {
          break;
        }
      }

      const wp = waypoints[0] ?? { x: tx, y: ty };
      const dx = wp.x - b.x;
      const dy = wp.y - b.y;
      const distToWp = Math.hypot(dx, dy);

      if (distToWp > 1e-4) {
        const desiredAngle = Math.atan2(dy, dx);
        b.angle = rotateTowards(b.angle, desiredAngle, DEFAULT_TURN_RATE * dt);
        b.aimAngle = b.angle;

        const angleDiff = Math.abs(normalizeAngle(desiredAngle - b.angle));
        const speedFactor = angleDiff > 1.2 ? 0.35 : 1.0;
        const maxMove = (b.speed ?? 6.0) * speedFactor * dt;
        const stepDist = Math.min(maxMove, distToWp);

        const energyCost = stepDist * BASE_ENERGY_PER_UNIT * this.energyDrainMultiplier;
        if (b.energy <= energyCost) {
          const ratio = Math.max(0, b.energy / Math.max(energyCost, 1e-6));
          b.x = this.clampWorld(b.x + (dx / distToWp) * stepDist * ratio);
          b.y = this.clampWorld(b.y + (dy / distToWp) * stepDist * ratio);
          b.energy = 0;
          b.path = undefined;
          return { ok: false, message: 'Out of energy' };
        }

        b.x = this.clampWorld(b.x + (dx / distToWp) * stepDist);
        b.y = this.clampWorld(b.y + (dy / distToWp) * stepDist);
        b.energy = Math.max(0, b.energy - energyCost);
      }

      b.path = waypoints.map((p) => ({ ...p }));

      if (Math.hypot(tx - b.x, ty - b.y) <= stopDist) {
        if (targetEntity) {
          const faceAngle = Math.atan2(ty - b.y, tx - b.x);
          b.angle = faceAngle;
          b.aimAngle = faceAngle;
        }
        b.path = undefined;
        return { ok: true };
      }

      return null;
    });
  }

  cmdMove(botId: string, distance: number, signal: AbortSignal): Promise<BotActionResult> {
    if (signal.aborted) return Promise.resolve({ ok: false, message: 'Aborted' });
    const bot = this.findEntity(botId);
    if (!bot || bot.category !== 'bot') {
      return Promise.resolve({ ok: false, message: `Bot '${botId}' not found` });
    }
    if (distance === 0) return Promise.resolve({ ok: true });
    if (bot.energy <= 0) {
      return Promise.resolve({ ok: false, message: 'Out of energy' });
    }

    const dir = Math.sign(distance);
    let remaining = Math.abs(distance);

    return this.enqueueCommand(
      botId,
      signal,
      `Moving ${distance > 0 ? 'forward' : 'backward'} ${Math.abs(distance).toFixed(1)}m`,
      (dt, b) => {
        if (b.energy <= 0) {
          b.energy = 0;
          return { ok: false, message: 'Out of energy' };
        }

        const stepDist = Math.min((b.speed ?? 6.0) * dt, remaining);
        const nx = this.clampWorld(b.x + Math.cos(b.angle) * dir * stepDist);
        const ny = this.clampWorld(b.y + Math.sin(b.angle) * dir * stepDist);

        if (!b.isFlying && this.collidesWithSolid(nx, ny, b.radius * 0.85, b.id)) {
          return { ok: false, message: 'Blocked by obstacle' };
        }

        const actualStep = Math.hypot(nx - b.x, ny - b.y);
        const energyCost = actualStep * BASE_ENERGY_PER_UNIT * this.energyDrainMultiplier;
        b.x = nx;
        b.y = ny;
        b.energy = Math.max(0, b.energy - energyCost);
        remaining -= stepDist;

        if (b.energy <= 0 && remaining > 0.05) {
          return { ok: false, message: 'Out of energy' };
        }
        if (remaining <= 1e-3) {
          return { ok: true };
        }
        return null;
      }
    );
  }

  cmdTurn(botId: string, angleDeg: number, signal: AbortSignal): Promise<BotActionResult> {
    if (signal.aborted) return Promise.resolve({ ok: false, message: 'Aborted' });
    const bot = this.findEntity(botId);
    if (!bot || bot.category !== 'bot') {
      return Promise.resolve({ ok: false, message: `Bot '${botId}' not found` });
    }
    const totalRad = (angleDeg * Math.PI) / 180;
    if (Math.abs(totalRad) < 1e-4) return Promise.resolve({ ok: true });

    const dir = Math.sign(totalRad);
    let remaining = Math.abs(totalRad);
    const turnRate = 4.5;

    return this.enqueueCommand(
      botId,
      signal,
      `Turning ${angleDeg.toFixed(0)}°`,
      (dt, b) => {
        const step = Math.min(turnRate * dt, remaining);
        b.angle = normalizeAngle(b.angle + dir * step);
        b.aimAngle = b.angle;
        remaining -= step;
        if (remaining <= 1e-4) {
          return { ok: true };
        }
        return null;
      }
    );
  }

  cmdGrab(botId: string, signal: AbortSignal): Promise<BotActionResult> {
    if (signal.aborted) return Promise.resolve({ ok: false, message: 'Aborted' });
    const bot = this.findEntity(botId);
    if (!bot || bot.category !== 'bot') {
      return Promise.resolve({ ok: false, message: `Bot '${botId}' not found` });
    }
    if (bot.cargo) {
      return Promise.resolve({ ok: false, message: `Already carrying ${bot.cargo}` });
    }

    // Find nearest resource within 3.5 units
    const resource = this.findNearestEntity(bot.x, bot.y, 3.5, (e) => e.category === 'resource');
    // Or a Converter with outputSlot within 4.2 units
    const converterWithOutput = !resource
      ? this.findNearestEntity(
          bot.x,
          bot.y,
          4.2,
          (e) => e.type === 'Converter' && Boolean(e.outputSlot)
        )
      : null;

    if (!resource && !converterWithOutput) {
      return Promise.resolve({ ok: false, message: 'No resource within reach (3.5m)' });
    }

    const targetPos = resource
      ? { x: resource.x, y: resource.y }
      : { x: converterWithOutput!.x, y: converterWithOutput!.y };
    bot.angle = Math.atan2(targetPos.y - bot.y, targetPos.x - bot.x);

    let elapsed = 0;
    let grabbed = false;
    const extendTime = 0.4;
    const retractTime = 0.35;

    return this.enqueueCommand(botId, signal, 'Grabbing resource', (dt, b) => {
      elapsed += dt;

      if (!grabbed) {
        b.armProgress = Math.min(1, elapsed / extendTime);
        if (elapsed >= extendTime) {
          grabbed = true;
          if (resource) {
            const liveRes = this.findEntity(resource.id);
            if (!liveRes) {
              return { ok: false, message: 'Resource disappeared' };
            }
            const resType = liveRes.type as ResourceType;
            b.cargo = resType;
            b.cargoEnergy = liveRes.energy;
            this.removeEntity(liveRes.id);

            if (resType === 'TitaniumOre') {
              this.stats.oreCollected += 1;
            } else if (resType === 'TitaniumCube') {
              this.cubePickedUp = true;
            }
            this.spawnBurst(liveRes.x, liveRes.y, 0.5, '#38bdf8', 8, 0.35);
          } else if (converterWithOutput) {
            const liveConv = this.findEntity(converterWithOutput.id);
            if (!liveConv || !liveConv.outputSlot) {
              return { ok: false, message: 'Converter output empty' };
            }
            b.cargo = liveConv.outputSlot;
            b.cargoEnergy = 0;
            if (liveConv.outputSlot === 'TitaniumCube') {
              this.cubePickedUp = true;
            }
            liveConv.outputSlot = null;
          }
        }
        return null;
      }

      const retractElapsed = elapsed - extendTime;
      b.armProgress = Math.max(0, 1 - retractElapsed / retractTime);
      if (retractElapsed >= retractTime) {
        b.armProgress = 0;
        return { ok: true };
      }
      return null;
    });
  }

  cmdDrop(botId: string, signal: AbortSignal): Promise<BotActionResult> {
    if (signal.aborted) return Promise.resolve({ ok: false, message: 'Aborted' });
    const bot = this.findEntity(botId);
    if (!bot || bot.category !== 'bot') {
      return Promise.resolve({ ok: false, message: `Bot '${botId}' not found` });
    }
    if (!bot.cargo) {
      return Promise.resolve({ ok: false, message: 'Not carrying anything' });
    }

    let elapsed = 0;
    let dropped = false;
    const extendTime = 0.35;
    const retractTime = 0.3;

    return this.enqueueCommand(botId, signal, `Dropping ${bot.cargo}`, (dt, b) => {
      elapsed += dt;

      if (!dropped) {
        b.armProgress = Math.min(1, elapsed / extendTime);
        if (elapsed >= extendTime) {
          dropped = true;
          const item = b.cargo;
          const itemEnergy = b.cargoEnergy ?? 0;
          if (!item) return { ok: false, message: 'No cargo to drop' };

          const dropX = this.clampWorld(b.x + Math.cos(b.angle) * 1.6);
          const dropY = this.clampWorld(b.y + Math.sin(b.angle) * 1.6);
          b.cargo = null;
          b.cargoEnergy = 0;

          this.handleDroppedResource(b, item, itemEnergy, dropX, dropY);
        }
        return null;
      }

      const retractElapsed = elapsed - extendTime;
      b.armProgress = Math.max(0, 1 - retractElapsed / retractTime);
      if (retractElapsed >= retractTime) {
        b.armProgress = 0;
        return { ok: true };
      }
      return null;
    });
  }

  private handleDroppedResource(
    bot: EntityState,
    item: ResourceType,
    itemEnergy: number,
    dropX: number,
    dropY: number
  ): void {
    // 1. TitaniumOre near Converter -> load into Converter for smelting
    if (item === 'TitaniumOre') {
      const converter = this.entities.find(
        (e) =>
          e.type === 'Converter' &&
          !e.processingItem &&
          (Math.hypot(e.x - dropX, e.y - dropY) <= 4.2 ||
            Math.hypot(e.x - bot.x, e.y - bot.y) <= 4.5)
      );
      if (converter) {
        converter.inputSlot = 'TitaniumOre';
        converter.processingItem = 'TitaniumCube';
        converter.progress = 0;
        this.spawnBurst(converter.x, converter.y, 1.4, '#fb923c', 10, 0.4);
        this.addLog(converter.id, 'Smelting Titanium Ore (2.8s)...', 'info');
        return;
      }
    }

    // 2. EnergyCrystal near BaseHub or PowerStation -> convert into PowerCell
    if (item === 'EnergyCrystal') {
      const station = this.entities.find(
        (e) =>
          (e.type === 'BaseHub' || e.type === 'PowerStation') &&
          (Math.hypot(e.x - dropX, e.y - dropY) <= 4.5 ||
            Math.hypot(e.x - bot.x, e.y - bot.y) <= 4.8)
      );
      if (station) {
        const cellPos = this.findOpenSpotNear(dropX, dropY, 0.4);
        const cell = createResourceEntity(
          this.nextId('cell'),
          'PowerCell',
          cellPos.x,
          cellPos.y
        );
        this.entities.push(cell);
        this.stats.crystalsCollected += 1;
        this.spawnBurst(cellPos.x, cellPos.y, 0.8, '#22c55e', 14, 0.45);
        this.addLog(bot.id, 'Energy Crystal converted into a Power Cell!', 'info');
        return;
      }
    }

    // 3. Default: place dropped item on the ground
    const res = createResourceEntity(this.nextId('res'), item, dropX, dropY, {
      energy: item === 'PowerCell' || item === 'EnergyCrystal' ? itemEnergy || 100 : 0,
    });
    this.entities.push(res);
  }

  cmdRecharge(botId: string, signal: AbortSignal): Promise<BotActionResult> {
    if (signal.aborted) return Promise.resolve({ ok: false, message: 'Aborted' });
    const bot = this.findEntity(botId);
    if (!bot || bot.category !== 'bot') {
      return Promise.resolve({ ok: false, message: `Bot '${botId}' not found` });
    }

    const station = this.findNearestEntity(bot.x, bot.y, 4.8, (e) => e.type === 'PowerStation');
    const powerCell = !station
      ? this.findNearestEntity(bot.x, bot.y, 4.8, (e) => e.type === 'PowerCell')
      : null;
    const carryingCell = !station && !powerCell && bot.cargo === 'PowerCell';

    if (!station && !powerCell && !carryingCell) {
      return Promise.resolve({
        ok: false,
        message: 'No Power Station or Power Cell within reach (4.8m)',
      });
    }

    const startEnergy = bot.energy;
    let elapsed = 0;

    return this.enqueueCommand(botId, signal, 'Recharging battery', (dt, b) => {
      elapsed += dt;
      const t = Math.min(1, elapsed / RECHARGE_TIME);
      b.energy = startEnergy + (b.maxEnergy - startEnergy) * t;

      if (t >= 1) {
        b.energy = b.maxEnergy;
        if (powerCell) {
          this.removeEntity(powerCell.id);
        } else if (carryingCell) {
          b.cargo = null;
          b.cargoEnergy = 0;
        }
        this.stats.rechargesDone += 1;
        this.spawnBurst(b.x, b.y, b.z + 1.0, '#4ade80', 14, 0.45);
        this.addLog(b.id, `Recharged to ${b.maxEnergy}/${b.maxEnergy} energy.`, 'info');
        return { ok: true };
      }
      return null;
    });
  }

  cmdBuild(
    botId: string,
    buildingType: BuildingType,
    signal: AbortSignal
  ): Promise<BotActionResult> {
    if (signal.aborted) return Promise.resolve({ ok: false, message: 'Aborted' });
    const bot = this.findEntity(botId);
    if (!bot || bot.category !== 'bot') {
      return Promise.resolve({ ok: false, message: `Bot '${botId}' not found` });
    }
    if (buildingType === 'BaseHub') {
      return Promise.resolve({ ok: false, message: 'Cannot build additional Base Hubs' });
    }

    const cost = BUILDING_COSTS[buildingType];
    if (!cost) {
      return Promise.resolve({ ok: false, message: `Unknown building type '${buildingType}'` });
    }

    // Check if carrying or within 5 units of the required resource
    const carryingRequired = bot.cargo === cost.resource;
    const nearbyResource = !carryingRequired
      ? this.findNearestEntity(bot.x, bot.y, 5.0, (e) => e.type === cost.resource)
      : null;

    if (!carryingRequired && !nearbyResource) {
      return Promise.resolve({
        ok: false,
        message: `Requires ${cost.resource} (carry it or place within 5m)`,
      });
    }

    const bx = this.clampWorld(bot.x + Math.cos(bot.angle) * 2.8);
    const by = this.clampWorld(bot.y + Math.sin(bot.angle) * 2.8);

    // Reserve / consume resource immediately
    const consumedFromCargo = carryingRequired;
    const consumedPos = nearbyResource ? { x: nearbyResource.x, y: nearbyResource.y } : null;
    if (carryingRequired) {
      bot.cargo = null;
      bot.cargoEnergy = 0;
    } else if (nearbyResource) {
      this.removeEntity(nearbyResource.id);
    }

    let elapsed = 0;
    let built = false;

    return this.enqueueCommand(
      botId,
      signal,
      `Building ${buildingType}`,
      (dt, b) => {
        elapsed += dt;
        b.armProgress = Math.min(1, elapsed / 0.35);

        if (elapsed >= BUILD_TIME) {
          built = true;
          const count = this.entities.filter((e) => e.type === buildingType).length + 1;
          const name = `${buildingType}-${count}`;
          const building = createBuildingEntity(
            this.nextId(buildingType.toLowerCase()),
            buildingType,
            name,
            bx,
            by
          );
          this.entities.push(building);
          this.stats.buildingsBuilt += 1;
          this.spawnBurst(bx, by, 1.4, '#38bdf8', 18, 0.5);
          this.addLog(b.id, `Constructed ${name}!`, 'system');
          return { ok: true };
        }
        return null;
      },
      (aborted) => {
        // Refund resource if aborted mid-construction
        if (aborted && !built) {
          const b = this.findEntity(botId);
          if (consumedFromCargo && b && !b.cargo) {
            b.cargo = cost.resource;
          } else if (consumedPos) {
            this.entities.push(
              createResourceEntity(
                this.nextId('res'),
                cost.resource,
                consumedPos.x,
                consumedPos.y
              )
            );
          }
        }
      }
    );
  }

  cmdProduce(botId: string, botType: BotType, signal: AbortSignal): Promise<BotActionResult> {
    if (signal.aborted) return Promise.resolve({ ok: false, message: 'Aborted' });
    const bot = this.findEntity(botId);
    if (!bot || bot.category !== 'bot') {
      return Promise.resolve({ ok: false, message: `Bot '${botId}' not found` });
    }

    const cost = BOT_COSTS[botType];
    if (!cost) {
      return Promise.resolve({ ok: false, message: `Unknown bot type '${botType}'` });
    }

    const factory = this.findNearestEntity(bot.x, bot.y, 6.0, (e) => e.type === 'BotFactory');
    if (!factory) {
      return Promise.resolve({ ok: false, message: 'Must be within 6m of a Bot Factory' });
    }
    if (factory.processingItem) {
      return Promise.resolve({ ok: false, message: 'Bot Factory is already busy' });
    }

    const carryingCube = bot.cargo === cost.resource;
    const nearbyCube = !carryingCube
      ? this.findNearestEntity(bot.x, bot.y, 6.0, (e) => e.type === cost.resource) ??
        this.findNearestEntity(factory.x, factory.y, 6.0, (e) => e.type === cost.resource)
      : null;

    if (!carryingCube && !nearbyCube) {
      return Promise.resolve({
        ok: false,
        message: `Requires ${cost.resource} within 6m of bot or Bot Factory`,
      });
    }

    const consumedFromCargo = carryingCube;
    const consumedPos = nearbyCube ? { x: nearbyCube.x, y: nearbyCube.y } : null;
    if (carryingCube) {
      bot.cargo = null;
      bot.cargoEnergy = 0;
    } else if (nearbyCube) {
      this.removeEntity(nearbyCube.id);
    }

    factory.processingItem = botType;
    factory.progress = 0;
    let elapsed = 0;
    let produced = false;

    return this.enqueueCommand(
      botId,
      signal,
      `Producing ${botType}`,
      (dt, b) => {
        const liveFactory = this.findEntity(factory.id);
        if (!liveFactory || liveFactory.hp <= 0) {
          return { ok: false, message: 'Bot Factory destroyed' };
        }

        elapsed += dt;
        liveFactory.progress = Math.min(1, elapsed / PRODUCE_TIME);

        if (elapsed >= PRODUCE_TIME) {
          produced = true;
          liveFactory.progress = 0;
          liveFactory.processingItem = null;

          const newBot = this.spawnBotNear(liveFactory, botType);
          this.stats.botsBuilt += 1;
          this.spawnBurst(newBot.x, newBot.y, newBot.z + 1.0, '#38bdf8', 18, 0.5);
          this.addLog(b.id, `Produced ${newBot.name} (${botType})!`, 'system');
          return { ok: true };
        }
        return null;
      },
      (aborted) => {
        if (aborted && !produced) {
          const liveFactory = this.findEntity(factory.id);
          if (liveFactory) {
            liveFactory.progress = 0;
            liveFactory.processingItem = null;
          }
          const b = this.findEntity(botId);
          if (consumedFromCargo && b && !b.cargo) {
            b.cargo = cost.resource;
          } else if (consumedPos) {
            this.entities.push(
              createResourceEntity(
                this.nextId('res'),
                cost.resource,
                consumedPos.x,
                consumedPos.y
              )
            );
          }
        }
      }
    );
  }

  cmdAim(botId: string, target: TargetInput, signal: AbortSignal): Promise<BotActionResult> {
    if (signal.aborted) return Promise.resolve({ ok: false, message: 'Aborted' });
    const bot = this.findEntity(botId);
    if (!bot || bot.category !== 'bot') {
      return Promise.resolve({ ok: false, message: `Bot '${botId}' not found` });
    }

    const parsed = parseTarget(target);

    return this.enqueueCommand(botId, signal, 'Aiming weapon', (dt, b) => {
      const liveTarget = parsed.id ? this.findEntity(parsed.id) : undefined;
      const tx = liveTarget ? liveTarget.x : parsed.x;
      const ty = liveTarget ? liveTarget.y : parsed.y;

      const desiredAngle = Math.atan2(ty - b.y, tx - b.x);
      b.angle = rotateTowards(b.angle, desiredAngle, AIM_TURN_RATE * dt);
      b.aimAngle = b.angle;

      if (Math.abs(normalizeAngle(desiredAngle - b.angle)) <= 0.03) {
        b.angle = desiredAngle;
        b.aimAngle = desiredAngle;
        return { ok: true };
      }
      return null;
    });
  }

  cmdFire(botId: string, signal: AbortSignal): Promise<BotActionResult> {
    if (signal.aborted) return Promise.resolve({ ok: false, message: 'Aborted' });
    const bot = this.findEntity(botId);
    if (!bot || bot.category !== 'bot') {
      return Promise.resolve({ ok: false, message: `Bot '${botId}' not found` });
    }
    if (bot.energy < FIRE_ENERGY_COST) {
      return Promise.resolve({
        ok: false,
        message: `Not enough energy to fire (requires ${FIRE_ENERGY_COST})`,
      });
    }

    bot.energy = Math.max(0, bot.energy - FIRE_ENERGY_COST);
    const aim = bot.aimAngle ?? bot.angle;

    // Find closest enemy within range and a forgiving firing cone (25 degrees)
    let hitEnemy: EntityState | null = null;
    let bestDist = FIRE_RANGE;
    for (const e of this.entities) {
      if (e.category !== 'enemy' || e.hp <= 0) continue;
      const dx = e.x - bot.x;
      const dy = e.y - bot.y;
      const dist = Math.hypot(dx, dy);
      if (dist > bestDist) continue;
      const angleToEnemy = Math.atan2(dy, dx);
      if (Math.abs(normalizeAngle(angleToEnemy - aim)) <= 0.44) {
        bestDist = dist;
        hitEnemy = e;
      }
    }

    const from = { x: bot.x, y: bot.y, z: bot.z + 1.0 };
    if (hitEnemy) {
      const to = { x: hitEnemy.x, y: hitEnemy.y, z: hitEnemy.z + 0.6 };
      this.spawnBeam(from, to, '#38bdf8', 0.22);
      this.damageEntity(hitEnemy, FIRE_DAMAGE, bot.id);
    } else {
      const to = {
        x: bot.x + Math.cos(aim) * FIRE_RANGE,
        y: bot.y + Math.sin(aim) * FIRE_RANGE,
        z: bot.z + 1.0,
      };
      this.spawnBeam(from, to, '#38bdf8', 0.22);
      this.spawnBurst(to.x, to.y, to.z, '#38bdf8', 6, 0.3);
    }

    let cooldown = 0.25;
    return this.enqueueCommand(botId, signal, 'Firing laser', (dt) => {
      cooldown -= dt;
      if (cooldown <= 0) {
        return { ok: true };
      }
      return null;
    });
  }

  cmdWait(botId: string, seconds: number, signal: AbortSignal): Promise<BotActionResult> {
    if (signal.aborted) return Promise.resolve({ ok: false, message: 'Aborted' });
    const bot = this.findEntity(botId);
    if (!bot || bot.category !== 'bot') {
      return Promise.resolve({ ok: false, message: `Bot '${botId}' not found` });
    }
    let remaining = Math.max(0, Number(seconds) || 0);
    if (remaining <= 0) return Promise.resolve({ ok: true });

    return this.enqueueCommand(
      botId,
      signal,
      `Waiting ${remaining.toFixed(1)}s`,
      (dt) => {
        remaining -= dt;
        if (remaining <= 0) {
          return { ok: true };
        }
        return null;
      }
    );
  }

  manualProduceBot(botType: BotType): BotActionResult {
    const anchor =
      this.entities.find((e) => e.type === 'BotFactory') ??
      this.entities.find((e) => e.type === 'BaseHub');
    if (!anchor) {
      return { ok: false, message: 'No Bot Factory or Base Hub available' };
    }

    const newBot = this.spawnBotNear(anchor, botType);
    this.stats.botsBuilt += 1;
    this.spawnBurst(newBot.x, newBot.y, newBot.z + 1.0, '#38bdf8', 16, 0.45);
    this.addLog('system', `Manually spawned ${newBot.name} (${botType}).`, 'system');
    this.emitSnapshot();
    return { ok: true, message: `Spawned ${newBot.name}` };
  }

  // ============================================================================
  // Spatial & Entity Helpers
  // ============================================================================

  private spawnBotNear(anchor: EntityState, botType: BotType): EntityState {
    const pos = this.findOpenSpotNear(anchor.x, anchor.y, anchor.radius + 1.6);
    const shortLabels: Record<BotType, string> = {
      WheeledGrabber: 'Grabber',
      ScoutDrone: 'Scout',
      WingedGrabber: 'Winged',
      Builder: 'Builder',
      Shooter: 'Shooter',
    };
    const prefix = shortLabels[botType];
    const count = this.entities.filter((e) => e.type === botType).length + 1;
    const id = `${prefix.toLowerCase()}-${count}-${this.idCounter++}`;
    const name = `${prefix}-${count}`;
    const bot = createBotEntity(id, botType, name, pos.x, pos.y);
    this.entities.push(bot);
    return bot;
  }

  private findEntity(id: string): EntityState | undefined {
    return this.entities.find((e) => e.id === id);
  }

  private removeEntity(id: string): void {
    const idx = this.entities.findIndex((e) => e.id === id);
    if (idx !== -1) {
      this.entities.splice(idx, 1);
    }
  }

  private findNearestEntity(
    x: number,
    y: number,
    maxDist: number,
    predicate: (e: EntityState) => boolean
  ): EntityState | null {
    let best: EntityState | null = null;
    let bestDist = maxDist;
    for (const e of this.entities) {
      if (!predicate(e)) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d <= bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private collidesWithSolid(x: number, y: number, radius: number, ignoreId?: string): boolean {
    for (const e of this.entities) {
      if (e.id === ignoreId) continue;
      if (e.category !== 'obstacle' && e.category !== 'building') continue;
      if (Math.hypot(e.x - x, e.y - y) < e.radius + radius) {
        return true;
      }
    }
    return false;
  }

  private findOpenSpotNear(cx: number, cy: number, dist: number): Vec2 {
    const angles = [
      -Math.PI / 2,
      Math.PI,
      0,
      Math.PI / 2,
      -Math.PI / 4,
      (-3 * Math.PI) / 4,
      Math.PI / 4,
      (3 * Math.PI) / 4,
    ];
    for (const a of angles) {
      const px = this.clampWorld(cx + Math.cos(a) * dist);
      const py = this.clampWorld(cy + Math.sin(a) * dist);
      const overlaps = this.entities.some(
        (e) => Math.hypot(e.x - px, e.y - py) < e.radius + 0.7
      );
      if (!overlaps) return { x: px, y: py };
    }
    return { x: this.clampWorld(cx), y: this.clampWorld(cy - dist) };
  }

  private clampWorld(v: number): number {
    const limit = this.worldSize / 2 - 1;
    return Math.max(-limit, Math.min(limit, v));
  }
}
