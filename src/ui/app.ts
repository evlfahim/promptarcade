import type { GameState, PromptScore } from '../core/types';
import { drawScene } from './render';

export interface UIHandlers {
  onStart: () => void;
  onSubmit: (text: string) => void;
  onNextWave: () => void;
  onRestart: () => void;
  onShare: () => void;
}

/** DOM/canvas shell for PromptArcade. Pure rendering; logic lives in core. */
export class UI {
  private root: HTMLElement;
  private handlers: UIHandlers;
  private canvas!: HTMLCanvasElement;
  private input!: HTMLInputElement;
  private submitBtn!: HTMLButtonElement;
  private overlay!: HTMLDivElement;
  private hudScore!: HTMLElement;
  private hudWave!: HTMLElement;
  private hudTurn!: HTMLElement;
  private hudCombo!: HTMLElement;
  private hudScorer!: HTMLElement;
  private hpBar!: HTMLElement;
  private hpText!: HTMLElement;
  private energyBar!: HTMLElement;
  private energyText!: HTMLElement;
  private contextList!: HTMLElement;
  private breakdown!: HTMLElement;
  private rationale!: HTMLElement;
  private logLine!: HTMLElement;
  private overlayTitle!: HTMLElement;
  private overlayBody!: HTMLElement;
  private overlayBtn!: HTMLButtonElement;
  private shareBtn!: HTMLButtonElement;
  private highScoresList!: HTMLElement;
  private pauseOverlay!: HTMLDivElement;

  constructor(root: HTMLElement, handlers: UIHandlers) {
    this.root = root;
    this.handlers = handlers;
    this.build();
  }

  private build(): void {
    this.root.innerHTML = `
      <div class="crt-frame">
        <div class="title-bar">
          <h1>PROMPTARCADE</h1>
          <span class="tagline">SURVIVE BY WRITING PROMPTS</span>
        </div>
        <div class="hud">
          <div class="hud-cell"><div class="label">Score</div><div class="value" id="hud-score">0</div></div>
          <div class="hud-cell"><div class="label">Wave</div><div class="value amber" id="hud-wave">-</div></div>
          <div class="hud-cell"><div class="label">Turn</div><div class="value cyan" id="hud-turn">0</div></div>
          <div class="hud-cell"><div class="label">Combo</div><div class="value" id="hud-combo">0</div></div>
          <div class="hud-cell"><div class="label">Scorer</div><div class="value" id="hud-scorer">local</div></div>
        </div>
        <div class="stage-wrap"><canvas id="stage" width="960" height="300"></canvas></div>
        <div class="main-grid">
          <div class="panel">
            <h2>Avatar</h2>
            <div class="bar-row"><span>HP</span><div class="bar-track"><div class="bar-fill" id="hp-bar"></div></div><span id="hp-text"></span></div>
            <div class="bar-row"><span>Energy</span><div class="bar-track"><div class="bar-fill cyan" id="energy-bar"></div></div><span id="energy-text"></span></div>
            <div class="rationale" id="rationale"></div>
          </div>
          <div class="panel context-panel">
            <h2>Context</h2>
            <ul id="context-list"></ul>
          </div>
        </div>
        <div class="panel" style="margin:0 16px 12px;">
          <h2>Last Prompt Score</h2>
          <div id="breakdown"></div>
        </div>
        <div class="prompt-area">
          <form class="prompt-form" id="prompt-form">
            <input id="prompt-input" type="text" placeholder="Type your command... (e.g. 'Attack the Sentry Drone with a focused strike')" autocomplete="off" spellcheck="false" />
            <button type="submit" id="submit-btn">Send</button>
          </form>
        </div>
        <div class="key-hint">ENTER submit · P/Esc pause · Enter/Space confirm overlay · R restart</div>
        <div class="log-line" id="log-line"></div>
        <div class="overlay pause-overlay" id="pause-overlay" style="display:none">
          <h2>PAUSED</h2>
          <p>Press P or Esc to resume</p>
        </div>
        <div class="overlay" id="overlay">
          <h2 id="overlay-title">PROMPTARCADE</h2>
          <p id="overlay-body"></p>
          <button class="big-btn" id="overlay-btn">START</button>
          <button class="share-btn" id="share-btn" style="display:none">COPY RUN SUMMARY</button>
        </div>
        <div class="panel high-scores">
          <h2>High Scores</h2>
          <ol id="high-scores-list"></ol>
        </div>
      </div>
    `;

    const q = <T extends HTMLElement>(sel: string): T => {
      const el = this.root.querySelector<T>(sel);
      if (!el) throw new Error(`UI: missing element ${sel}`);
      return el;
    };

    this.canvas = q<HTMLCanvasElement>('#stage');
    this.input = q<HTMLInputElement>('#prompt-input');
    this.submitBtn = q<HTMLButtonElement>('#submit-btn');
    this.overlay = q<HTMLDivElement>('#overlay');
    this.hudScore = q('#hud-score');
    this.hudWave = q('#hud-wave');
    this.hudTurn = q('#hud-turn');
    this.hudCombo = q('#hud-combo');
    this.hudScorer = q('#hud-scorer');
    this.hpBar = q('#hp-bar');
    this.hpText = q('#hp-text');
    this.energyBar = q('#energy-bar');
    this.energyText = q('#energy-text');
    this.contextList = q('#context-list');
    this.breakdown = q('#breakdown');
    this.rationale = q('#rationale');
    this.logLine = q('#log-line');
    this.overlayTitle = q('#overlay-title');
    this.overlayBody = q('#overlay-body');
    this.overlayBtn = q('#overlay-btn');
    this.shareBtn = q<HTMLButtonElement>('#share-btn');
    this.highScoresList = q<HTMLElement>('#high-scores-list');
    this.pauseOverlay = q<HTMLDivElement>('#pause-overlay');

    const form = q<HTMLFormElement>('#prompt-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = this.input.value;
      this.input.value = '';
      this.handlers.onSubmit(text);
    });
    this.overlayBtn.addEventListener('click', () => this.handleOverlayClick());
    this.shareBtn.addEventListener('click', () => this.handlers.onShare());
  }

  handleOverlayClick(): void {
    const phase = this.lastPhase;
    if (phase === 'menu') this.handlers.onStart();
    else if (phase === 'wave-clear') this.handlers.onNextWave();
    else if (phase === 'game-over') this.handlers.onRestart();
  }

  private lastPhase: string = 'menu';
  private paused = false;

  get inputElement(): HTMLInputElement { return this.input; }
  private highScores: { id: string; score: number; waveIndex: number; bestCombo: number; date: string }[] = [];

  setHighScores(list: { id: string; score: number; waveIndex: number; bestCombo: number; date: string }[]): void {
    this.highScores = list;
    this.renderHighScores();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.pauseOverlay.style.display = paused ? 'flex' : 'none';
    this.input.disabled = paused || this.lastPhase !== 'playing';
    this.submitBtn.disabled = paused || this.lastPhase !== 'playing';
  }

  setScoringSource(source: 'llm' | 'local'): void {
    if (this.hudScorer) this.hudScorer.textContent = source;
  }

  private renderHighScores(): void {
    this.highScoresList.innerHTML = '';
    if (this.highScores.length === 0) {
      const li = document.createElement('li');
      li.textContent = 'No runs yet.';
      this.highScoresList.appendChild(li);
      return;
    }
    this.highScores.forEach((e, i) => {
      const li = document.createElement('li');
      li.textContent = `#${i + 1} ${e.score} pts · wave ${e.waveIndex + 1} · combo x${e.bestCombo} · ${e.date.slice(0, 10)}`;
      this.highScoresList.appendChild(li);
    });
  }

  update(state: GameState): void {
    this.lastPhase = state.phase;
    this.hudScore.textContent = String(state.score);
    this.hudWave.textContent = state.phase === 'menu' ? '-' : `${state.waveIndex + 1} (${state.difficulty})`;
    this.hudTurn.textContent = String(state.turn);
    this.hudCombo.textContent = `x${state.combo}`;

    const hpFrac = state.avatar.hp / state.avatar.maxHp;
    this.hpBar.style.width = `${Math.max(0, hpFrac * 100)}%`;
    this.hpText.textContent = `${state.avatar.hp}/${state.avatar.maxHp}`;
    this.hpText.classList.toggle('hp-low', hpFrac <= 0.3);
    this.energyBar.style.width = `${state.avatar.energy}%`;
    this.energyText.textContent = `${state.avatar.energy}`;

    // context panel
    const living = state.enemies.filter((e) => e.hp > 0);
    this.contextList.innerHTML = '';
    if (living.length === 0) {
      const li = document.createElement('li');
      li.textContent = state.phase === 'menu' ? 'Press START to begin.' : 'No enemies.';
      this.contextList.appendChild(li);
    } else {
      for (const e of living) {
        const li = document.createElement('li');
        const name = document.createElement('span');
        name.className = 'enemy-name';
        name.textContent = `${e.name} (${e.hp}/${e.maxHp})`;
        const intent = document.createElement('span');
        intent.className = 'intent';
        intent.textContent = e.intent;
        li.appendChild(name);
        li.appendChild(intent);
        this.contextList.appendChild(li);
      }
    }

    // score breakdown
    if (state.lastScore) {
      this.breakdown.innerHTML = renderBreakdown(state.lastScore);
      this.rationale.textContent = state.lastScore.rationale;
    } else {
      this.breakdown.innerHTML = '<span style="color:#1a5c2a">No prompts yet.</span>';
      this.rationale.textContent = '';
    }

    this.logLine.textContent = state.lastEnemyAction ?? '';

    // canvas
    drawScene(this.canvas, state);

    // overlay + input state
    const playing = state.phase === 'playing' && !this.paused;
    this.input.disabled = !playing;
    this.submitBtn.disabled = !playing;
    if (playing) this.input.focus();

    this.shareBtn.style.display = state.phase === 'game-over' ? 'inline-block' : 'none';
    if (state.phase === 'game-over') this.shareBtn.textContent = 'COPY RUN SUMMARY';

    this.renderHighScores();

    if (state.phase === 'menu') {
      this.overlay.style.display = 'flex';
      this.overlayTitle.textContent = 'PROMPTARCADE';
      this.overlayBody.textContent = 'Survive by writing prompts. The quality of each prompt decides whether you attack, dodge, or take damage.';
      this.overlayBtn.textContent = 'START';
    } else if (state.phase === 'wave-clear') {
      this.overlay.style.display = 'flex';
      this.overlayTitle.textContent = 'WAVE CLEAR';
      this.overlayBody.textContent = `Wave ${state.waveIndex + 1} cleared. Avatar heals 15 HP.`;
      this.overlayBtn.textContent = 'NEXT WAVE';
    } else if (state.phase === 'game-over') {
      this.overlay.style.display = 'flex';
      this.overlayTitle.textContent = 'GAME OVER';
      this.overlayBody.textContent = `Final score: ${state.score} · Best combo: x${state.bestCombo} · Waves cleared: ${state.waveIndex}`;
      this.overlayBtn.textContent = 'RESTART';
    } else {
      this.overlay.style.display = 'none';
    }
  }
}

function renderBreakdown(score: PromptScore): string {
  const row = (label: string, v: number, cls: string) =>
    `<div class="bar-row"><span>${label}</span><div class="bar-track"><div class="bar-fill ${cls}" style="width:${v}%"></div></div><span>${v}</span></div>`;
  return (
    row('Specificity', score.specificity, '') +
    row('Context', score.context, 'cyan') +
    row('Actionability', score.actionability, 'amber') +
    `<div class="bar-row"><span><strong>TOTAL</strong></span><div class="bar-track"><div class="bar-fill" style="width:${score.total}%"></div></div><strong>${score.total}</strong></div>`
  );
}
