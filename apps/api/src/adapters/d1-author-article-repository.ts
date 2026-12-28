import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import { drizzle } from 'drizzle-orm/d1';
import {
  ArticleStatusSchema,
  canAuthorEditArticleStatus,
  EMPTY_TIPTAP_DOC,
  ReviewRecommendationSchema,
  TiptapDocSchema,
  type ArticleStatus,
  type AuthorArticleSummary,
} from '@lawjournal/shared';
import {
  articleCoauthors,
  articleRevisions,
  articles,
  auditLogs,
  reviewAssignments,
  reviews,
} from '../db/schema.js';
import type {
  AuthorArticleRecord,
  AuthorArticleRepository,
  CreateDraftInput,
  SaveArticleDraftInput,
  TransitionArticleStatusInput,
} from '../ports/author-article-repository.js';

function parseStatus(value: string): ArticleStatus {
  const parsed = ArticleStatusSchema.safeParse(value);
  return parsed.success ? parsed.data : 'draft';
}

export class D1AuthorArticleRepository implements AuthorArticleRepository {
  private readonly orm;

  constructor(db: D1Database) {
    this.orm = drizzle(db);
  }

  async listByAuthor(authorId: string): Promise<AuthorArticleSummary[]> {
    const rows = await this.orm
      .select({
        id: articles.id,
        slug: articles.slug,
        title: articles.title,
        subjectCategory: articles.subjectCategory,
        citationStyle: articles.citationStyle,
        status: articles.status,
        callForPapersId: articles.callForPapersId,
        currentRevisionId: articles.currentRevisionId,
        submittedAt: articles.submittedAt,
        publishedAt: articles.publishedAt,
        createdAt: articles.createdAt,
        updatedAt: articles.updatedAt,
      })
      .from(articles)
      .where(eq(articles.authorId, authorId))
      .orderBy(desc(articles.updatedAt));

    if (rows.length === 0) return [];

    const articleIds = rows.map((row) => row.id);
    const [revisionRows, coauthorRows, assignmentRows] = await Promise.all([
      this.orm
        .select({
          id: articleRevisions.id,
          articleId: articleRevisions.articleId,
          wordCount: articleRevisions.wordCount,
        })
        .from(articleRevisions)
        .where(inArray(articleRevisions.articleId, articleIds)),
      this.orm
        .select({ articleId: articleCoauthors.articleId })
        .from(articleCoauthors)
        .where(inArray(articleCoauthors.articleId, articleIds)),
      this.orm
        .select({ articleId: reviewAssignments.articleId })
        .from(reviewAssignments)
        .where(
          and(
            inArray(reviewAssignments.articleId, articleIds),
            inArray(reviewAssignments.status, ['assigned', 'in_progress']),
          ),
        ),
    ]);

    const revisionWordCountById = new Map<string, number>();
    const revisionCountByArticle = new Map<string, number>();
    for (const rev of revisionRows) {
      revisionWordCountById.set(rev.id, rev.wordCount);
      revisionCountByArticle.set(
        rev.articleId,
        (revisionCountByArticle.get(rev.articleId) ?? 0) + 1,
      );
    }

    const coauthorCountByArticle = new Map<string, number>();
    for (const coauthor of coauthorRows) {
      coauthorCountByArticle.set(
        coauthor.articleId,
        (coauthorCountByArticle.get(coauthor.articleId) ?? 0) + 1,
      );
    }

    const assignedSet = new Set(assignmentRows.map((row) => row.articleId));

    return rows.map((row) => {
      const status = parseStatus(row.status);
      const hasAssignedReviewer = assignedSet.has(row.id);
      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        subjectCategory: row.subjectCategory,
        citationStyle: row.citationStyle,
        status,
        callForPapersId: row.callForPapersId ?? null,
        wordCount: row.currentRevisionId
          ? (revisionWordCountById.get(row.currentRevisionId) ?? 0)
          : 0,
        coauthorCount: coauthorCountByArticle.get(row.id) ?? 0,
        revisionCount: revisionCountByArticle.get(row.id) ?? 0,
        hasAssignedReviewer,
        canEdit: canAuthorEditArticleStatus(status, hasAssignedReviewer),
        submittedAt: row.submittedAt ?? null,
        publishedAt: row.publishedAt ?? null,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      };
    });
  }

  async findById(articleId: string): Promise<AuthorArticleRecord | null> {
    const rows = await this.orm
      .select()
      .from(articles)
      .where(eq(articles.id, articleId))
      .limit(1);
    const row = rows[0];
    if (!row) return null;

    const [revisionRows, coauthorRows, assignmentRows, reviewRows] = await Promise.all([
      this.orm
        .select()
        .from(articleRevisions)
        .where(eq(articleRevisions.articleId, articleId))
        .orderBy(desc(articleRevisions.revisionNumber)),
      this.orm
        .select()
        .from(articleCoauthors)
        .where(eq(articleCoauthors.articleId, articleId))
        .orderBy(asc(articleCoauthors.sortOrder)),
      this.orm
        .select({ id: reviewAssignments.id })
        .from(reviewAssignments)
        .where(
          and(
            eq(reviewAssignments.articleId, articleId),
            inArray(reviewAssignments.status, ['assigned', 'in_progress']),
          ),
        )
        .limit(1),
      // Double-blind guarantee: never select reviewerId or confidentialCommentsToEditor.
      this.orm
        .select({
          recommendation: reviews.recommendation,
          commentsToAuthor: reviews.commentsToAuthor,
          submittedAt: reviews.submittedAt,
        })
        .from(reviews)
        .where(eq(reviews.articleId, articleId))
        .orderBy(desc(reviews.submittedAt)),
    ]);

    const currentRev =
      revisionRows.find((rev) => rev.id === row.currentRevisionId) ?? revisionRows[0];
    const parsedDoc = TiptapDocSchema.safeParse(currentRev?.contentJson);

    return {
      id: row.id,
      slug: row.slug,
      authorId: row.authorId,
      callForPapersId: row.callForPapersId ?? null,
      title: row.title,
      abstract: row.abstract,
      keywords: Array.isArray(row.keywordsJson) ? row.keywordsJson : [],
      subjectCategory: row.subjectCategory,
      citationStyle: row.citationStyle,
      status: parseStatus(row.status),
      currentRevisionId: row.currentRevisionId ?? null,
      originalityAccepted: row.originalityAccepted,
      originalityAcceptedAt: row.originalityAcceptedAt ?? null,
      termsAccepted: row.termsAccepted,
      termsAcceptedAt: row.termsAcceptedAt ?? null,
      submittedAt: row.submittedAt ?? null,
      publishedAt: row.publishedAt ?? null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      contentJson: parsedDoc.success ? parsedDoc.data : EMPTY_TIPTAP_DOC,
      referencesText: currentRev?.referencesText ?? '',
      wordCount: currentRev?.wordCount ?? 0,
      currentRevisionNumber: currentRev?.revisionNumber ?? 1,
      currentRevisionCreatedAt: currentRev?.createdAt ?? null,
      coauthors: coauthorRows.map((c) => ({
        id: c.id,
        fullName: c.fullName,
        college: c.college,
        email: c.email ?? null,
        sortOrder: c.sortOrder,
      })),
      revisions: revisionRows.map((rev) => ({
        id: rev.id,
        revisionNumber: rev.revisionNumber,
        title: rev.title,
        wordCount: rev.wordCount,
        createdAt: rev.createdAt,
      })),
      hasAssignedReviewer: assignmentRows.length > 0,
      feedback: reviewRows.flatMap((rev) => {
        const rec = ReviewRecommendationSchema.safeParse(rev.recommendation);
        if (!rec.success) return [];
        return [
          {
            recommendation: rec.data,
            commentsToAuthor: rev.commentsToAuthor,
            submittedAt: rev.submittedAt,
          },
        ];
      }),
    };
  }

  async slugExists(slug: string): Promise<boolean> {
    const rows = await this.orm
      .select({ id: articles.id })
      .from(articles)
      .where(eq(articles.slug, slug))
      .limit(1);
    return rows.length > 0;
  }

  async createDraft(input: CreateDraftInput): Promise<void> {
    const statements: BatchItem<'sqlite'>[] = [
      this.orm.insert(articles).values({
        id: input.article.id,
        slug: input.article.slug,
        authorId: input.article.authorId,
        callForPapersId: input.article.callForPapersId,
        title: input.article.title,
        abstract: input.article.abstract,
        keywordsJson: input.article.keywords,
        subjectCategory: input.article.subjectCategory,
        citationStyle: input.article.citationStyle,
        status: input.article.status,
        currentRevisionId: input.article.currentRevisionId,
        originalityAccepted: false,
        termsAccepted: false,
        createdAt: input.article.createdAt,
        updatedAt: input.article.updatedAt,
      }),
      this.orm.insert(articleRevisions).values({
        id: input.revision.id,
        articleId: input.revision.articleId,
        revisionNumber: input.revision.revisionNumber,
        title: input.revision.title,
        abstract: input.revision.abstract,
        contentJson: input.revision.contentJson as unknown as Record<string, unknown>,
        referencesText: input.revision.referencesText,
        wordCount: input.revision.wordCount,
        createdBy: input.revision.createdBy,
        createdAt: input.revision.createdAt,
      }),
      ...input.coauthors.map((c) =>
        this.orm.insert(articleCoauthors).values({
          id: c.id,
          articleId: c.articleId,
          userId: null,
          fullName: c.fullName,
          college: c.college,
          email: c.email,
          sortOrder: c.sortOrder,
          createdAt: c.createdAt,
        }),
      ),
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

    // D1 batch accepts a non-empty tuple.
    const [first, ...rest] = statements;
    if (first) {
      await this.orm.batch([first, ...rest]);
    }
  }

  async saveDraft(input: SaveArticleDraftInput): Promise<void> {
    const statements: BatchItem<'sqlite'>[] = [
      this.orm
        .update(articles)
        .set({
          title: input.articlePatch.title,
          abstract: input.articlePatch.abstract,
          keywordsJson: input.articlePatch.keywords,
          subjectCategory: input.articlePatch.subjectCategory,
          citationStyle: input.articlePatch.citationStyle,
          callForPapersId: input.articlePatch.callForPapersId,
          currentRevisionId: input.articlePatch.currentRevisionId,
          updatedAt: input.articlePatch.updatedAt,
        })
        .where(eq(articles.id, input.articleId)),
      input.revisionAction.mode === 'update'
        ? this.orm
            .update(articleRevisions)
            .set({
              title: input.revisionAction.title,
              abstract: input.revisionAction.abstract,
              contentJson: input.revisionAction.contentJson as unknown as Record<string, unknown>,
              referencesText: input.revisionAction.referencesText,
              wordCount: input.revisionAction.wordCount,
            })
            .where(eq(articleRevisions.id, input.revisionAction.revisionId))
        : this.orm.insert(articleRevisions).values({
            id: input.revisionAction.id,
            articleId: input.articleId,
            revisionNumber: input.revisionAction.revisionNumber,
            title: input.revisionAction.title,
            abstract: input.revisionAction.abstract,
            contentJson: input.revisionAction.contentJson as unknown as Record<string, unknown>,
            referencesText: input.revisionAction.referencesText,
            wordCount: input.revisionAction.wordCount,
            createdBy: input.revisionAction.createdBy,
            createdAt: input.revisionAction.createdAt,
          }),
    ];

    if (input.replaceCoauthors !== undefined) {
      statements.push(
        this.orm
          .delete(articleCoauthors)
          .where(eq(articleCoauthors.articleId, input.articleId)),
      );
      for (const c of input.replaceCoauthors) {
        statements.push(
          this.orm.insert(articleCoauthors).values({
            id: c.id,
            articleId: c.articleId,
            userId: null,
            fullName: c.fullName,
            college: c.college,
            email: c.email,
            sortOrder: c.sortOrder,
            createdAt: c.createdAt,
          }),
        );
      }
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

  async transitionStatus(input: TransitionArticleStatusInput): Promise<void> {
    const patch: Partial<typeof articles.$inferInsert> = {
      status: input.status,
      updatedAt: input.updatedAt,
    };
    if (input.originalityAccepted !== undefined) {
      patch.originalityAccepted = input.originalityAccepted;
    }
    if (input.originalityAcceptedAt !== undefined) {
      patch.originalityAcceptedAt = input.originalityAcceptedAt;
    }
    if (input.termsAccepted !== undefined) {
      patch.termsAccepted = input.termsAccepted;
    }
    if (input.termsAcceptedAt !== undefined) {
      patch.termsAcceptedAt = input.termsAcceptedAt;
    }
    if (input.submittedAt !== undefined) {
      patch.submittedAt = input.submittedAt;
    }

    await this.orm.batch([
      this.orm.update(articles).set(patch).where(eq(articles.id, input.articleId)),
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
    ]);
  }
}
