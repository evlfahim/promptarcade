import { describe, it, expect } from 'vitest';
import { createInitialState, transition, MAX_AVATAR_HP } from './game';
import type { Wave, PromptScore } from './types';

const wave: Wave = {
  index: 0,
  difficulty: 'easy',
  enemies: [
    { kind: 'drone', name: 'Drone', hp: 30, maxHp: 30, intent: 'attacks next turn', intentKind: 'attack' },
  ],
};

const score = (total: number): PromptScore => ({
  specificity: total, context: total, actionability: total, total, rationale: 'test',
});

describe('initial state', () => {
  it('starts in menu phase', () => {
    const s = createInitialState();
    expect(s.phase).toBe('menu');
    expect(s.avatar.hp).toBe(MAX_AVATAR_HP);
    expect(s.history).toEqual([]);
  });
});

describe('START', () => {
  it('transitions menu -> playing with wave', () => {
    const s = transition(createInitialState(), { type: 'START', wave });
    expect(s.phase).toBe('playing');
    expect(s.enemies).toHaveLength(1);
    expect(s.waveIndex).toBe(0);
  });

  it('ignores START when not in menu', () => {
    const playing = transition(createInitialState(), { type: 'START', wave });
    const again = transition(playing, { type: 'START', wave });
    expect(again).toBe(playing);
  });
});

describe('SUBMIT_PROMPT', () => {
  it('strong prompt damages enemy and increments combo', () => {
    const playing = transition(createInitialState(), { type: 'START', wave });
    const next = transition(playing, { type: 'SUBMIT_PROMPT', text: 'attack drone', score: score(80) });
    // enemy may die outright (enemies array emptied); otherwise it must be damaged
    if (next.enemies.length > 0) expect(next.enemies[0].hp).toBeLessThan(30);
    else expect(next.phase).toBe('wave-clear');
    expect(next.combo).toBe(1);
    expect(next.lastPrompt).toBe('attack drone');
    expect(next.history).toHaveLength(1);
  });

  it('weak prompt damages avatar', () => {
    const playing = transition(createInitialState(), { type: 'START', wave });
    const next = transition(playing, { type: 'SUBMIT_PROMPT', text: 'go', score: score(20) });
    expect(next.avatar.hp).toBeLessThan(MAX_AVATAR_HP);
    expect(next.combo).toBe(0);
  });

  it('clears wave when enemy dies', () => {
    const playing = transition(createInitialState(), { type: 'START', wave });
    const next = transition(playing, { type: 'SUBMIT_PROMPT', text: 'attack', score: score(95) });
    // dmg = 8 + 95/4 ≈ 31 >= 30 hp
    expect(next.phase).toBe('wave-clear');
  });

  it('game-over when avatar hp hits 0', () => {
    let s = transition(createInitialState(), { type: 'START', wave });
    s = { ...s, avatar: { ...s.avatar, hp: 5 } };
    const next = transition(s, { type: 'SUBMIT_PROMPT', text: 'x', score: score(10) });
    expect(next.phase).toBe('game-over');
  });

  it('ignores prompts when not playing', () => {
    const menu = createInitialState();
    const next = transition(menu, { type: 'SUBMIT_PROMPT', text: 'x', score: score(50) });
    expect(next).toBe(menu);
  });
});

describe('NEXT_WAVE', () => {
  it('heals avatar and starts next wave', () => {
    let s = transition(createInitialState(), { type: 'START', wave });
    s = transition(s, { type: 'SUBMIT_PROMPT', text: 'attack', score: score(95) });
    expect(s.phase).toBe('wave-clear');
    const wave2: Wave = { index: 1, difficulty: 'hard', enemies: [{ kind: 'brute', name: 'Brute', hp: 40, maxHp: 40, intent: 'charges', intentKind: 'charge' }] };
    s = { ...s, avatar: { ...s.avatar, hp: 50 } };
    const next = transition(s, { type: 'NEXT_WAVE', wave: wave2 });
    expect(next.phase).toBe('playing');
    expect(next.waveIndex).toBe(1);
    expect(next.avatar.hp).toBeGreaterThan(s.avatar.hp);
  });
});

describe('RESTART / RESET', () => {
  it('RESTART from game-over starts a fresh run', () => {
    let s = transition(createInitialState(), { type: 'START', wave });
    s = { ...s, avatar: { ...s.avatar, hp: 1 } };
    s = transition(s, { type: 'SUBMIT_PROMPT', text: 'x', score: score(10) });
    expect(s.phase).toBe('game-over');
    const next = transition(s, { type: 'RESTART', wave });
    expect(next.phase).toBe('playing');
    expect(next.score).toBe(0);
    expect(next.history).toEqual([]);
  });

  it('RESET returns to menu', () => {
    const s = transition(createInitialState(), { type: 'START', wave });
    expect(transition(s, { type: 'RESET' }).phase).toBe('menu');
  });
});

describe('intent rotation', () => {
  it('rotates living enemy intents each turn', () => {
    const playing = transition(createInitialState(), { type: 'START', wave });
    const before = playing.enemies[0].intentKind;
    const next = transition(playing, { type: 'SUBMIT_PROMPT', text: 'attack drone', score: score(80) });
    if (next.enemies.length > 0) {
      expect(next.enemies[0].intentKind).not.toBe(before);
      expect(next.enemies[0].intent).toBeTruthy();
    }
  });

  it('does not rotate intents of dead enemies', () => {
    const playing = transition(createInitialState(), { type: 'START', wave });
    const next = transition(playing, { type: 'SUBMIT_PROMPT', text: 'attack', score: score(95) });
    // enemy died; enemies array may be empty or contain dead enemy with original intent
    for (const e of next.enemies) {
      if (e.hp <= 0) expect(e.intentKind).toBe('attack');
    }
  });
});

describe('energy consumption', () => {
  it('strong attack spends energy', () => {
    const playing = transition(createInitialState(), { type: 'START', wave });
    const before = playing.avatar.energy;
    const next = transition(playing, { type: 'SUBMIT_PROMPT', text: 'attack drone', score: score(80) });
    // attack costs 15, regen +4, debuff drain 0 (attack intent) => net -11
    expect(next.avatar.energy).toBeLessThan(before);
  });

  it('debuff intent drains energy', () => {
    const w: Wave = { index: 0, difficulty: 'easy', enemies: [{ kind: 'wisp', name: 'Wisp', hp: 30, maxHp: 30, intent: 'draining your energy', intentKind: 'debuff' }] };
    const playing = transition(createInitialState(), { type: 'START', wave: w });
    const before = playing.avatar.energy;
    const next = transition(playing, { type: 'SUBMIT_PROMPT', text: 'x', score: score(20) });
    expect(next.avatar.energy).toBeLessThan(before);
  });

  it('dodge path fails when energy is too low', () => {
    const playing = transition(createInitialState(), { type: 'START', wave });
    const low = { ...playing, avatar: { ...playing.avatar, energy: 2 } };
    const next = transition(low, { type: 'SUBMIT_PROMPT', text: 'x', score: score(50) });
    expect(next.avatar.hp).toBeLessThan(low.avatar.hp);
  });
});
