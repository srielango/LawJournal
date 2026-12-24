import { describe, expect, it } from 'vitest';
import {
  canAuthorEditArticleStatus,
  canTransitionArticleStatus,
} from './workflow.js';

describe('editorial workflow rules', () => {
  it('allows standard progression from draft to published', () => {
    expect(canTransitionArticleStatus('draft', 'submitted')).toBe(true);
    expect(canTransitionArticleStatus('submitted', 'in_progress')).toBe(true);
    expect(canTransitionArticleStatus('in_progress', 'revision_requested')).toBe(true);
    expect(canTransitionArticleStatus('revision_requested', 'submitted')).toBe(true);
    expect(canTransitionArticleStatus('in_progress', 'approved')).toBe(true);
    expect(canTransitionArticleStatus('approved', 'published')).toBe(true);
  });

  it('prevents invalid transitions such as published back to draft or rejected to published', () => {
    expect(canTransitionArticleStatus('published', 'draft')).toBe(false);
    expect(canTransitionArticleStatus('rejected', 'published')).toBe(false);
    expect(canTransitionArticleStatus('draft', 'published')).toBe(false);
    expect(canTransitionArticleStatus('retracted', 'published')).toBe(false);
  });

  it('locks author editing when first reviewer is assigned, under active review, or published', () => {
    expect(canAuthorEditArticleStatus('draft')).toBe(true);
    expect(canAuthorEditArticleStatus('submitted')).toBe(true);
    expect(canAuthorEditArticleStatus('submitted', false)).toBe(true);
    expect(canAuthorEditArticleStatus('submitted', true)).toBe(false);
    expect(canAuthorEditArticleStatus('revision_requested')).toBe(true);
    expect(canAuthorEditArticleStatus('revision_requested', true)).toBe(false);
    expect(canAuthorEditArticleStatus('in_progress')).toBe(false);
    expect(canAuthorEditArticleStatus('approved')).toBe(false);
    expect(canAuthorEditArticleStatus('published')).toBe(false);
    expect(canAuthorEditArticleStatus('retracted')).toBe(false);
  });
});
