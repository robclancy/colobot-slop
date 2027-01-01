import type { ScenarioId, WorldStats } from '../types/game';

const PROGRESS_KEY = 'helios9_progress_v1';

export const CAMPAIGN_ORDER: ScenarioId[] = ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'];
export const ALL_SCENARIOS_ORDER: ScenarioId[] = ['peaceful', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'endless'];

export interface CampaignProgress {
  completedScenarios: ScenarioId[];
  bestTimes: Partial<Record<ScenarioId, number>>;
  highestEndlessWave: number;
  totalCubesRefined: number;
  totalEnemiesNeutralized: number;
  unlockAll: boolean;
  soundMuted: boolean;
}

const DEFAULT_PROGRESS: CampaignProgress = {
  completedScenarios: [],
  bestTimes: {},
  highestEndlessWave: 0,
  totalCubesRefined: 0,
  totalEnemiesNeutralized: 0,
  unlockAll: false,
  soundMuted: false,
};

export function loadProgress(): CampaignProgress {
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS, completedScenarios: [], bestTimes: {} };
    const parsed = JSON.parse(raw) as Partial<CampaignProgress>;
    return {
      completedScenarios: Array.isArray(parsed.completedScenarios)
        ? parsed.completedScenarios
        : [],
      bestTimes: parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {},
      highestEndlessWave: Number(parsed.highestEndlessWave) || 0,
      totalCubesRefined: Number(parsed.totalCubesRefined) || 0,
      totalEnemiesNeutralized: Number(parsed.totalEnemiesNeutralized) || 0,
      unlockAll: Boolean(parsed.unlockAll),
      soundMuted: Boolean(parsed.soundMuted),
    };
  } catch {
    return { ...DEFAULT_PROGRESS, completedScenarios: [], bestTimes: {} };
  }
}

export function saveProgress(progress: CampaignProgress): void {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function isScenarioUnlocked(progress: CampaignProgress, id: ScenarioId): boolean {
  if (progress.unlockAll || id === 'peaceful' || id === 'ch1' || id === 'endless') {
    return true;
  }
  const idx = CAMPAIGN_ORDER.indexOf(id);
  if (idx <= 0) return true;
  const prevId = CAMPAIGN_ORDER[idx - 1];
  return progress.completedScenarios.includes(prevId);
}

export function getNextUnfinishedChapter(progress: CampaignProgress): ScenarioId {
  for (const id of CAMPAIGN_ORDER) {
    if (!progress.completedScenarios.includes(id)) {
      return id;
    }
  }
  return 'endless';
}

export function recordMissionVictory(
  prev: CampaignProgress,
  scenarioId: ScenarioId,
  simTime: number,
  stats: WorldStats
): CampaignProgress {
  const completed = prev.completedScenarios.includes(scenarioId)
    ? prev.completedScenarios
    : [...prev.completedScenarios, scenarioId];

  const existingBest = prev.bestTimes[scenarioId];
  const bestTimes: Partial<Record<ScenarioId, number>> = {
    ...prev.bestTimes,
    [scenarioId]:
      existingBest === undefined ? Math.round(simTime) : Math.min(existingBest, Math.round(simTime)),
  };

  const next: CampaignProgress = {
    ...prev,
    completedScenarios: completed,
    bestTimes,
    totalCubesRefined: prev.totalCubesRefined + stats.cubesRefined,
    totalEnemiesNeutralized: prev.totalEnemiesNeutralized + stats.enemiesKilled,
  };
  saveProgress(next);
  return next;
}

export function recordEndlessWave(prev: CampaignProgress, wave: number): CampaignProgress {
  if (wave <= prev.highestEndlessWave) return prev;
  const next: CampaignProgress = { ...prev, highestEndlessWave: wave };
  saveProgress(next);
  return next;
}
