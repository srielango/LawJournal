import {
  ArticleStatusSchema,
  canTransitionArticleStatus,
  isAdminRole,
  type ArticleStatus,
  type AssignReviewerRequest,
  type AuditLogEntry,
  type EditorialArticleDetail,
  type EditorialArticleSummary,
  type EditorialDecisionRequest,
  type EditorialReviewerOption,
  type ReviewerAssignmentDetail,
  type ReviewerAssignmentSummary,
  type SubmitReviewRequest,
  type UserRole,
} from '@lawjournal/shared';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../errors.js';
import type { EditorialRepository } from '../ports/editorial-repository.js';
import type { EmailSender } from '../ports/email-sender.js';
import { generateId } from './crypto.js';

const GOVERNANCE_ONLY_STATUSES: ReadonlySet<ArticleStatus> = new Set([
  'taken_down',
  'retracted',
]);

/**
 * Defense-in-depth allowlist projection guaranteeing NO author or co-author PII
 * can ever leak into reviewer API responses.
 */
function toBlindReviewerSummary(
  row: ReviewerAssignmentSummary,
): ReviewerAssignmentSummary {
  return {
    assignmentId: row.assignmentId,
    articleId: row.articleId,
    title: row.title,
    subjectCategory: row.subjectCategory,
    citationStyle: row.citationStyle,
    wordCount: row.wordCount,
    articleStatus: row.articleStatus,
    assignmentStatus: row.assignmentStatus,
    dueDate: row.dueDate,
    assignedAt: row.assignedAt,
    completedAt: row.completedAt,
    myRecommendation: row.myRecommendation,
  };
}

function toBlindReviewerDetail(
  detail: ReviewerAssignmentDetail,
): ReviewerAssignmentDetail {
  return {
    assignmentId: detail.assignmentId,
    articleId: detail.articleId,
    title: detail.title,
    subjectCategory: detail.subjectCategory,
    citationStyle: detail.citationStyle,
    wordCount: detail.wordCount,
    articleStatus: detail.articleStatus,
    assignmentStatus: detail.assignmentStatus,
    dueDate: detail.dueDate,
    assignedAt: detail.assignedAt,
    completedAt: detail.completedAt,
    myRecommendation: detail.myRecommendation,
    revisionId: detail.revisionId,
    revisionNumber: detail.revisionNumber,
    abstract: detail.abstract,
    keywords: detail.keywords,
    contentJson: detail.contentJson,
    referencesText: detail.referencesText,
    myReview: detail.myReview
      ? {
          id: detail.myReview.id,
          recommendation: detail.myReview.recommendation,
          commentsToAuthor: detail.myReview.commentsToAuthor,
          confidentialCommentsToEditor: detail.myReview.confidentialCommentsToEditor,
          submittedAt: detail.myReview.submittedAt,
          updatedAt: detail.myReview.updatedAt,
        }
      : null,
  };
}

export class EditorialService {
  constructor(
    private readonly repo: EditorialRepository,
    private readonly emailSender: EmailSender,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private async notifySafely(to: string | null, subject: string, text: string): Promise<void> {
    if (!to) return;
    try {
      await this.emailSender.send({ to, subject, text });
    } catch (err) {
      console.error('[lawjournal-api] Notification failed:', err);
    }
  }

  async listEditorialArticles(statusFilter?: string): Promise<EditorialArticleSummary[]> {
    if (!statusFilter || statusFilter.trim().length === 0) {
      return this.repo.listArticlesForEditorial();
    }
    const parsed = ArticleStatusSchema.safeParse(statusFilter.trim());
    if (!parsed.success) {
      throw new ValidationError('Invalid article status filter');
    }
    return this.repo.listArticlesForEditorial(parsed.data);
  }

  async getEditorialArticle(articleId: string): Promise<EditorialArticleDetail> {
    const article = await this.repo.findArticleForEditorial(articleId);
    if (!article) {
      throw new NotFoundError('Article not found');
    }
    return article;
  }

  async listEligibleReviewers(): Promise<EditorialReviewerOption[]> {
    return this.repo.listEligibleReviewers();
  }

  async assignReviewer(
    articleId: string,
    input: AssignReviewerRequest,
    actor: { id: string; role: UserRole },
  ): Promise<EditorialArticleDetail> {
    const article = await this.repo.findArticleForEditorial(articleId);
    if (!article) {
      throw new NotFoundError('Article not found');
    }

    if (article.status !== 'submitted' && article.status !== 'in_progress') {
      throw new ConflictError(
        `Reviewers can only be assigned to "submitted" or "in_progress" articles (current: "${article.status}").`,
      );
    }

    const reviewers = await this.repo.listEligibleReviewers();
    const reviewer = reviewers.find((r) => r.id === input.reviewerId);
    if (!reviewer) {
      throw new NotFoundError('Selected reviewer account was not found or is ineligible');
    }

    const existing = await this.repo.findActiveAssignment(articleId, input.reviewerId);
    if (existing) {
      throw new ConflictError('This reviewer is already assigned to this article');
    }

    const nowIso = this.now().toISOString();
    const assignmentId = generateId();
    const shouldMoveToInProgress = article.status === 'submitted';

    await this.repo.createAssignmentWithAudit({
      assignment: {
        id: assignmentId,
        articleId,
        reviewerId: reviewer.id,
        assignedBy: actor.id,
        status: 'assigned',
        dueDate: input.dueDate ? new Date(input.dueDate).toISOString() : null,
        assignedAt: nowIso,
      },
      transitionArticleToInProgress: shouldMoveToInProgress,
      updatedAt: nowIso,
      auditLog: {
        id: generateId(),
        actorId: actor.id,
        actorRole: actor.role,
        action: 'editorial.reviewer_assigned',
        entityType: 'article',
        entityId: articleId,
        metadata: {
          assignmentId,
          reviewerId: reviewer.id,
          movedToInProgress: shouldMoveToInProgress,
        },
        createdAt: nowIso,
      },
    });

    await this.notifySafely(
      reviewer.email,
      `Law Journal: New Double-Blind Review Assignment`,
      `You have been assigned to review "${article.title}". Log in to your Review Queue to read the anonymized manuscript and submit feedback.`,
    );

    const updated = await this.repo.findArticleForEditorial(articleId);
    if (!updated) throw new NotFoundError('Article not found after assignment');
    return updated;
  }

  async applyEditorialDecision(
    articleId: string,
    input: EditorialDecisionRequest,
    actor: { id: string; role: UserRole },
  ): Promise<EditorialArticleDetail> {
    const article = await this.repo.findArticleForEditorial(articleId);
    if (!article) {
      throw new NotFoundError('Article not found');
    }

    const isRestoreFromTakedown =
      article.status === 'taken_down' && input.status === 'published';
    if (
      (GOVERNANCE_ONLY_STATUSES.has(input.status) || isRestoreFromTakedown) &&
      !isAdminRole(actor.role)
    ) {
      throw new ForbiddenError(
        'Only Moderator Administrators and Admins may take down, retract, or restore published articles.',
      );
    }

    if (!canTransitionArticleStatus(article.status, input.status)) {
      throw new ConflictError(
        `Cannot transition article from "${article.status}" to "${input.status}".`,
      );
    }

    const nowIso = this.now().toISOString();
    const cancelActiveAssignments =
      input.status === 'revision_requested' ||
      input.status === 'rejected' ||
      input.status === 'withdrawn';

    await this.repo.transitionArticleWithAudit({
      articleId,
      status: input.status,
      ...(input.status === 'published' ? { publishedAt: article.publishedAt ?? nowIso } : {}),
      cancelActiveAssignments,
      updatedAt: nowIso,
      auditLog: {
        id: generateId(),
        actorId: actor.id,
        actorRole: actor.role,
        action: `editorial.status_${input.status}`,
        entityType: 'article',
        entityId: articleId,
        metadata: {
          previousStatus: article.status,
          nextStatus: input.status,
          ...(input.reason ? { reason: input.reason } : {}),
        },
        createdAt: nowIso,
      },
    });

    await this.notifySafely(
      article.primaryAuthorEmail,
      `Law Journal: Status Update for "${article.title}"`,
      `Your manuscript status has been updated from ${article.status} to ${input.status}.${
        input.reason ? `\n\nEditorial note: ${input.reason}` : ''
      }`,
    );

    const updated = await this.repo.findArticleForEditorial(articleId);
    if (!updated) throw new NotFoundError('Article not found after transition');
    return updated;
  }

  async listReviewerAssignments(reviewerId: string): Promise<ReviewerAssignmentSummary[]> {
    const items = await this.repo.listAssignmentsForReviewer(reviewerId);
    return items.map(toBlindReviewerSummary);
  }

  async getReviewerAssignment(
    assignmentId: string,
    reviewerId: string,
  ): Promise<ReviewerAssignmentDetail> {
    const record = await this.repo.findAssignmentForReviewer(assignmentId);
    if (!record) {
      throw new NotFoundError('Review assignment not found');
    }
    if (record.reviewerId !== reviewerId || record.assignmentStatus === 'cancelled') {
      throw new ForbiddenError('You do not have access to this review assignment');
    }
    return toBlindReviewerDetail(record.detail);
  }

  async submitReview(
    assignmentId: string,
    input: SubmitReviewRequest,
    actor: { id: string; role: UserRole },
  ): Promise<ReviewerAssignmentDetail> {
    const record = await this.repo.findAssignmentForReviewer(assignmentId);
    if (!record) {
      throw new NotFoundError('Review assignment not found');
    }
    if (record.reviewerId !== actor.id || record.assignmentStatus === 'cancelled') {
      throw new ForbiddenError('You do not have permission to review this assignment');
    }
    if (!record.currentRevisionId) {
      throw new ConflictError('No manuscript revision is available for review');
    }

    const nowIso = this.now().toISOString();
    await this.repo.saveReviewWithAudit({
      review: {
        id: record.detail.myReview?.id ?? generateId(),
        assignmentId: record.assignmentId,
        articleId: record.articleId,
        revisionId: record.currentRevisionId,
        reviewerId: actor.id,
        recommendation: input.recommendation,
        commentsToAuthor: input.commentsToAuthor.trim(),
        confidentialCommentsToEditor:
          input.confidentialCommentsToEditor &&
          input.confidentialCommentsToEditor.trim().length > 0
            ? input.confidentialCommentsToEditor.trim()
            : null,
        submittedAt: record.detail.myReview?.submittedAt ?? nowIso,
        updatedAt: nowIso,
      },
      assignmentCompletedAt: nowIso,
      auditLog: {
        id: generateId(),
        actorId: actor.id,
        actorRole: actor.role,
        action: record.detail.myReview ? 'review.updated' : 'review.submitted',
        entityType: 'review_assignment',
        entityId: record.assignmentId,
        metadata: {
          articleId: record.articleId,
          recommendation: input.recommendation,
        },
        createdAt: nowIso,
      },
    });

    const updated = await this.repo.findAssignmentForReviewer(assignmentId);
    if (!updated) throw new NotFoundError('Review assignment not found after saving');
    return toBlindReviewerDetail(updated.detail);
  }

  async listAuditLogs(filters?: {
    entityType?: string;
    entityId?: string;
    limit?: number;
  }): Promise<AuditLogEntry[]> {
    return this.repo.listAuditLogs(filters);
  }
}
