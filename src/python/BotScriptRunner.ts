/**
 * Manages concurrent Python script execution for all bots using Pyodide.
 * Each bot runs as an independent non-blocking async coroutine with its own
 * AbortController, pause gate, live active-line tracking, and Bot API bindings.
 */

import type {
  BotActionResult,
  BotType,
  BuildingType,
  ISimulationEngine,
  TargetInput,
} from '../types/game';
import { AST_TRANSPILER_PYTHON } from './astTranspiler';
import { colonyMemory } from './colonyMemory';
import { visualStore } from '../renderer/visualStore';
import {
  getPyodideStatus,
  loadPyodideRuntime,
  onPyodideStatusChange,
  type PyodideInterface,
  type PyodideStatus,
  type PyProxy,
} from './pyodideLoader';

interface BotRunHandle {
  runId: number;
  botId: string;
  abortController: AbortController;
  paused: boolean;
  pauseResolvers: Array<() => void>;
  activeLine: number | null;
  lastYieldTime: number;
  isOneShot: boolean;
}

interface PythonRunOutcome {
  status: 'ok' | 'cancelled' | 'error';
  line?: number | null;
  error?: string;
  result?: string | null;
}

interface BotBridge {
  tick: (lineno: number) => Promise<'ok' | 'cancelled'>;
  radar: (targetType: string, maxDist: number) => string | null;
  radar_all: (targetType: string, maxDist: number) => string;
  goto: (x: number, y: number, z: number | null, id: string | null) => Promise<string>;
  move: (distance: number) => Promise<string>;
  turn: (angleDeg: number) => Promise<string>;
  grab: () => Promise<string>;
  drop: () => Promise<string>;
  recharge: () => Promise<string>;
  build: (buildingType: string) => Promise<string>;
  produce: (botType: string) => Promise<string>;
  aim: (x: number, y: number, z: number | null, id: string | null) => Promise<string>;
  fire: () => Promise<string>;
  wait: (seconds: number) => Promise<string>;
  log: (msg: string) => void;
  get_pos: () => string;
  get_energy: () => number;
  get_cargo: () => string | null;
  get_bot_info: () => string;
  mem_get: (scope: string, key: string) => string;
  mem_set: (scope: string, key: string, valueJson: string) => void;
  mem_del: (scope: string, key: string) => void;
  mem_all: (scope: string) => string;
  mem_clear: (scope: string) => void;
  visual_line: (x1: number, y1: number, x2: number, y2: number, color: string, ttl: number) => void;
  visual_circle: (x: number, y: number, radius: number, color: string, ttl: number) => void;
  visual_clear: () => void;
}

type PyRunBotScriptFn = PyProxy &
  ((code: string, bridge: BotBridge, oneshot: boolean) => Promise<string>);

function buildTargetInput(
  x: number,
  y: number,
  z: number | null | undefined,
  id: string | null | undefined
): TargetInput {
  const target: { x: number; y: number; z?: number; id?: string } = { x, y };
  if (z != null && Number.isFinite(z)) {
    target.z = z;
  }
  if (typeof id === 'string' && id.length > 0) {
    target.id = id;
  }
  return target;
}

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

export class BotScriptManager {
  private readonly engine: ISimulationEngine;
  private readonly runs = new Map<string, BotRunHandle>();
  private nextRunId = 1;
  private transpilerInitialized = false;
  private pyRunScriptFn: PyRunBotScriptFn | null = null;

  constructor(engine: ISimulationEngine) {
    this.engine = engine;
  }

  /**
   * Starts loading Pyodide in the background. Safe to call multiple times.
   */
  public init(): void {
    void loadPyodideRuntime()
      .then((pyodide) => {
        this.ensureTranspilerReady(pyodide);
      })
      .catch(() => {
        // Error state is tracked and broadcast by pyodideLoader
      });
  }

  public getStatus(): PyodideStatus {
    return getPyodideStatus();
  }

  public onStatusChange(cb: (status: PyodideStatus, error?: string) => void): () => void {
    return onPyodideStatusChange(cb);
  }

  public isRunning(botId: string): boolean {
    return this.runs.has(botId);
  }

  public isPaused(botId: string): boolean {
    return this.runs.get(botId)?.paused ?? false;
  }

  public pauseBot(botId: string): void {
    const handle = this.runs.get(botId);
    if (!handle || handle.paused) return;
    handle.paused = true;
    this.engine.setBotScriptStatus(botId, 'paused', handle.activeLine);
  }

  public resumeBot(botId: string): void {
    const handle = this.runs.get(botId);
    if (!handle || !handle.paused) return;
    handle.paused = false;
    const resolvers = handle.pauseResolvers.splice(0, handle.pauseResolvers.length);
    for (const resolve of resolvers) {
      resolve();
    }
    this.engine.setBotScriptStatus(botId, 'running', handle.activeLine);
  }

  public stopBot(botId: string): void {
    const handle = this.runs.get(botId);
    if (handle) {
      this.runs.delete(botId);
      handle.paused = false;
      handle.abortController.abort();
      const resolvers = handle.pauseResolvers.splice(0, handle.pauseResolvers.length);
      for (const resolve of resolvers) {
        resolve();
      }
    }
    this.engine.setBotScriptStatus(botId, 'idle', null);
  }

  public stopAll(): void {
    const activeIds = Array.from(this.runs.keys());
    for (const botId of activeIds) {
      this.stopBot(botId);
    }
  }

  /**
   * Transpiles and runs a full Python script on `botId` as a non-blocking async task.
   */
  public async runScript(botId: string, code: string): Promise<void> {
    await this.execute(botId, code, false);
  }

  /**
   * Executes a single snippet/expression in the Manual Override / Test Console
   * without modifying the bot's saved script.
   */
  public async runOneShotCommand(botId: string, code: string): Promise<void> {
    const trimmed = code.trim();
    if (!trimmed) return;
    this.engine.addLog(botId, `>>> ${trimmed}`, 'system');
    await this.execute(botId, trimmed, true);
  }

  private ensureTranspilerReady(pyodide: PyodideInterface): PyRunBotScriptFn {
    if (!this.transpilerInitialized || !this.pyRunScriptFn) {
      pyodide.runPython(AST_TRANSPILER_PYTHON);
      const fn = (pyodide.globals as unknown as { get: (name: string) => unknown }).get(
        '__run_bot_script__'
      ) as PyRunBotScriptFn;
      this.pyRunScriptFn = fn;
      this.transpilerInitialized = true;
    }
    return this.pyRunScriptFn;
  }

  private async execute(botId: string, code: string, oneshot: boolean): Promise<void> {
    // Stop any previous execution on this bot cleanly
    this.stopBot(botId);

    const handle: BotRunHandle = {
      runId: this.nextRunId++,
      botId,
      abortController: new AbortController(),
      paused: false,
      pauseResolvers: [],
      activeLine: null,
      lastYieldTime: performance.now(),
      isOneShot: oneshot,
    };

    this.runs.set(botId, handle);
    this.engine.setBotScriptStatus(botId, 'running', null);

    let pyodide: PyodideInterface;
    try {
      pyodide = await loadPyodideRuntime();
    } catch (err) {
      if (this.runs.get(botId)?.runId === handle.runId) {
        this.runs.delete(botId);
        const msg = err instanceof Error ? err.message : String(err);
        this.engine.addLog(botId, `Python runtime failed to load: ${msg}`, 'error');
        this.engine.setBotScriptStatus(botId, 'error', null);
      }
      return;
    }

    // Check if stopped or superseded while Pyodide was loading
    if (
      handle.abortController.signal.aborted ||
      this.runs.get(botId)?.runId !== handle.runId
    ) {
      return;
    }

    const runnerFn = this.ensureTranspilerReady(pyodide);
    const bridge = this.createBridge(handle);

    try {
      const outcomeJson = await runnerFn(code, bridge, oneshot);

      // Ignore outcome if this run was already stopped or superseded
      if (this.runs.get(botId)?.runId !== handle.runId) {
        return;
      }

      this.runs.delete(botId);

      let outcome: PythonRunOutcome;
      try {
        outcome = JSON.parse(outcomeJson) as PythonRunOutcome;
      } catch {
        outcome = { status: 'error', error: 'Unexpected runtime response from Pyodide.' };
      }

      if (outcome.status === 'cancelled') {
        this.engine.setBotScriptStatus(botId, 'idle', null);
        return;
      }

      if (outcome.status === 'error') {
        const linePrefix = outcome.line != null ? `Line ${outcome.line}: ` : '';
        this.engine.addLog(
          botId,
          `${linePrefix}${outcome.error ?? 'Unknown Python error'}`,
          'error'
        );
        this.engine.setBotScriptStatus(botId, 'error', outcome.line ?? null);
        return;
      }

      // Successful completion
      if (oneshot) {
        if (outcome.result != null) {
          this.engine.addLog(botId, `=> ${outcome.result}`, 'info');
        }
        this.engine.setBotScriptStatus(botId, 'idle', null);
      } else {
        this.engine.setBotScriptStatus(botId, 'completed', null);
        this.engine.addLog(botId, 'Script completed.', 'system');
      }
    } catch (err) {
      if (this.runs.get(botId)?.runId !== handle.runId) {
        return;
      }
      this.runs.delete(botId);

      if (handle.abortController.signal.aborted) {
        this.engine.setBotScriptStatus(botId, 'idle', null);
        return;
      }

      const msg = err instanceof Error ? err.message : String(err);
      this.engine.addLog(botId, `Runtime error: ${msg}`, 'error');
      this.engine.setBotScriptStatus(botId, 'error', handle.activeLine);
    }
  }

  private async wrapAction(
    handle: BotRunHandle,
    action: () => Promise<BotActionResult>
  ): Promise<string> {
    if (handle.abortController.signal.aborted) {
      return JSON.stringify({ ok: false, cancelled: true });
    }
    try {
      const res = await action();
      if (handle.abortController.signal.aborted) {
        return JSON.stringify({ ok: false, cancelled: true });
      }
      return JSON.stringify({
        ok: Boolean(res?.ok),
        message: res?.message,
        cancelled: false,
      });
    } catch (err) {
      if (handle.abortController.signal.aborted) {
        return JSON.stringify({ ok: false, cancelled: true });
      }
      if (err instanceof Error && err.name === 'AbortError') {
        return JSON.stringify({ ok: false, cancelled: true });
      }
      throw err;
    }
  }

  private createBridge(handle: BotRunHandle): BotBridge {
    const { botId, abortController } = handle;
    const signal = abortController.signal;

    return {
      tick: async (lineno: number): Promise<'ok' | 'cancelled'> => {
        if (signal.aborted) {
          return 'cancelled';
        }

        handle.activeLine = handle.isOneShot ? null : lineno;
        if (!handle.isOneShot) {
          this.engine.setBotScriptStatus(
            botId,
            handle.paused ? 'paused' : 'running',
            lineno
          );
        }

        // Wait on pause gate if paused
        while (handle.paused && !signal.aborted) {
          await new Promise<void>((resolve) => {
            handle.pauseResolvers.push(resolve);
          });
        }

        if (signal.aborted) {
          return 'cancelled';
        }

        // Yield cooperatively so infinite loops never freeze the browser UI
        const now = performance.now();
        if (now - handle.lastYieldTime >= 12) {
          handle.lastYieldTime = now;
          await yieldToEventLoop();
        } else {
          await Promise.resolve();
        }

        return signal.aborted ? 'cancelled' : 'ok';
      },

      radar: (targetType: string, maxDist: number): string | null => {
        const result = this.engine.radar(botId, targetType, maxDist);
        return result ? JSON.stringify(result) : null;
      },

      radar_all: (targetType: string, maxDist: number): string => {
        const results = this.engine.radarAll(botId, targetType, maxDist);
        return JSON.stringify(results);
      },

      goto: (x: number, y: number, z: number | null, id: string | null) =>
        this.wrapAction(handle, () =>
          this.engine.cmdGoto(botId, buildTargetInput(x, y, z, id), signal)
        ),

      move: (distance: number) =>
        this.wrapAction(handle, () => this.engine.cmdMove(botId, distance, signal)),

      turn: (angleDeg: number) =>
        this.wrapAction(handle, () => this.engine.cmdTurn(botId, angleDeg, signal)),

      grab: () => this.wrapAction(handle, () => this.engine.cmdGrab(botId, signal)),

      drop: () => this.wrapAction(handle, () => this.engine.cmdDrop(botId, signal)),

      recharge: () =>
        this.wrapAction(handle, () => this.engine.cmdRecharge(botId, signal)),

      build: (buildingType: string) =>
        this.wrapAction(handle, () =>
          this.engine.cmdBuild(botId, buildingType as BuildingType, signal)
        ),

      produce: (botType: string) =>
        this.wrapAction(handle, () =>
          this.engine.cmdProduce(botId, botType as BotType, signal)
        ),

      aim: (x: number, y: number, z: number | null, id: string | null) =>
        this.wrapAction(handle, () =>
          this.engine.cmdAim(botId, buildTargetInput(x, y, z, id), signal)
        ),

      fire: () => this.wrapAction(handle, () => this.engine.cmdFire(botId, signal)),

      wait: (seconds: number) =>
        this.wrapAction(handle, () => this.engine.cmdWait(botId, seconds, signal)),

      log: (msg: string) => {
        this.engine.addLog(botId, msg, 'info');
      },

      get_pos: (): string => {
        const state = this.engine.getBotState(botId);
        if (!state) return JSON.stringify([0, 0, 0]);
        return JSON.stringify([state.x, state.y, state.z]);
      },

      get_energy: (): number => {
        const state = this.engine.getBotState(botId);
        return state ? state.energy : 0;
      },

      get_cargo: (): string | null => {
        const state = this.engine.getBotState(botId);
        return state?.cargo ?? null;
      },

      get_bot_info: (): string => {
        const state = this.engine.getBotState(botId);
        if (!state) return JSON.stringify({});
        return JSON.stringify({
          id: state.id,
          type: state.type,
          name: state.name,
          hp: state.hp,
          max_hp: state.maxHp,
          energy: state.energy,
          max_energy: state.maxEnergy,
          angle: state.angle,
          cargo: state.cargo ?? null,
        });
      },

      mem_get: (scope: string, key: string): string => {
        if (scope === 'bot') {
          const botMem = colonyMemory.getBotMemory(botId);
          return JSON.stringify({ found: key in botMem, value: botMem[key] ?? null });
        }
        const all = colonyMemory.getAll();
        return JSON.stringify({ found: key in all, value: all[key] ?? null });
      },

      mem_set: (scope: string, key: string, valueJson: string): void => {
        const parsed = JSON.parse(valueJson) as unknown;
        if (scope === 'bot') {
          colonyMemory.setBotMemoryKey(botId, key, parsed);
        } else {
          colonyMemory.set(key, parsed);
        }
      },

      mem_del: (scope: string, key: string): void => {
        if (scope === 'bot') {
          colonyMemory.deleteBotMemoryKey(botId, key);
        } else {
          colonyMemory.delete(key);
        }
      },

      mem_all: (scope: string): string => {
        if (scope === 'bot') {
          return JSON.stringify(colonyMemory.getBotMemory(botId));
        }
        return JSON.stringify(colonyMemory.getAll());
      },

      mem_clear: (scope: string): void => {
        if (scope === 'bot') {
          const botMem = colonyMemory.getBotMemory(botId);
          for (const k of Object.keys(botMem)) {
            colonyMemory.deleteBotMemoryKey(botId, k);
          }
        } else {
          colonyMemory.clear();
        }
      },

      visual_line: (x1: number, y1: number, x2: number, y2: number, color: string, ttl: number) => {
        visualStore.addLine(botId, x1, y1, x2, y2, color, ttl);
      },

      visual_circle: (x: number, y: number, radius: number, color: string, ttl: number) => {
        visualStore.addCircle(botId, x, y, radius, color, ttl);
      },

      visual_clear: () => {
        visualStore.clearBot(botId);
      },
    };
  }
}
