# Law Journal — Tasks & Roadmap

## Milestones

- [x] **Milestone 0: Kickoff & Local Foundation**
  - [x] Examine reference sites (`lawctopus.com` Call for Papers, `aijfr.com`)
  - [x] Create persistent project documentation (`GEMINI.md`, `PROJECT.md`, `ARCHITECTURE.md`, `DEVELOPMENT.md`, `TASKS.md`)
  - [x] Create reusable Antigravity skills (`.agents/skills/*`)
  - [x] Initialize monorepo (`packages/shared`, `apps/api`, `apps/web`)
  - [x] Configure local Wrangler D1 database and baseline migration
  - [x] Verify local health check (`/api/health`), frontend shell, typecheck, tests, and build

- [x] **Milestone 1: Database Schema, Auth & Author Profiles**
  - [x] Implement full Drizzle schema for users, profiles, sessions, articles, revisions, reviews, calls for papers, audit logs, and PDF entitlements
  - [x] Implement PBKDF2 auth + session cookies + RBAC middleware
  - [x] Author registration, login, and profile management UI & API
  - [x] Bootstrap Admin (`BOOTSTRAP_ADMIN_EMAIL`) and Admin Users & Roles Management API/UI (5-role model, last-admin demotion guard)

- [x] **Milestone 2: Public Website & Calls for Papers**
  - [x] Home page, About & Submission Guidelines, Editorial Policies
  - [x] Calls for Papers management (Moderator Admin) & public listing/detail pages
  - [x] Public published articles archive & article reading page

- [x] **Milestone 3: Author Portal & Tiptap Rich-Text Editor**
  - [x] Tiptap editor (sections, headings, quotes, citations/references)
  - [x] Draft save, co-author management, originality/terms acceptance, preview, submit
  - [x] Author dashboard with status tracking and revision resubmission

- [x] **Milestone 4: Editorial & Double-Blind Review Workflow**
  - [x] Moderator dashboard: triage, assign reviewers, publish, reject, request revision
  - [x] Reviewer workspace: strictly assigned articles with author identity redacted
  - [x] Withdrawal, takedown, retraction, audit log viewer, local email notification adapter

- [ ] **Milestone 5: PDF Publication Template & Entitlement**
  - [ ] Implement prescribed publication PDF template (pending sample/template from Product Owner)
  - [ ] Local HTML-to-PDF test harness + manual payment/entitlement workflow

## Known Blockers / Limitations

1. **Reference Site Browser Inspection**: `chrome_devtools` MCP was unavailable in the subagent environment during kickoff, so reference site observations were gathered via web search summaries rather than live DOM/visual inspection.
2. **PDF Template Pending**: Final PDF layout and typography await the sample PDF / template from the Product Owner.
3. **Open Requirements**: 3 of 5 Product Owner clarifications are now resolved in `PROJECT.md` (edit lock on first reviewer assignment, structured metadata co-authors, name + college public fields). Subject categories/citation style and final PDF template/pricing remain deferred.
