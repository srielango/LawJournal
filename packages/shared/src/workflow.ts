import { z } from 'zod';

export const UserRoleSchema = z.enum([
  'platform_admin',
  'moderator_admin',
  'moderator',
  'reviewer',
  'author',
  'public_visitor',
]);

export type UserRole = z.infer<typeof UserRoleSchema>;

export const ArticleStatusSchema = z.enum([
  'draft',
  'submitted',
  'in_progress',
  'revision_requested',
  'approved',
  'rejected',
  'published',
  'withdrawn',
  'taken_down',
  'retracted',
]);

export type ArticleStatus = z.infer<typeof ArticleStatusSchema>;

/**
 * Valid editorial workflow transitions enforced on the server.
 */
export const ALLOWED_ARTICLE_TRANSITIONS: Record<ArticleStatus, readonly ArticleStatus[]> = {
  draft: ['submitted', 'withdrawn'],
  submitted: ['in_progress', 'withdrawn'],
  in_progress: ['revision_requested', 'approved', 'rejected', 'withdrawn'],
  revision_requested: ['submitted', 'withdrawn'],
  approved: ['published', 'withdrawn'],
  rejected: [],
  published: ['taken_down', 'retracted'],
  withdrawn: [],
  taken_down: ['published'],
  retracted: [],
};

const AUTHOR_EDITABLE_STATUSES: ReadonlySet<ArticleStatus> = new Set([
  'draft',
  'submitted',
  'revision_requested',
]);

/**
 * Returns true if transitioning from `from` to `to` is allowed by the editorial state machine.
 */
export function canTransitionArticleStatus(from: ArticleStatus, to: ArticleStatus): boolean {
  return ALLOWED_ARTICLE_TRANSITIONS[from].includes(to);
}

/**
 * Returns true if an author is permitted to modify article content in the given status.
 * Articles under active review (`in_progress`) or finalized/published are locked.
 */
export function canAuthorEditArticleStatus(status: ArticleStatus): boolean {
  return AUTHOR_EDITABLE_STATUSES.has(status);
}
