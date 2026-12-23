---
name: implementation-standards
description: >-
  Applies Law Journal TypeScript, React, Tailwind, Tiptap, and Hono coding
  patterns, validation conventions, and error-handling standards. Use when
  writing or refactoring feature code across packages/shared, apps/api, or apps/web.
---

# Implementation Standards

Follow these project-specific conventions when writing code in Law Journal.

## Workflow

1. **Define Contracts First in `packages/shared`**:
   - Add or update Zod schemas, inferred TypeScript types, and workflow/role constants in `packages/shared/src/` before writing route handlers or UI forms.
2. **Backend Route & Service Pattern (`apps/api`)**:
   - Validate request bodies/params with `@hono/zod-validator` or shared Zod schemas.
   - Throw typed domain errors (e.g., `NotFoundError`, `ForbiddenError`, `ConflictError`, `ValidationError`) from `services/` and let the central Hono `onError` handler serialize `{ error: { code, message, details? } }`.
   - Keep handlers and services small with early returns; extract shared authorization/redaction helpers instead of repeating role checks.
3. **Frontend Pattern (`apps/web`)**:
   - Consume shared types and validation rules from `@lawjournal/shared`.
   - Keep API calls in a typed `src/lib/api.ts` client; do not scatter raw `fetch` URLs or untyped `any` payloads inside components.
   - Render Tiptap content cleanly using read-only Tiptap or deterministic JSON-to-JSX rendering; never use `dangerouslySetInnerHTML` on unverified HTML.
4. **Verify Before Finishing**:
   - Run `npm run typecheck` and `npm test` from the repository root.
