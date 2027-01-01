import React from 'react';
import { Database, Trash2 } from 'lucide-react';

export interface MemoryPanelProps {
  memoryData: Record<string, unknown>;
  activeBotId: string | null;
  onClearMemory: () => void;
}

export const MemoryPanel: React.FC<MemoryPanelProps> = ({
  memoryData,
  activeBotId,
  onClearMemory,
}) => {
  const botsObj = (memoryData.bots ?? {}) as Record<string, unknown>;
  const activeBotMem = activeBotId ? (botsObj[activeBotId] ?? {}) : {};

  return (
    <div className="api-panel">
      <div className="memory-header-row">
        <div className="memory-title">
          <Database size={13} color="#22d3ee" />
          <span>Colony Memory (Screeps-Style Shared State)</span>
        </div>
        <button
          type="button"
          className="api-mini-btn"
          onClick={onClearMemory}
          title="Clear all shared and per-bot Memory"
        >
          <Trash2 size={11} />
          <span>Clear Memory</span>
        </button>
      </div>

      <div className="api-desc" style={{ marginBottom: 10 }}>
        Use <code>Memory[&quot;key&quot;] = value</code> to share state across all bots (e.g.
        claimed ore IDs or Krix alert coordinates), or <code>memory[&quot;key&quot;]</code> for
        this bot&apos;s private persistent state.
      </div>

      {activeBotId && (
        <div className="api-card">
          <div className="api-card-top">
            <span className="api-sig">memory ({activeBotId})</span>
          </div>
          <pre className="api-example memory-json">
            {JSON.stringify(activeBotMem, null, 2)}
          </pre>
        </div>
      )}

      <div className="api-card">
        <div className="api-card-top">
          <span className="api-sig">Memory (Global Colony)</span>
        </div>
        <pre className="api-example memory-json">
          {JSON.stringify(memoryData, null, 2)}
        </pre>
      </div>
    </div>
  );
};
