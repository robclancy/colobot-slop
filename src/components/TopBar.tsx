import React from 'react';
import {
  Cpu,
  Pause,
  Play,
  RotateCcw,
  Route,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import type { ScenarioId, ScenarioInfo, SimSpeed } from '../types/game';

export type PyodideStatus = 'loading' | 'ready' | 'error';

export interface TopBarProps {
  scenarios: ScenarioInfo[];
  scenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
  paused: boolean;
  speed: SimSpeed;
  onTogglePause: () => void;
  onSetSpeed: (speed: SimSpeed) => void;
  onResetMission: () => void;
  waveNumber: number;
  nextWaveIn: number | null;
  pyodideStatus: PyodideStatus;
  showPaths: boolean;
  onTogglePaths: () => void;
}

const SHORT_SCENARIO_LABELS: Record<ScenarioId, string> = {
  tutorial1: 'Tutorial 1',
  tutorial2: 'Tutorial 2',
  sandbox: 'Survival Sandbox',
};

const SPEED_OPTIONS: SimSpeed[] = [1, 2, 5];

export const TopBar: React.FC<TopBarProps> = ({
  scenarios,
  scenarioId,
  onSelectScenario,
  paused,
  speed,
  onTogglePause,
  onSetSpeed,
  onResetMission,
  waveNumber,
  nextWaveIn,
  pyodideStatus,
  showPaths,
  onTogglePaths,
}) => {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand">
          <div className="brand-icon">
            <Cpu size={14} />
          </div>
          <div className="brand-title">
            ARESCODE <span className="brand-sub">// COLOBOT-INSPIRED</span>
          </div>
        </div>

        <div className="segmented-group" role="tablist" aria-label="Mission Scenario">
          {scenarios.map((sc) => (
            <button
              key={sc.id}
              type="button"
              role="tab"
              aria-selected={scenarioId === sc.id}
              className={`seg-btn ${scenarioId === sc.id ? 'active' : ''}`}
              onClick={() => onSelectScenario(sc.id)}
              title={`${sc.title} — ${sc.subtitle}`}
            >
              {SHORT_SCENARIO_LABELS[sc.id] ?? sc.title}
            </button>
          ))}
        </div>
      </div>

      <div className="topbar-center">
        <div className="segmented-group" aria-label="Simulation Speed">
          <button
            type="button"
            className={`seg-btn ${paused ? 'active-amber' : ''}`}
            onClick={onTogglePause}
            title={paused ? 'Resume Simulation' : 'Pause Simulation'}
          >
            {paused ? <Play size={12} /> : <Pause size={12} />}
            {paused ? 'Paused' : 'Pause'}
          </button>
          {SPEED_OPTIONS.map((spd) => (
            <button
              key={spd}
              type="button"
              className={`seg-btn ${!paused && speed === spd ? 'active' : ''}`}
              onClick={() => onSetSpeed(spd)}
              title={`Run at ${spd}x speed`}
            >
              {spd}x
            </button>
          ))}
        </div>

        <button
          type="button"
          className="topbar-btn danger"
          onClick={onResetMission}
          title="Reset mission world (keeps your saved Python scripts)"
        >
          <RotateCcw size={12} />
          Reset Mission
        </button>

        <button
          type="button"
          className={`topbar-btn ${showPaths ? 'active' : ''}`}
          onClick={onTogglePaths}
          title="Toggle A* navigation path overlay"
        >
          <Route size={12} />
          Paths
        </button>
      </div>

      <div className="topbar-right">
        {scenarioId === 'sandbox' && (
          <div className="status-pill wave" title="Alien attack wave status">
            <ShieldAlert size={12} />
            <span>Wave {waveNumber}</span>
            {nextWaveIn !== null && (
              <span style={{ opacity: 0.8 }}>· {Math.max(0, Math.ceil(nextWaveIn))}s</span>
            )}
          </div>
        )}

        <div
          className={`status-pill ${pyodideStatus}`}
          title="In-browser Pyodide Python runtime status"
        >
          {pyodideStatus === 'loading' && (
            <>
              <Loader2 size={12} className="spin" />
              <span>Loading Python...</span>
            </>
          )}
          {pyodideStatus === 'ready' && (
            <>
              <CheckCircle2 size={12} />
              <span>Python Ready</span>
            </>
          )}
          {pyodideStatus === 'error' && (
            <>
              <AlertTriangle size={12} />
              <span>Python Error</span>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
