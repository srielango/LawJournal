---
name: documentation-maintenance
description: >-
  Keeps Law Journal repository documentation (PROJECT.md, ARCHITECTURE.md,
  DEVELOPMENT.md, TASKS.md, GEMINI.md) accurate and concise whenever requirements,
  architecture, commands, or milestone status change. Use after any meaningful
  design decision, dependency addition, or milestone completion.
---

# Documentation Maintenance

Update the smallest relevant set of documentation files immediately when project facts change—never wait until the end of a milestone.

## File Ownership Map

| Change Type | File to Update |
| :--- | :--- |
| Scope, roles, workflow rules, open Product Owner questions | `PROJECT.md` |
| Folder layout, dependencies, ports/adapters, DB entities, ADRs | `ARCHITECTURE.md` |
| Setup steps, prerequisites, npm scripts, local ports/env vars | `DEVELOPMENT.md` |
| Completed work, upcoming milestones, known blockers | `TASKS.md` |
| Non-negotiable coding/architecture rules or skill references | `GEMINI.md` (only when rules truly change; keep under 24 KB) |

## Checklist

1. Edit only the file(s) owning the changed fact; avoid duplicating explanations across files.
2. When making a significant technical choice, append a short row to the **Architecture Decision Log** in `ARCHITECTURE.md` with decision and rationale.
3. Update `TASKS.md` checkboxes and `PROJECT.md` current status after completing or starting a milestone.
4. Keep `GEMINI.md` concise so it stays well below Antigravity's 24 KB rule cap.
