# Law Journal — Architecture & Technical Decisions

## System Architecture

Law Journal uses a modular monolith backend paired with a React SPA frontend inside an npm workspaces monorepo:

```text
LawJournal/
├── apps/
│   ├── api/                 # Hono API (Cloudflare Worker / Wrangler local)
│   │   ├── src/
│   │   │   ├── routes/      # HTTP handlers & Zod request parsing
│   │   │   ├── services/    # Pure domain logic, authz, workflow, redaction
│   │   │   ├── ports/       # Repository, EmailSender, PdfRenderer interfaces
│   │   │   ├── adapters/    # Local/Cloudflare implementations of ports
│   │   │   └── db/          # Drizzle schema, migrations, D1 repositories
│   │   └── wrangler.toml
│   └── web/                 # React + TypeScript + Vite + Tailwind + Tiptap
│       └── src/
├── packages/
│   └── shared/              # Pure TS domain models, workflow rules, Zod schemas
└── .agents/skills/          # Antigravity project skills
```

## Technology Stack

| Layer | Choice | Notes |
| :--- | :--- | :--- |
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS | Fast local HMR; `/api` proxied to Wrangler in dev. |
| Rich Text | Tiptap | Stores structured ProseMirror JSON in DB for safe editing, blind review rendering, and PDF generation. |
| Backend | Hono + TypeScript | Web-standard `Fetch` API; runs on Cloudflare Workers and Node.js. |
| Database | Cloudflare D1 (SQLite) + Drizzle ORM | Local SQLite emulation via Wrangler; portable SQL schema. |
| Validation | Zod (in `@lawjournal/shared`) | Single source of truth for API input validation and form schemas. |
| Testing | Vitest | Fast unit and HTTP integration tests across shared, API, and web. |

## Portability & Decoupling Strategy

To keep the option of moving to Node.js and another relational database (e.g., PostgreSQL) without rewriting business logic:

1. **Ports & Adapters**: `services/` depend only on TypeScript interfaces in `ports/` (`ArticleRepository`, `EmailSender`, `PdfRenderer`, etc.).
2. **Web Standards**: Password hashing uses `crypto.subtle` (PBKDF2-SHA256 + per-user random salt), avoiding Node-only native addons.
3. **Storage-Agnostic Content**: Articles are stored as Tiptap JSON + plain text/metadata so rendering is decoupled from both the web DOM and any specific PDF engine.
4. **PDF Pipeline**: Services generate a canonical publication HTML payload via a template renderer; locally this can be previewed/printed via headless Chromium, and in production rendered via Cloudflare Browser Rendering.

## Core Domain Model (Implemented in Milestone 1)

All tables are defined in `apps/api/src/db/schema.ts` and migrated via `apps/api/drizzle/0001_glossy_triathlon.sql`:

- `users` & `author_profiles`: authentication credentials (`password_hash`), 5-role model (`admin`/`moderator_admin`/`moderator`/`reviewer`/`author`), `is_active`, college, private `college_id`, private `mobile`, optional `bio`.
- `sessions`: revocable HTTP-only session records storing SHA-256 `token_hash` and `expires_at`/`revoked_at`.
- `calls_for_papers`: active/archived publication calls, JSON themes, guidelines, and submission deadlines.
- `articles`: title, abstract, JSON keywords, subject category, citation style, workflow status, originality/terms acceptance, and publication timestamps.
- `article_revisions`: versioned Tiptap ProseMirror JSON content (`content_json`), references text, and word count.
- `article_coauthors`: ordered co-author metadata with nullable `user_id` (supports both metadata-only and registered co-authors pending PO confirmation).
- `review_assignments` & `reviews`: reviewer mapping, blind assignment status, recommendation, author-facing and confidential editor comments.
- `audit_logs`: append-only log of auth events, editorial actions, status transitions, takedowns, and entitlement grants.
- `pdf_entitlements`: manual payment/entitlement confirmation flags per article/user.

## Architecture Decision Log

| ID | Decision | Rationale |
| :--- | :--- | :--- |
| ADR-001 | Use npm workspaces (`apps/web`, `apps/api`, `packages/shared`) | `npm` is installed locally; avoids extra package manager setup while enabling shared Zod schemas and domain rules. |
| ADR-002 | Store article body as Tiptap JSON (`content_json`) | Enables structured editing, server-side word count/validation, blind rendering, and clean HTML-to-PDF generation without storing raw HTML blobs alone. |
| ADR-003 | Local-first adapters for Email (`ConsoleEmailAdapter`) and PDF (`HtmlPreviewPdfAdapter`) | Enables full local development and testing without paid cloud accounts or Resend/Browser Rendering keys. |
| ADR-004 | Web Crypto PBKDF2 + DB-backed HTTP-only session cookies | Works identically in Cloudflare Workers and Node.js; supports immediate revocation and role changes. |
| ADR-005 | SHA-256 `token_hash` sessions & PBKDF2-SHA256 at 100,000 iterations | Hashing opaque cookie tokens prevents DB dumps from exposing active sessions; 100k iterations matches Cloudflare Workers Web Crypto limits while remaining strong and portable. |
| ADR-006 | Environment-driven `BOOTSTRAP_ADMIN_EMAIL` & 5-role model (`admin`, `moderator_admin`, `moderator`, `reviewer`, `author`) | Enables zero-secret initial admin creation without hardcoding credentials; last-admin demotion is rejected with `409 Conflict` inside `AdminUserService`. |
| ADR-007 | In-place draft revision updates vs. new immutable revision snapshots after `revision_requested` + shared `countTiptapWords` | Keeps early draft saves lightweight while preserving prior submitted manuscript snapshots for review and audit history; word count is computed identically on client and server from Tiptap JSON. |
| ADR-008 | Dual-layer double-blind redaction & active-assignment edit lock | Reviewer D1 queries never join author/co-author tables, and `EditorialService` applies an explicit allowlist projection as defense-in-depth. Author edit locks check active assignments (`assigned`/`in_progress`) so completed Round 1 reviews do not lock Round 2 edits during `revision_requested`. |
