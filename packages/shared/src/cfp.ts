import { z } from 'zod';
import { CallForPapersStatusSchema } from './auth.js';

export const CfpSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  themes: z.array(z.string()),
  submissionDeadline: z.string(),
  status: CallForPapersStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type CfpSummary = z.infer<typeof CfpSummarySchema>;

export const CfpDetailSchema = CfpSummarySchema.extend({
  guidelines: z.string(),
  createdBy: z.string(),
});

export type CfpDetail = z.infer<typeof CfpDetailSchema>;

export const CreateCfpRequestSchema = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters').max(200),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug may contain lowercase letters, numbers, and hyphens')
    .min(3)
    .max(120)
    .optional(),
  description: z.string().trim().min(20, 'Description must be at least 20 characters').max(3000),
  themes: z
    .array(z.string().trim().min(2).max(100))
    .min(1, 'Add at least one theme')
    .max(20),
  guidelines: z.string().trim().min(20, 'Guidelines must be at least 20 characters').max(10000),
  submissionDeadline: z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Enter a valid ISO date or deadline'),
  status: CallForPapersStatusSchema.default('draft'),
});

export type CreateCfpRequest = z.infer<typeof CreateCfpRequestSchema>;

export const UpdateCfpRequestSchema = z.object({
  title: z.string().trim().min(5).max(200).optional(),
  description: z.string().trim().min(20).max(3000).optional(),
  themes: z.array(z.string().trim().min(2).max(100)).min(1).max(20).optional(),
  guidelines: z.string().trim().min(20).max(10000).optional(),
  submissionDeadline: z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Enter a valid ISO date or deadline')
    .optional(),
  status: CallForPapersStatusSchema.optional(),
});

export type UpdateCfpRequest = z.infer<typeof UpdateCfpRequestSchema>;

export const CfpListResponseSchema = z.object({
  items: z.array(CfpSummarySchema),
});

export type CfpListResponse = z.infer<typeof CfpListResponseSchema>;

export const CfpDetailResponseSchema = z.object({
  callForPapers: CfpDetailSchema,
});

export type CfpDetailResponse = z.infer<typeof CfpDetailResponseSchema>;
