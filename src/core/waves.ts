import type { Difficulty, Enemy, EnemyKind, Wave } from './types';

/** Deterministic wave generator + enemy intent system. No DOM, no randomness. */

const ENEMY_NAMES: Record<EnemyKind, string[]> = {
  drone: ['Sentry Drone', 'Scout Drone', 'Wisp Drone'],
  sentinel: ['Iron Sentinel', 'Gate Sentinel', 'Vanguard Sentinel'],
  wisp: ['Ember Wisp', 'Frost Wisp', 'Gloom Wisp'],
  brute: ['Stone Brute', 'Rift Brute', 'Titan Brute'],
};

const KIND_BY_DIFFICULTY: Record<Difficulty, EnemyKind[]> = {
  idle: ['drone'],
  easy: ['drone', 'wisp'],
  hard: ['sentinel', 'wisp', 'drone'],
  nightmare: ['brute', 'sentinel', 'wisp'],
};

const INTENT_KINDS: Enemy['intentKind'][] = ['attack', 'charge', 'heal', 'debuff'];

const INTENT_TEXT: Record<Enemy['intentKind'], string> = {
  attack: 'attacks next turn',
  charge: 'is charging a heavy attack',
  heal: 'is recovering its health',
  debuff: 'is draining your energy',
};

/** Deterministic hash (FNV-1a-ish) of a string. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function difficultyForWave(index: number): Difficulty {
  if (index <= 0) return 'idle';
  if (index <= 2) return 'easy';
  if (index <= 5) return 'hard';
  return 'nightmare';
}

function enemyCountFor(difficulty: Difficulty, index: number): number {
  switch (difficulty) {
    case 'idle': return 1;
    case 'easy': return 1 + (index % 2); // 1-2
    case 'hard': return 2 + (index % 2); // 2-3
    case 'nightmare': return 3 + (index % 2); // 3-4
  }
}

function hpFor(kind: EnemyKind, difficulty: Difficulty, index: number): number {
  const base: Record<EnemyKind, number> = { drone: 26, wisp: 20, sentinel: 40, brute: 55 };
  const mult: Record<Difficulty, number> = { idle: 0.7, easy: 1, hard: 1.35, nightmare: 1.8 };
  return Math.round(base[kind] * mult[difficulty] + index * 3);
}

function pickIntent(kind: EnemyKind, index: number, slot: number): Enemy['intentKind'] {
  // Deterministic intent rotation, biased by kind.
  const bias: Record<EnemyKind, Enemy['intentKind'][]> = {
    drone: ['attack', 'attack', 'debuff', 'charge'],
    wisp: ['debuff', 'heal', 'attack', 'charge'],
    sentinel: ['attack', 'charge', 'attack', 'heal'],
    brute: ['charge', 'attack', 'attack', 'debuff'],
  };
  const table = bias[kind];
  return table[hash(`${index}:${slot}:${kind}`) % table.length];
}

export function generateWave(index: number): Wave {
  const difficulty = difficultyForWave(index);
  const count = enemyCountFor(difficulty, index);
  const kinds = KIND_BY_DIFFICULTY[difficulty];
  const enemies: Enemy[] = [];
  for (let i = 0; i < count; i++) {
    const kind = kinds[hash(`kind:${index}:${i}`) % kinds.length];
    const names = ENEMY_NAMES[kind];
    const name = names[hash(`name:${index}:${i}`) % names.length];
    const hp = hpFor(kind, difficulty, index);
    const intentKind = pickIntent(kind, index, i);
    enemies.push({
      kind,
      name,
      hp,
      maxHp: hp,
      intent: INTENT_TEXT[intentKind],
      intentKind,
    });
  }
  return { index, difficulty, enemies };
}

/** Rotate intents for a living enemy after a turn (deterministic). */
export function nextIntent(enemy: Enemy, turn: number): Enemy {
  const table = INTENT_KINDS;
  const idx = (hash(`${enemy.name}:${turn}`) + table.indexOf(enemy.intentKind) + 1) % table.length;
  const intentKind = table[idx];
  return { ...enemy, intentKind, intent: INTENT_TEXT[intentKind] };
}
