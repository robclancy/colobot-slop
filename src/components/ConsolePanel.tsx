import React, { useEffect, useRef, useState } from 'react';
import { TerminalSquare, Trash2 } from 'lucide-react';
import type { ConsoleLogEntry } from '../types/game';

export interface ConsolePanelProps {
  logs: ConsoleLogEntry[];
  activeBotId: string | null;
  activeBotName: string | null;
  onClear: () => void;
}

function formatSimTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const ConsolePanel: React.FC<ConsolePanelProps> = ({
  logs,
  activeBotId,
  activeBotName,
  onClear,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'selected'>('all');
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const visibleLogs =
    filterMode === 'selected' && activeBotId
      ? logs.filter((entry) => entry.botId === activeBotId || entry.level === 'system')
      : logs;

  useEffect(() => {
    const el = bodyRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [visibleLogs.length]);

  return (
    <section className="console-panel" aria-label="Bot Console Output">
      <div className="console-header">
        <div className="console-title">
          <TerminalSquare size={13} color="#22d3ee" />
          <span>Console</span>
          <span style={{ color: '#64748b' }}>({visibleLogs.length})</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div className="segmented-group">
            <button
              type="button"
              className={`seg-btn ${filterMode === 'selected' ? 'active' : ''}`}
              onClick={() => setFilterMode('selected')}
              disabled={!activeBotId}
              title={
                activeBotName
                  ? `Show logs for ${activeBotName} (+ system)`
                  : 'Select a bot first'
              }
            >
              Selected Bot
            </button>
            <button
              type="button"
              className={`seg-btn ${filterMode === 'all' ? 'active' : ''}`}
              onClick={() => setFilterMode('all')}
            >
              All Bots
            </button>
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={onClear}
            title="Clear console output"
            style={{ padding: '3px 7px', fontSize: 11 }}
          >
            <Trash2 size={11} />
            <span>Clear</span>
          </button>
        </div>
      </div>

      <div ref={bodyRef} className="console-body">
        {visibleLogs.length === 0 ? (
          <div className="console-empty">
            No console output yet. Press Run on a bot script or use log(...) to print telemetry.
          </div>
        ) : (
          visibleLogs.map((entry) => (
            <div key={entry.id} className="console-line">
              <span className="console-ts">[{formatSimTime(entry.timestamp)}]</span>
              <span className="console-bot">[{entry.botName}]</span>
              <span className={`console-msg-${entry.level}`}>{entry.message}</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
};
