import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  Code2,
  BookOpen,
  Bot,
} from 'lucide-react';
import type {
  BotType,
  ConsoleLogEntry,
  EntityState,
  ScenarioId,
  SimSpeed,
  WorldSnapshot,
} from './types/game';
import { SimulationEngine, SCENARIOS, getScenarioInfo } from './simulation';
import {
  BotScriptManager,
  getStarterScript,
  API_DOCS,
  loadSavedScripts,
  saveScript,
  clearSavedScript,
} from './python';
import { Viewport3D } from './renderer';
import { TopBar, type PyodideStatus } from './components/TopBar';
import { InspectorOverlay } from './components/InspectorOverlay';
import { ManualOverrideBar } from './components/ManualOverrideBar';
import { CodeEditor } from './components/CodeEditor';
import { ApiReferencePanel } from './components/ApiReferencePanel';
import { ConsolePanel } from './components/ConsolePanel';

const SCENARIO_ORDER: ScenarioId[] = ['tutorial1', 'tutorial2', 'sandbox'];
const UI_THROTTLE_MS = 66; // ~15fps React HUD updates while 3D runs at 60fps
const MAX_LOGS = 400;

function hydrateScriptsForSnapshot(
  scenarioId: ScenarioId,
  entities: EntityState[],
  existing?: Record<string, string>
): Record<string, string> {
  const saved = loadSavedScripts(scenarioId);
  const next: Record<string, string> = existing ? { ...existing } : {};

  for (const entity of entities) {
    if (entity.category !== 'bot') continue;
    if (next[entity.id] !== undefined) continue;
    if (saved[entity.id] !== undefined) {
      next[entity.id] = saved[entity.id];
    } else {
      next[entity.id] = getStarterScript(scenarioId, entity.id, entity.type as BotType);
    }
  }
  return next;
}

export const App: React.FC = () => {
  // Singletons for the lifetime of the app
  const engineRef = useRef<SimulationEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new SimulationEngine();
  }
  const engine = engineRef.current;

  const scriptManagerRef = useRef<BotScriptManager | null>(null);
  if (!scriptManagerRef.current) {
    scriptManagerRef.current = new BotScriptManager(engine);
  }
  const scriptManager = scriptManagerRef.current;

  const [snapshot, setSnapshot] = useState<WorldSnapshot>(() => engine.getSnapshot());
  const [scenarioId, setScenarioId] = useState<ScenarioId>(() => engine.getSnapshot().scenarioId);
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(() => {
    const firstBot = engine.getSnapshot().entities.find((e) => e.category === 'bot');
    return firstBot ? firstBot.id : null;
  });
  const [activeBotId, setActiveBotId] = useState<string | null>(() => {
    const firstBot = engine.getSnapshot().entities.find((e) => e.category === 'bot');
    return firstBot ? firstBot.id : null;
  });
  const [scripts, setScripts] = useState<Record<string, string>>(() =>
    hydrateScriptsForSnapshot(engine.getSnapshot().scenarioId, engine.getSnapshot().entities)
  );
  const [logs, setLogs] = useState<ConsoleLogEntry[]>([]);
  const [pyodideStatus, setPyodideStatus] = useState<PyodideStatus>(() =>
    scriptManager.getStatus()
  );
  const [showPaths, setShowPaths] = useState<boolean>(true);
  const [manualOverrideEnabled, setManualOverrideEnabled] = useState<boolean>(false);
  const [rightTab, setRightTab] = useState<'code' | 'api'>('code');

  // Initialize Pyodide in background & subscribe to status changes
  useEffect(() => {
    const unsubStatus = scriptManager.onStatusChange((status) => {
      setPyodideStatus(status);
    });
    scriptManager.init();
    return () => {
      unsubStatus();
      scriptManager.stopAll();
    };
  }, [scriptManager]);

  // Subscribe to simulation snapshots (throttled ~15fps) and console logs
  useEffect(() => {
    let lastUpdate = 0;
    let pendingTimer: number | null = null;
    let latestSnap: WorldSnapshot | null = null;

    const flush = (snap: WorldSnapshot) => {
      lastUpdate = performance.now();
      latestSnap = null;
      setSnapshot(snap);
    };

    const unsubSnap = engine.subscribe((snap) => {
      const now = performance.now();
      if (now - lastUpdate >= UI_THROTTLE_MS) {
        if (pendingTimer !== null) {
          window.clearTimeout(pendingTimer);
          pendingTimer = null;
        }
        flush(snap);
      } else {
        latestSnap = snap;
        if (pendingTimer === null) {
          pendingTimer = window.setTimeout(() => {
            pendingTimer = null;
            if (latestSnap) {
              flush(latestSnap);
            }
          }, UI_THROTTLE_MS - (now - lastUpdate));
        }
      }
    });

    const unsubLog = engine.onLog((entry) => {
      setLogs((prev) => {
        if (prev.length >= MAX_LOGS) {
          return [...prev.slice(prev.length - MAX_LOGS + 1), entry];
        }
        return [...prev, entry];
      });
    });

    return () => {
      unsubSnap();
      unsubLog();
      if (pendingTimer !== null) {
        window.clearTimeout(pendingTimer);
      }
    };
  }, [engine]);

  // Drive SimulationEngine.step(dt) in requestAnimationFrame
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      engine.step(dt);
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [engine]);

  const bots = useMemo(
    () => snapshot.entities.filter((e) => e.category === 'bot'),
    [snapshot.entities]
  );

  // Ensure any newly spawned bots (e.g. from BotFactory) get a starter/saved script
  useEffect(() => {
    setScripts((prev) => {
      let changed = false;
      const saved = loadSavedScripts(scenarioId);
      const next = { ...prev };
      for (const bot of bots) {
        if (next[bot.id] === undefined) {
          next[bot.id] =
            saved[bot.id] ??
            getStarterScript(scenarioId, bot.id, bot.type as BotType);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [bots, scenarioId]);

  // Keep activeBotId valid if current bot is destroyed
  useEffect(() => {
    if (activeBotId && bots.some((b) => b.id === activeBotId)) {
      return;
    }
    setActiveBotId(bots.length > 0 ? bots[0].id : null);
  }, [bots, activeBotId]);

  const selectedEntity = useMemo(
    () => snapshot.entities.find((e) => e.id === selectedEntityId) ?? null,
    [snapshot.entities, selectedEntityId]
  );

  const activeBot = useMemo(
    () => bots.find((b) => b.id === activeBotId) ?? null,
    [bots, activeBotId]
  );

  const scenarioInfo = useMemo(() => getScenarioInfo(scenarioId), [scenarioId]);

  const nextScenarioId = useMemo<ScenarioId | null>(() => {
    const idx = SCENARIO_ORDER.indexOf(scenarioId);
    if (idx >= 0 && idx < SCENARIO_ORDER.length - 1) {
      return SCENARIO_ORDER[idx + 1];
    }
    return null;
  }, [scenarioId]);

  const handleSelectScenario = useCallback(
    (nextId: ScenarioId) => {
      scriptManager.stopAll();
      engine.loadScenario(nextId);
      const fresh = engine.getSnapshot();
      setScenarioId(nextId);
      setSnapshot(fresh);
      setLogs([]);
      const firstBot = fresh.entities.find((e) => e.category === 'bot') ?? null;
      setActiveBotId(firstBot ? firstBot.id : null);
      setSelectedEntityId(firstBot ? firstBot.id : null);
      setScripts(hydrateScriptsForSnapshot(nextId, fresh.entities));
    },
    [engine, scriptManager]
  );

  const handleResetMission = useCallback(() => {
    scriptManager.stopAll();
    engine.resetScenario();
    const fresh = engine.getSnapshot();
    setSnapshot(fresh);
    const firstBot = fresh.entities.find((e) => e.category === 'bot') ?? null;
    setActiveBotId(firstBot ? firstBot.id : null);
    setSelectedEntityId(firstBot ? firstBot.id : null);
    // Preserve saved Python scripts; hydrate any missing ones
    setScripts((prev) => hydrateScriptsForSnapshot(fresh.scenarioId, fresh.entities, prev));
  }, [engine, scriptManager]);

  const handleNextMission = useCallback(() => {
    if (nextScenarioId) {
      handleSelectScenario(nextScenarioId);
    }
  }, [nextScenarioId, handleSelectScenario]);

  const handleTogglePause = useCallback(() => {
    engine.setPaused(!snapshot.paused);
    setSnapshot(engine.getSnapshot());
  }, [engine, snapshot.paused]);

  const handleSetSpeed = useCallback(
    (spd: SimSpeed) => {
      engine.setPaused(false);
      engine.setSpeed(spd);
      setSnapshot(engine.getSnapshot());
    },
    [engine]
  );

  const handleSelectEntity = useCallback(
    (entityId: string | null) => {
      setSelectedEntityId(entityId);
      if (entityId) {
        const entity = engine.getSnapshot().entities.find((e) => e.id === entityId);
        if (entity && entity.category === 'bot') {
          setActiveBotId(entity.id);
        }
      }
    },
    [engine]
  );

  const handleSelectBotTab = useCallback((botId: string) => {
    setActiveBotId(botId);
    setSelectedEntityId(botId);
  }, []);

  const handleCodeChange = useCallback(
    (newCode: string) => {
      if (!activeBotId) return;
      setScripts((prev) => ({ ...prev, [activeBotId]: newCode }));
      saveScript(scenarioId, activeBotId, newCode);
    },
    [activeBotId, scenarioId]
  );

  const handleRunBot = useCallback(() => {
    if (!activeBot) return;
    if (activeBot.scriptStatus === 'paused') {
      scriptManager.resumeBot(activeBot.id);
      return;
    }
    const code = scripts[activeBot.id] ?? '';
    void scriptManager.runScript(activeBot.id, code);
  }, [activeBot, scripts, scriptManager]);

  const handlePauseBot = useCallback(() => {
    if (!activeBot) return;
    scriptManager.pauseBot(activeBot.id);
  }, [activeBot, scriptManager]);

  const handleStopBot = useCallback(() => {
    if (!activeBot) return;
    scriptManager.stopBot(activeBot.id);
  }, [activeBot, scriptManager]);

  const handleResetScript = useCallback(() => {
    if (!activeBot) return;
    scriptManager.stopBot(activeBot.id);
    clearSavedScript(scenarioId, activeBot.id);
    const starter = getStarterScript(scenarioId, activeBot.id, activeBot.type as BotType);
    setScripts((prev) => ({ ...prev, [activeBot.id]: starter }));
  }, [activeBot, scenarioId, scriptManager]);

  const handleInsertSnippet = useCallback(
    (snippet: string) => {
      if (!activeBotId) return;
      setScripts((prev) => {
        const current = prev[activeBotId] ?? '';
        const separator = current.endsWith('\n') || current.length === 0 ? '' : '\n';
        const updated = `${current}${separator}${snippet}\n`;
        saveScript(scenarioId, activeBotId, updated);
        return { ...prev, [activeBotId]: updated };
      });
      setRightTab('code');
    },
    [activeBotId, scenarioId]
  );

  const handleRunManualCommand = useCallback(
    (botId: string, command: string) => {
      void scriptManager.runOneShotCommand(botId, command);
    },
    [scriptManager]
  );

  const handleFabricateBot = useCallback(
    (botType: BotType) => {
      const res = engine.manualProduceBot(botType);
      if (!res.ok && res.message) {
        engine.addLog('system', `BotFactory: ${res.message}`, 'warn');
      }
    },
    [engine]
  );

  const activeScript = activeBotId ? scripts[activeBotId] ?? '' : '';
  const activeStatus = activeBot?.scriptStatus ?? 'idle';

  return (
    <div className="app-shell">
      <TopBar
        scenarios={SCENARIOS}
        scenarioId={scenarioId}
        onSelectScenario={handleSelectScenario}
        paused={snapshot.paused}
        speed={snapshot.speed}
        onTogglePause={handleTogglePause}
        onSetSpeed={handleSetSpeed}
        onResetMission={handleResetMission}
        waveNumber={snapshot.waveNumber}
        nextWaveIn={snapshot.nextWaveIn}
        pyodideStatus={pyodideStatus}
        showPaths={showPaths}
        onTogglePaths={() => setShowPaths((prev) => !prev)}
      />

      <main className="workspace-split">
        {/* Left 58%: 3D Viewport + Floating Overlays + Manual Override Bar */}
        <div className="viewport-pane">
          <div className="viewport-stage">
            <Viewport3D
              engine={engine}
              selectedEntityId={selectedEntityId}
              onSelectEntity={handleSelectEntity}
              showPaths={showPaths}
            />

            <div className="viewport-hint">
              LMB: Select · Drag: Orbit · RMB: Pan · Scroll: Zoom
            </div>

            <InspectorOverlay
              scenarioInfo={scenarioInfo}
              objectives={snapshot.objectives}
              missionComplete={snapshot.missionComplete}
              missionFailed={snapshot.missionFailed}
              failReason={snapshot.failReason}
              onNextMission={handleNextMission}
              onResetMission={handleResetMission}
              selectedEntity={selectedEntity}
              onClearSelection={() => setSelectedEntityId(null)}
              onFabricateBot={handleFabricateBot}
              nextScenarioId={nextScenarioId}
            />
          </div>

          <ManualOverrideBar
            enabled={manualOverrideEnabled}
            onToggleEnabled={() => setManualOverrideEnabled((prev) => !prev)}
            activeBot={activeBot}
            pyodideReady={pyodideStatus === 'ready'}
            onRunCommand={handleRunManualCommand}
          />
        </div>

        {/* Right 42%: Bot Script Tabs + Toolbar + CodeEditor / API Docs + Console */}
        <div className="ide-pane">
          {/* Bot Tabs */}
          <div className="bot-tabs-bar" role="tablist" aria-label="Programmable Bots">
            {bots.length === 0 ? (
              <div style={{ padding: '7px 10px', fontSize: 12, color: '#64748b' }}>
                No active bots
              </div>
            ) : (
              bots.map((bot) => {
                const status = bot.scriptStatus ?? 'idle';
                const isActive = bot.id === activeBotId;
                return (
                  <button
                    key={bot.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`bot-tab ${isActive ? 'active' : ''}`}
                    onClick={() => handleSelectBotTab(bot.id)}
                    title={`${bot.name} (${bot.type}) — ${status}`}
                  >
                    <span className={`bot-tab-dot ${status}`} />
                    <Bot size={13} />
                    <span>{bot.name}</span>
                  </button>
                );
              })
            )}
          </div>

          {/* Script Controls & View Switcher Toolbar */}
          <div className="editor-toolbar">
            <div className="toolbar-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={handleRunBot}
                disabled={!activeBot || pyodideStatus !== 'ready'}
                title="Run or resume bot Python script (Ctrl/Cmd + Enter)"
              >
                <Play size={12} />
                <span>{activeStatus === 'paused' ? 'Resume' : 'Run'}</span>
              </button>

              <button
                type="button"
                className="btn-secondary warn"
                onClick={handlePauseBot}
                disabled={!activeBot || activeStatus !== 'running'}
                title="Pause bot script execution"
              >
                <Pause size={12} />
                <span>Pause</span>
              </button>

              <button
                type="button"
                className="btn-secondary danger"
                onClick={handleStopBot}
                disabled={
                  !activeBot || (activeStatus !== 'running' && activeStatus !== 'paused')
                }
                title="Stop bot script execution"
              >
                <Square size={11} />
                <span>Stop</span>
              </button>

              <button
                type="button"
                className="btn-secondary"
                onClick={handleResetScript}
                disabled={!activeBot}
                title="Restore starter Python script for this bot"
              >
                <RotateCcw size={12} />
                <span>Reset Script</span>
              </button>
            </div>

            <div className="segmented-group" role="tablist" aria-label="Editor View">
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === 'code'}
                className={`seg-btn ${rightTab === 'code' ? 'active' : ''}`}
                onClick={() => setRightTab('code')}
              >
                <Code2 size={12} />
                <span>Code</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === 'api'}
                className={`seg-btn ${rightTab === 'api' ? 'active' : ''}`}
                onClick={() => setRightTab('api')}
              >
                <BookOpen size={12} />
                <span>API Docs</span>
              </button>
            </div>
          </div>

          {/* CodeMirror Editor or API Reference */}
          <div className="editor-container">
            {rightTab === 'code' ? (
              activeBot ? (
                <CodeEditor
                  value={activeScript}
                  onChange={handleCodeChange}
                  activeLine={activeBot.activeLine ?? null}
                  docKey={`${scenarioId}:${activeBot.id}`}
                  onRunShortcut={handleRunBot}
                />
              ) : (
                <div style={{ padding: 16, color: '#64748b', fontSize: 12.5 }}>
                  No programmable bot selected.
                </div>
              )
            ) : (
              <ApiReferencePanel docs={API_DOCS} onInsertSnippet={handleInsertSnippet} />
            )}
          </div>

          {/* Live Console Output */}
          <ConsolePanel
            logs={logs}
            activeBotId={activeBotId}
            activeBotName={activeBot?.name ?? null}
            onClear={() => setLogs([])}
          />
        </div>
      </main>
    </div>
  );
};

export default App;
