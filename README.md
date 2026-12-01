# PromptArcade

A browser arcade where you survive by writing prompts — the quality and context of each prompt decides whether your avatar dodges, attacks, or heals, making prompt-crafting the core mechanic.

## Screenshots

_No screenshots yet — see `docs/screenshots/`._

## Why PromptArcade?

Most arcade games test reflexes; PromptArcade tests prompt-crafting. Every turn you type a command, and a deterministic scorer grades it on **specificity**, **context-awareness**, and **actionability** — the score drives your avatar's outcome.

| Project | Prompt mechanic | Offline-first | Plugin-ready core |
| --- | --- | --- | --- |
| crisp-game-lib | ❌ generic arcade | ✅ | ❌ |
| pod-arcade | ❌ streaming retro games | ❌ | ❌ |
| hotspot-arcade | ❌ party games | ✅ | ❌ |
| browser-games | ❌ classic recreations | ✅ | ❌ |
| **PromptArcade** | ✅ prompt-driven combat | ✅ (local scorer, optional LLM) | ✅ pure `src/core/` |

## Features

- **Prompt-driven combat** — type a command each turn; scored on specificity, context, and constraints.
- **Context meter** — avatar state, enemy intents, and history shown as context that feeds prompt scoring.
- **Difficulty tiers** — `idle → easy → hard → nightmare` waves with escalating enemy intent.
- **Scoring feedback loop** — every prompt gets a breakdown (specificity / context / actionability) plus a short rationale.
- **Offline-first** — deterministic local scorer, no API key required; optional local LLM backend behind a config flag.
- **High scores** — persisted in `localStorage`, with a shareable run summary on game-over.
- **Retro CRT-styled canvas UI** — keyboard-first controls (`Enter` submit, `P`/`Esc` pause, `R` restart).
- **Plugin architecture** — pure core engine (`src/core/`) separate from the DOM/canvas shell (`src/ui/`).

## Install and run

```bash
npm install
npm run dev
```

Then open the printed local URL (default `http://localhost:5173`).

If the dev server refuses to start, the wrapper prints a hint:
- **Another Vite dev process for this project** — stop it, or run `npm run dev -- --bypass-lock`, or pick a free port with `npm run dev -- --port 5174`.
- **Port already in use** — run `npm run dev -- --port <free-port>` (e.g. `--port 5174`) or stop the process holding the port.

## Tests

```bash
npm test          # run the full suite once (vitest)
npm run test:watch
```

## Build

```bash
npm run build     # tsc --noEmit + vite build → dist/
npm run preview   # serve the production build locally
```

## How to play

- Type a command each turn and press Enter (or click Send).
- Your prompt is scored on **specificity**, **context-awareness**, and **actionability**; the total drives your avatar's outcome.
- Watch the context panel: avatar state, enemy intents, and recent history feed the score.
- Waves escalate through `idle → easy → hard → nightmare`. Survive as long as you can.
- Keyboard-first: `P` / `Esc` pause, `Space` pause/resume, `Enter` confirm, `R` restart from game-over.
- High scores persist in `localStorage`; on game-over you can copy a shareable run summary.

## Optional LLM backend

The deterministic local scorer needs no API key. To use a local LLM endpoint instead, set `VITE_LLM_ENDPOINT` (env) or `localStorage['promptarcade.llmEndpoint']` to a URL that accepts `POST { prompt, context }` and returns `{ specificity, context, actionability, total?, rationale? }` (or `{ score: {...} }` / `{ result: {...} }`). Any failure falls back to the local scorer.

## Architecture

- `src/core/` — pure, DOM-free engine: types, game state machine (`game.ts`), deterministic prompt scorer (`scorer.ts`), wave generator + enemy intents (`waves.ts`), run summaries / high scores (`scores.ts`), optional LLM adapter (`llm.ts`).
- `src/ui/` — browser shell: canvas/DOM rendering, controller wiring core events to UI, storage adapter, styles.

## Turning the core into a plugin

The core has zero DOM imports, so it can be embedded anywhere:

```ts
import {
  createInitialState, transition, generateWave,
  scorePromptForState, scorePromptForStateWithFallback,
  buildRunSummary, formatRunSummary,
} from './src/core';

let state = createInitialState();
state = transition(state, { type: 'START', wave: generateWave(0) });

// each turn:
const { score } = await scorePromptForStateWithFallback('dodge left, sentinel charges', state, { endpoint });
state = transition(state, { type: 'SUBMIT_PROMPT', text: 'dodge left, sentinel charges', score });

// on game-over:
const summary = buildRunSummary(state);
console.log(formatRunSummary(summary));
```

To ship as a plugin (Tauri/Electron shell, Discord bot, MCP-style tool, etc.):

1. Import the core (`src/core/index.ts`) — no DOM, no globals, no side effects.
2. Provide a UI adapter that renders `GameState` (phase, avatar, enemies, lastScore, history) and forwards player prompts.
3. Drive the state machine with `transition(state, event)` — `START`, `SUBMIT_PROMPT`, `NEXT_WAVE`, `RESTART`, `RESET` — and generate waves with `generateWave(index)`.
4. Score prompts with `scorePromptForState` (local) or `scorePromptForStateWithFallback` (LLM with local fallback).
5. Persist runs with `buildRunSummary` / `formatRunSummary` / `mergeHighScores`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm test` | Vitest suite |
| `npm run build` | Typecheck + production build |
| `npm run preview` | Preview production build |
