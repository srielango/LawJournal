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
| **Admin** (`admin`) | Full platform governance, user/role management (`/api/admin/users`), takedowns/retractions, and manual PDF entitlement confirmation. |

## Editorial Workflow

```text
Draft -> Submitted -> In Progress -> Revision Requested / Approved / Rejected -> Published
```

Key rules:
- Authors may edit in `Draft`, `Revision Requested`, and `Submitted` **until the first reviewer is assigned**.
- Once the first reviewer is assigned (or status is `In Progress`), articles are locked from author editing.
- `Published` articles cannot be directly edited; withdrawal, takedown, and retraction preserve history and audit logs.
- Reviewers only see articles assigned to them, with author and co-author identities redacted.
- Co-authors are stored as structured metadata on the article (no registered account required initially; schema supports linking accounts later).
- Publicly displayed author attribution includes only **name** and **college** (`collegeId`, `mobile`, and `email` remain strictly private).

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

## Confirmed Product Decisions

1. **Edit Cutoff**: Author editing locks as soon as the **first reviewer is assigned** (even if status has not yet moved out of `Submitted`).
2. **Co-Author Model**: Co-authors are entered as structured metadata on the article (`fullName`, `college`, optional `email`); registered accounts are not required initially (`user_id` remains nullable for future support).
3. **Public Author Fields**: Only **name** and **college** are displayed publicly on published articles. `collegeId`, `mobile`, and `email` stay strictly private.

## Open Questions for Product Owner

1. **Submission Subject Categories & Citation Style**: What initial list of Indian law subjects/categories and citation format (e.g., Bluebook, OSCOLA, ILI) should be pre-configured? *(Deferred by PO.)*
2. **PDF Publication Template & Pricing Model**: Follow a generic pattern for now; target template and pricing model will be supplied later. *(Deferred by PO.)*

## Current Status

- **Phase**: Milestone 3 Complete → Ready for Milestone 4 (Editorial & Double-Blind Review Workflow).
- **Status**: Author Portal dashboard, Tiptap rich-text manuscript editor, structured co-author management, preview, originality/terms submission, revision resubmission, anonymous reviewer feedback display, and server-side edit lock enforcement (on first reviewer assignment) are implemented and verified. Admin Bootstrapping & Users/Roles Management is committed and pushed to `origin/main` (`72d9176`).
