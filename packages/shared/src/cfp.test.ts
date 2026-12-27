import { describe, expect, it } from 'vitest';
import {
  CreateCfpRequestSchema,
  UpdateCfpRequestSchema,
} from './cfp.js';
import { TiptapDocSchema } from './articles.js';

describe('CFP and article shared schemas', () => {
  it('validates a valid Call for Papers creation request', () => {
    const parsed = CreateCfpRequestSchema.safeParse({
      title: 'Volume 1, Issue 1 — Contemporary Constitutionalism',
      description:
        'Inviting original research articles from Indian law students examining federalism and fundamental rights.',
      themes: ['Constitutional Law', 'Digital Privacy'],
      guidelines:
        'Articles should be written directly in the online editor with proper legal citations and structured sections.',
      submissionDeadline: '2027-02-28T23:59:59.000Z',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.status).toBe('draft');
    }
  });

  it('rejects invalid slugs and empty themes on CFP creation', () => {
    const parsed = CreateCfpRequestSchema.safeParse({
      title: 'Call Title Here',
      slug: 'Bad Slug!',
      description: 'Valid description text with enough characters to pass.',
      themes: [],
      guidelines: 'Valid guidelines text with enough characters to pass.',
      submissionDeadline: 'not-a-date',
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const fields = Object.keys(parsed.error.flatten().fieldErrors);
      expect(fields).toContain('slug');
      expect(fields).toContain('themes');
      expect(fields).toContain('submissionDeadline');
    }
  });

  it('allows partial CFP updates', () => {
    const parsed = UpdateCfpRequestSchema.safeParse({ status: 'open' });
    expect(parsed.success).toBe(true);
  });

  it('validates minimal Tiptap JSON documents', () => {
    const parsed = TiptapDocSchema.safeParse({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Introduction' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'Legal analysis text.' }] },
      ],
    });
    expect(parsed.success).toBe(true);
  });
});
