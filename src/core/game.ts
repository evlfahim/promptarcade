import type { GameState, GameEvent, PromptScore, Wave } from './types';
import { nextIntent } from './waves';

export const MAX_AVATAR_HP = 60;
export const MAX_ENERGY = 100;

export function createInitialState(): GameState {
  return {
    phase: 'menu',
    turn: 0,
    waveIndex: 0,
    difficulty: 'idle',
    avatar: { hp: MAX_AVATAR_HP, maxHp: MAX_AVATAR_HP, energy: 50 },
    enemies: [],
    history: [],
    lastScore: null,
    lastPrompt: null,
    lastEnemyAction: null,
    score: 0,
    bestCombo: 0,
    combo: 0,
  };
}

function startWave(state: GameState, wave: Wave): GameState {
  return {
    ...state,
    phase: 'playing',
    waveIndex: wave.index,
    difficulty: wave.difficulty,
    enemies: wave.enemies.map((e) => ({ ...e })),
    lastEnemyAction: null,
  };
}

/** Deterministic combat resolution from a prompt score. */
export function resolveTurn(state: GameState, score: PromptScore): GameState {
  const turn = state.turn + 1;
  const record = { text: state.lastPrompt ?? '', score, turn };
  let avatar = { ...state.avatar };
  let enemies = state.enemies.map((e) => ({ ...e }));
  let combo = state.combo;
  let scoreGain = 0;
  let enemyAction = '';

  // Debuff intents drain energy each turn.
  const debuffCount = enemies.filter((e) => e.hp > 0 && e.intentKind === 'debuff').length;
  if (debuffCount > 0) {
    const drain = debuffCount * 12;
    avatar.energy = Math.max(0, avatar.energy - drain);
  }

  if (score.total >= 60) {
    // Strong prompt: attack the first living enemy. Costs energy.
    const target = enemies.find((e) => e.hp > 0);
    if (target) {
      const cost = 15;
      const affordable = avatar.energy >= cost;
      if (affordable) avatar.energy -= cost;
      else avatar.energy = 0;
      const full = 10 + score.total / 3;
      const dmg = Math.round(affordable ? full : full / 2);
      target.hp = Math.max(0, target.hp - dmg);
      enemyAction = affordable
        ? `You hit ${target.name} for ${dmg}.`
        : `Low energy — you stagger-hit ${target.name} for ${dmg}.`;
      scoreGain = 50 + Math.round(score.total);
      if (affordable) combo += 1;
    }
  } else if (score.total >= 40) {
    // Decent prompt: dodge. Costs energy; fails if too low.
    const cost = 5;
    if (avatar.energy >= cost) {
      avatar.energy -= cost;
      enemyAction = 'You dodge the enemy attack.';
      scoreGain = 20 + Math.round(score.total / 2);
      combo = 0;
    } else {
      avatar.energy = 0;
      const attacker = enemies.find((e) => e.hp > 0);
      const dmg = attacker ? (attacker.intentKind === 'attack' ? 16 : 10) : 10;
      avatar.hp = Math.max(0, avatar.hp - dmg);
      enemyAction = `Exhausted — you fail to dodge and take ${dmg}.`;
      scoreGain = Math.round(score.total / 4);
      combo = 0;
    }
  } else {
    // Weak prompt: take damage from the first living enemy.
    const attacker = enemies.find((e) => e.hp > 0);
    if (attacker) {
      const dmg = attacker.intentKind === 'attack' ? 18 : 12;
      avatar.hp = Math.max(0, avatar.hp - dmg);
      enemyAction = `${attacker.name} hits you for ${dmg}.`;
    }
    scoreGain = Math.round(score.total / 4);
    combo = 0;
  }

  // Enemy retaliation: living enemies with attack intent deal chip damage on weak turns only.
  // (Already handled above; here we just record the state.)

  // Rotate intents for living enemies so the context panel reflects live state.
  enemies = enemies.map((e) => (e.hp > 0 ? nextIntent(e, turn) : e));

  // Small energy regen each turn so the meter is sustainable.
  avatar.energy = Math.min(MAX_ENERGY, avatar.energy + 4);

  const living = enemies.filter((e) => e.hp > 0);
  const bestCombo = Math.max(state.bestCombo, combo);

  let phase = state.phase;
  if (avatar.hp <= 0) {
    phase = 'game-over';
  } else if (living.length === 0) {
    phase = 'wave-clear';
    scoreGain += 100 + state.waveIndex * 25;
  }

  return {
    ...state,
    phase,
    turn,
    avatar,
    enemies: living.length === 0 ? [] : enemies,
    history: [...state.history, record],
    lastScore: score,
    lastEnemyAction: enemyAction,
    score: state.score + scoreGain,
    combo,
    bestCombo,
  };
}

export function transition(state: GameState, event: GameEvent): GameState {
  switch (event.type) {
    case 'START': {
      if (state.phase !== 'menu') return state;
      const fresh = createInitialState();
      return startWave({ ...fresh, score: 0 }, event.wave);
    }
    case 'SUBMIT_PROMPT': {
      if (state.phase !== 'playing') return state;
      const next = { ...state, lastPrompt: event.text };
      return resolveTurn(next, event.score);
    }
    case 'NEXT_WAVE': {
      if (state.phase !== 'wave-clear') return state;
      const wave = event.wave;
      const healed = { ...state.avatar, hp: Math.min(state.avatar.maxHp, state.avatar.hp + 15), energy: Math.min(MAX_ENERGY, state.avatar.energy + 25) };
      return startWave({ ...state, avatar: healed, combo: 0 }, wave);
    }
    case 'RESTART': {
      if (state.phase !== 'game-over') return state;
      const wave = event.wave;
      const fresh = createInitialState();
      return startWave(fresh, wave);
    }
    case 'RESET': {
      return createInitialState();
    }
    default:
      return state;
  }
}
