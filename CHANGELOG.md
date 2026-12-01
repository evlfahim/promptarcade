# Changelog

All notable changes to PromptArcade are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-12-01

First public release.

### Added
- Prompt-driven combat: type a command each turn; scored on specificity, context-awareness, and actionability.
- Context meter: avatar state, enemy intents, and history shown as context that feeds prompt scoring.
- Difficulty tiers: `idle → easy → hard → nightmare` waves with escalating enemy intent.
- Scoring feedback loop: per-prompt breakdown with a short rationale.
- Offline-first deterministic local scorer; optional local LLM backend behind a config flag with local fallback.
- High-score persistence via `localStorage` and shareable run summary export.
- Retro CRT-styled canvas UI with keyboard-first controls (`Enter`, `P`/`Esc`, `Space`, `R`).
- Plugin architecture: pure `src/core/` engine (types, state machine, scorer, waves, scores, LLM adapter) separate from the DOM/canvas shell in `src/ui/`.
- Energy meter: strong attacks cost energy, dodges cost energy, debuff intents drain energy, with regen and wave-clear bonus.
- Enemy intent rotation each turn so the context panel reflects live state.
- Dev-server wrapper with actionable hints for lock/port conflicts.
