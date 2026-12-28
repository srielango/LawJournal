import { describe, expect, it } from 'vitest';
import {
  AssignReviewerRequestSchema,
  EditorialDecisionRequestSchema,
  ReviewerAssignmentDetailSchema,
  SubmitReviewRequestSchema,
} from './editorial.js';

describe('editorial & double-blind review schemas', () => {
  it('validates reviewer assignment and editorial decision payloads', () => {
    expect(
      AssignReviewerRequestSchema.safeParse({
        reviewerId: 'rev-1',
        dueDate: '2027-01-31',
      }).success,
    ).toBe(true);
    expect(AssignReviewerRequestSchema.safeParse({ reviewerId: '' }).success).toBe(false);
    expect(
      EditorialDecisionRequestSchema.safeParse({
        status: 'published',
        reason: 'Approved by editorial board',
      }).success,
    ).toBe(true);
    expect(EditorialDecisionRequestSchema.safeParse({ status: 'unknown' }).success).toBe(false);
  });

  it('requires constructive comments when submitting a review', () => {
    expect(
      SubmitReviewRequestSchema.safeParse({
        recommendation: 'minor_revision',
        commentsToAuthor: 'Please clarify the proportionality test application in Section III.',
        confidentialCommentsToEditor: 'Strong analysis overall.',
      }).success,
    ).toBe(true);
    expect(
      SubmitReviewRequestSchema.safeParse({
        recommendation: 'accept',
        commentsToAuthor: 'Short',
      }).success,
    ).toBe(false);
  });

  it('strips unexpected author identity fields from reviewer schema', () => {
    const parsed = ReviewerAssignmentDetailSchema.safeParse({
      assignmentId: 'asg-1',
      articleId: 'art-1',
      title: 'Anonymous Manuscript',
      subjectCategory: 'Constitutional Law',
      citationStyle: 'ili',
      wordCount: 1500,
      articleStatus: 'in_progress',
      assignmentStatus: 'assigned',
      dueDate: null,
      assignedAt: '2026-12-27T10:00:00.000Z',
      completedAt: null,
      myRecommendation: null,
      revisionId: 'rev-1',
      revisionNumber: 1,
      abstract: 'Abstract text',
      keywords: ['Rights'],
      contentJson: { type: 'doc', content: [] },
      referencesText: '',
      myReview: null,
      authorName: 'MUST BE STRIPPED',
      college: 'MUST BE STRIPPED',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).not.toHaveProperty('authorName');
      expect(parsed.data).not.toHaveProperty('college');
    }
  });
});
