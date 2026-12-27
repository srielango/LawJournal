import { z } from 'zod';
import { PublicAuthorProfileSchema } from './auth.js';

/**
 * Minimal validated Tiptap / ProseMirror node structure used for safe deterministic rendering.
 */
export const TiptapMarkSchema = z.object({
  type: z.string(),
  attrs: z.record(z.unknown()).optional(),
});

export type TiptapMark = z.infer<typeof TiptapMarkSchema>;

export interface TiptapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  marks?: TiptapMark[];
  text?: string;
}

export const TiptapNodeSchema: z.ZodType<TiptapNode> = z.lazy(() =>
  z.object({
    type: z.string(),
    attrs: z.record(z.unknown()).optional(),
    content: z.array(TiptapNodeSchema).optional(),
    marks: z.array(TiptapMarkSchema).optional(),
    text: z.string().optional(),
  }),
);

export const TiptapDocSchema = z.object({
  type: z.literal('doc'),
  content: z.array(TiptapNodeSchema).default([]),
});

export type TiptapDoc = z.infer<typeof TiptapDocSchema>;

/**
 * Public-safe article projection.
 * Confirmed PO rule: authors and co-authors expose ONLY fullName and college.
 */
export const PublishedArticleSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  abstract: z.string(),
  keywords: z.array(z.string()),
  subjectCategory: z.string(),
  citationStyle: z.string(),
  authors: z.array(PublicAuthorProfileSchema),
  publishedAt: z.string(),
  wordCount: z.number().int().nonnegative(),
});

export type PublishedArticleSummary = z.infer<typeof PublishedArticleSummarySchema>;

export const PublishedArticleDetailSchema = PublishedArticleSummarySchema.extend({
  contentJson: TiptapDocSchema,
  referencesText: z.string(),
  callForPapersId: z.string().nullable(),
});

export type PublishedArticleDetail = z.infer<typeof PublishedArticleDetailSchema>;

export const PublishedArticlesListResponseSchema = z.object({
  items: z.array(PublishedArticleSummarySchema),
});

export type PublishedArticlesListResponse = z.infer<typeof PublishedArticlesListResponseSchema>;

export const PublishedArticleDetailResponseSchema = z.object({
  article: PublishedArticleDetailSchema,
});

export type PublishedArticleDetailResponse = z.infer<typeof PublishedArticleDetailResponseSchema>;
