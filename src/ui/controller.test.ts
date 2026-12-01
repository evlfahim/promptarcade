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
async function submit(text: string) {
  const input = document.querySelector('#prompt-input') as HTMLInputElement;
  input.value = text;
  (document.querySelector('#prompt-form') as HTMLFormElement).dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((r) => setTimeout(r, 0));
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

  it('submits a prompt, scores it, and updates HUD', async () => {
    const g = setup();
    clickOverlay();
    await submit('Attack the Sentry Drone with a focused strike');
    const s = g.getState();
    expect(s.turn).toBe(1);
    expect(s.lastScore).not.toBeNull();
    expect(s.lastScore!.total).toBeGreaterThan(0);
    expect(document.querySelector('#hud-turn')!.textContent).toBe('1');
    expect(document.querySelector('#hud-score')!.textContent).toBe(String(s.score));
  });

  it('clears a wave and advances on NEXT WAVE', async () => {
    const g = setup();
    clickOverlay();
    // strong prompts until wave cleared (bounded)
    for (let i = 0; i < 30 && g.getState().phase === 'playing'; i++) {
      await submit('Attack the Sentry Drone with a focused strike');
    }
    const s = g.getState();
    expect(['wave-clear', 'game-over']).toContain(s.phase);
    if (s.phase === 'wave-clear') {
      clickOverlay();
      expect(g.getState().phase).toBe('playing');
      expect(g.getState().waveIndex).toBe(1);
    }
  });

  it('restarts after game over', async () => {
    const g = setup();
    clickOverlay();
    for (let i = 0; i < 60 && g.getState().phase === 'playing'; i++) {
      await submit('go');
    }
    if (g.getState().phase === 'game-over') {
      clickOverlay();
      expect(g.getState().phase).toBe('playing');
      expect(g.getState().turn).toBe(0);
    }
  });
});

describe('keyboard controls', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  function key(k: string) {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  }

  it('toggles pause with P and resumes with Escape', () => {
    setup();
    clickOverlay();
    key('p');
    expect((document.querySelector('#pause-overlay') as HTMLElement).style.display).toBe('flex');
    key('Escape');
    expect((document.querySelector('#pause-overlay') as HTMLElement).style.display).toBe('none');
  });

  it('pauses with Space when input not focused and resumes with Enter', () => {
    setup();
    clickOverlay();
    (document.activeElement as HTMLElement)?.blur?.();
    key(' ');
    expect((document.querySelector('#pause-overlay') as HTMLElement).style.display).toBe('flex');
    key('Enter');
    expect((document.querySelector('#pause-overlay') as HTMLElement).style.display).toBe('none');
  });

  it('Enter triggers overlay action in menu', () => {
    const g = setup();
    key('Enter');
    expect(g.getState().phase).toBe('playing');
  });

  it('R restarts from game-over', async () => {
    const g = setup();
    clickOverlay();
    for (let i = 0; i < 80 && g.getState().phase === 'playing'; i++) {
      await submit('go');
    }
    if (g.getState().phase === 'game-over') {
      key('r');
      expect(g.getState().phase).toBe('playing');
      expect(g.getState().turn).toBe(0);
    }
  });
});
