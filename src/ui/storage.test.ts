// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from 'vitest';
import { createInitialState, transition, generateWave } from '../core';
import { loadHighScores, saveHighScores, recordRun } from './storage';

function finishedState() {
  let s = createInitialState();
  s = transition(s, { type: 'START', wave: generateWave(0) });
  s = transition(s, { type: 'SUBMIT_PROMPT', text: 'Attack the Sentry Drone', score: { specificity: 80, context: 70, actionability: 75, total: 75, rationale: 'x' } });
  return s;
}

describe('storage', () => {
  beforeEach(() => { localStorage.clear(); });

  it('records a run and persists high scores', () => {
    const s = finishedState();
    const { entry, list, rank } = recordRun(s);
    expect(entry.score).toBe(s.score);
    expect(list.length).toBe(1);
    expect(rank).toBe(1);
    expect(loadHighScores().length).toBe(1);
  });

  it('keeps top 10 and sorts by score', () => {
    for (let i = 0; i < 12; i++) {
      const s = finishedState();
      s.score = i * 10;
      recordRun(s);
    }
    const list = loadHighScores();
    expect(list.length).toBe(10);
    expect(list[0].score).toBe(110);
  });

  it('save/load round-trips', () => {
    saveHighScores([{ id: 'a', score: 5, waveIndex: 0, turn: 1, bestCombo: 1, prompts: 1, avgScore: 5, date: 'd' }]);
    expect(loadHighScores()[0].id).toBe('a');
  });
});
