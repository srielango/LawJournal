---
name: database-migrations
description: >-
  Manages Drizzle ORM schemas, SQLite/D1 compatibility, migration generation,
  and local Wrangler D1 migration execution. Use when adding or modifying tables,
  columns, indexes, or seed data in apps/api.
---

# Database & Migration Management

Follow this procedure for all database schema changes to keep Drizzle, Cloudflare D1, and future SQL portability aligned.

## Procedure

1. **Edit Schema (`apps/api/src/db/schema.ts`)**:
   - Use `drizzle-orm/sqlite-core` primitives (`sqliteTable`, `text`, `integer`).
   - Store timestamps as ISO-8601 UTC strings (`text`) or Unix epoch milliseconds (`integer`) consistently across all tables.
   - Store structured Tiptap documents and keyword arrays as JSON text (`text(..., { mode: 'json' })`).
   - Add explicit foreign keys (`references(() => ...)`) and indexes for common query patterns (status, authorId, reviewerId, slug).
   - Avoid SQLite-only quirks that complicate future migration to PostgreSQL (e.g., rely on standard SQL types and explicit IDs).
2. **Generate Migration**:
   - Run `npm run db:generate` to emit versioned SQL files under `apps/api/drizzle/`.
   - Inspect the generated SQL file before applying it to confirm no unintended table drops or destructive column changes.
3. **Apply & Verify Locally**:
   - Run `npm run db:migrate:local` to apply migrations to Wrangler's local D1 database.
   - Run `npm test` to verify repository queries against the updated schema.
4. **Document Schema Changes**:
   - Update the entity overview in `ARCHITECTURE.md` if new tables or major relationships were added.
