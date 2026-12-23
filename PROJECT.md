# Law Journal — Project Overview & Scope

## Purpose

**Law Journal** is an online legal research publishing platform initially targeting Indian law students (pilot target: 10–25 students). Authors register, write, and submit articles directly in an online rich-text editor; submissions pass through a double-blind editorial review workflow before publication and optional formatted PDF generation.

The data model and architecture allow future expansion to additional academic subjects, publication categories, and Indian languages.

## Roles

| Role | Core Capabilities |
| :--- | :--- |
| **Public Visitor** | Browse home/about pages, calls for papers, and published articles. |
| **Author** | Register/login, manage profile (name, college, college ID, mobile, email), draft/edit/preview/submit articles, manage co-authors, respond to revision requests. |
| **Reviewer / Panel Member** | View only assigned submissions (double-blind: author identity hidden) and submit review feedback/recommendations. |
| **Moderator** | Triage submissions, assign reviewers, manage editorial status, publish approved articles. |
| **Moderator Administrator** | All Moderator capabilities plus managing moderators/reviewers and calls for papers. |
| **Platform Administrator** | Full platform governance, user/role management, takedowns/retractions, and manual PDF entitlement confirmation. |

## Editorial Workflow

```text
Draft -> Submitted -> In Progress -> Revision Requested / Approved / Rejected -> Published
```

Key rules:
- Authors may edit in `Draft` and `Revision Requested` (and in `Submitted` until review begins, subject to Product Owner confirmation on exact lock trigger).
- Articles in `In Progress` (under active review) cannot be edited by authors.
- `Published` articles cannot be directly edited; withdrawal, takedown, and retraction preserve history and audit logs.
- Reviewers only see articles assigned to them, with author and co-author identities redacted.

## Scope

### In Scope (Initial Release)
- Public website: Home, About & Guidelines, Calls for Papers, Published Articles listing & reader.
- Author portal: Registration/login, profile, Tiptap rich-text editor (title, abstract, keywords, subject/category, structured sections, citations/references, quotations), preview, submission, co-authors, status tracking, revisions.
- Editorial & double-blind review workflow with audit history and originality/terms acceptance.
- Transactional email notifications (local adapter first; Resend in production).
- Publication PDF pipeline (local print-HTML/PDF preview architecture ready; final template deferred until sample PDF/template is supplied) with manual payment/entitlement flag.

### Out of Scope (Initial Release)
- Word (`.docx`) or PDF manuscript file uploads.
- Automated payment gateways.
- Multi-journal hosting, multilingual UI/publishing, DOI integration, advanced full-text search, native mobile apps, complex multi-reviewer consensus algorithms.

## Open Questions for Product Owner

1. **Edit Cutoff in `Submitted` State**: Should author editing lock immediately when a Moderator moves status to `In Progress`, or when the first Reviewer is assigned?
2. **Co-Author Model**: Should co-authors be entered as structured metadata on the article (name, college, email), or must co-authors also hold registered accounts?
3. **Public Author Bio & Citations**: Which author profile fields (e.g., name, college) should appear publicly on published articles, and should college ID / mobile remain strictly private?
4. **Submission Subject Categories & Citation Style**: What initial list of Indian law subjects/categories and citation format (e.g., Bluebook, OSCOLA, ILI) should be pre-configured?
5. **PDF Publication Template & Pricing Model**: Please provide the target publication PDF template/sample when ready, and clarify whether PDF download entitlement is per-article (e.g., author copy) or public/paid.

## Current Status

- **Phase**: Milestone 0 Complete → Ready for Milestone 1 (Database Schema, Auth & Author Profiles).
- **Status**: Documentation, reusable skills, monorepo (`apps/web`, `apps/api`, `packages/shared`), local D1 migrations, and verified local dev/test/build pipeline are in place.
