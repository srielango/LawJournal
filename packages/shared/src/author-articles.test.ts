import { describe, expect, it } from 'vitest';
import {
  countTiptapWords,
  CreateAuthorArticleRequestSchema,
  SubmitAuthorArticleRequestSchema,
} from './author-articles.js';

describe('author articles shared contracts', () => {
  it('counts words accurately across nested Tiptap nodes', () => {
    const count = countTiptapWords({
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'I. Introduction' }],
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Article ' },
            { type: 'text', text: '21', marks: [{ type: 'bold' }] },
            { type: 'text', text: ' protects personal liberty.' },
          ],
        },
        {
          type: 'blockquote',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Privacy is intrinsic to dignity.' }],
            },
          ],
        },
      ],
    });
    // "I. Introduction" (2) + "Article 21 protects personal liberty." (5) + "Privacy is intrinsic to dignity." (5) = 12
    expect(count).toBe(12);
    expect(countTiptapWords({ type: 'doc', content: [] })).toBe(0);
  });

  it('defaults optional fields when creating an early draft', () => {
    const parsed = CreateAuthorArticleRequestSchema.safeParse({
      title: 'Federalism and Fiscal Autonomy',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.abstract).toBe('');
      expect(parsed.data.keywords).toEqual([]);
      expect(parsed.data.coauthors).toEqual([]);
      expect(parsed.data.citationStyle).toBe('ili');
    }
  });

  it('requires explicit true originality and terms acceptance on submission', () => {
    expect(
      SubmitAuthorArticleRequestSchema.safeParse({
        originalityAccepted: true,
        termsAccepted: true,
      }).success,
    ).toBe(true);

    expect(
      SubmitAuthorArticleRequestSchema.safeParse({
        originalityAccepted: false,
        termsAccepted: true,
      }).success,
    ).toBe(false);

    expect(
      SubmitAuthorArticleRequestSchema.safeParse({
        originalityAccepted: true,
        termsAccepted: false,
      }).success,
    ).toBe(false);
  });
});
