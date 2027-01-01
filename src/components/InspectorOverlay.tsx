import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronUp,
  Target,
  Trophy,
  AlertOctagon,
  ArrowRight,
  RotateCcw,
  X,
  Factory,
  Package,
  Activity,
} from 'lucide-react';
import type {
  BotType,
  EntityState,
  MissionObjective,
  ScenarioId,
  ScenarioInfo,
} from '../types/game';

export interface InspectorOverlayProps {
  scenarioInfo: ScenarioInfo;
  objectives: MissionObjective[];
  missionComplete: boolean;
  missionFailed: boolean;
  failReason?: string;
  onNextMission: () => void;
  onResetMission: () => void;
  selectedEntity: EntityState | null;
  onClearSelection: () => void;
  onFabricateBot: (botType: BotType) => void;
  nextScenarioId: ScenarioId | null;
}

const FABRICATABLE_BOTS: { type: BotType; label: string }[] = [
  { type: 'WheeledGrabber', label: 'Worker' },
  { type: 'WingedGrabber', label: 'Nomad' },
  { type: 'Builder', label: 'Engineer' },
  { type: 'Shooter', label: 'Ballista' },
];

const ENTITY_DISPLAY_NAME: Record<string, string> = {
  WheeledGrabber: 'Worker',
  WingedGrabber: 'Nomad',
  ScoutDrone: 'Nomad Scout',
  Builder: 'Engineer',
  Shooter: 'Wheeled Ballista',
  BaseHub: 'Stronghold',
  Converter: 'Armory Forge',
  PowerStation: 'Garrison & Generator',
  BotFactory: 'Siege Workshop',
  DefenseTower: 'Guard Tower',
  TitaniumOre: 'Gold Ore',
  TitaniumCube: 'Forged Steel',
  EnergyCrystal: 'Redstone Vein',
  PowerCell: 'Redstone Core',
  AlienAnt: 'Beast Stalker',
  AlienWasp: 'Beast Predator',
  Rock: 'Highland Boulder',
  Crater: 'Ruined Hollow',
};

const CATEGORY_DISPLAY_NAME: Record<string, string> = {
  bot: 'LEGION',
  building: 'STRUCTURE',
  resource: 'RESOURCE',
  enemy: 'BEAST HORDE',
  obstacle: 'TERRAIN',
};

function getEnergyColor(ratio: number): string {
  if (ratio > 0.5) return '#10b981';
  if (ratio > 0.25) return '#f59e0b';
  return '#f43f5e';
}

function getHpColor(ratio: number): string {
  if (ratio > 0.6) return '#22d3ee';
  if (ratio > 0.3) return '#f59e0b';
  return '#f43f5e';
}

export const InspectorOverlay: React.FC<InspectorOverlayProps> = ({
  scenarioInfo,
  objectives,
  missionComplete,
  missionFailed,
  failReason,
  onNextMission,
  onResetMission,
  selectedEntity,
  onClearSelection,
  onFabricateBot,
  nextScenarioId,
}) => {
  const [objectivesOpen, setObjectivesOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  const completedCount = objectives.filter((o) => o.completed).length;

  return (
    <>
      {/* Top-Left Floating Mission Objectives HUD */}
      <aside className="hud-objectives">
        <div
          className="hud-header"
          onClick={() => setObjectivesOpen((prev) => !prev)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setObjectivesOpen((prev) => !prev);
            }
          }}
        >
          <div className="hud-title-wrap">
            <Target size={14} color="#22d3ee" />
            <span className="hud-title">{scenarioInfo.title}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="mono" style={{ fontSize: 11, color: '#94a3b8' }}>
              {completedCount}/{objectives.length}
            </span>
            {objectivesOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </div>
        </div>

        {objectivesOpen && (
          <>
            <div className="hud-subtitle">{scenarioInfo.subtitle}</div>
            <div className="hud-body">
              {objectives.map((obj) => (
                <div key={obj.id} className={`objective-row ${obj.completed ? 'done' : ''}`}>
                  <span className="objective-icon">
                    {obj.completed ? (
                      <CheckCircle2 size={14} color="#10b981" />
                    ) : (
                      <Circle size={14} color="#64748b" />
                    )}
                  </span>
                  <span className="objective-desc">{obj.description}</span>
                  {obj.progressText && (
                    <span className="objective-progress">{obj.progressText}</span>
                  )}
                </div>
              ))}

              {missionComplete && (
                <div className="mission-banner complete">
                  <div className="mission-banner-title">
                    <Trophy size={15} />
                    <span>Mission Complete!</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: '#d1fae5' }}>
                    All planetary objectives achieved.
                  </div>
                  {nextScenarioId ? (
                    <button
                      type="button"
                      className="mission-banner-cta"
                      onClick={onNextMission}
                    >
                      <span>Next Mission</span>
                      <ArrowRight size={13} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="mission-banner-cta"
                      onClick={onResetMission}
                    >
                      <RotateCcw size={13} />
                      <span>Replay Sandbox</span>
                    </button>
                  )}
                </div>
              )}

              {missionFailed && (
                <div className="mission-banner failed">
                  <div className="mission-banner-title">
                    <AlertOctagon size={15} />
                    <span>Mission Failed</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: '#ffe4e6' }}>
                    {failReason || 'Critical mission asset was lost.'}
                  </div>
                  <button
                    type="button"
                    className="mission-banner-cta"
                    onClick={onResetMission}
                  >
                    <RotateCcw size={13} />
                    <span>Reset Mission</span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </aside>

      {/* Bottom-Left Floating Entity Inspector */}
      {selectedEntity && (
        <aside className="hud-inspector">
          <div className="inspector-header">
            <div>
              <div className="inspector-name">{selectedEntity.name}</div>
              <div className="inspector-type">
                {ENTITY_DISPLAY_NAME[selectedEntity.type] ?? selectedEntity.type} ·{' '}
                {CATEGORY_DISPLAY_NAME[selectedEntity.category] ?? selectedEntity.category}
              </div>
            </div>
            <button
              type="button"
              onClick={onClearSelection}
              title="Close Inspector"
              style={{ color: '#94a3b8', padding: 4 }}
            >
              <X size={14} />
            </button>
          </div>

          <div className="inspector-body">
            <div className="telemetry-row">
              <span className="telemetry-label">Coordinates</span>
              <span className="telemetry-value">
                ({selectedEntity.x.toFixed(1)}, {selectedEntity.y.toFixed(1)},{' '}
                {selectedEntity.z.toFixed(1)})
              </span>
            </div>

            {/* HP Bar */}
            {selectedEntity.maxHp > 0 && (
              <div className="stat-bar-wrap">
                <div className="telemetry-row">
                  <span className="telemetry-label">Health (HP)</span>
                  <span className="telemetry-value">
                    {Math.round(selectedEntity.hp)} / {Math.round(selectedEntity.maxHp)}
                  </span>
                </div>
                <div className="stat-bar-track">
                  <div
                    className="stat-bar-fill"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, (selectedEntity.hp / selectedEntity.maxHp) * 100)
                      )}%`,
                      background: getHpColor(selectedEntity.hp / selectedEntity.maxHp),
                    }}
                  />
                </div>
              </div>
            )}

            {/* Stamina Bar for Legion Units */}
            {selectedEntity.category === 'bot' && selectedEntity.maxEnergy > 0 && (
              <div className="stat-bar-wrap">
                <div className="telemetry-row">
                  <span className="telemetry-label">Stamina</span>
                  <span className="telemetry-value">
                    {Math.round(selectedEntity.energy)} / {Math.round(selectedEntity.maxEnergy)}
                  </span>
                </div>
                <div className="stat-bar-track">
                  <div
                    className="stat-bar-fill"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, (selectedEntity.energy / selectedEntity.maxEnergy) * 100)
                      )}%`,
                      background: getEnergyColor(
                        selectedEntity.energy / selectedEntity.maxEnergy
                      ),
                    }}
                  />
                </div>
              </div>
            )}

            {/* Unit-specific telemetry */}
            {selectedEntity.category === 'bot' && (
              <>
                <div className="telemetry-row">
                  <span className="telemetry-label">Carrying</span>
                  <span className="badge badge-cargo">
                    <Package size={11} />
                    {selectedEntity.cargo
                      ? (ENTITY_DISPLAY_NAME[selectedEntity.cargo] ?? selectedEntity.cargo)
                      : 'Empty'}
                  </span>
                </div>

                <div className="telemetry-row">
                  <span className="telemetry-label">Script Status</span>
                  <span className={`badge badge-${selectedEntity.scriptStatus ?? 'idle'}`}>
                    {selectedEntity.scriptStatus ?? 'idle'}
                    {selectedEntity.activeLine ? ` :L${selectedEntity.activeLine}` : ''}
                  </span>
                </div>

                <div className="telemetry-row">
                  <span className="telemetry-label">Action</span>
                  <span
                    className="telemetry-value"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      color: '#cbd5e1',
                      maxWidth: 185,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                    title={selectedEntity.currentAction || 'Idle'}
                  >
                    <Activity size={11} color="#22d3ee" />
                    {selectedEntity.currentAction || 'Idle'}
                  </span>
                </div>
              </>
            )}

            {/* Building progress bar (Armory / Siege Workshop) */}
            {selectedEntity.category === 'building' &&
              selectedEntity.progress !== undefined &&
              selectedEntity.progress > 0 && (
                <div className="stat-bar-wrap">
                  <div className="telemetry-row">
                    <span className="telemetry-label">
                      {selectedEntity.processingItem
                        ? `Forging ${ENTITY_DISPLAY_NAME[selectedEntity.processingItem] ?? selectedEntity.processingItem}`
                        : 'Forging'}
                    </span>
                    <span className="telemetry-value">
                      {Math.round(selectedEntity.progress * 100)}%
                    </span>
                  </div>
                  <div className="stat-bar-track">
                    <div
                      className="stat-bar-fill"
                      style={{
                        width: `${Math.min(100, selectedEntity.progress * 100)}%`,
                        background: '#f59e0b',
                      }}
                    />
                  </div>
                </div>
              )}

            {/* Siege Workshop Recruitment Panel */}
            {selectedEntity.type === 'BotFactory' && (
              <div className="factory-panel">
                <div className="factory-title">
                  <Factory size={12} />
                  <span>Train Unit (1 Forged Steel)</span>
                </div>
                <div className="factory-grid">
                  {FABRICATABLE_BOTS.map((bot) => (
                    <button
                      key={bot.type}
                      type="button"
                      className="factory-btn"
                      onClick={() => onFabricateBot(bot.type)}
                    >
                      {bot.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      )}
    </>
  );
};
