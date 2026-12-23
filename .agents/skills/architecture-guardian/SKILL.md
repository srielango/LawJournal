---
name: architecture-guardian
description: >-
  Reviews proposed or implemented changes in Law Journal against layer boundaries,
  portability constraints, double-blind review security, and initial scope limits.
  Use when designing new modules, reviewing PRs/diffs, or adding dependencies.
---

# Architecture Guardian

Use this checklist before approving or finalizing any structural change in Law Journal.

## Verification Steps

1. **Check Layer Direction (`apps/api`)**:
   - Confirm `src/routes/` only parses/validates requests, extracts auth context, calls `src/services/`, and maps errors to HTTP responses.
   - Confirm `src/services/` has zero imports from `@cloudflare/workers-types`, `hono`, or `src/db/schema.ts` directly; services must depend on interfaces in `src/ports/`.
   - Confirm `src/adapters/` and `src/db/` implement `src/ports/` without leaking infrastructure types upward.
2. **Check Shared Domain Boundaries (`packages/shared`)**:
   - Confirm `packages/shared` contains only pure TypeScript, Zod schemas, roles, status enums, and workflow transitions with zero DOM, React, Hono, or Node-only imports.
3. **Check Security & Workflow Invariants**:
   - Confirm double-blind redaction (stripping author/co-author PII) is enforced in `services/` before any reviewer response is returned.
   - Confirm article edit locks (`In Progress`, `Published`) and state transitions are validated server-side.
4. **Check Portability & Scope**:
   - Reject Cloudflare-only or Node-only APIs in business logic (prefer Web Standard APIs like `crypto.subtle`).
   - Flag any unapproved out-of-scope additions (payment gateways, `.docx`/PDF uploads, DOI, multi-journal, mobile apps) before implementation.
5. **Record Significant Changes**:
   - If a new architectural boundary or dependency is introduced, invoke `documentation-maintenance` to update `ARCHITECTURE.md`.
