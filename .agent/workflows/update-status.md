---
description: Sync recent Git changes and project progress into STATUS.md, CHANGELOG.md, TODO.md, and DECISIONS.md.
---

# Update Project Status

1. Inspect recent repository activity:
   - Run `git status -s` and `git log -n 5 --oneline` to see modified files and recent commits.
2. Check progress against `plan.md`:
   - Identify which phase and tasks were completed or changed.
3. Update `TODO.md`:
   - Mark completed tasks as `[x]`.
   - Add any out-of-scope ideas or follow-ups to the Out of Scope / Later section.
4. Update `CHANGELOG.md`:
   - Add a brief entry under today's date summarizing completed work and created/updated files.
5. Update `STATUS.md`:
   - Update the current phase, what was just finished, any blockers/open questions, and the immediate next steps.
6. Update `DECISIONS.md`:
   - Record any new architectural, library, or configuration decisions made during the work.

