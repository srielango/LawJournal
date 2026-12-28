import { and, asc, desc, eq, inArray, ne } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import { drizzle } from 'drizzle-orm/d1';
import {
  ArticleStatusSchema,
  EMPTY_TIPTAP_DOC,
  ReviewAssignmentStatusSchema,
  ReviewRecommendationSchema,
  TiptapDocSchema,
  UserRoleSchema,
  type ArticleStatus,
  type AuditLogEntry,
  type EditorialArticleDetail,
  type EditorialArticleSummary,
  type EditorialReviewerOption,
  type ReviewerAssignmentSummary,
} from '@lawjournal/shared';
import {
  articleCoauthors,
  articleRevisions,
  articles,
  auditLogs,
  authorProfiles,
  reviewAssignments,
  reviews,
  users,
} from '../db/schema.js';
import type {
  CreateAssignmentInput,
  EditorialRepository,
  EditorialTransitionInput,
  ReviewerAssignmentOwnershipRecord,
  SaveReviewInput,
} from '../ports/editorial-repository.js';

function parseStatus(value: string): ArticleStatus {
  const parsed = ArticleStatusSchema.safeParse(value);
  return parsed.success ? parsed.data : 'draft';
}

function parseAssignmentStatus(
  value: string,
): 'assigned' | 'in_progress' | 'completed' | 'cancelled' {
  const parsed = ReviewAssignmentStatusSchema.safeParse(value);
  return parsed.success ? parsed.data : 'assigned';
}

export class D1EditorialRepository implements EditorialRepository {
  private readonly orm;

  constructor(db: D1Database) {
    this.orm = drizzle(db);
  }

  async listArticlesForEditorial(
    statusFilter?: ArticleStatus,
  ): Promise<EditorialArticleSummary[]> {
    const rows = await this.orm
      .select({
        id: articles.id,
        slug: articles.slug,
        authorId: articles.authorId,
        title: articles.title,
        subjectCategory: articles.subjectCategory,
        citationStyle: articles.citationStyle,
        status: articles.status,
        currentRevisionId: articles.currentRevisionId,
        submittedAt: articles.submittedAt,
        publishedAt: articles.publishedAt,
        updatedAt: articles.updatedAt,
      })
      .from(articles)
      .where(statusFilter ? eq(articles.status, statusFilter) : ne(articles.status, 'draft'))
      .orderBy(desc(articles.updatedAt));

    if (rows.length === 0) return [];

    const articleIds = rows.map((r) => r.id);
    const authorIds = [...new Set(rows.map((r) => r.authorId))];
    const revisionIds = rows
      .map((r) => r.currentRevisionId)
      .filter((id): id is string => Boolean(id));

    const [profileRows, coauthorRows, assignmentRows, reviewRows, revisionRows] =
      await Promise.all([
        this.orm
          .select({
            userId: authorProfiles.userId,
            fullName: authorProfiles.fullName,
            college: authorProfiles.college,
          })
          .from(authorProfiles)
          .where(inArray(authorProfiles.userId, authorIds)),
        this.orm
          .select({ articleId: articleCoauthors.articleId })
          .from(articleCoauthors)
          .where(inArray(articleCoauthors.articleId, articleIds)),
        this.orm
          .select({
            articleId: reviewAssignments.articleId,
            status: reviewAssignments.status,
          })
          .from(reviewAssignments)
          .where(inArray(reviewAssignments.articleId, articleIds)),
        this.orm
          .select({ articleId: reviews.articleId })
          .from(reviews)
          .where(inArray(reviews.articleId, articleIds)),
        revisionIds.length > 0
          ? this.orm
              .select({
                id: articleRevisions.id,
                wordCount: articleRevisions.wordCount,
              })
              .from(articleRevisions)
              .where(inArray(articleRevisions.id, revisionIds))
          : Promise.resolve([]),
      ]);

    const profileMap = new Map(profileRows.map((p) => [p.userId, p]));
    const wordCountMap = new Map(revisionRows.map((r) => [r.id, r.wordCount]));
    const coauthorCountMap = new Map<string, number>();
    for (const c of coauthorRows) {
      coauthorCountMap.set(c.articleId, (coauthorCountMap.get(c.articleId) ?? 0) + 1);
    }
    const activeAssignMap = new Map<string, number>();
    for (const a of assignmentRows) {
      if (a.status === 'assigned' || a.status === 'in_progress') {
        activeAssignMap.set(a.articleId, (activeAssignMap.get(a.articleId) ?? 0) + 1);
      }
    }
    const reviewCountMap = new Map<string, number>();
    for (const rev of reviewRows) {
      reviewCountMap.set(rev.articleId, (reviewCountMap.get(rev.articleId) ?? 0) + 1);
    }

    return rows.map((row) => {
      const profile = profileMap.get(row.authorId);
      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        subjectCategory: row.subjectCategory,
        citationStyle: row.citationStyle,
        status: parseStatus(row.status),
        primaryAuthorName: profile?.fullName ?? 'Unknown Author',
        primaryAuthorCollege: profile?.college ?? '',
        coauthorCount: coauthorCountMap.get(row.id) ?? 0,
        wordCount: row.currentRevisionId ? (wordCountMap.get(row.currentRevisionId) ?? 0) : 0,
        activeAssignmentCount: activeAssignMap.get(row.id) ?? 0,
        completedReviewCount: reviewCountMap.get(row.id) ?? 0,
        submittedAt: row.submittedAt ?? null,
        publishedAt: row.publishedAt ?? null,
        updatedAt: row.updatedAt,
      };
    });
  }

  async findArticleForEditorial(articleId: string): Promise<EditorialArticleDetail | null> {
    const rows = await this.orm
      .select()
      .from(articles)
      .where(eq(articles.id, articleId))
      .limit(1);
    const row = rows[0];
    if (!row) return null;

    const [
      authorUserRows,
      authorProfileRows,
      coauthorRows,
      revisionRows,
      assignmentRows,
      reviewRows,
    ] = await Promise.all([
      this.orm
        .select({ email: users.email })
        .from(users)
        .where(eq(users.id, row.authorId))
        .limit(1),
      this.orm
        .select({
          fullName: authorProfiles.fullName,
          college: authorProfiles.college,
        })
        .from(authorProfiles)
        .where(eq(authorProfiles.userId, row.authorId))
        .limit(1),
      this.orm
        .select()
        .from(articleCoauthors)
        .where(eq(articleCoauthors.articleId, articleId))
        .orderBy(asc(articleCoauthors.sortOrder)),
      this.orm
        .select()
        .from(articleRevisions)
        .where(eq(articleRevisions.articleId, articleId))
        .orderBy(desc(articleRevisions.revisionNumber)),
      this.orm
        .select()
        .from(reviewAssignments)
        .where(eq(reviewAssignments.articleId, articleId))
        .orderBy(desc(reviewAssignments.assignedAt)),
      this.orm
        .select()
        .from(reviews)
        .where(eq(reviews.articleId, articleId))
        .orderBy(desc(reviews.submittedAt)),
    ]);

    const reviewerIds = [...new Set(assignmentRows.map((a) => a.reviewerId))];
    const [reviewerUsers, reviewerProfiles] =
      reviewerIds.length > 0
        ? await Promise.all([
            this.orm
              .select({ id: users.id, email: users.email })
              .from(users)
              .where(inArray(users.id, reviewerIds)),
            this.orm
              .select({ userId: authorProfiles.userId, fullName: authorProfiles.fullName })
              .from(authorProfiles)
              .where(inArray(authorProfiles.userId, reviewerIds)),
          ])
        : [[], []];

    const reviewerEmailMap = new Map(reviewerUsers.map((u) => [u.id, u.email]));
    const reviewerNameMap = new Map(reviewerProfiles.map((p) => [p.userId, p.fullName]));
    const reviewByAssignmentId = new Map(reviewRows.map((r) => [r.assignmentId, r]));

    const currentRev =
      revisionRows.find((r) => r.id === row.currentRevisionId) ?? revisionRows[0];
    const parsedDoc = TiptapDocSchema.safeParse(currentRev?.contentJson);

    const activeAssignmentCount = assignmentRows.filter(
      (a) => a.status === 'assigned' || a.status === 'in_progress',
    ).length;

    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      abstract: row.abstract,
      keywords: Array.isArray(row.keywordsJson) ? row.keywordsJson : [],
      subjectCategory: row.subjectCategory,
      citationStyle: row.citationStyle,
      status: parseStatus(row.status),
      callForPapersId: row.callForPapersId ?? null,
      primaryAuthorName: authorProfileRows[0]?.fullName ?? 'Unknown Author',
      primaryAuthorCollege: authorProfileRows[0]?.college ?? '',
      primaryAuthorEmail: authorUserRows[0]?.email ?? 'unknown@example.com',
      coauthorCount: coauthorRows.length,
      coauthors: coauthorRows.map((c) => ({
        id: c.id,
        fullName: c.fullName,
        college: c.college,
        email: c.email ?? null,
        sortOrder: c.sortOrder,
      })),
      revisionId: currentRev?.id ?? null,
      revisionNumber: currentRev?.revisionNumber ?? 1,
      wordCount: currentRev?.wordCount ?? 0,
      contentJson: parsedDoc.success ? parsedDoc.data : EMPTY_TIPTAP_DOC,
      referencesText: currentRev?.referencesText ?? '',
      activeAssignmentCount,
      completedReviewCount: reviewRows.length,
      submittedAt: row.submittedAt ?? null,
      publishedAt: row.publishedAt ?? null,
      updatedAt: row.updatedAt,
      assignments: assignmentRows.map((a) => {
        const rev = reviewByAssignmentId.get(a.id);
        const reviewerName =
          reviewerNameMap.get(a.reviewerId) ?? reviewerEmailMap.get(a.reviewerId) ?? 'Reviewer';
        const recParsed = rev ? ReviewRecommendationSchema.safeParse(rev.recommendation) : null;
        return {
          id: a.id,
          articleId: a.articleId,
          reviewerId: a.reviewerId,
          reviewerName,
          reviewerEmail: reviewerEmailMap.get(a.reviewerId) ?? 'unknown@example.com',
          status: parseAssignmentStatus(a.status),
          dueDate: a.dueDate ?? null,
          assignedAt: a.assignedAt,
          completedAt: a.completedAt ?? null,
          review:
            rev && recParsed?.success
              ? {
                  id: rev.id,
                  assignmentId: rev.assignmentId,
                  revisionId: rev.revisionId,
                  reviewerId: rev.reviewerId,
                  reviewerName,
                  recommendation: recParsed.data,
                  commentsToAuthor: rev.commentsToAuthor,
                  confidentialCommentsToEditor: rev.confidentialCommentsToEditor ?? null,
                  submittedAt: rev.submittedAt,
                  updatedAt: rev.updatedAt,
                }
              : null,
        };
      }),
    };
  }

  async listEligibleReviewers(): Promise<EditorialReviewerOption[]> {
    const rows = await this.orm
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        fullName: authorProfiles.fullName,
        college: authorProfiles.college,
      })
      .from(users)
      .leftJoin(authorProfiles, eq(users.id, authorProfiles.userId))
      .where(
        and(
          eq(users.isActive, true),
          inArray(users.role, ['reviewer', 'moderator', 'moderator_admin', 'admin']),
        ),
      )
      .orderBy(asc(users.email));

    return rows.flatMap((row) => {
      const roleParsed = UserRoleSchema.safeParse(row.role);
      if (!roleParsed.success) return [];
      return [
        {
          id: row.id,
          name: row.fullName ?? row.email,
          email: row.email,
          role: roleParsed.data,
          college: row.college ?? '',
        },
      ];
    });
  }

  async findUserEmailById(userId: string): Promise<string | null> {
    const rows = await this.orm
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return rows[0]?.email ?? null;
  }

  async findActiveAssignment(
    articleId: string,
    reviewerId: string,
  ): Promise<{ id: string; status: string } | null> {
    const rows = await this.orm
      .select({ id: reviewAssignments.id, status: reviewAssignments.status })
      .from(reviewAssignments)
      .where(
        and(
          eq(reviewAssignments.articleId, articleId),
          eq(reviewAssignments.reviewerId, reviewerId),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async createAssignmentWithAudit(input: CreateAssignmentInput): Promise<void> {
    const statements: BatchItem<'sqlite'>[] = [
      this.orm.insert(reviewAssignments).values({
        id: input.assignment.id,
        articleId: input.assignment.articleId,
        reviewerId: input.assignment.reviewerId,
        assignedBy: input.assignment.assignedBy,
        status: input.assignment.status,
        dueDate: input.assignment.dueDate,
        assignedAt: input.assignment.assignedAt,
        completedAt: null,
      }),
    ];

    if (input.transitionArticleToInProgress) {
      statements.push(
        this.orm
          .update(articles)
          .set({ status: 'in_progress', updatedAt: input.updatedAt })
          .where(eq(articles.id, input.assignment.articleId)),
      );
    }

    statements.push(
      this.orm.insert(auditLogs).values({
        id: input.auditLog.id,
        actorId: input.auditLog.actorId,
        actorRole: input.auditLog.actorRole,
        action: input.auditLog.action,
        entityType: input.auditLog.entityType,
        entityId: input.auditLog.entityId,
        metadataJson: input.auditLog.metadata ?? null,
        createdAt: input.auditLog.createdAt,
      }),
    );

    const [first, ...rest] = statements;
    if (first) {
      await this.orm.batch([first, ...rest]);
    }
  }

  async transitionArticleWithAudit(input: EditorialTransitionInput): Promise<void> {
    const patch: Partial<typeof articles.$inferInsert> = {
      status: input.status,
      updatedAt: input.updatedAt,
    };
    if (input.publishedAt !== undefined) {
      patch.publishedAt = input.publishedAt;
    }

    const statements: BatchItem<'sqlite'>[] = [
      this.orm.update(articles).set(patch).where(eq(articles.id, input.articleId)),
    ];

    if (input.cancelActiveAssignments) {
      statements.push(
        this.orm
          .update(reviewAssignments)
          .set({ status: 'cancelled' })
          .where(
            and(
              eq(reviewAssignments.articleId, input.articleId),
              inArray(reviewAssignments.status, ['assigned', 'in_progress']),
            ),
          ),
      );
    }

    statements.push(
      this.orm.insert(auditLogs).values({
        id: input.auditLog.id,
        actorId: input.auditLog.actorId,
        actorRole: input.auditLog.actorRole,
        action: input.auditLog.action,
        entityType: input.auditLog.entityType,
        entityId: input.auditLog.entityId,
        metadataJson: input.auditLog.metadata ?? null,
        createdAt: input.auditLog.createdAt,
      }),
    );

    const [first, ...rest] = statements;
    if (first) {
      await this.orm.batch([first, ...rest]);
    }
  }

  /**
   * Double-blind SQL guarantee: NEVER joins `authorProfiles`, `articleCoauthors`, or author `users`.
   */
  async listAssignmentsForReviewer(reviewerId: string): Promise<ReviewerAssignmentSummary[]> {
    const assignmentRows = await this.orm
      .select({
        assignmentId: reviewAssignments.id,
        articleId: reviewAssignments.articleId,
        assignmentStatus: reviewAssignments.status,
        dueDate: reviewAssignments.dueDate,
        assignedAt: reviewAssignments.assignedAt,
        completedAt: reviewAssignments.completedAt,
      })
      .from(reviewAssignments)
      .where(
        and(
          eq(reviewAssignments.reviewerId, reviewerId),
          ne(reviewAssignments.status, 'cancelled'),
        ),
      )
      .orderBy(desc(reviewAssignments.assignedAt));

    if (assignmentRows.length === 0) return [];

    const articleIds = assignmentRows.map((a) => a.articleId);
    const assignmentIds = assignmentRows.map((a) => a.assignmentId);

    const [articleRows, reviewRows] = await Promise.all([
      this.orm
        .select({
          id: articles.id,
          title: articles.title,
          subjectCategory: articles.subjectCategory,
          citationStyle: articles.citationStyle,
          status: articles.status,
          currentRevisionId: articles.currentRevisionId,
        })
        .from(articles)
        .where(inArray(articles.id, articleIds)),
      this.orm
        .select({
          assignmentId: reviews.assignmentId,
          recommendation: reviews.recommendation,
        })
        .from(reviews)
        .where(inArray(reviews.assignmentId, assignmentIds)),
    ]);

    const revisionIds = articleRows
      .map((a) => a.currentRevisionId)
      .filter((id): id is string => Boolean(id));
    const revisionRows =
      revisionIds.length > 0
        ? await this.orm
            .select({ id: articleRevisions.id, wordCount: articleRevisions.wordCount })
            .from(articleRevisions)
            .where(inArray(articleRevisions.id, revisionIds))
        : [];

    const articleMap = new Map(articleRows.map((a) => [a.id, a]));
    const wordCountMap = new Map(revisionRows.map((r) => [r.id, r.wordCount]));
    const reviewMap = new Map(reviewRows.map((r) => [r.assignmentId, r.recommendation]));

    return assignmentRows.flatMap((a) => {
      const article = articleMap.get(a.articleId);
      if (!article) return [];
      const recRaw = reviewMap.get(a.assignmentId);
      const recParsed = recRaw ? ReviewRecommendationSchema.safeParse(recRaw) : null;
      return [
        {
          assignmentId: a.assignmentId,
          articleId: a.articleId,
          title: article.title,
          subjectCategory: article.subjectCategory,
          citationStyle: article.citationStyle,
          wordCount: article.currentRevisionId
            ? (wordCountMap.get(article.currentRevisionId) ?? 0)
            : 0,
          articleStatus: parseStatus(article.status),
          assignmentStatus: parseAssignmentStatus(a.assignmentStatus),
          dueDate: a.dueDate ?? null,
          assignedAt: a.assignedAt,
          completedAt: a.completedAt ?? null,
          myRecommendation: recParsed?.success ? recParsed.data : null,
        },
      ];
    });
  }

  /**
   * Double-blind SQL guarantee: NEVER joins `authorProfiles`, `articleCoauthors`, or author `users`.
   */
  async findAssignmentForReviewer(
    assignmentId: string,
  ): Promise<ReviewerAssignmentOwnershipRecord | null> {
    const aRows = await this.orm
      .select({
        id: reviewAssignments.id,
        articleId: reviewAssignments.articleId,
        reviewerId: reviewAssignments.reviewerId,
        status: reviewAssignments.status,
        dueDate: reviewAssignments.dueDate,
        assignedAt: reviewAssignments.assignedAt,
        completedAt: reviewAssignments.completedAt,
      })
      .from(reviewAssignments)
      .where(eq(reviewAssignments.id, assignmentId))
      .limit(1);

    const assignment = aRows[0];
    if (!assignment) return null;

    const [articleRows, reviewRows] = await Promise.all([
      this.orm
        .select({
          id: articles.id,
          title: articles.title,
          abstract: articles.abstract,
          keywordsJson: articles.keywordsJson,
          subjectCategory: articles.subjectCategory,
          citationStyle: articles.citationStyle,
          status: articles.status,
          currentRevisionId: articles.currentRevisionId,
        })
        .from(articles)
        .where(eq(articles.id, assignment.articleId))
        .limit(1),
      this.orm
        .select({
          id: reviews.id,
          recommendation: reviews.recommendation,
          commentsToAuthor: reviews.commentsToAuthor,
          confidentialCommentsToEditor: reviews.confidentialCommentsToEditor,
          submittedAt: reviews.submittedAt,
          updatedAt: reviews.updatedAt,
        })
        .from(reviews)
        .where(eq(reviews.assignmentId, assignmentId))
        .limit(1),
    ]);

    const article = articleRows[0];
    if (!article) return null;

    const revisionRows = article.currentRevisionId
      ? await this.orm
          .select({
            id: articleRevisions.id,
            revisionNumber: articleRevisions.revisionNumber,
            contentJson: articleRevisions.contentJson,
            referencesText: articleRevisions.referencesText,
            wordCount: articleRevisions.wordCount,
          })
          .from(articleRevisions)
          .where(eq(articleRevisions.id, article.currentRevisionId))
          .limit(1)
      : [];

    const revision = revisionRows[0];
    const parsedDoc = TiptapDocSchema.safeParse(revision?.contentJson);
    const reviewRow = reviewRows[0];
    const recParsed = reviewRow
      ? ReviewRecommendationSchema.safeParse(reviewRow.recommendation)
      : null;

    const assignmentStatus = parseAssignmentStatus(assignment.status);

    return {
      assignmentId: assignment.id,
      articleId: assignment.articleId,
      reviewerId: assignment.reviewerId,
      assignmentStatus,
      currentRevisionId: revision?.id ?? article.currentRevisionId ?? null,
      detail: {
        assignmentId: assignment.id,
        articleId: assignment.articleId,
        title: article.title,
        subjectCategory: article.subjectCategory,
        citationStyle: article.citationStyle,
        wordCount: revision?.wordCount ?? 0,
        articleStatus: parseStatus(article.status),
        assignmentStatus,
        dueDate: assignment.dueDate ?? null,
        assignedAt: assignment.assignedAt,
        completedAt: assignment.completedAt ?? null,
        myRecommendation: recParsed?.success ? recParsed.data : null,
        revisionId: revision?.id ?? null,
        revisionNumber: revision?.revisionNumber ?? 1,
        abstract: article.abstract,
        keywords: Array.isArray(article.keywordsJson) ? article.keywordsJson : [],
        contentJson: parsedDoc.success ? parsedDoc.data : EMPTY_TIPTAP_DOC,
        referencesText: revision?.referencesText ?? '',
        myReview:
          reviewRow && recParsed?.success
            ? {
                id: reviewRow.id,
                recommendation: recParsed.data,
                commentsToAuthor: reviewRow.commentsToAuthor,
                confidentialCommentsToEditor:
                  reviewRow.confidentialCommentsToEditor ?? null,
                submittedAt: reviewRow.submittedAt,
                updatedAt: reviewRow.updatedAt,
              }
            : null,
      },
    };
  }

  async saveReviewWithAudit(input: SaveReviewInput): Promise<void> {
    const existing = await this.orm
      .select({ id: reviews.id })
      .from(reviews)
      .where(eq(reviews.assignmentId, input.review.assignmentId))
      .limit(1);

    const existingId = existing[0]?.id;

    const statements: BatchItem<'sqlite'>[] = [
      existingId
        ? this.orm
            .update(reviews)
            .set({
              recommendation: input.review.recommendation,
              commentsToAuthor: input.review.commentsToAuthor,
              confidentialCommentsToEditor: input.review.confidentialCommentsToEditor,
              updatedAt: input.review.updatedAt,
            })
            .where(eq(reviews.id, existingId))
        : this.orm.insert(reviews).values(input.review),
      this.orm
        .update(reviewAssignments)
        .set({
          status: 'completed',
          completedAt: input.assignmentCompletedAt,
        })
        .where(eq(reviewAssignments.id, input.review.assignmentId)),
      this.orm.insert(auditLogs).values({
        id: input.auditLog.id,
        actorId: input.auditLog.actorId,
        actorRole: input.auditLog.actorRole,
        action: input.auditLog.action,
        entityType: input.auditLog.entityType,
        entityId: input.auditLog.entityId,
        metadataJson: input.auditLog.metadata ?? null,
        createdAt: input.auditLog.createdAt,
      }),
    ];

    const [first, ...rest] = statements;
    if (first) {
      await this.orm.batch([first, ...rest]);
    }
  }

  async listAuditLogs(filters?: {
    entityType?: string;
    entityId?: string;
    limit?: number;
  }): Promise<AuditLogEntry[]> {
    const conditions = [];
    if (filters?.entityType) conditions.push(eq(auditLogs.entityType, filters.entityType));
    if (filters?.entityId) conditions.push(eq(auditLogs.entityId, filters.entityId));

    const limit = Math.min(Math.max(filters?.limit ?? 100, 1), 200);
    const baseQuery = this.orm.select().from(auditLogs);
    const rows =
      conditions.length > 0
        ? await baseQuery
            .where(and(...conditions))
            .orderBy(desc(auditLogs.createdAt))
            .limit(limit)
        : await baseQuery.orderBy(desc(auditLogs.createdAt)).limit(limit);

    return rows.map((row) => ({
      id: row.id,
      actorId: row.actorId ?? null,
      actorRole: row.actorRole ?? null,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      metadata: row.metadataJson ?? null,
      createdAt: row.createdAt,
    }));
  }
}
