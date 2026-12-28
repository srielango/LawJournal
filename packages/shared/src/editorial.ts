import { z } from 'zod';
import { TiptapDocSchema } from './articles.js';
import {
  ReviewAssignmentStatusSchema,
  ReviewRecommendationSchema,
} from './auth.js';
import { ArticleStatusSchema, UserRoleSchema } from './workflow.js';

export const REVIEW_RECOMMENDATION_LABELS: Record<
  z.infer<typeof ReviewRecommendationSchema>,
  string
> = {
  accept: 'Accept',
  minor_revision: 'Minor Revision',
  major_revision: 'Major Revision',
  reject: 'Reject',
};

export const EditorialReviewerOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  role: UserRoleSchema,
  college: z.string(),
});

export type EditorialReviewerOption = z.infer<typeof EditorialReviewerOptionSchema>;

export const EditorialReviewDetailSchema = z.object({
  id: z.string(),
  assignmentId: z.string(),
  revisionId: z.string(),
  reviewerId: z.string(),
  reviewerName: z.string(),
  recommendation: ReviewRecommendationSchema,
  commentsToAuthor: z.string(),
  confidentialCommentsToEditor: z.string().nullable(),
  submittedAt: z.string(),
  updatedAt: z.string(),
});

export type EditorialReviewDetail = z.infer<typeof EditorialReviewDetailSchema>;

export const EditorialAssignmentSummarySchema = z.object({
  id: z.string(),
  articleId: z.string(),
  reviewerId: z.string(),
  reviewerName: z.string(),
  reviewerEmail: z.string().email(),
  status: ReviewAssignmentStatusSchema,
  dueDate: z.string().nullable(),
  assignedAt: z.string(),
  completedAt: z.string().nullable(),
  review: EditorialReviewDetailSchema.nullable(),
});

export type EditorialAssignmentSummary = z.infer<typeof EditorialAssignmentSummarySchema>;

export const EditorialArticleSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  subjectCategory: z.string(),
  citationStyle: z.string(),
  status: ArticleStatusSchema,
  primaryAuthorName: z.string(),
  primaryAuthorCollege: z.string(),
  coauthorCount: z.number().int().nonnegative(),
  wordCount: z.number().int().nonnegative(),
  activeAssignmentCount: z.number().int().nonnegative(),
  completedReviewCount: z.number().int().nonnegative(),
  submittedAt: z.string().nullable(),
  publishedAt: z.string().nullable(),
  updatedAt: z.string(),
});

export type EditorialArticleSummary = z.infer<typeof EditorialArticleSummarySchema>;

export const EditorialArticleDetailSchema = EditorialArticleSummarySchema.extend({
  abstract: z.string(),
  keywords: z.array(z.string()),
  callForPapersId: z.string().nullable(),
  primaryAuthorEmail: z.string().email(),
  coauthors: z.array(
    z.object({
      id: z.string(),
      fullName: z.string(),
      college: z.string(),
      email: z.string().nullable(),
      sortOrder: z.number().int().nonnegative(),
    }),
  ),
  revisionId: z.string().nullable(),
  revisionNumber: z.number().int().nonnegative(),
  contentJson: TiptapDocSchema,
  referencesText: z.string(),
  assignments: z.array(EditorialAssignmentSummarySchema),
});

export type EditorialArticleDetail = z.infer<typeof EditorialArticleDetailSchema>;

export const AssignReviewerRequestSchema = z.object({
  reviewerId: z.string().trim().min(1, 'Select a reviewer'),
  dueDate: z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Enter a valid due date')
    .nullable()
    .optional(),
});

export type AssignReviewerRequest = z.infer<typeof AssignReviewerRequestSchema>;

export const EditorialDecisionRequestSchema = z.object({
  status: ArticleStatusSchema,
  reason: z.string().trim().max(2000).optional(),
});

export type EditorialDecisionRequest = z.infer<typeof EditorialDecisionRequestSchema>;

/**
 * Strictly double-blind reviewer projections.
 * Contains ZERO author or co-author identity fields (name, college, email, mobile, collegeId, userId).
 */
export const ReviewerAssignmentSummarySchema = z.object({
  assignmentId: z.string(),
  articleId: z.string(),
  title: z.string(),
  subjectCategory: z.string(),
  citationStyle: z.string(),
  wordCount: z.number().int().nonnegative(),
  articleStatus: ArticleStatusSchema,
  assignmentStatus: ReviewAssignmentStatusSchema,
  dueDate: z.string().nullable(),
  assignedAt: z.string(),
  completedAt: z.string().nullable(),
  myRecommendation: ReviewRecommendationSchema.nullable(),
});

export type ReviewerAssignmentSummary = z.infer<typeof ReviewerAssignmentSummarySchema>;

export const ReviewerReviewRecordSchema = z.object({
  id: z.string(),
  recommendation: ReviewRecommendationSchema,
  commentsToAuthor: z.string(),
  confidentialCommentsToEditor: z.string().nullable(),
  submittedAt: z.string(),
  updatedAt: z.string(),
});

export type ReviewerReviewRecord = z.infer<typeof ReviewerReviewRecordSchema>;

export const ReviewerAssignmentDetailSchema = ReviewerAssignmentSummarySchema.extend({
  revisionId: z.string().nullable(),
  revisionNumber: z.number().int().nonnegative(),
  abstract: z.string(),
  keywords: z.array(z.string()),
  contentJson: TiptapDocSchema,
  referencesText: z.string(),
  myReview: ReviewerReviewRecordSchema.nullable(),
});

export type ReviewerAssignmentDetail = z.infer<typeof ReviewerAssignmentDetailSchema>;

export const SubmitReviewRequestSchema = z.object({
  recommendation: ReviewRecommendationSchema,
  commentsToAuthor: z
    .string()
    .trim()
    .min(10, 'Provide at least 10 characters of constructive feedback')
    .max(10000),
  confidentialCommentsToEditor: z.string().trim().max(5000).nullable().optional(),
});

export type SubmitReviewRequest = z.infer<typeof SubmitReviewRequestSchema>;

export const AuditLogEntrySchema = z.object({
  id: z.string(),
  actorId: z.string().nullable(),
  actorRole: z.string().nullable(),
  action: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  metadata: z.record(z.unknown()).nullable(),
  createdAt: z.string(),
});

export type AuditLogEntry = z.infer<typeof AuditLogEntrySchema>;

export const EditorialArticlesListResponseSchema = z.object({
  items: z.array(EditorialArticleSummarySchema),
});

export const EditorialArticleDetailResponseSchema = z.object({
  article: EditorialArticleDetailSchema,
});

export const EditorialReviewersListResponseSchema = z.object({
  items: z.array(EditorialReviewerOptionSchema),
});

export const ReviewerAssignmentsListResponseSchema = z.object({
  items: z.array(ReviewerAssignmentSummarySchema),
});

export const ReviewerAssignmentDetailResponseSchema = z.object({
  assignment: ReviewerAssignmentDetailSchema,
});

export const AuditLogsListResponseSchema = z.object({
  items: z.array(AuditLogEntrySchema),
});
