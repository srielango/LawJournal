---
name: testing-qa
description: >-
  Creates and executes unit, API integration, and workflow security tests for
  Law Journal using Vitest. Use when adding features, fixing bugs, or verifying
  editorial state transitions, RBAC, and double-blind redaction.
---

# Testing & Quality Assurance

Use this workflow to build reliable, fast local test coverage without requiring cloud services.

## Test Layers

1. **Shared Domain Tests (`packages/shared`)**:
   - Test workflow state transitions (`Draft -> Submitted -> In Progress -> Revision Requested / Approved / Rejected -> Published`).
   - Test illegal transitions (e.g., `Published -> Draft`, author editing during `In Progress`) and Zod schema edge cases.
2. **API & Security Tests (`apps/api`)**:
   - Test Hono routes using `app.request(...)` with in-memory or local SQLite/D1 test doubles.
   - Always include negative authorization tests for sensitive boundaries:
     - Reviewer cannot fetch unassigned articles.
     - Reviewer response never contains author/co-author names, college, email, or mobile (double-blind guarantee).
     - Author cannot edit `In Progress` or `Published` articles.
     - Non-moderators cannot publish, reject, or assign reviewers.
3. **Frontend Component Tests (`apps/web`)**:
   - Verify critical form validation and build output when UI components change.

## Execution & Verification Gate

Run all checks from the repository root before marking work complete:

```powershell
npm run typecheck
npm test
npm run build
```

Report exact commands run and observed pass/fail counts; never mark tests as passing if skipped or failing.
