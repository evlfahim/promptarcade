import { describe, it, expect } from 'vitest';
import { generateWave, difficultyForWave, nextIntent } from './waves';
import type { Enemy } from './types';

describe('difficultyForWave', () => {
  it('maps wave indices to difficulty tiers', () => {
    expect(difficultyForWave(0)).toBe('idle');
    expect(difficultyForWave(1)).toBe('easy');
    expect(difficultyForWave(2)).toBe('easy');
    expect(difficultyForWave(3)).toBe('hard');
    expect(difficultyForWave(5)).toBe('hard');
    expect(difficultyForWave(6)).toBe('nightmare');
    expect(difficultyForWave(20)).toBe('nightmare');
  });
});

describe('generateWave', () => {
  it('is deterministic', () => {
    expect(generateWave(3)).toEqual(generateWave(3));
  });

  it('produces enemies with valid hp and intents', () => {
    for (let i = 0; i < 10; i++) {
      const w = generateWave(i);
      expect(w.index).toBe(i);
      expect(w.difficulty).toBe(difficultyForWave(i));
      expect(w.enemies.length).toBeGreaterThan(0);
      for (const e of w.enemies) {
        expect(e.hp).toBeGreaterThan(0);
        expect(e.maxHp).toBe(e.hp);
        expect(e.intent.length).toBeGreaterThan(0);
        expect(['attack', 'charge', 'heal', 'debuff']).toContain(e.intentKind);
      }
    }
  });

  it('scales enemy count with difficulty', () => {
    expect(generateWave(0).enemies.length).toBe(1);
    expect(generateWave(6).enemies.length).toBeGreaterThanOrEqual(3);
  });

  it('scales hp with wave index', () => {
    const w0 = generateWave(0);
    const w8 = generateWave(8);
    const avg = (w: typeof w0) => w.enemies.reduce((s, e) => s + e.hp, 0) / w.enemies.length;
    expect(avg(w8)).toBeGreaterThan(avg(w0));
  });
});

describe('nextIntent', () => {
  it('rotates intent deterministically and changes kind', () => {
    const enemy: Enemy = { kind: 'drone', name: 'Sentry Drone', hp: 20, maxHp: 20, intent: 'attacks next turn', intentKind: 'attack' };
    const a = nextIntent(enemy, 1);
    const b = nextIntent(enemy, 1);
    expect(a).toEqual(b);
    expect(a.intentKind).not.toBe('attack');
    expect(a.intent).toBeTruthy();
  });
});
