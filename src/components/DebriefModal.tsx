import React from 'react';
import {
  CheckCircle2,
  XCircle,
  ArrowRight,
  RotateCcw,
  Map,
  Rocket,
  Infinity as InfinityIcon,
} from 'lucide-react';
import type { ScenarioId, ScenarioInfo, WorldSnapshot } from '../types/game';
import { CAMPAIGN_FINALE } from '../game/lore';

export interface DebriefModalProps {
  scenario: ScenarioInfo;
  snapshot: WorldSnapshot;
  nextChapterId: ScenarioId | null;
  onNextChapter: (nextId: ScenarioId) => void;
  onRetry: () => void;
  onReturnToTitle: () => void;
  onDismiss: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const DebriefModal: React.FC<DebriefModalProps> = ({
  scenario,
  snapshot,
  nextChapterId,
  onNextChapter,
  onRetry,
  onReturnToTitle,
  onDismiss,
}) => {
  const isVictory = snapshot.missionComplete && !snapshot.missionFailed;
  const isCampaignFinale = isVictory && scenario.id === 'ch5';

  return (
    <div className="modal-backdrop">
      <div className={`story-modal ${isVictory ? 'victory' : 'defeat'}`}>
        <div className="story-modal-eyebrow">
          {isCampaignFinale ? (
            <>
              <Rocket size={15} color="#10b981" />
              <span>{CAMPAIGN_FINALE.subtitle}</span>
            </>
          ) : isVictory ? (
            <>
              <CheckCircle2 size={15} color="#10b981" />
              <span>OPERATION CLEARED // {scenario.codeName}</span>
            </>
          ) : (
            <>
              <XCircle size={15} color="#f43f5e" />
              <span>SIGNAL LOST // {scenario.codeName}</span>
            </>
          )}
        </div>

        <h2 className="story-modal-title">
          {isCampaignFinale
            ? CAMPAIGN_FINALE.title
            : isVictory
              ? `${scenario.title} Complete`
              : 'Stronghold Fallen'}
        </h2>

        <div className="story-modal-body">
          {isCampaignFinale ? (
            CAMPAIGN_FINALE.paragraphs.map((p, i) => (
              <p key={i} className="story-desc">
                {p}
              </p>
            ))
          ) : isVictory ? (
            <p className="story-quote">&ldquo;{scenario.epilogue}&rdquo;</p>
          ) : (
            <p className="story-desc">
              {snapshot.failReason ?? 'Your Stronghold fell to the Beast Horde.'} Your Python
              command scripts remain safely saved — refine your strategy and rally the Legion.
            </p>
          )}
        </div>

        <div className="debrief-stats-grid">
          <div className="debrief-stat">
            <span className="debrief-stat-label">Mission Time</span>
            <span className="debrief-stat-val">{formatTime(snapshot.simTime)}</span>
          </div>
          <div className="debrief-stat">
            <span className="debrief-stat-label">Steel Forged</span>
            <span className="debrief-stat-val">{snapshot.stats.cubesRefined}</span>
          </div>
          <div className="debrief-stat">
            <span className="debrief-stat-label">Beasts Defeated</span>
            <span className="debrief-stat-val">{snapshot.stats.enemiesKilled}</span>
          </div>
          <div className="debrief-stat">
            <span className="debrief-stat-label">Restocks</span>
            <span className="debrief-stat-val">{snapshot.stats.rechargesDone}</span>
          </div>
        </div>

        <div className="story-modal-actions">
          {isVictory && nextChapterId && nextChapterId !== 'endless' && (
            <button
              type="button"
              className="title-primary-btn"
              onClick={() => onNextChapter(nextChapterId)}
            >
              <span>Next Chapter</span>
              <ArrowRight size={15} />
            </button>
          )}

          {isCampaignFinale && (
            <button
              type="button"
              className="title-primary-btn"
              onClick={() => onNextChapter('endless')}
            >
              <InfinityIcon size={15} />
              <span>Enter Endless Survival</span>
            </button>
          )}

          <button type="button" className="title-secondary-btn" onClick={onRetry}>
            <RotateCcw size={14} />
            <span>{isVictory ? 'Replay Chapter' : 'Retry Mission'}</span>
          </button>

          <button type="button" className="title-secondary-btn" onClick={onReturnToTitle}>
            <Map size={14} />
            <span>Campaign Map</span>
          </button>

          {isVictory && (
            <button type="button" className="title-ghost-btn" onClick={onDismiss}>
              Keep Playing Sector
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
