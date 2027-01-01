import React, { useState } from 'react';
import {
  Terminal,
  ChevronUp,
  ChevronDown,
  MoveUp,
  RotateCw,
  Hand,
  ArrowDownToLine,
  Zap,
  Crosshair,
  Play,
} from 'lucide-react';
import type { EntityState } from '../types/game';

export interface ManualOverrideBarProps {
  enabled: boolean;
  onToggleEnabled: () => void;
  activeBot: EntityState | null;
  pyodideReady: boolean;
  onRunCommand: (botId: string, command: string) => void;
}

const QUICK_COMMANDS: {
  label: string;
  cmd: string;
  icon: React.ReactNode;
}[] = [
  { label: 'Move +3', cmd: 'move(3)', icon: <MoveUp size={11} /> },
  { label: 'Turn +90°', cmd: 'turn(90)', icon: <RotateCw size={11} /> },
  { label: 'Grab', cmd: 'grab()', icon: <Hand size={11} /> },
  { label: 'Drop', cmd: 'drop()', icon: <ArrowDownToLine size={11} /> },
  { label: 'Recharge', cmd: 'recharge()', icon: <Zap size={11} /> },
  { label: 'Fire', cmd: 'fire()', icon: <Crosshair size={11} /> },
];

export const ManualOverrideBar: React.FC<ManualOverrideBarProps> = ({
  enabled,
  onToggleEnabled,
  activeBot,
  pyodideReady,
  onRunCommand,
}) => {
  const [commandInput, setCommandInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commandInput.trim();
    if (!trimmed || !activeBot) return;
    onRunCommand(activeBot.id, trimmed);
    setCommandInput('');
  };

  return (
    <section className="manual-bar" aria-label="Manual Override Console">
      <div className="manual-bar-header">
        <button
          type="button"
          className={`manual-toggle-btn ${enabled ? 'active' : ''}`}
          onClick={onToggleEnabled}
        >
          <Terminal size={13} />
          <span>Manual Override / Test Console</span>
          {enabled ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
        </button>

        <div className="mono" style={{ fontSize: 11, color: '#94a3b8' }}>
          {activeBot ? (
            <span>
              Target: <strong style={{ color: '#22d3ee' }}>{activeBot.name}</strong>
            </span>
          ) : (
            <span>Select a bot to issue manual commands</span>
          )}
        </div>
      </div>

      {enabled && (
        <div className="manual-bar-body">
          {!activeBot ? (
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              Click a bot in the 3D viewport or select a bot tab on the right to send manual
              commands.
            </div>
          ) : (
            <>
              <div className="manual-quick-btns">
                {QUICK_COMMANDS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className="quick-btn"
                    disabled={!pyodideReady}
                    onClick={() => onRunCommand(activeBot.id, item.cmd)}
                    title={`Execute ${item.cmd} on ${activeBot.name}`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>

              <form className="manual-cmd-form" onSubmit={handleSubmit}>
                <input
                  type="text"
                  className="manual-cmd-input"
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  placeholder="One-line Python command, e.g. log(radar(Resources.TitaniumOre)) or help(Resources)"
                  disabled={!pyodideReady}
                  spellCheck={false}
                />
                <button
                  type="submit"
                  className="manual-run-btn"
                  disabled={!pyodideReady || !commandInput.trim()}
                >
                  <Play size={12} />
                  <span>Run</span>
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </section>
  );
};
