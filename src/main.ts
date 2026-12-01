import './ui/styles.css';
import { createInitialState, transition, scorePromptForState, generateWave } from './core';
import type { GameState } from './core';
import { UI } from './ui/app';

const root = document.getElementById('app');
if (!root) throw new Error('missing #app');

let state: GameState = createInitialState();

const ui = new UI(root, {
  onStart: () => {
    state = transition(state, { type: 'START', wave: generateWave(0) });
    ui.update(state);
  },
  onSubmit: (text) => {
    if (state.phase !== 'playing') return;
    const score = scorePromptForState(text, state);
    state = transition(state, { type: 'SUBMIT_PROMPT', text, score });
    ui.update(state);
  },
  onNextWave: () => {
    state = transition(state, { type: 'NEXT_WAVE', wave: generateWave(state.waveIndex + 1) });
    ui.update(state);
  },
  onRestart: () => {
    state = transition(state, { type: 'RESTART', wave: generateWave(0) });
    ui.update(state);
  },
});

ui.update(state);
