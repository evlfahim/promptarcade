import type { GameState } from './types';

/** Pure high-score / run-summary logic. No DOM, no storage. */

export interface RunSummary {
  score: number;
  waveIndex: number; // waves cleared = waveIndex (0-based current wave)
  turn: number;
  bestCombo: number;
  prompts: number;
  avgScore: number;
  date: string; // ISO date (caller-provided or derived)
}

export interface HighScoreEntry extends RunSummary {
  id: string;
}

export function buildRunSummary(state: GameState, date: string = new Date().toISOString()): RunSummary {
  const prompts = state.history.length;
  const avgScore = prompts > 0
    ? Math.round(state.history.reduce((sum, r) => sum + r.score.total, 0) / prompts)
    : 0;
  return {
    score: state.score,
    waveIndex: state.waveIndex,
    turn: state.turn,
    bestCombo: state.bestCombo,
    prompts,
    avgScore,
    date,
  };
}

export function formatRunSummary(s: RunSummary): string {
  return [
    'PromptArcade run summary',
    `Score: ${s.score}`,
    `Waves cleared: ${s.waveIndex}`,
    `Turns: ${s.turn}`,
    `Best combo: x${s.bestCombo}`,
    `Prompts: ${s.prompts} (avg ${s.avgScore})`,
    `Date: ${s.date.slice(0, 10)}`,
  ].join('\n');
}

export function formatHighScoreLine(e: HighScoreEntry, rank: number): string {
  return `#${rank} ${e.score} pts · wave ${e.waveIndex + 1} · combo x${e.bestCombo} · ${e.date.slice(0, 10)}`;
}

/** Insert entry, sort desc by score, keep top `max`. Pure. */
export function mergeHighScores(list: HighScoreEntry[], entry: HighScoreEntry, max = 10): HighScoreEntry[] {
  return [...list, entry].sort((a, b) => b.score - a.score || b.bestCombo - a.bestCombo).slice(0, max);
}

export function rankOf(list: HighScoreEntry[], id: string): number {
  const i = list.findIndex((e) => e.id === id);
  return i === -1 ? 0 : i + 1;
}

export function parseHighScores(json: string | null): HighScoreEntry[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e) => e && typeof e.score === 'number' && typeof e.id === 'string');
  } catch {
    return [];
  }
}

export function serializeHighScores(list: HighScoreEntry[]): string {
  return JSON.stringify(list);
}
