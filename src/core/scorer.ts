import type { GameState, PromptScore } from './types';

/** Deterministic local prompt scorer. No DOM, no randomness. */

const VERBS = [
  'attack', 'strike', 'hit', 'slash', 'shoot', 'blast', 'dodge', 'evade', 'block',
  'defend', 'heal', 'restore', 'focus', 'use', 'cast', 'flee', 'run', 'charge',
  'shield', 'guard', 'counter', 'parry', 'scan', 'observe', 'wait', 'hold',
];
const CONSTRAINTS = [
  'with', 'using', 'without', 'avoid', 'instead', 'while', 'before', 'after',
  'at', 'for', 'against', 'despite', 'when', 'if', 'unless', 'since',
];
const FILLER = ['the', 'a', 'an', 'and', 'to', 'of', 'in', 'on', 'it', 'is', 'my', 'me'];
const INTENT_WORDS: Record<string, string[]> = {
  attack: ['attack', 'hit', 'strike', 'damage', 'threat', 'incoming'],
  charge: ['charge', 'wind', 'build', 'power', 'gather'],
  heal: ['heal', 'recover', 'restore', 'mend', 'regen'],
  debuff: ['debuff', 'weaken', 'slow', 'curse', 'drain', 'poison'],
};

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

function words(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

export interface ScoringContext {
  enemies: { name: string; kind: string; intent: string; intentKind: string; hp: number; maxHp?: number }[];
  avatar: { hp: number; maxHp: number; energy: number };
  history: { text: string }[];
  difficulty: string;
  turn: number;
}

export function scorePrompt(text: string, ctx: ScoringContext): PromptScore {
  const raw = text.trim();
  const w = words(raw);
  const lower = raw.toLowerCase();

  if (w.length === 0) {
    return { specificity: 0, context: 0, actionability: 0, total: 0, rationale: 'Empty prompt — no action to score.' };
  }

  // --- Specificity ---
  let specificity = 0;
  // Length sweet spot: 4-12 words
  if (w.length >= 4 && w.length <= 12) specificity += 40;
  else if (w.length === 3 || w.length === 13) specificity += 25;
  else if (w.length >= 2) specificity += 10;
  // Unique word ratio
  const unique = new Set(w).size;
  specificity += Math.round((unique / w.length) * 25);
  // Numbers / quantities
  if (/\d/.test(raw)) specificity += 15;
  // Named enemy or kind mentioned
  const enemyHit = ctx.enemies.some((e) => lower.includes(e.name.toLowerCase()) || lower.includes(e.kind.toLowerCase()));
  if (enemyHit) specificity += 20;
  // Constraints present
  if (w.some((x) => CONSTRAINTS.includes(x))) specificity += 10;
  specificity = clamp(specificity);

  // --- Context awareness ---
  let context = 0;
  if (enemyHit) context += 30;
  // Intent-aware: mentions the enemy's intent kind or intent words
  const intentKinds = new Set(ctx.enemies.filter((e) => e.hp > 0).map((e) => e.intentKind));
  const intentHit = [...intentKinds].some((k) => (INTENT_WORDS[k] ?? []).some((iw) => lower.includes(iw)));
  if (intentHit) context += 30;
  // Avatar state awareness: mentions hp/energy/health/stamina/energy
  if (/\b(hp|health|hit ?points|energy|stamina|mana|vitality)\b/.test(lower)) context += 20;
  // History awareness: references past turns
  if (/\b(again|last|previous|earlier|before|repeat|same)\b/.test(lower)) context += 20;
  context = clamp(context);

  // --- Actionability ---
  let actionability = 0;
  const first = w[0];
  if (VERBS.includes(first)) actionability += 45;
  else if (VERBS.some((v) => w.includes(v))) actionability += 25;
  // Short and imperative
  if (w.length <= 10) actionability += 20;
  // Contains an explicit target or object
  if (enemyHit || /\b(it|them|the|enemy|drone|sentinel|wisp|brute)\b/.test(lower)) actionability += 20;
  // Low filler ratio
  const fillerCount = w.filter((x) => FILLER.includes(x)).length;
  const fillerRatio = fillerCount / w.length;
  actionability += Math.round((1 - fillerRatio) * 15);
  actionability = clamp(actionability);

  const total = clamp(specificity * 0.35 + context * 0.35 + actionability * 0.3);

  const rationale = buildRationale(specificity, context, actionability, {
    enemyHit, intentHit, hasNumber: /\d/.test(raw), firstVerb: VERBS.includes(first),
  });

  return { specificity, context, actionability, total, rationale };
}

function buildRationale(
  specificity: number, context: number, actionability: number,
  flags: { enemyHit: boolean; intentHit: boolean; hasNumber: boolean; firstVerb: boolean },
): string {
  const parts: string[] = [];
  if (flags.firstVerb) parts.push('clear opening verb');
  else parts.push('no clear opening verb');
  if (flags.enemyHit) parts.push('names the enemy');
  if (flags.intentHit) parts.push('reads the enemy intent');
  if (flags.hasNumber) parts.push('includes a quantity');
  if (specificity < 40) parts.push('vague wording');
  if (context < 40) parts.push('ignores context');
  if (actionability < 40) parts.push('not immediately actionable');
  if (parts.length === 0) parts.push('solid prompt');
  return parts.join('; ') + '.';
}

/** Convenience wrapper: score a prompt against a full GameState. */
export function scorePromptForState(text: string, state: GameState): PromptScore {
  return scorePrompt(text, {
    enemies: state.enemies,
    avatar: state.avatar,
    history: state.history,
    difficulty: state.difficulty,
    turn: state.turn,
  });
}
