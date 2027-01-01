import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  Code2,
  BookOpen,
  Bot,
  Database,
  Zap,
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
  colonyMemory,
  getStarterScript,
  getEndgameScript,
  API_DOCS,
  loadSavedScripts,
  saveScript,
  clearSavedScript,
} from './python';
import {
  ALL_SCENARIOS_ORDER,
  loadProgress,
  recordEndlessWave,
  recordMissionVictory,
  saveProgress,
  type CampaignProgress,
} from './game/progression';
import { soundEngine } from './audio/soundEngine';
import { Viewport3D } from './renderer';
import { visualStore } from './renderer/visualStore';
import { TopBar, type PyodideStatus } from './components/TopBar';
import { InspectorOverlay } from './components/InspectorOverlay';
import { ManualOverrideBar } from './components/ManualOverrideBar';
import { CodeEditor } from './components/CodeEditor';
import { ApiReferencePanel } from './components/ApiReferencePanel';
import { MemoryPanel } from './components/MemoryPanel';
import { ConsolePanel } from './components/ConsolePanel';
import { TitleScreen } from './components/TitleScreen';
import { BriefingModal } from './components/BriefingModal';
import { DebriefModal } from './components/DebriefModal';
import { CodexModal } from './components/CodexModal';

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
  const engineRef = useRef<SimulationEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new SimulationEngine('ch1');
  }
  const engine = engineRef.current;

  const scriptManagerRef = useRef<BotScriptManager | null>(null);
  if (!scriptManagerRef.current) {
    scriptManagerRef.current = new BotScriptManager(engine);
  }
  const scriptManager = scriptManagerRef.current;

  const [progress, setProgress] = useState<CampaignProgress>(() => {
    const loaded = loadProgress();
    soundEngine.setMuted(loaded.soundMuted);
    return loaded;
  });

  // Game shell screens
  const [showTitleScreen, setShowTitleScreen] = useState<boolean>(true);
  const [showBriefing, setShowBriefing] = useState<boolean>(false);
  const [showCodex, setShowCodex] = useState<boolean>(false);
  const [debriefDismissed, setDebriefDismissed] = useState<boolean>(false);
  const [mobilePane, setMobilePane] = useState<'battlefield' | 'ide'>('battlefield');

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
  const [rightTab, setRightTab] = useState<'code' | 'api' | 'memory'>('code');
  const [memoryData, setMemoryData] = useState<Record<string, unknown>>(() =>
    colonyMemory.getAll()
  );

  useEffect(() => colonyMemory.subscribe(setMemoryData), []);

  // Track previous snapshot metrics to fire Web Audio SFX and record progression once per event
  const prevMetricsRef = useRef({
    scenarioId: snapshot.scenarioId,
    oreCollected: 0,
    cubesRefined: 0,
    rechargesDone: 0,
    buildingsBuilt: 0,
    enemiesKilled: 0,
    waveNumber: 0,
    beamIds: new Set<string>(),
    missionComplete: false,
    missionFailed: false,
  });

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

  // Pause simulation while Title Screen or Briefing Modal is open
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      if (!showTitleScreen && !showBriefing) {
        engine.step(dt);
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [engine, showTitleScreen, showBriefing]);

  // Trigger procedural audio feedback & save campaign progression on milestones
  useEffect(() => {
    const prev = prevMetricsRef.current;

    if (prev.scenarioId !== snapshot.scenarioId) {
      prevMetricsRef.current = {
        scenarioId: snapshot.scenarioId,
        oreCollected: snapshot.stats.oreCollected,
        cubesRefined: snapshot.stats.cubesRefined,
        rechargesDone: snapshot.stats.rechargesDone,
        buildingsBuilt: snapshot.stats.buildingsBuilt,
        enemiesKilled: snapshot.stats.enemiesKilled,
        waveNumber: snapshot.waveNumber,
        beamIds: new Set(snapshot.beams.map((b) => b.id)),
        missionComplete: snapshot.missionComplete,
        missionFailed: snapshot.missionFailed,
      };
      return;
    }

    if (snapshot.beams.some((b) => !prev.beamIds.has(b.id))) {
      soundEngine.playLaser();
    }
    if (snapshot.stats.enemiesKilled > prev.enemiesKilled) {
      soundEngine.playExplosion();
    }
    if (snapshot.stats.cubesRefined > prev.cubesRefined) {
      soundEngine.playSmelt();
    }
    if (snapshot.stats.rechargesDone > prev.rechargesDone) {
      soundEngine.playRecharge();
    }
    if (snapshot.stats.buildingsBuilt > prev.buildingsBuilt) {
      soundEngine.playBuild();
    }
    if (snapshot.stats.oreCollected > prev.oreCollected) {
      soundEngine.playGrab();
    }
    if (snapshot.waveNumber > prev.waveNumber) {
      soundEngine.playWaveAlert();
      if (snapshot.scenarioId === 'endless') {
        setProgress((p) => recordEndlessWave(p, snapshot.waveNumber));
      }
    }
    if (snapshot.missionComplete && !prev.missionComplete) {
      soundEngine.playMissionComplete();
      setDebriefDismissed(false);
      setProgress((p) =>
        recordMissionVictory(p, snapshot.scenarioId, snapshot.simTime, snapshot.stats)
      );
    }
    if (snapshot.missionFailed && !prev.missionFailed) {
      soundEngine.playMissionFailed();
      setDebriefDismissed(false);
    }

    prevMetricsRef.current = {
      scenarioId: snapshot.scenarioId,
      oreCollected: snapshot.stats.oreCollected,
      cubesRefined: snapshot.stats.cubesRefined,
      rechargesDone: snapshot.stats.rechargesDone,
      buildingsBuilt: snapshot.stats.buildingsBuilt,
      enemiesKilled: snapshot.stats.enemiesKilled,
      waveNumber: snapshot.waveNumber,
      beamIds: new Set(snapshot.beams.map((b) => b.id)),
      missionComplete: snapshot.missionComplete,
      missionFailed: snapshot.missionFailed,
    };
  }, [snapshot]);

  const bots = useMemo(
    () => snapshot.entities.filter((e) => e.category === 'bot'),
    [snapshot.entities]
  );

  useEffect(() => {
    setScripts((prev) => {
      let changed = false;
      const saved = loadSavedScripts(scenarioId);
      const next = { ...prev };
      for (const bot of bots) {
        if (next[bot.id] === undefined) {
          next[bot.id] =
            saved[bot.id] ?? getStarterScript(scenarioId, bot.id, bot.type as BotType);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [bots, scenarioId]);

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
    const idx = ALL_SCENARIOS_ORDER.indexOf(scenarioId);
    if (idx >= 0 && idx < ALL_SCENARIOS_ORDER.length - 1) {
      return ALL_SCENARIOS_ORDER[idx + 1];
    }
    return null;
  }, [scenarioId]);

  const launchScenario = useCallback(
    (nextId: ScenarioId, openBriefingModal: boolean) => {
      scriptManager.stopAll();
      visualStore.clearAll();
      engine.loadScenario(nextId);
      const fresh = engine.getSnapshot();
      setScenarioId(nextId);
      setSnapshot(fresh);
      setLogs([]);
      setDebriefDismissed(false);
      setShowTitleScreen(false);
      setShowBriefing(openBriefingModal);
      const firstBot = fresh.entities.find((e) => e.category === 'bot') ?? null;
      setActiveBotId(firstBot ? firstBot.id : null);
      setSelectedEntityId(firstBot ? firstBot.id : null);
      setScripts(hydrateScriptsForSnapshot(nextId, fresh.entities));
    },
    [engine, scriptManager]
  );

  const handleSelectScenario = useCallback(
    (nextId: ScenarioId) => {
      launchScenario(nextId, true);
    },
    [launchScenario]
  );

  const handleResetMission = useCallback(() => {
    scriptManager.stopAll();
    visualStore.clearAll();
    engine.resetScenario();
    const fresh = engine.getSnapshot();
    setSnapshot(fresh);
    setDebriefDismissed(false);
    const firstBot = fresh.entities.find((e) => e.category === 'bot') ?? null;
    setActiveBotId(firstBot ? firstBot.id : null);
    setSelectedEntityId(firstBot ? firstBot.id : null);
    setScripts((prev) => hydrateScriptsForSnapshot(scenarioId, fresh.entities, prev));
  }, [engine, scriptManager, scenarioId]);

  const handleToggleSound = useCallback(() => {
    setProgress((prev) => {
      const muted = !prev.soundMuted;
      soundEngine.setMuted(muted);
      const next = { ...prev, soundMuted: muted };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleToggleUnlockAll = useCallback(() => {
    setProgress((prev) => {
      const next = { ...prev, unlockAll: !prev.unlockAll };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleTogglePause = useCallback(() => {
    engine.setPaused(!snapshot.paused);
  }, [engine, snapshot.paused]);

  const handleSetSpeed = useCallback(
    (speed: SimSpeed) => {
      engine.setSpeed(speed);
      if (snapshot.paused && speed > 0) {
        engine.setPaused(false);
      }
    },
    [engine, snapshot.paused]
  );

  const handleSelectEntity = useCallback(
    (entityId: string | null) => {
      setSelectedEntityId(entityId);
      if (!entityId) return;
      const entity = engine.getSnapshot().entities.find((e) => e.id === entityId);
      if (entity && entity.category === 'bot') {
        setActiveBotId(entity.id);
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

  const handleRunBot = useCallback(
    (botId?: string) => {
      const targetId = botId ?? activeBotId;
      if (!targetId) return;
      const code = scripts[targetId] ?? '';
      if (snapshot.paused) {
        engine.setPaused(false);
      }
      scriptManager.runScript(targetId, code);
    },
    [activeBotId, scripts, snapshot.paused, engine, scriptManager]
  );

  const handlePauseResumeBot = useCallback(() => {
    if (!activeBot) return;
    if (activeBot.scriptStatus === 'paused') {
      scriptManager.resumeBot(activeBot.id);
    } else if (activeBot.scriptStatus === 'running') {
      scriptManager.pauseBot(activeBot.id);
    }
  }, [activeBot, scriptManager]);

  const handleStopBot = useCallback(
    (botId?: string) => {
      const targetId = botId ?? activeBotId;
      if (!targetId) return;
      scriptManager.stopBot(targetId);
    },
    [activeBotId, scriptManager]
  );

  const handleResetScript = useCallback(() => {
    if (!activeBot) return;
    clearSavedScript(scenarioId, activeBot.id);
    const starter = getStarterScript(scenarioId, activeBot.id, activeBot.type as BotType);
    setScripts((prev) => ({ ...prev, [activeBot.id]: starter }));
  }, [activeBot, scenarioId]);

  const handleLoadEndgameSuite = useCallback(() => {
    if (bots.length === 0) return;
    const nextScripts: Record<string, string> = {};
    for (const bot of bots) {
      const code = getEndgameScript(bot.id, bot.type as BotType);
      nextScripts[bot.id] = code;
      saveScript(scenarioId, bot.id, code);
    }
    setScripts((prev) => ({ ...prev, ...nextScripts }));
    if (snapshot.paused) {
      engine.setPaused(false);
    }
    engine.addLog(
      'system',
      `⚡ Loaded & launched full Endgame Automation suite across ${bots.length} Legion units!`,
      'info'
    );
    for (const bot of bots) {
      scriptManager.runScript(bot.id, nextScripts[bot.id]);
    }
  }, [bots, scenarioId, snapshot.paused, engine, scriptManager]);

  const handleInsertSnippet = useCallback(
    (snippet: string) => {
      if (!activeBotId) return;
      setScripts((prev) => {
        const existing = prev[activeBotId] ?? '';
        const separator = existing.endsWith('\n') || existing.length === 0 ? '' : '\n';
        const updated = `${existing}${separator}${snippet}\n`;
        saveScript(scenarioId, activeBotId, updated);
        return { ...prev, [activeBotId]: updated };
      });
      setRightTab('code');
    },
    [activeBotId, scenarioId]
  );

  const handleRunManualCommand = useCallback(
    (botId: string, command: string) => {
      if (snapshot.paused) {
        engine.setPaused(false);
      }
      scriptManager.runOneShotCommand(botId, command);
    },
    [engine, scriptManager, snapshot.paused]
  );

  const handleManualProduceBot = useCallback(
    (botType: BotType) => {
      const res = engine.manualProduceBot(botType);
      if (!res.ok && res.message) {
        engine.addLog('factory', res.message, 'warn');
      }
    },
    [engine]
  );

  const activeCode = activeBotId ? (scripts[activeBotId] ?? '') : '';
  const activeBotStatus = activeBot?.scriptStatus ?? 'idle';
  const isRunning = activeBotStatus === 'running';
  const isPaused = activeBotStatus === 'paused';
  const pyodideReady = pyodideStatus === 'ready';

  const showDebriefModal =
    !showTitleScreen &&
    !showBriefing &&
    !debriefDismissed &&
    (snapshot.missionComplete || snapshot.missionFailed);

  return (
    <div className="app-shell">
      <TopBar
        scenarios={SCENARIOS}
        scenarioId={scenarioId}
        progress={progress}
        onSelectScenario={handleSelectScenario}
        onOpenTitle={() => setShowTitleScreen(true)}
        onOpenBriefing={() => setShowBriefing(true)}
        onOpenCodex={() => setShowCodex(true)}
        soundMuted={progress.soundMuted}
        onToggleSound={handleToggleSound}
        paused={snapshot.paused}
        speed={snapshot.speed}
        onTogglePause={handleTogglePause}
        onSetSpeed={handleSetSpeed}
        onResetMission={handleResetMission}
        waveNumber={snapshot.waveNumber}
        nextWaveIn={snapshot.nextWaveIn}
        pyodideStatus={pyodideStatus}
        showPaths={showPaths}
        onTogglePaths={() => setShowPaths((v) => !v)}
      />

      <main className={`workspace-split mobile-pane-${mobilePane}`}>
        {/* Left Pane: 3D Planetary Viewport + HUD Overlays + Manual Override */}
        <div className="viewport-pane">
          <div className="viewport-stage">
            <Viewport3D
              engine={engine}
              selectedEntityId={selectedEntityId}
              onSelectEntity={handleSelectEntity}
              showPaths={showPaths}
            />

            <InspectorOverlay
              scenarioInfo={scenarioInfo}
              objectives={snapshot.objectives}
              missionComplete={snapshot.missionComplete}
              missionFailed={snapshot.missionFailed}
              failReason={snapshot.failReason}
              onNextMission={() => {
                if (nextScenarioId) {
                  launchScenario(nextScenarioId, true);
                }
              }}
              onResetMission={handleResetMission}
              selectedEntity={selectedEntity}
              onClearSelection={() => setSelectedEntityId(null)}
              onFabricateBot={handleManualProduceBot}
              nextScenarioId={nextScenarioId}
            />

            <div className="viewport-hint">
              LMB: Select · Drag: Orbit · RMB: Pan · Scroll: Zoom
            </div>
          </div>

          <ManualOverrideBar
            enabled={manualOverrideEnabled}
            onToggleEnabled={() => setManualOverrideEnabled((v) => !v)}
            activeBot={activeBot}
            pyodideReady={pyodideReady}
            onRunCommand={handleRunManualCommand}
          />
        </div>

        {/* Right Pane: Per-Bot Python IDE + API Docs + Console */}
        <aside className="ide-pane">
          <div className="bot-tabs-bar" role="tablist" aria-label="Autonomous Bots">
            {bots.length === 0 ? (
              <div style={{ padding: '7px 10px', fontSize: 12, color: '#64748b' }}>
                No active bots in sector
              </div>
            ) : (
              bots.map((bot) => {
                const status = bot.scriptStatus ?? 'idle';
                const active = bot.id === activeBotId;
                return (
                  <button
                    key={bot.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`bot-tab ${active ? 'active' : ''}`}
                    onClick={() => handleSelectBotTab(bot.id)}
                    title={`${bot.name} (${bot.type}) — ${status}`}
                  >
                    <span className={`bot-tab-dot ${status}`} />
                    <Bot size={12} />
                    <span>{bot.name}</span>
                  </button>
                );
              })
            )}
          </div>

          <div className="editor-toolbar">
            <div className="toolbar-actions">
              <button
                type="button"
                className="btn-primary"
                disabled={!activeBot || !pyodideReady}
                onClick={() => handleRunBot()}
                title="Run Python script (Ctrl/Cmd + Enter)"
              >
                <Play size={12} />
                <span>Run</span>
              </button>

              <button
                type="button"
                className="btn-secondary warn"
                disabled={!activeBot || (!isRunning && !isPaused)}
                onClick={handlePauseResumeBot}
                title={isPaused ? 'Resume script' : 'Pause script'}
              >
                {isPaused ? <Play size={12} /> : <Pause size={12} />}
                <span>{isPaused ? 'Resume' : 'Pause'}</span>
              </button>

              <button
                type="button"
                className="btn-secondary danger"
                disabled={!activeBot || (!isRunning && !isPaused)}
                onClick={() => handleStopBot()}
                title="Stop script execution"
              >
                <Square size={11} />
                <span>Stop</span>
              </button>

              <button
                type="button"
                className="btn-secondary"
                disabled={!activeBot}
                onClick={handleResetScript}
                title="Restore default starter Python script for this bot"
              >
                <RotateCcw size={12} />
                <span>Reset Script</span>
              </button>

              <button
                type="button"
                className="btn-secondary warn"
                disabled={bots.length === 0 || !pyodideReady}
                onClick={handleLoadEndgameSuite}
                title="Load & run full coordinated Endgame Python automation across ALL Legion units"
              >
                <Zap size={12} />
                <span>Endgame Test</span>
              </button>
            </div>

            <div className="toolbar-meta">
              {activeBot?.activeLine != null && (
                <span className="line-badge">Line {activeBot.activeLine}</span>
              )}

              <div className="ide-view-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightTab === 'code'}
                  className={`ide-view-tab ${rightTab === 'code' ? 'active' : ''}`}
                  onClick={() => setRightTab('code')}
                >
                  <Code2 size={12} />
                  <span>Code</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightTab === 'api'}
                  className={`ide-view-tab ${rightTab === 'api' ? 'active' : ''}`}
                  onClick={() => setRightTab('api')}
                >
                  <BookOpen size={12} />
                  <span>Docs</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightTab === 'memory'}
                  className={`ide-view-tab ${rightTab === 'memory' ? 'active' : ''}`}
                  onClick={() => setRightTab('memory')}
                >
                  <Database size={12} />
                  <span>Memory</span>
                </button>
              </div>
            </div>
          </div>

          <div className="editor-content-area">
            {rightTab === 'code' ? (
              activeBot ? (
                <CodeEditor
                  value={activeCode}
                  onChange={handleCodeChange}
                  activeLine={activeBot.activeLine ?? null}
                  docKey={`${scenarioId}:${activeBot.id}`}
                  onRunShortcut={() => handleRunBot()}
                />
              ) : (
                <div style={{ padding: 20, color: '#64748b', fontSize: 13 }}>
                  Select or fabricate a bot to edit its Python script.
                </div>
              )
            ) : rightTab === 'api' ? (
              <ApiReferencePanel docs={API_DOCS} onInsertSnippet={handleInsertSnippet} />
            ) : (
              <MemoryPanel
                memoryData={memoryData}
                activeBotId={activeBotId}
                onClearMemory={() => colonyMemory.clear()}
              />
            )}
          </div>

          <ConsolePanel
            logs={logs}
            activeBotId={activeBotId}
            activeBotName={activeBot?.name ?? null}
            onClear={() => setLogs([])}
          />
        </aside>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Mobile View Switcher">
        <button
          type="button"
          className={`mobile-nav-btn ${mobilePane === 'battlefield' ? 'active' : ''}`}
          onClick={() => setMobilePane('battlefield')}
        >
          <Bot size={14} />
          <span>Battlefield</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${mobilePane === 'ide' ? 'active' : ''}`}
          onClick={() => setMobilePane('ide')}
        >
          <Code2 size={14} />
          <span>Python IDE</span>
        </button>
        <button
          type="button"
          className="mobile-nav-btn endgame"
          disabled={bots.length === 0 || !pyodideReady}
          onClick={() => {
            handleLoadEndgameSuite();
            setMobilePane('battlefield');
          }}
        >
          <Zap size={14} />
          <span>Endgame</span>
        </button>
      </nav>

      {showTitleScreen && (
        <TitleScreen
          scenarios={SCENARIOS}
          progress={progress}
          onLaunchMission={(id) => launchScenario(id, true)}
          onOpenCodex={() => setShowCodex(true)}
          onToggleUnlockAll={handleToggleUnlockAll}
        />
      )}

      {!showTitleScreen && showBriefing && (
        <BriefingModal scenario={scenarioInfo} onDeploy={() => setShowBriefing(false)} />
      )}

      {showDebriefModal && (
        <DebriefModal
          scenario={scenarioInfo}
          snapshot={snapshot}
          nextChapterId={nextScenarioId}
          onNextChapter={(nextId) => launchScenario(nextId, true)}
          onRetry={handleResetMission}
          onReturnToTitle={() => {
            setDebriefDismissed(true);
            setShowTitleScreen(true);
          }}
          onDismiss={() => setDebriefDismissed(true)}
        />
      )}

      {showCodex && (
        <CodexModal progress={progress} onClose={() => setShowCodex(false)} />
      )}
    </div>
  );
};

export default App;
