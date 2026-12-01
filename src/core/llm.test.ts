import { describe, it, expect, vi } from 'vitest';
import { scoreWithLlm, scorePromptWithFallback, scorePromptForStateWithFallback } from './llm';
import { scorePrompt } from './scorer';
import type { ScoringContext } from './scorer';

const ctx: ScoringContext = {
  enemies: [{ name: 'Sentry Drone', kind: 'drone' as const, intent: 'attacks next turn', intentKind: 'attack' as const, hp: 20, maxHp: 20 }],
  avatar: { hp: 80, maxHp: 100, energy: 50 },
  history: [],
  difficulty: 'easy',
  turn: 1,
};

function mockFetch(impl: () => Promise<Partial<Response>>): typeof fetch {
  return vi.fn(impl) as unknown as typeof fetch;
}

describe('scoreWithLlm', () => {
  it('returns normalized score on success', async () => {
    const f = mockFetch(async () => ({ ok: true, json: async () => ({ specificity: 80, context: 70, actionability: 90, rationale: 'solid' }) }));
    const s = await scoreWithLlm('Attack the Sentry Drone', ctx, { endpoint: 'http://x', fetchImpl: f });
    expect(s).not.toBeNull();
    expect(s!.specificity).toBe(80);
    expect(s!.total).toBeGreaterThan(0);
    expect(s!.rationale).toBe('solid');
  });

  it('unwraps { score: {...} } envelopes', async () => {
    const f = mockFetch(async () => ({ ok: true, json: async () => ({ score: { specificity: 50, context: 50, actionability: 50 } }) }));
    const s = await scoreWithLlm('x', ctx, { endpoint: 'http://x', fetchImpl: f });
    expect(s!.specificity).toBe(50);
  });

  it('returns null on HTTP error', async () => {
    const f = mockFetch(async () => ({ ok: false, json: async () => ({}) }));
    expect(await scoreWithLlm('x', ctx, { endpoint: 'http://x', fetchImpl: f })).toBeNull();
  });

  it('returns null on network failure', async () => {
    const f = mockFetch(async () => { throw new Error('down'); });
    expect(await scoreWithLlm('x', ctx, { endpoint: 'http://x', fetchImpl: f })).toBeNull();
  });

  it('returns null on malformed payload', async () => {
    const f = mockFetch(async () => ({ ok: true, json: async () => ({ nope: 1 }) }));
    expect(await scoreWithLlm('x', ctx, { endpoint: 'http://x', fetchImpl: f })).toBeNull();
  });
});

describe('scorePromptWithFallback', () => {
  it('uses LLM when available', async () => {
    const f = mockFetch(async () => ({ ok: true, json: async () => ({ specificity: 90, context: 90, actionability: 90 }) }));
    const r = await scorePromptWithFallback('Attack', ctx, { endpoint: 'http://x', fetchImpl: f });
    expect(r.source).toBe('llm');
    expect(r.score.total).toBeGreaterThan(0);
  });

  it('falls back to local scorer on failure', async () => {
    const f = mockFetch(async () => { throw new Error('down'); });
    const r = await scorePromptWithFallback('Attack the Sentry Drone', ctx, { endpoint: 'http://x', fetchImpl: f });
    expect(r.source).toBe('local');
    expect(r.score).toEqual(scorePrompt('Attack the Sentry Drone', ctx));
  });

  it('falls back when no endpoint configured', async () => {
    const r = await scorePromptWithFallback('Attack the Sentry Drone', ctx);
    expect(r.source).toBe('local');
  });
});

describe('scorePromptForStateWithFallback', () => {
  it('falls back to local scorer for state', async () => {
    const state = {
      phase: 'playing' as const, turn: 1, waveIndex: 0, difficulty: 'easy' as const,
      avatar: { hp: 80, maxHp: 100, energy: 50 },
      enemies: ctx.enemies.map((e) => ({ ...e, kind: e.kind as 'drone', intentKind: e.intentKind as 'attack', maxHp: e.maxHp ?? 20 })), history: [], lastScore: null, lastPrompt: null, lastEnemyAction: null,
      score: 0, bestCombo: 0, combo: 0,
    };
    const r = await scorePromptForStateWithFallback('Attack the Sentry Drone', state);
    expect(r.source).toBe('local');
  });
});
