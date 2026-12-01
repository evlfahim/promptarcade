import { describe, it, expect } from 'vitest';
import { scorePrompt, scorePromptForState } from './scorer';
import { createInitialState } from './game';
import type { ScoringContext } from './scorer';

const ctx: ScoringContext = {
  enemies: [{ name: 'Drone', kind: 'drone', intent: 'attacks next turn', intentKind: 'attack', hp: 30 }],
  avatar: { hp: 80, maxHp: 100, energy: 50 },
  history: [],
  difficulty: 'easy',
  turn: 1,
};

describe('scorePrompt', () => {
  it('scores empty prompt as zero', () => {
    const s = scorePrompt('', ctx);
    expect(s.total).toBe(0);
    expect(s.rationale).toMatch(/empty/i);
  });

  it('rewards a strong, specific, intent-aware prompt', () => {
    const strong = scorePrompt('Attack the Drone with a 20-damage burst while it charges, keeping my hp above 50', ctx);
    const weak = scorePrompt('go', ctx);
    expect(strong.total).toBeGreaterThan(weak.total);
    expect(strong.specificity).toBeGreaterThan(weak.specificity);
    expect(strong.context).toBeGreaterThan(weak.context);
  });

  it('rewards opening verbs for actionability', () => {
    const withVerb = scorePrompt('Dodge the Drone attack', ctx);
    const without = scorePrompt('The Drone attack dodge', ctx);
    expect(withVerb.actionability).toBeGreaterThan(without.actionability);
  });

  it('rewards enemy name mentions for context', () => {
    const named = scorePrompt('Attack the Drone', ctx);
    const unnamed = scorePrompt('Attack the thing', ctx);
    expect(named.context).toBeGreaterThan(unnamed.context);
  });

  it('rewards quantities for specificity', () => {
    const withNum = scorePrompt('Attack the Drone for 25 damage', ctx);
    const without = scorePrompt('Attack the Drone', ctx);
    expect(withNum.specificity).toBeGreaterThan(without.specificity);
  });

  it('is deterministic', () => {
    const a = scorePrompt('Dodge the Drone while it charges', ctx);
    const b = scorePrompt('Dodge the Drone while it charges', ctx);
    expect(a).toEqual(b);
  });

  it('clamps scores to 0-100', () => {
    const s = scorePrompt('Attack the Drone with a 25-damage burst while it charges, keeping my hp above 50, avoiding the sentinel, using the shield, before the next turn', ctx);
    expect(s.specificity).toBeLessThanOrEqual(100);
    expect(s.context).toBeLessThanOrEqual(100);
    expect(s.actionability).toBeLessThanOrEqual(100);
    expect(s.total).toBeLessThanOrEqual(100);
  });

  it('scorePromptForState uses game state', () => {
    const state = createInitialState();
    const s = scorePromptForState('Attack the Drone', state);
    expect(s.total).toBeGreaterThanOrEqual(0);
  });
});
