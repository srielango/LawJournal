import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

/**
 * Baseline metadata table verifying Drizzle + Cloudflare D1 schema and migrations.
 */
export const journalMetadata = sqliteTable('journal_metadata', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/**
 * User accounts for all platform roles.
 * Passwords are stored as PBKDF2-SHA256 hashes (Web Crypto API).
 */
export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: text('role').notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('users_email_unique').on(table.email),
    index('users_role_idx').on(table.role),
  ],
);

/**
 * Author/user academic profile metadata.
 * `collegeId` and `mobile` are strictly private and never exposed on public or reviewer routes.
 */
export const authorProfiles = sqliteTable('author_profiles', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  fullName: text('full_name').notNull(),
  college: text('college').notNull(),
  collegeId: text('college_id').notNull(),
  mobile: text('mobile').notNull(),
  bio: text('bio'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/**
 * Revocable server-side sessions.
 * Stores SHA-256 hash of the opaque cookie token so DB dumps never expose usable credentials.
 */
export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    tokenHash: text('token_hash').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: text('expires_at').notNull(),
    revokedAt: text('revoked_at'),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('sessions_token_hash_unique').on(table.tokenHash),
    index('sessions_user_id_idx').on(table.userId),
    index('sessions_expires_at_idx').on(table.expiresAt),
  ],
);

/**
 * Calls for Papers managed by Moderator Administrators and displayed publicly.
 */
export const callsForPapers = sqliteTable(
  'calls_for_papers',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    themesJson: text('themes_json', { mode: 'json' }).$type<string[]>().notNull(),
    guidelines: text('guidelines').notNull(),
    submissionDeadline: text('submission_deadline').notNull(),
    status: text('status').notNull(),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('cfp_slug_unique').on(table.slug),
    index('cfp_status_idx').on(table.status),
    index('cfp_deadline_idx').on(table.submissionDeadline),
  ],
);

/**
 * Core legal research article record.
 * Body content is versioned inside `article_revisions` as structured Tiptap ProseMirror JSON.
 */
export const articles = sqliteTable(
  'articles',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    authorId: text('author_id')
      .notNull()
      .references(() => users.id),
    callForPapersId: text('call_for_papers_id').references(() => callsForPapers.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    abstract: text('abstract').notNull(),
    keywordsJson: text('keywords_json', { mode: 'json' }).$type<string[]>().notNull(),
    subjectCategory: text('subject_category').notNull(),
    citationStyle: text('citation_style').notNull().default('ili'),
    status: text('status').notNull(),
    currentRevisionId: text('current_revision_id'),
    originalityAccepted: integer('originality_accepted', { mode: 'boolean' })
      .notNull()
      .default(false),
    originalityAcceptedAt: text('originality_accepted_at'),
    termsAccepted: integer('terms_accepted', { mode: 'boolean' }).notNull().default(false),
    termsAcceptedAt: text('terms_accepted_at'),
    submittedAt: text('submitted_at'),
    publishedAt: text('published_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('articles_slug_unique').on(table.slug),
    index('articles_author_id_idx').on(table.authorId),
    index('articles_status_idx').on(table.status),
    index('articles_cfp_id_idx').on(table.callForPapersId),
    index('articles_subject_idx').on(table.subjectCategory),
  ],
);

/**
 * Versioned manuscript snapshots storing structured Tiptap JSON and references.
 */
export const articleRevisions = sqliteTable(
  'article_revisions',
  {
    id: text('id').primaryKey(),
    articleId: text('article_id')
      .notNull()
      .references(() => articles.id, { onDelete: 'cascade' }),
    revisionNumber: integer('revision_number').notNull(),
    title: text('title').notNull(),
    abstract: text('abstract').notNull(),
    contentJson: text('content_json', { mode: 'json' })
      .$type<Record<string, unknown>>()
      .notNull(),
    referencesText: text('references_text').notNull().default(''),
    wordCount: integer('word_count').notNull().default(0),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('article_revisions_article_rev_unique').on(
      table.articleId,
      table.revisionNumber,
    ),
    index('article_revisions_article_id_idx').on(table.articleId),
  ],
);

/**
 * Ordered co-authors associated with an article.
 * `userId` is nullable so the model supports either metadata-only or registered co-authors
 * pending Product Owner confirmation.
 */
export const articleCoauthors = sqliteTable(
  'article_coauthors',
  {
    id: text('id').primaryKey(),
    articleId: text('article_id')
      .notNull()
      .references(() => articles.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    fullName: text('full_name').notNull(),
    college: text('college').notNull(),
    email: text('email'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    index('article_coauthors_article_id_idx').on(table.articleId),
    index('article_coauthors_user_id_idx').on(table.userId),
  ],
);

/**
 * Double-blind reviewer assignments created by Moderators.
 */
export const reviewAssignments = sqliteTable(
  'review_assignments',
  {
    id: text('id').primaryKey(),
    articleId: text('article_id')
      .notNull()
      .references(() => articles.id, { onDelete: 'cascade' }),
    reviewerId: text('reviewer_id')
      .notNull()
      .references(() => users.id),
    assignedBy: text('assigned_by')
      .notNull()
      .references(() => users.id),
    status: text('status').notNull(),
    dueDate: text('due_date'),
    assignedAt: text('assigned_at').notNull(),
    completedAt: text('completed_at'),
  },
  (table) => [
    uniqueIndex('review_assignments_article_reviewer_unique').on(
      table.articleId,
      table.reviewerId,
    ),
    index('review_assignments_reviewer_id_idx').on(table.reviewerId),
    index('review_assignments_status_idx').on(table.status),
  ],
);

/**
 * Structured peer-review feedback submitted for an assigned article revision.
 */
export const reviews = sqliteTable(
  'reviews',
  {
    id: text('id').primaryKey(),
    assignmentId: text('assignment_id')
      .notNull()
      .references(() => reviewAssignments.id, { onDelete: 'cascade' }),
    articleId: text('article_id')
      .notNull()
      .references(() => articles.id, { onDelete: 'cascade' }),
    revisionId: text('revision_id')
      .notNull()
      .references(() => articleRevisions.id),
    reviewerId: text('reviewer_id')
      .notNull()
      .references(() => users.id),
    recommendation: text('recommendation').notNull(),
    commentsToAuthor: text('comments_to_author').notNull(),
    confidentialCommentsToEditor: text('confidential_comments_to_editor'),
    submittedAt: text('submitted_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('reviews_assignment_unique').on(table.assignmentId),
    index('reviews_article_id_idx').on(table.articleId),
    index('reviews_reviewer_id_idx').on(table.reviewerId),
  ],
);

/**
 * Append-only audit log for auth events, editorial actions, status changes, and entitlements.
 */
export const auditLogs = sqliteTable(
  'audit_logs',
  {
    id: text('id').primaryKey(),
    actorId: text('actor_id').references(() => users.id, { onDelete: 'set null' }),
    actorRole: text('actor_role'),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    metadataJson: text('metadata_json', { mode: 'json' }).$type<Record<string, unknown>>(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    index('audit_logs_entity_idx').on(table.entityType, table.entityId),
    index('audit_logs_actor_id_idx').on(table.actorId),
    index('audit_logs_created_at_idx').on(table.createdAt),
  ],
);

/**
 * Manual PDF publication download entitlement flags.
 */
export const pdfEntitlements = sqliteTable(
  'pdf_entitlements',
  {
    id: text('id').primaryKey(),
    articleId: text('article_id')
      .notNull()
      .references(() => articles.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    status: text('status').notNull(),
    grantedBy: text('granted_by').references(() => users.id, { onDelete: 'set null' }),
    grantedAt: text('granted_at'),
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('pdf_entitlements_article_id_idx').on(table.articleId),
    index('pdf_entitlements_user_id_idx').on(table.userId),
    index('pdf_entitlements_status_idx').on(table.status),
  ],
);
