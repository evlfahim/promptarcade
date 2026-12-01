import { createInitialState, transition, scorePromptForStateWithFallback, generateWave } from '../core';
import type { GameState } from '../core';
import { formatRunSummary } from '../core/scores';
import { UI } from './app';
import { loadHighScores, recordRun } from './storage';
import { getLlmEndpoint } from './llm';

export interface GameController {
  getState: () => GameState;
  ui: UI;
  lastSummary: () => string | null;
  dispose: () => void;
}

/** Wires the DOM/canvas shell to the pure core engine. */
export function createGame(root: HTMLElement): GameController {
  let state: GameState = createInitialState();
  let lastSummary: string | null = null;
  let recordedForTurn = -1;
  let pendingSubmit = false;
  let paused = false;

  function setPaused(p: boolean): void {
    if (state.phase !== 'playing') p = false;
    paused = p;
    ui.setPaused(p);
  }

  function handleKey(e: KeyboardEvent): void {
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
      if (state.phase === 'playing') {
        e.preventDefault();
        setPaused(!paused);
      }
      return;
    }
    if (e.key === 'r' || e.key === 'R') {
      if (state.phase === 'game-over') {
        e.preventDefault();
        ui.handleOverlayClick();
        return;
      }
    }
    if (state.phase !== 'playing') {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        ui.handleOverlayClick();
      }
      return;
    }
    if (paused) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPaused(false); }
      return;
    }
    if (e.key === ' ' && document.activeElement !== ui.inputElement) {
      e.preventDefault();
      setPaused(true);
    }
  }

  function finishSubmit(): void {
    if (state.phase === 'game-over' && recordedForTurn !== state.turn) {
      const { list } = recordRun(state);
      ui.setHighScores(list);
      lastSummary = formatRunSummary({ score: state.score, waveIndex: state.waveIndex, turn: state.turn, bestCombo: state.bestCombo, prompts: state.history.length, avgScore: state.history.length ? Math.round(state.history.reduce((s, r) => s + r.score.total, 0) / state.history.length) : 0, date: new Date().toISOString() });
      recordedForTurn = state.turn;
    }
    ui.update(state);
  }

  const ui = new UI(root, {
    onStart: () => {
      state = transition(state, { type: 'START', wave: generateWave(0) });
      lastSummary = null;
      recordedForTurn = -1;
      paused = false;
      ui.setPaused(false);
      ui.update(state);
    },
    onSubmit: (text) => {
      if (state.phase !== 'playing' || pendingSubmit || paused) return;
      pendingSubmit = true;
      const endpoint = getLlmEndpoint();
      void scorePromptForStateWithFallback(text, state, endpoint ? { endpoint } : undefined).then(({ score, source }) => {
        pendingSubmit = false;
        if (state.phase !== 'playing') return;
        state = transition(state, { type: 'SUBMIT_PROMPT', text, score });
        if (state.phase !== 'playing') { paused = false; ui.setPaused(false); }
        ui.setScoringSource(source);
        finishSubmit();
      });
    },
    onNextWave: () => {
      state = transition(state, { type: 'NEXT_WAVE', wave: generateWave(state.waveIndex + 1) });
      paused = false;
      ui.setPaused(false);
      ui.update(state);
    },
    onRestart: () => {
      state = transition(state, { type: 'RESTART', wave: generateWave(0) });
      lastSummary = null;
      recordedForTurn = -1;
      paused = false;
      ui.setPaused(false);
      ui.setHighScores(loadHighScores());
      ui.update(state);
    },
    onShare: () => {
      if (!lastSummary) return;
      const text = lastSummary;
      try {
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(text).catch(() => {});
        }
      } catch { /* ignore */ }
      const btn = root.querySelector('#share-btn');
      if (btn) {
        btn.textContent = 'COPIED!';
        setTimeout(() => { btn.textContent = 'COPY RUN SUMMARY'; }, 1500);
      }
    },
  });

  window.addEventListener('keydown', handleKey);

  ui.setHighScores(loadHighScores());
  ui.update(state);
  return { getState: () => state, ui, lastSummary: () => lastSummary, dispose: () => window.removeEventListener('keydown', handleKey) };
}
