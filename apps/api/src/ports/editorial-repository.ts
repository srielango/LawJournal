import type {
  ArticleStatus,
  AuditLogEntry,
  EditorialArticleDetail,
  EditorialArticleSummary,
  EditorialReviewerOption,
  ReviewerAssignmentDetail,
  ReviewerAssignmentSummary,
  ReviewRecommendation,
} from '@lawjournal/shared';
import type { AuditLogInput } from './auth-repository.js';

export interface ReviewerAssignmentOwnershipRecord {
  assignmentId: string;
  articleId: string;
  reviewerId: string;
  assignmentStatus: 'assigned' | 'in_progress' | 'completed' | 'cancelled';
  currentRevisionId: string | null;
  detail: ReviewerAssignmentDetail;
}

export interface CreateAssignmentInput {
  assignment: {
    id: string;
    articleId: string;
    reviewerId: string;
    assignedBy: string;
    status: 'assigned';
    dueDate: string | null;
    assignedAt: string;
  };
  transitionArticleToInProgress: boolean;
  updatedAt: string;
  auditLog: AuditLogInput;
}

export interface EditorialTransitionInput {
  articleId: string;
  status: ArticleStatus;
  publishedAt?: string | null;
  cancelActiveAssignments: boolean;
  updatedAt: string;
  auditLog: AuditLogInput;
}

export interface SaveReviewInput {
  review: {
    id: string;
    assignmentId: string;
    articleId: string;
    revisionId: string;
    reviewerId: string;
    recommendation: ReviewRecommendation;
    commentsToAuthor: string;
    confidentialCommentsToEditor: string | null;
    submittedAt: string;
    updatedAt: string;
  };
  assignmentCompletedAt: string;
  auditLog: AuditLogInput;
}

export interface EditorialRepository {
  listArticlesForEditorial(statusFilter?: ArticleStatus): Promise<EditorialArticleSummary[]>;
  findArticleForEditorial(articleId: string): Promise<EditorialArticleDetail | null>;
  listEligibleReviewers(): Promise<EditorialReviewerOption[]>;
  findUserEmailById(userId: string): Promise<string | null>;
  findActiveAssignment(
    articleId: string,
    reviewerId: string,
  ): Promise<{ id: string; status: string } | null>;
  createAssignmentWithAudit(input: CreateAssignmentInput): Promise<void>;
  transitionArticleWithAudit(input: EditorialTransitionInput): Promise<void>;
  listAssignmentsForReviewer(reviewerId: string): Promise<ReviewerAssignmentSummary[]>;
  findAssignmentForReviewer(
    assignmentId: string,
  ): Promise<ReviewerAssignmentOwnershipRecord | null>;
  saveReviewWithAudit(input: SaveReviewInput): Promise<void>;
  listAuditLogs(filters?: {
    entityType?: string;
    entityId?: string;
    limit?: number;
  }): Promise<AuditLogEntry[]>;
}
