/** Resolve the optional LLM endpoint from env or localStorage. */
export function getLlmEndpoint(): string | null {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    if (env?.VITE_LLM_ENDPOINT) return env.VITE_LLM_ENDPOINT;
  } catch { /* ignore */ }
  try {
    if (typeof localStorage !== 'undefined') {
      const v = localStorage.getItem('promptarcade.llmEndpoint');
      if (v) return v;
    }
  } catch { /* ignore */ }
  return null;
}
