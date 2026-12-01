# PromptArcade

> PromptArcade: a browser arcade where you survive by writing prompts — the quality and context of each prompt determines whether your avatar dodges, attacks, or heals, making prompt-crafting the core game mechanic.

Task: PromptArcade: browser arcade where prompt quality and context decide survival, better than generic arcade by making prompts the mechanic #game #web _(idea from Jarvis)_

## Why it is better than what exists
- crisp-game-lib (generic arcade, no prompt mechanic)
- pod-arcade (streaming retro games, not prompt-driven)
- hotspot-arcade (party games, no AI/prompt layer)
- browser-games (classic recreations, no skill mechanic)

## Features
- Prompt-driven combat: type a command each turn; scored on specificity, context, and constraints
- Context meter: avatar state, enemy intent, and history shown as 'context' that feeds prompt scoring
- Difficulty tiers: idle/easy/hard/nightmare waves with escalating enemy intent
- Scoring feedback loop: each prompt gets a quality breakdown (specificity, context, actionability) with a short rationale
- Offline-first: no API key required; deterministic local scoring engine with optional LLM backend
- High-score persistence via localStorage and shareable run summaries
- Retro CRT-styled canvas UI with keyboard-first controls
- Plugin architecture: pure core engine (prompt scoring, game loop, waves) separate from the DOM/canvas shell

## Stack
TypeScript + Vite + vanilla Canvas/DOM (no paid services, no backend required; optional local LLM endpoint via fetch)

## Becoming a plugin
Core logic lives in src/core/ (prompt scoring, wave generator, game state machine) with zero DOM imports; the browser shell in src/ui/ consumes it. Wrap as a plugin by importing the core package and providing a UI adapter (e.g., a Tauri/Electron shell, a Discord bot, or an MCP-style tool) that renders state and forwards prompts.

## Steps
- [x] 1. Scaffold project: npm init, install Vite + TypeScript + Vitest, add npm scripts (dev, build, test)
- [x] 2. Write core types and game state machine in src/core (states: menu, playing, wave-clear, game-over) with unit tests
- [x] 3. Implement deterministic prompt scorer in src/core (specificity, context-awareness, actionability heuristics) with unit tests
- [x] 4. Implement wave generator and enemy intent system in src/core with unit tests
- [x] 5. Build canvas UI shell (src/ui): HUD, prompt input, context panel, score breakdown, CRT styling
- [x] 6. Wire UI to core: prompt submission -> score -> enemy resolution -> state transition, with integration test
- [x] 7. Add localStorage high scores and shareable run summary export
- [x] 8. Add optional LLM backend adapter (fetch to local endpoint) behind a config flag, with fallback to local scorer
- [x] 9. Add keyboard-first controls, pause, and game-over/restart flow
- [x] 10. Run full test suite and production build; verify dev server boots and game is playable
- [x] 11. Write README: how to run (npm install && npm run dev), how to test, how to build, and how to turn the core into a plugin
- [x] 12. Wire nextIntent into the SUBMIT_PROMPT/wave-clear flow so enemy intents rotate each turn and the context panel reflects live state
- [x] 13. Consume avatar energy each turn (e.g., spend it on attacks/dodges or drain it on debuff intents) so the meter means something
- [x] 14. Increase enemy damage or lower HP/attack thresholds so weak prompts threaten the avatar and strong prompts (>=70) actually trigger the attack path
- [x] 15. Surface a clearer error/hint when the Vite lock or port is held (e.g., suggest --bypass-lock or a free port)
