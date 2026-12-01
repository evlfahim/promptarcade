import type { GameState, PromptScore } from './types';
import { scorePrompt, scorePromptForState, type ScoringContext } from './scorer';

/** Optional LLM backend adapter. Pure core: no DOM, no globals. */

export interface LlmScorerOptions {
  endpoint: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface LlmScoreResult {
  score: PromptScore;
  source: 'llm' | 'local';
}

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

function normalizeLlmResponse(raw: unknown): PromptScore | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v) : null);
  const specificity = num(r.specificity);
  const context = num(r.context);
  const actionability = num(r.actionability);
  if (specificity === null || context === null || actionability === null) return null;
  const total = num(r.total) ?? clamp(specificity * 0.35 + context * 0.35 + actionability * 0.3);
  const rationale = typeof r.rationale === 'string' && r.rationale.trim() ? r.rationale.trim() : 'LLM-scored prompt.';
  return { specificity, context, actionability, total, rationale };
}

/** Call the local LLM endpoint. Returns null on any failure (network, timeout, bad payload). */
export async function scoreWithLlm(
  text: string,
  ctx: ScoringContext,
  opts: LlmScorerOptions,
): Promise<PromptScore | null> {
  const fetchImpl = opts.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : undefined);
  if (!fetchImpl) return null;
  const timeoutMs = opts.timeoutMs ?? 4000;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetchImpl(opts.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: text, context: ctx }),
      signal: controller?.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    // Accept either a bare score object or { score: {...} } / { result: {...} }
    const candidate = (data && typeof data === 'object' && (data as Record<string, unknown>).score)
      ? (data as Record<string, unknown>).score
      : (data && typeof data === 'object' && (data as Record<string, unknown>).result)
        ? (data as Record<string, unknown>).result
        : data;
    return normalizeLlmResponse(candidate);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Score with the LLM if configured, falling back to the deterministic local scorer. */
export async function scorePromptWithFallback(
  text: string,
  ctx: ScoringContext,
  opts?: LlmScorerOptions,
): Promise<LlmScoreResult> {
  if (opts?.endpoint) {
    const llm = await scoreWithLlm(text, ctx, opts);
    if (llm) return { score: llm, source: 'llm' };
  }
  return { score: scorePrompt(text, ctx), source: 'local' };
}

/** Convenience wrapper against a full GameState. */
export async function scorePromptForStateWithFallback(
  text: string,
  state: GameState,
  opts?: LlmScorerOptions,
): Promise<LlmScoreResult> {
  if (opts?.endpoint) {
    const llm = await scoreWithLlm(text, {
      enemies: state.enemies,
      avatar: state.avatar,
      history: state.history,
      difficulty: state.difficulty,
      turn: state.turn,
    }, opts);
    if (llm) return { score: llm, source: 'llm' };
  }
  return { score: scorePromptForState(text, state), source: 'local' };
}
