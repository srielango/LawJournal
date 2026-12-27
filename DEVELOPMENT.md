# Law Journal — Local Development Guide

## Prerequisites

- **Node.js**: v20.11+ (`node -v`)
- **npm**: v10+ (`npm -v`)
- **Git**: v2.40+

No Cloudflare account, API keys, or paid cloud services are required for local development.

## Initial Setup

1. Install dependencies from the repository root:
   ```powershell
   npm install
   ```
2. Apply local D1 database migrations:
   ```powershell
   npm run db:migrate:local
   ```
3. *(Optional — Bootstrap Admin)* Copy `apps/api/.dev.vars.example` to `apps/api/.dev.vars` (gitignored) and set `BOOTSTRAP_ADMIN_EMAIL` to the email address that should receive the `admin` role upon registration:
   ```env
   BOOTSTRAP_ADMIN_EMAIL=admin@example.com
   ```
   Do not commit `apps/api/.dev.vars` or real credentials.

## Running Locally

Start both the Hono/Wrangler API (`http://localhost:8787`) and the Vite React frontend (`http://localhost:5173`):

```powershell
npm run dev
```

Or run them in separate terminals:

```powershell
npm run dev:api
npm run dev:web
```

In local development, Vite proxies `/api/*` requests to `http://localhost:8787`.

## Verification Commands

| Command | Purpose |
| :--- | :--- |
| `npm run typecheck` | Type-check `packages/shared`, `apps/api`, and `apps/web`. |
| `npm test` | Run Vitest unit and API integration tests. |
| `npm run build` | Build shared package and production frontend bundle. |
| `npm run db:generate` | Generate Drizzle SQL migrations from `apps/api/src/db/schema.ts`. |
| `npm run db:migrate:local` | Apply pending migrations to the local Wrangler D1 SQLite database. |
