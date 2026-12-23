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

## Planned Core Domain Model (Milestone 1)

- `users` & `author_profiles`: authentication credentials, role (`public`/`author`/`reviewer`/`moderator`/`moderator_admin`/`platform_admin`), college, college ID, mobile, email.
- `sessions`: revocable session tokens with expiry.
- `calls_for_papers`: active/archived publication calls, themes, deadlines, guidelines.
- `articles`: title, abstract, keywords, subject/category, status, originality acceptance, current revision reference, publication metadata.
- `article_revisions`: immutable or versioned Tiptap JSON content + citations/references snapshots.
- `article_coauthors`: ordered co-author metadata linked to an article.
- `review_assignments` & `reviews`: reviewer mapping, blind status, recommendations/comments.
- `audit_logs`: immutable log of editorial actions, status transitions, takedowns, and entitlement grants.
- `pdf_entitlements`: manual payment/entitlement confirmation flags per article/user.

## Architecture Decision Log

| ID | Decision | Rationale |
| :--- | :--- | :--- |
| ADR-001 | Use npm workspaces (`apps/web`, `apps/api`, `packages/shared`) | `npm` is installed locally; avoids extra package manager setup while enabling shared Zod schemas and domain rules. |
| ADR-002 | Store article body as Tiptap JSON (`content_json`) | Enables structured editing, server-side word count/validation, blind rendering, and clean HTML-to-PDF generation without storing raw HTML blobs alone. |
| ADR-003 | Local-first adapters for Email (`ConsoleEmailAdapter`) and PDF (`HtmlPreviewPdfAdapter`) | Enables full local development and testing without paid cloud accounts or Resend/Browser Rendering keys. |
| ADR-004 | Web Crypto PBKDF2 + DB-backed HTTP-only session cookies | Works identically in Cloudflare Workers and Node.js; supports immediate revocation and role changes. |
