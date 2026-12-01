/** Core types for PromptArcade. Pure data, no DOM. */

export type Phase = 'menu' | 'playing' | 'wave-clear' | 'game-over';

export type Difficulty = 'idle' | 'easy' | 'hard' | 'nightmare';

export type EnemyKind = 'drone' | 'sentinel' | 'wisp' | 'brute';

export interface Enemy {
  kind: EnemyKind;
  name: string;
  hp: number;
  maxHp: number;
  intent: string; // e.g. "attacks next turn"
  intentKind: 'attack' | 'charge' | 'heal' | 'debuff';
}

export interface Wave {
  index: number;
  difficulty: Difficulty;
  enemies: Enemy[];
}

export interface PromptScore {
  specificity: number; // 0-100
  context: number; // 0-100
  actionability: number; // 0-100
  total: number; // 0-100
  rationale: string;
}

export interface PromptRecord {
  text: string;
  score: PromptScore;
  turn: number;
}

export interface AvatarState {
  hp: number;
  maxHp: number;
  energy: number; // 0-100
}

export interface GameState {
  phase: Phase;
  turn: number;
  waveIndex: number;
  difficulty: Difficulty;
  avatar: AvatarState;
  enemies: Enemy[];
  history: PromptRecord[];
  lastScore: PromptScore | null;
  lastPrompt: string | null;
  lastEnemyAction: string | null;
  score: number; // cumulative run score
  bestCombo: number;
  combo: number;
}

export type GameEvent =
  | { type: 'START'; wave: Wave }
  | { type: 'SUBMIT_PROMPT'; text: string; score: PromptScore }
  | { type: 'NEXT_WAVE'; wave: Wave }
  | { type: 'RESTART'; wave: Wave }
  | { type: 'RESET' };
