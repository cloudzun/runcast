# RunCast — Universal Coding Agent Instructions (AGENTS.md)

> This repository is a **cross-model, cross-coding-agent collaborative workspace**. All product specs, technical contracts, task assignments, decisions, and session handoffs live in files inside this repo as the Single Source of Truth.

## Mandatory Session Startup Checklist

Before editing any code, read these files in order:
1. `.collab/PROJECT_STATE.md` — Current milestone, completed work, active blockers, latest test/build status.
2. `.collab/TASK_BOARD.md` — Task dependency DAG, claimable tasks, and **exclusive file ownership boundaries**.
3. `.collab/HANDOFF_LOG.md` — Read the last 2–3 entries for recent context, gotchas, and next-step notes.
4. `docs/SPEC.md` — **Strict technical contract** (TypeScript interfaces, Open-Meteo API schema, running-score formulas, error handling, testing standards).
5. As relevant to your task: `docs/PRD.md` (product requirements & acceptance criteria) and `docs/DESIGN.md` (UI/UX visual system).
6. `.collab/PROTOCOL.md` — Full multi-agent workflow rules (claiming, locking, contract changes, verification gates).

## Non-Negotiable Collaboration Rules

1. **Claim before coding**: Update `.collab/TASK_BOARD.md` to mark your task `IN_PROGRESS` with your `Agent / Model` identifier and date/time before editing source files.
2. **Respect file ownership**: Only modify files listed under your claimed task's file ownership scope (plus `.collab/` status files). Never silently edit files owned by another `IN_PROGRESS` task or break shared contracts in `src/types/`.
3. **Document contract changes**: If a shared type or API contract in `docs/SPEC.md` must change, log an ADR in `.collab/DECISIONS.md` and update `docs/SPEC.md` first.
4. **Verify before marking DONE**: Run `npm run typecheck`, `npm run test`, and `npm run build` (once `T-001` scaffolding is complete) and record actual outcomes in your handoff entry.
5. **Always leave a handoff**: Before finishing (whether `DONE`, `PARTIAL`, or `BLOCKED`), you MUST update:
   - `.collab/TASK_BOARD.md`
   - `.collab/PROJECT_STATE.md`
   - `.collab/HANDOFF_LOG.md` (append-only)

## Tech Stack Snapshot

- **Frontend**: React 18 + TypeScript (strict) + Vite + Tailwind CSS + Lucide React
- **Testing**: Vitest + React Testing Library + jsdom
- **APIs**: Open-Meteo Forecast, Air Quality, and Geocoding APIs (public, free, no API key, CORS-enabled)
- **UI Language**: Simplified Chinese (`zh-CN`)
