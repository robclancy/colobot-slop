/**
 * LocalStorage persistence for per-scenario, per-bot Python scripts.
 */

import type { ScenarioId } from '../types/game';

const STORAGE_PREFIX = 'arescode_scripts_v1_';

function storageKey(scenarioId: ScenarioId): string {
  return `${STORAGE_PREFIX}${scenarioId}`;
}

export function loadSavedScripts(scenarioId: ScenarioId): Record<string, string> {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(storageKey(scenarioId));
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === 'string') {
        result[key] = value;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function saveScript(scenarioId: ScenarioId, botId: string, code: string): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    const current = loadSavedScripts(scenarioId);
    current[botId] = code;
    window.localStorage.setItem(storageKey(scenarioId), JSON.stringify(current));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function clearSavedScript(scenarioId: ScenarioId, botId: string): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    const current = loadSavedScripts(scenarioId);
    if (botId in current) {
      delete current[botId];
      window.localStorage.setItem(storageKey(scenarioId), JSON.stringify(current));
    }
  } catch {
    // Ignore storage errors
  }
}
