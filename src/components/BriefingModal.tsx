import React from 'react';
import { Radio, Play, Cpu, MapPin } from 'lucide-react';
import type { ScenarioInfo } from '../types/game';

export interface BriefingModalProps {
  scenario: ScenarioInfo;
  onDeploy: () => void;
}

export const BriefingModal: React.FC<BriefingModalProps> = ({ scenario, onDeploy }) => {
  return (
    <div className="modal-backdrop">
      <div className="story-modal">
        <div className="story-modal-eyebrow">
          <Radio size={14} color="#22d3ee" />
          <span>INCOMING TRANSMISSION // {scenario.transmissionFrom}</span>
        </div>

        <h2 className="story-modal-title">{scenario.title}</h2>
        <div className="story-modal-meta">
          <span className="meta-pill">{scenario.codeName}</span>
          <span className="meta-pill">
            <MapPin size={11} />
            {scenario.sector}
          </span>
        </div>

        <div className="story-modal-body">
          <p className="story-quote">&ldquo;{scenario.briefing}&rdquo;</p>
          <p className="story-desc">{scenario.description}</p>
        </div>

        <div className="story-unlock-box">
          <Cpu size={14} color="#f59e0b" />
          <div>
            <div className="story-unlock-label">PROTOCOL FOCUS</div>
            <div className="story-unlock-text">{scenario.unlockedFeature}</div>
          </div>
        </div>

        <div className="story-modal-actions">
          <button type="button" className="title-primary-btn" onClick={onDeploy}>
            <Play size={15} />
            <span>Deploy Automata</span>
          </button>
        </div>
      </div>
    </div>
  );
};
