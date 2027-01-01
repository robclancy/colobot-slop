import React from 'react';
import {
  Play,
  Lock,
  CheckCircle2,
  BookOpen,
  Infinity as InfinityIcon,
  Shield,
  Unlock,
  Clock,
  Cpu,
} from 'lucide-react';
import type { ScenarioId, ScenarioInfo } from '../types/game';
import {
  GAME_SUBTITLE,
  GAME_TITLE,
  GAME_YEAR,
  PROLOGUE_PARAGRAPHS,
} from '../game/lore';
import {
  CAMPAIGN_ORDER,
  getNextUnfinishedChapter,
  isScenarioUnlocked,
  type CampaignProgress,
} from '../game/progression';

export interface TitleScreenProps {
  scenarios: ScenarioInfo[];
  progress: CampaignProgress;
  onLaunchMission: (id: ScenarioId) => void;
  onOpenCodex: () => void;
  onToggleUnlockAll: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  scenarios,
  progress,
  onLaunchMission,
  onOpenCodex,
  onToggleUnlockAll,
}) => {
  const nextChapterId = getNextUnfinishedChapter(progress);
  const nextChapterInfo = scenarios.find((s) => s.id === nextChapterId) ?? scenarios[0];
  const completedCount = CAMPAIGN_ORDER.filter((id) =>
    progress.completedScenarios.includes(id)
  ).length;
  const campaignScenarios = scenarios.filter((s) => !s.isEndless);
  const endlessScenario = scenarios.find((s) => s.isEndless);

  return (
    <div className="modal-backdrop title-backdrop newerth-title-bg">
      <div className="title-shell">
        <div className="title-hero">
          <div className="newerth-brand-header">
            <img
              src="/assets/newerth/legion-crest.jpg"
              alt="Legion of Man Emblem"
              className="newerth-crest-img"
            />
            <div>
              <div className="title-eyebrow" style={{ marginBottom: 4 }}>
                <Cpu size={13} color="#ef4444" />
                <span>{GAME_YEAR}</span>
              </div>
              <h1 className="title-heading">{GAME_TITLE}</h1>
              <div className="title-subtitle" style={{ marginBottom: 0 }}>
                {GAME_SUBTITLE}
              </div>
            </div>
          </div>

          <div className="title-prologue" style={{ marginTop: 14 }}>
            {PROLOGUE_PARAGRAPHS.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>

          <div className="title-cta-row">
            <button
              type="button"
              className="title-primary-btn"
              onClick={() => onLaunchMission('peaceful')}
            >
              <Play size={16} />
              <span>Peaceful Sandbox (No Waves)</span>
            </button>

            <button
              type="button"
              className="title-secondary-btn"
              onClick={() => onLaunchMission(nextChapterId)}
            >
              <Shield size={15} color="#ef4444" />
              <span>
                {completedCount === 0
                  ? 'Campaign — Ch. 1'
                  : completedCount >= CAMPAIGN_ORDER.length
                    ? 'Endless Horde Siege'
                    : `Continue — ${nextChapterInfo.title}`}
              </span>
            </button>

            {endlessScenario && (
              <button
                type="button"
                className="title-secondary-btn"
                onClick={() => onLaunchMission('endless')}
              >
                <InfinityIcon size={15} color="#f59e0b" />
                <span>Endless Siege</span>
              </button>
            )}

            <button type="button" className="title-secondary-btn" onClick={onOpenCodex}>
              <BookOpen size={15} />
              <span>Codex</span>
            </button>
          </div>

          <div className="title-career-strip">
            <div className="career-stat">
              <span className="career-label">Campaign</span>
              <span className="career-val">
                {completedCount} / {CAMPAIGN_ORDER.length}
              </span>
            </div>
            <div className="career-stat">
              <span className="career-label">Steel Forged</span>
              <span className="career-val">{progress.totalCubesRefined}</span>
            </div>
            <div className="career-stat">
              <span className="career-label">Beasts Defeated</span>
              <span className="career-val">{progress.totalEnemiesNeutralized}</span>
            </div>
            <div className="career-stat">
              <span className="career-label">Best Siege Wave</span>
              <span className="career-val">
                {progress.highestEndlessWave > 0 ? `Wave ${progress.highestEndlessWave}` : '—'}
              </span>
            </div>
          </div>
        </div>

        <div className="title-missions">
          <div className="title-missions-header">
            <div className="title-missions-label">
              <Shield size={13} color="#22d3ee" />
              <span>ORBITAL OPERATIONS // SELECT CHAPTER</span>
            </div>
            <button
              type="button"
              className={`unlock-toggle-btn ${progress.unlockAll ? 'active' : ''}`}
              onClick={onToggleUnlockAll}
              title="Toggle chapter unlock gate"
            >
              {progress.unlockAll ? <Unlock size={12} /> : <Lock size={12} />}
              <span>{progress.unlockAll ? 'All Unlocked' : 'Unlock All'}</span>
            </button>
          </div>

          <div className="chapter-grid">
            {campaignScenarios.map((sc) => {
              const unlocked = isScenarioUnlocked(progress, sc.id);
              const done = progress.completedScenarios.includes(sc.id);
              const best = progress.bestTimes[sc.id];

              return (
                <button
                  key={sc.id}
                  type="button"
                  disabled={!unlocked}
                  className={`chapter-card ${done ? 'completed' : ''} ${
                    !unlocked ? 'locked' : ''
                  }`}
                  onClick={() => onLaunchMission(sc.id)}
                >
                  <div className="chapter-card-top">
                    <span className="chapter-code">{sc.codeName}</span>
                    {done ? (
                      <span className="chapter-badge done">
                        <CheckCircle2 size={12} />
                        <span>CLEARED</span>
                      </span>
                    ) : unlocked ? (
                      <span className="chapter-badge ready">READY</span>
                    ) : (
                      <span className="chapter-badge locked">
                        <Lock size={11} />
                        <span>LOCKED</span>
                      </span>
                    )}
                  </div>
                  <div className="chapter-title">{sc.title}</div>
                  <div className="chapter-sector">Sector: {sc.sector}</div>
                  <div className="chapter-sub">{sc.subtitle}</div>
                  <div className="chapter-footer">
                    <span className="chapter-unlock-hint">{sc.unlockedFeature}</span>
                    {best !== undefined && (
                      <span className="chapter-time">
                        <Clock size={11} />
                        {formatDuration(best)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
