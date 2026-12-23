# Law Journal — Project Instructions

This file defines persistent engineering rules, architectural boundaries, and working conventions for **Law Journal**.

## 1. Stack & Workspace Layout

- **Monorepo**: npm workspaces (`apps/web`, `apps/api`, `packages/shared`).
- **Frontend (`apps/web`)**: React, TypeScript, Vite, Tailwind CSS, Tiptap.
- **Backend (`apps/api`)**: Hono, TypeScript, Drizzle ORM, Cloudflare D1 (local SQLite emulation via Wrangler).
- **Shared (`packages/shared`)**: Pure TypeScript domain types, workflow rules, and Zod schemas.

## 2. Architectural Constraints

1. **Strict Layering in `apps/api`**:
   - `src/routes/`: HTTP parsing, Zod validation, auth context extraction, calling services, mapping domain errors to HTTP status codes. No SQL or business state transitions here.
   - `src/services/`: Pure business logic, role/ownership authorization, workflow state transitions, double-blind redaction, and audit logging. Must NOT import Cloudflare Workers / `D1Database` types directly.
   - `src/ports/`: Interfaces for repositories, email delivery, and PDF rendering.
   - `src/db/` & `src/adapters/`: Drizzle schema, migrations, D1 repository implementations, and local/cloud adapters.
2. **Portability**: Avoid binding business logic to Cloudflare-specific APIs. Use standard Web APIs (`crypto.subtle`, `Request`/`Response`) and keep Drizzle SQLite queries standard.
3. **Server-Side Enforcement**:
   - Double-blind review redaction (stripping author/co-author identities from reviewer responses) MUST happen in the backend service layer.
   - Article edit locks (`In Progress`, `Published`) and workflow transitions MUST be validated server-side via the shared state machine.
   - Never trust client-supplied role or user IDs.

## 3. Development & Quality Rules

- **Local-First**: Do not deploy to Cloudflare or require paid cloud services (`Resend`, `Cloudflare Browser Rendering`) during initial development. Use local D1 emulation and local adapters.
- **Scope Discipline**: Do not add out-of-scope features (payment gateways, DOI, Word/PDF manuscript upload, multi-journal, mobile apps) without Product Owner approval.
- **Code Style**: TypeScript `strict: true`. Small, single-purpose functions; early returns; no duplicated domain logic between frontend and backend (share via `@lawjournal/shared`).
- **Verification**: After changes, run `npm run typecheck`, `npm test`, and `npm run build` as appropriate. Never claim a feature works without running verification.
- **Documentation**: Update `PROJECT.md`, `ARCHITECTURE.md`, `DEVELOPMENT.md`, or `TASKS.md` immediately whenever scope, architecture, commands, or milestone status changes.

## 4. Project Skills

Use the project-specific skills in `.agents/skills/` when performing matching work:
- `architecture-guardian` — validate structural changes and layer boundaries.
- `implementation-standards` — TypeScript, React, Hono, and error-handling conventions.
- `database-migrations` — Drizzle schema changes and local D1 migrations.
- `testing-qa` — unit, integration, and workflow verification.
- `documentation-maintenance` — keep repository docs synchronized with changes.
