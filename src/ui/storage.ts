import { buildRunSummary, mergeHighScores, parseHighScores, serializeHighScores } from '../core/scores';
import type { GameState } from '../core/types';
import type { HighScoreEntry } from '../core/scores';

const KEY = 'promptarcade.highscores.v1';

function getStorage(storage?: Storage | null): Storage | null {
  if (storage !== undefined) return storage;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadHighScores(storage?: Storage | null): HighScoreEntry[] {
  const s = getStorage(storage);
  if (!s) return [];
  try {
    return parseHighScores(s.getItem(KEY));
  } catch {
    return [];
  }
}

export function saveHighScores(list: HighScoreEntry[], storage?: Storage | null): void {
  const s = getStorage(storage);
  if (!s) return;
  try {
    s.setItem(KEY, serializeHighScores(list));
  } catch {
    // storage full / unavailable: ignore
  }
}

/** Record a finished run; returns the entry, the updated list, and its rank (1-based, 0 if unranked). */
export function recordRun(state: GameState, storage?: Storage | null): { entry: HighScoreEntry; list: HighScoreEntry[]; rank: number } {
  const summary = buildRunSummary(state);
  const entry: HighScoreEntry = { ...summary, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}` };
  const list = mergeHighScores(loadHighScores(storage), entry, 10);
  saveHighScores(list, storage);
  const rank = list.findIndex((e) => e.id === entry.id) + 1;
  return { entry, list, rank };
}
