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
  Map,
  Radio,
  BookOpen,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ScenarioId, ScenarioInfo, SimSpeed } from '../types/game';
import { isScenarioUnlocked, type CampaignProgress } from '../game/progression';

export type PyodideStatus = 'loading' | 'ready' | 'error';

export interface TopBarProps {
  scenarios: ScenarioInfo[];
  scenarioId: ScenarioId;
  progress: CampaignProgress;
  onSelectScenario: (id: ScenarioId) => void;
  onOpenTitle: () => void;
  onOpenBriefing: () => void;
  onOpenCodex: () => void;
  soundMuted: boolean;
  onToggleSound: () => void;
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

const SPEED_OPTIONS: SimSpeed[] = [1, 2, 5];

export const TopBar: React.FC<TopBarProps> = ({
  scenarios,
  scenarioId,
  progress,
  onSelectScenario,
  onOpenTitle,
  onOpenBriefing,
  onOpenCodex,
  soundMuted,
  onToggleSound,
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
        <button
          type="button"
          className="brand brand-btn"
          onClick={onOpenTitle}
          title="Return to Newerth Campaign Map"
        >
          <img
            src="/assets/newerth/legion-crest.jpg"
            alt="Legion Emblem"
            className="topbar-crest-img"
          />
          <div className="brand-title">
            NEWERTH <span className="brand-sub">// IRON COMMAND</span>
          </div>
        </button>

        <select
          className="scenario-select"
          aria-label="Select Chapter or Mode"
          value={scenarioId}
          onChange={(e) => onSelectScenario(e.target.value as ScenarioId)}
        >
          {scenarios.map((sc) => {
            const unlocked = isScenarioUnlocked(progress, sc.id);
            const done = progress.completedScenarios.includes(sc.id);
            const prefix = done ? '✓ ' : unlocked ? '' : '🔒 ';
            return (
              <option key={sc.id} value={sc.id} disabled={!unlocked}>
                {prefix}
                {sc.title}
              </option>
            );
          })}
        </select>

        <button
          type="button"
          className="topbar-btn"
          onClick={onOpenTitle}
          title="Open Campaign Map"
        >
          <Map size={12} />
          Campaign
        </button>

        <button
          type="button"
          className="topbar-btn"
          onClick={onOpenBriefing}
          title="Replay mission briefing"
        >
          <Radio size={12} />
          Briefing
        </button>

        <button
          type="button"
          className="topbar-btn"
          onClick={onOpenCodex}
          title="Open Helios-9 Field Codex"
        >
          <BookOpen size={12} />
          Codex
        </button>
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
          Reset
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

        <button
          type="button"
          className="topbar-btn"
          onClick={onToggleSound}
          title={soundMuted ? 'Unmute sound effects' : 'Mute sound effects'}
          aria-label={soundMuted ? 'Unmute sound effects' : 'Mute sound effects'}
        >
          {soundMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
        </button>
      </div>

      <div className="topbar-right">
        {nextWaveIn !== null && (
          <div className="status-pill wave" title="Krix swarm wave status">
            <ShieldAlert size={12} />
            <span>Wave {waveNumber}</span>
            <span style={{ opacity: 0.8 }}>· {Math.max(0, Math.ceil(nextWaveIn))}s</span>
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
