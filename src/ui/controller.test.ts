// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from 'vitest';
import { createGame } from './controller';

function setup() {
  document.body.innerHTML = '<div id="app"></div>';
  const root = document.getElementById('app')!;
  return createGame(root);
}

function clickOverlay() {
  (document.querySelector('#overlay-btn') as HTMLButtonElement).click();
}
function submit(text: string) {
  const input = document.querySelector('#prompt-input') as HTMLInputElement;
  input.value = text;
  (document.querySelector('#prompt-form') as HTMLFormElement).dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

describe('UI <-> core integration', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it('starts in menu phase and transitions to playing on START', () => {
    const g = setup();
    expect(g.getState().phase).toBe('menu');
    clickOverlay();
    expect(g.getState().phase).toBe('playing');
    expect(g.getState().enemies.length).toBeGreaterThan(0);
  });

  it('submits a prompt, scores it, and updates HUD', () => {
    const g = setup();
    clickOverlay();
    submit('Attack the Sentry Drone with a focused strike');
    const s = g.getState();
    expect(s.turn).toBe(1);
    expect(s.lastScore).not.toBeNull();
    expect(s.lastScore!.total).toBeGreaterThan(0);
    expect(document.querySelector('#hud-turn')!.textContent).toBe('1');
    expect(document.querySelector('#hud-score')!.textContent).toBe(String(s.score));
  });

  it('clears a wave and advances on NEXT WAVE', () => {
    const g = setup();
    clickOverlay();
    // strong prompts until wave cleared (bounded)
    for (let i = 0; i < 30 && g.getState().phase === 'playing'; i++) {
      submit('Attack the Sentry Drone with a focused strike');
    }
    const s = g.getState();
    expect(['wave-clear', 'game-over']).toContain(s.phase);
    if (s.phase === 'wave-clear') {
      clickOverlay();
      expect(g.getState().phase).toBe('playing');
      expect(g.getState().waveIndex).toBe(1);
    }
  });

  it('restarts after game over', () => {
    const g = setup();
    clickOverlay();
    for (let i = 0; i < 60 && g.getState().phase === 'playing'; i++) {
      submit('go');
    }
    if (g.getState().phase === 'game-over') {
      clickOverlay();
      expect(g.getState().phase).toBe('playing');
      expect(g.getState().turn).toBe(0);
    }
  });
});
