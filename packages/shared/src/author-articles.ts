import { z } from 'zod';
import { TiptapDocSchema, type TiptapDoc, type TiptapNode } from './articles.js';
import { ReviewRecommendationSchema } from './auth.js';
import { ArticleStatusSchema, type ArticleStatus } from './workflow.js';

export const ARTICLE_STATUS_LABELS: Record<ArticleStatus, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  in_progress: 'Under Review',
  revision_requested: 'Revision Requested',
  approved: 'Approved',
  rejected: 'Rejected',
  published: 'Published',
  withdrawn: 'Withdrawn',
  taken_down: 'Taken Down',
  retracted: 'Retracted',
};

export const CITATION_STYLE_OPTIONS = [
  { value: 'ili', label: 'ILI (Indian Law Institute)' },
  { value: 'bluebook', label: 'Bluebook (21st ed.)' },
  { value: 'oscola', label: 'OSCOLA (4th ed.)' },
  { value: 'other', label: 'Other / Standard Legal' },
] as const;

/**
 * Initial non-binding suggestions while the final subject list awaits PO confirmation.
 */
export const SUGGESTED_SUBJECT_CATEGORIES = [
  'Constitutional Law',
  'Criminal Law',
  'Corporate & Commercial Law',
  'Administrative Law',
  'Intellectual Property Law',
  'Environmental Law',
  'Cyber & Technology Law',
  'International Law',
  'Human Rights Law',
  'Arbitration & ADR',
  'Family Law',
  'Taxation Law',
] as const;

export const MIN_SUBMISSION_WORDS = 50;

export const EMPTY_TIPTAP_DOC: TiptapDoc = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
};

function collectNodeText(node: TiptapNode, chunks: string[]): void {
  if (typeof node.text === 'string') {
    chunks.push(node.text);
  }
  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      collectNodeText(child, chunks);
    }
    if (
      node.type === 'paragraph' ||
      node.type === 'heading' ||
      node.type === 'blockquote' ||
      node.type === 'listItem'
    ) {
      chunks.push(' ');
    }
  }
}

/**
 * Deterministic word count shared between the Tiptap editor UI and server-side validation.
 */
export function countTiptapWords(doc: TiptapDoc): number {
  const chunks: string[] = [];
  for (const node of doc.content) {
    collectNodeText(node, chunks);
  }
  const combined = chunks.join('').trim();
  if (!combined) return 0;
  return combined.split(/\s+/).filter(Boolean).length;
}

export const CoauthorInputSchema = z.object({
  fullName: z.string().trim().min(2, 'Co-author name is required').max(120),
  college: z.string().trim().min(2, 'Co-author college is required').max(200),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid co-author email')
    .max(254)
    .nullable()
    .optional(),
});

export type CoauthorInput = z.infer<typeof CoauthorInputSchema>;

export const ArticleCoauthorSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  college: z.string(),
  email: z.string().nullable(),
  sortOrder: z.number().int().nonnegative(),
});

export type ArticleCoauthor = z.infer<typeof ArticleCoauthorSchema>;

export const CreateAuthorArticleRequestSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(240),
  abstract: z.string().trim().max(3000).default(''),
  keywords: z.array(z.string().trim().min(1).max(60)).max(15).default([]),
  subjectCategory: z.string().trim().max(120).default('General Legal Studies'),
  citationStyle: z.string().trim().min(1).max(40).default('ili'),
  callForPapersId: z.string().trim().min(1).nullable().optional(),
  contentJson: TiptapDocSchema.default(EMPTY_TIPTAP_DOC),
  referencesText: z.string().max(20000).default(''),
  coauthors: z.array(CoauthorInputSchema).max(10).default([]),
});

export type CreateAuthorArticleRequest = z.infer<typeof CreateAuthorArticleRequestSchema>;

export const UpdateAuthorArticleRequestSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(240).optional(),
  abstract: z.string().trim().max(3000).optional(),
  keywords: z.array(z.string().trim().min(1).max(60)).max(15).optional(),
  subjectCategory: z.string().trim().min(2).max(120).optional(),
  citationStyle: z.string().trim().min(1).max(40).optional(),
  callForPapersId: z.string().trim().min(1).nullable().optional(),
  contentJson: TiptapDocSchema.optional(),
  referencesText: z.string().max(20000).optional(),
  coauthors: z.array(CoauthorInputSchema).max(10).optional(),
});

export type UpdateAuthorArticleRequest = z.infer<typeof UpdateAuthorArticleRequestSchema>;

export const SubmitAuthorArticleRequestSchema = z.object({
  originalityAccepted: z.literal(true, {
    errorMap: () => ({
      message: 'You must confirm this manuscript is your original work',
    }),
  }),
  termsAccepted: z.literal(true, {
    errorMap: () => ({
      message: 'You must accept the Law Journal publication terms',
    }),
  }),
});

export type SubmitAuthorArticleRequest = z.infer<typeof SubmitAuthorArticleRequestSchema>;

export const AuthorArticleRevisionSummarySchema = z.object({
  id: z.string(),
  revisionNumber: z.number().int().positive(),
  title: z.string(),
  wordCount: z.number().int().nonnegative(),
  createdAt: z.string(),
});

export type AuthorArticleRevisionSummary = z.infer<typeof AuthorArticleRevisionSummarySchema>;

/**
 * Anonymous author-facing reviewer feedback.
 * Strictly excludes reviewerId, reviewer identity, and confidentialCommentsToEditor.
 */
export const AuthorFeedbackItemSchema = z.object({
  recommendation: ReviewRecommendationSchema,
  commentsToAuthor: z.string(),
  submittedAt: z.string(),
});

export type AuthorFeedbackItem = z.infer<typeof AuthorFeedbackItemSchema>;

export const AuthorArticleSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  subjectCategory: z.string(),
  citationStyle: z.string(),
  status: ArticleStatusSchema,
  callForPapersId: z.string().nullable(),
  wordCount: z.number().int().nonnegative(),
  coauthorCount: z.number().int().nonnegative(),
  revisionCount: z.number().int().nonnegative(),
  hasAssignedReviewer: z.boolean(),
  canEdit: z.boolean(),
  submittedAt: z.string().nullable(),
  publishedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type AuthorArticleSummary = z.infer<typeof AuthorArticleSummarySchema>;

export const AuthorArticleDetailSchema = AuthorArticleSummarySchema.extend({
  abstract: z.string(),
  keywords: z.array(z.string()),
  contentJson: TiptapDocSchema,
  referencesText: z.string(),
  coauthors: z.array(ArticleCoauthorSchema),
  revisions: z.array(AuthorArticleRevisionSummarySchema),
  originalityAccepted: z.boolean(),
  originalityAcceptedAt: z.string().nullable(),
  termsAccepted: z.boolean(),
  termsAcceptedAt: z.string().nullable(),
  feedback: z.array(AuthorFeedbackItemSchema),
});

export type AuthorArticleDetail = z.infer<typeof AuthorArticleDetailSchema>;

export const AuthorArticleListResponseSchema = z.object({
  items: z.array(AuthorArticleSummarySchema),
});

export type AuthorArticleListResponse = z.infer<typeof AuthorArticleListResponseSchema>;

export const AuthorArticleDetailResponseSchema = z.object({
  article: AuthorArticleDetailSchema,
});

export type AuthorArticleDetailResponse = z.infer<typeof AuthorArticleDetailResponseSchema>;
