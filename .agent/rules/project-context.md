---
trigger: always_on
description: Keep project context, phase progress, and status files in sync with plan.md.
---

# Project Context Rules

1. **Read context first:** Before making changes, read `STATUS.md` and `plan.md` to confirm the current phase, blockers, and ground rules.
2. **Work phase by phase:** Follow `plan.md` strictly one phase at a time. Finish the current phase, run its stop-point checks, and stop for review before starting the next phase.
3. **Stay in scope:** Do not build features outside `plan.md`. If something extra seems useful, add it to `TODO.md` under Out of Scope / Later instead of implementing it.
4. **Secrets & dependencies:** Keep secrets in `.env` (never commit them) and keep `.env.example` updated. Keep packages minimal and note new packages in `DECISIONS.md`.
5. **Keep status files updated:** After completing work or hitting a blocker, update `STATUS.md`, `TODO.md`, and `CHANGELOG.md` (or run the `update-status` workflow).

