import { describe, it, expect } from 'vitest';
import { createInitialState, transition, generateWave } from './index';
import { buildRunSummary, formatRunSummary, mergeHighScores, parseHighScores, serializeHighScores, rankOf } from './scores';
import type { HighScoreEntry } from './scores';

function finishedState() {
  let s = createInitialState();
  s = transition(s, { type: 'START', wave: generateWave(0) });
  s = transition(s, { type: 'SUBMIT_PROMPT', text: 'Attack the Sentry Drone', score: { specificity: 80, context: 70, actionability: 75, total: 75, rationale: 'x' } });
  return s;
}

describe('scores', () => {
  it('builds a run summary with avg score', () => {
    const s = finishedState();
    const sum = buildRunSummary(s, '2026-12-01T00:00:00.000Z');
    expect(sum.prompts).toBe(1);
    expect(sum.avgScore).toBe(75);
    expect(sum.score).toBe(s.score);
  });

  it('formats a shareable summary', () => {
    const s = finishedState();
    const txt = formatRunSummary(buildRunSummary(s, '2026-12-01T00:00:00.000Z'));
    expect(txt).toContain('Score:');
    expect(txt).toContain('Best combo');
  });

  it('merges and sorts high scores, keeps top N', () => {
    const mk = (id: string, score: number): HighScoreEntry => ({ id, score, waveIndex: 1, turn: 5, bestCombo: 2, prompts: 5, avgScore: 60, date: '2026-12-01T00:00:00.000Z' });
    let list: HighScoreEntry[] = [];
    list = mergeHighScores(list, mk('a', 100), 3);
    list = mergeHighScores(list, mk('b', 300), 3);
    list = mergeHighScores(list, mk('c', 200), 3);
    list = mergeHighScores(list, mk('d', 50), 3);
    expect(list.map((e) => e.id)).toEqual(['b', 'c', 'a']);
    expect(rankOf(list, 'c')).toBe(2);
  });

  it('parses/serializes safely', () => {
    expect(parseHighScores(null)).toEqual([]);
    expect(parseHighScores('not json')).toEqual([]);
    expect(parseHighScores('[{"id":"x","score":10}]')).toHaveLength(1);
    const list = [{ id: 'x', score: 10, waveIndex: 0, turn: 1, bestCombo: 1, prompts: 1, avgScore: 10, date: 'd' }];
    expect(parseHighScores(serializeHighScores(list))).toEqual(list);
  });
});
