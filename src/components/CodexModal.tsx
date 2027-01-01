import React from 'react';
import { BookOpen, Lock, X } from 'lucide-react';
import { CODEX_ENTRIES } from '../game/lore';
import type { CampaignProgress } from '../game/progression';

export interface CodexModalProps {
  progress: CampaignProgress;
  onClose: () => void;
}

export const CodexModal: React.FC<CodexModalProps> = ({ progress, onClose }) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="story-modal codex-modal" onClick={(e) => e.stopPropagation()}>
        <div className="codex-header">
          <div className="story-modal-eyebrow" style={{ marginBottom: 0 }}>
            <BookOpen size={14} color="#22d3ee" />
            <span>HELIOS-9 // FIELD CODEX &amp; ARCHIVES</span>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="Close Codex">
            <X size={16} />
          </button>
        </div>

        <div className="codex-list">
          {CODEX_ENTRIES.map((entry) => {
            const unlocked =
              progress.unlockAll ||
              !entry.unlockAfter ||
              progress.completedScenarios.includes(entry.unlockAfter);

            return (
              <div key={entry.id} className={`codex-entry ${unlocked ? '' : 'locked'}`}>
                <div className="codex-entry-top">
                  <span className="codex-title">{entry.title}</span>
                  <span className="codex-tag">{entry.tag}</span>
                </div>
                {unlocked ? (
                  <div className="codex-body">
                    {entry.body.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>
                ) : (
                  <div className="codex-locked-msg">
                    <Lock size={12} />
                    <span>Complete {entry.unlockAfter?.toUpperCase()} to decrypt this archive.</span>
                  </div>
                )}
              </div>
            );
          })}

          <div className="codex-entry">
            <div className="codex-entry-top">
              <span className="codex-title">Open-Source 3D Assets &amp; Credits</span>
              <span className="codex-tag">CC0 1.0 // PUBLIC DOMAIN</span>
            </div>
            <div className="codex-body">
              <p>
                All 3D models in HELIOS-9: Iron Protocol are open-source, non-AI assets from the{' '}
                <strong>Kenney Space Kit (1.0)</strong> by Kenney (<code>kenney.nl</code>),
                licensed under CC0 1.0 Universal Public Domain.
              </p>
              <p>
                Built with open-source software: Three.js (MIT), Pyodide CPython 3.12 (MPL-2.0),
                CodeMirror 6 (MIT), React (MIT), and Lucide Icons (ISC).
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
