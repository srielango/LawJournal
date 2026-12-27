import { describe, expect, it } from 'vitest';
import {
  canAuthorEditArticleStatus,
  type AdminUserSummary,
  type AuthorArticleSummary,
  type TiptapDoc,
  type UserRole,
} from '@lawjournal/shared';
import { createApp } from './app.js';
import type {
  AuthorArticleRecord,
  AuthorArticleRepository,
  CreateDraftInput,
  SaveArticleDraftInput,
  TransitionArticleStatusInput,
} from './ports/author-article-repository.js';
import type {
  AuditLogInput,
  AuthorProfileRecord,
  AuthRepository,
  CreateUserWithProfileInput,
  SessionRecord,
  UpdateAuthorProfileInput,
  UserRecord,
} from './ports/auth-repository.js';
import type { HealthRepository } from './ports/health-repository.js';

class InMemoryAuthRepository implements AuthRepository {
  usersById = new Map<string, UserRecord>();
  profilesByUserId = new Map<string, AuthorProfileRecord>();
  sessionsByTokenHash = new Map<string, SessionRecord>();
  auditLogs: AuditLogInput[] = [];

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    for (const u of this.usersById.values()) if (u.email === email) return { ...u };
    return null;
  }
  async findUserById(id: string): Promise<UserRecord | null> {
    const u = this.usersById.get(id);
    return u ? { ...u } : null;
  }
  async findProfileByUserId(id: string): Promise<AuthorProfileRecord | null> {
    const p = this.profilesByUserId.get(id);
    return p ? { ...p } : null;
  }
  async createUserWithProfileAndSession(input: CreateUserWithProfileInput): Promise<void> {
    this.usersById.set(input.user.id, { ...input.user });
    this.profilesByUserId.set(input.profile.userId, { ...input.profile });
    this.sessionsByTokenHash.set(input.session.tokenHash, { ...input.session });
    this.auditLogs.push({ ...input.auditLog });
  }
  async createSession(session: SessionRecord): Promise<void> {
    this.sessionsByTokenHash.set(session.tokenHash, { ...session });
  }
  async findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const s = this.sessionsByTokenHash.get(tokenHash);
    return s ? { ...s } : null;
  }
  async revokeSessionByTokenHash(tokenHash: string, revokedAt: string): Promise<void> {
    const s = this.sessionsByTokenHash.get(tokenHash);
    if (s) this.sessionsByTokenHash.set(tokenHash, { ...s, revokedAt });
  }
  async upsertProfile(input: UpdateAuthorProfileInput): Promise<AuthorProfileRecord> {
    const record: AuthorProfileRecord = {
      ...input,
      createdAt: input.updatedAt,
    };
    this.profilesByUserId.set(input.userId, record);
    return { ...record };
  }
  async recordAuditLog(input: AuditLogInput): Promise<void> {
    this.auditLogs.push({ ...input });
  }
  async listUsers(): Promise<AdminUserSummary[]> {
    return [];
  }
  async findAdminUserSummaryById(): Promise<AdminUserSummary | null> {
    return null;
  }
  async countUsersByRole(_role: UserRole): Promise<number> {
    return 0;
  }
  async updateUserRoleWithAudit(): Promise<void> {}
}

class InMemoryAuthorArticleRepository implements AuthorArticleRepository {
  records = new Map<string, AuthorArticleRecord>();
  auditLogs: AuditLogInput[] = [];

  async listByAuthor(authorId: string): Promise<AuthorArticleSummary[]> {
    return [...this.records.values()]
      .filter((r) => r.authorId === authorId)
      .map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        subjectCategory: r.subjectCategory,
        citationStyle: r.citationStyle,
        status: r.status,
        callForPapersId: r.callForPapersId,
        wordCount: r.wordCount,
        coauthorCount: r.coauthors.length,
        revisionCount: r.revisions.length,
        hasAssignedReviewer: r.hasAssignedReviewer,
        canEdit: canAuthorEditArticleStatus(r.status, r.hasAssignedReviewer),
        submittedAt: r.submittedAt,
        publishedAt: r.publishedAt,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      }));
  }

  async findById(articleId: string): Promise<AuthorArticleRecord | null> {
    const r = this.records.get(articleId);
    return r ? structuredClone(r) : null;
  }

  async slugExists(slug: string): Promise<boolean> {
    for (const r of this.records.values()) if (r.slug === slug) return true;
    return false;
  }

  async createDraft(input: CreateDraftInput): Promise<void> {
    this.records.set(input.article.id, {
      ...input.article,
      originalityAccepted: false,
      originalityAcceptedAt: null,
      termsAccepted: false,
      termsAcceptedAt: null,
      submittedAt: null,
      publishedAt: null,
      contentJson: input.revision.contentJson,
      referencesText: input.revision.referencesText,
      wordCount: input.revision.wordCount,
      currentRevisionNumber: input.revision.revisionNumber,
      currentRevisionCreatedAt: input.revision.createdAt,
      coauthors: input.coauthors.map((c) => ({
        id: c.id,
        fullName: c.fullName,
        college: c.college,
        email: c.email,
        sortOrder: c.sortOrder,
      })),
      revisions: [
        {
          id: input.revision.id,
          revisionNumber: input.revision.revisionNumber,
          title: input.revision.title,
          wordCount: input.revision.wordCount,
          createdAt: input.revision.createdAt,
        },
      ],
      hasAssignedReviewer: false,
      feedback: [],
    });
    this.auditLogs.push({ ...input.auditLog });
  }

  async saveDraft(input: SaveArticleDraftInput): Promise<void> {
    const record = this.records.get(input.articleId);
    if (!record) return;

    record.title = input.articlePatch.title;
    record.abstract = input.articlePatch.abstract;
    record.keywords = input.articlePatch.keywords;
    record.subjectCategory = input.articlePatch.subjectCategory;
    record.citationStyle = input.articlePatch.citationStyle;
    record.callForPapersId = input.articlePatch.callForPapersId;
    record.currentRevisionId = input.articlePatch.currentRevisionId;
    record.updatedAt = input.articlePatch.updatedAt;

    const revAction = input.revisionAction;
    if (revAction.mode === 'update') {
      record.contentJson = revAction.contentJson;
      record.referencesText = revAction.referencesText;
      record.wordCount = revAction.wordCount;
      record.revisions = record.revisions.map((rev) =>
        rev.id === revAction.revisionId
          ? {
              ...rev,
              title: revAction.title,
              wordCount: revAction.wordCount,
            }
          : rev,
      );
    } else {
      record.contentJson = revAction.contentJson;
      record.referencesText = revAction.referencesText;
      record.wordCount = revAction.wordCount;
      record.currentRevisionNumber = revAction.revisionNumber;
      record.currentRevisionCreatedAt = revAction.createdAt;
      record.revisions = [
        {
          id: revAction.id,
          revisionNumber: revAction.revisionNumber,
          title: revAction.title,
          wordCount: revAction.wordCount,
          createdAt: revAction.createdAt,
        },
        ...record.revisions,
      ];
    }

    if (input.replaceCoauthors !== undefined) {
      record.coauthors = input.replaceCoauthors.map((c) => ({
        id: c.id,
        fullName: c.fullName,
        college: c.college,
        email: c.email,
        sortOrder: c.sortOrder,
      }));
    }

    this.auditLogs.push({ ...input.auditLog });
  }

  async transitionStatus(input: TransitionArticleStatusInput): Promise<void> {
    const record = this.records.get(input.articleId);
    if (!record) return;
    record.status = input.status;
    record.updatedAt = input.updatedAt;
    if (input.originalityAccepted !== undefined) {
      record.originalityAccepted = input.originalityAccepted;
    }
    if (input.originalityAcceptedAt !== undefined) {
      record.originalityAcceptedAt = input.originalityAcceptedAt;
    }
    if (input.termsAccepted !== undefined) record.termsAccepted = input.termsAccepted;
    if (input.termsAcceptedAt !== undefined) record.termsAcceptedAt = input.termsAcceptedAt;
    if (input.submittedAt !== undefined) record.submittedAt = input.submittedAt;
    this.auditLogs.push({ ...input.auditLog });
  }
}

const okHealthRepo: HealthRepository = { ping: async () => true };

function makeRichDoc(wordCountTarget: number): TiptapDoc {
  const words = Array.from({ length: wordCountTarget }, (_, i) => `word${i + 1}`).join(' ');
  return {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Analysis' }] },
      { type: 'paragraph', content: [{ type: 'text', text: words }] },
    ],
  };
}

function extractCookie(res: Response): string {
  const match = (res.headers.get('set-cookie') ?? '').match(/lj_session=([^;]+)/);
  if (!match?.[1]) throw new Error('Missing lj_session cookie');
  return `lj_session=${match[1]}`;
}

async function registerAuthor(
  app: ReturnType<typeof createApp>,
  email: string,
  fullName: string,
): Promise<string> {
  const res = await app.request('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      email,
      password: 'StrongPassword!123',
      fullName,
      college: 'NLU Delhi',
      collegeId: 'NLUD-100',
      mobile: '9876543210',
    }),
  });
  return extractCookie(res);
}

describe('Author Portal articles API', () => {
  it('enforces authentication and ownership isolation', async () => {
    const authRepo = new InMemoryAuthRepository();
    const authorArticleRepo = new InMemoryAuthorArticleRepository();
    const app = createApp({ healthRepo: okHealthRepo, authRepo, authorArticleRepo });

    expect((await app.request('/api/author/articles')).status).toBe(401);

    const cookieA = await registerAuthor(app, 'a@law.edu', 'Author A');
    const cookieB = await registerAuthor(app, 'b@law.edu', 'Author B');

    const createRes = await app.request('/api/author/articles', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookieA },
      body: JSON.stringify({ title: 'Article A Draft' }),
    });
    expect(createRes.status).toBe(201);
    const articleId = ((await createRes.json()) as { article: { id: string } }).article.id;

    // Author B cannot read, edit, submit, or withdraw Author A's article
    expect(
      (await app.request(`/api/author/articles/${articleId}`, { headers: { cookie: cookieB } }))
        .status,
    ).toBe(403);
    expect(
      (
        await app.request(`/api/author/articles/${articleId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: cookieB },
          body: JSON.stringify({ title: 'Hijacked' }),
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request(`/api/author/articles/${articleId}/submit`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: cookieB },
          body: JSON.stringify({ originalityAccepted: true, termsAccepted: true }),
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request(`/api/author/articles/${articleId}/withdraw`, {
          method: 'POST',
          headers: { cookie: cookieB },
        })
      ).status,
    ).toBe(403);
  });

  it('saves drafts with co-authors, validates completeness & originality on submit, and locks editing when first reviewer is assigned', async () => {
    let currentTime = new Date('2026-12-27T10:00:00.000Z');
    const authRepo = new InMemoryAuthRepository();
    const authorArticleRepo = new InMemoryAuthorArticleRepository();
    const app = createApp({
      healthRepo: okHealthRepo,
      authRepo,
      authorArticleRepo,
      authServiceOptions: { now: () => currentTime },
    });

    const cookie = await registerAuthor(app, 'writer@law.edu', 'Ananya Sharma');

    // Create minimal draft
    const createRes = await app.request('/api/author/articles', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ title: 'Digital Rights and Article 21' }),
    });
    expect(createRes.status).toBe(201);
    const createdId = ((await createRes.json()) as { article: { id: string } }).article.id;

    // Incomplete submission rejected with 400
    const incompleteSubmit = await app.request(`/api/author/articles/${createdId}/submit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ originalityAccepted: true, termsAccepted: true }),
    });
    expect(incompleteSubmit.status).toBe(400);

    // Populate full draft + co-author metadata
    const updateRes = await app.request(`/api/author/articles/${createdId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        abstract:
          'This article analyzes evolving proportionality jurisprudence under Article 21 of the Indian Constitution.',
        keywords: ['Privacy', 'Article 21', 'privacy'],
        subjectCategory: 'Constitutional Law',
        citationStyle: 'ili',
        contentJson: makeRichDoc(60),
        referencesText: 'K.S. Puttaswamy v. Union of India, (2017) 10 SCC 1.',
        coauthors: [
          {
            fullName: 'Rohan Verma',
            college: 'NALSAR Hyderabad',
            email: 'rohan@nalsar.ac.in',
          },
        ],
      }),
    });
    expect(updateRes.status).toBe(200);
    const updated = (await updateRes.json()) as {
      article: { wordCount: number; keywords: string[]; coauthors: Array<{ fullName: string }> };
    };
    expect(updated.article.wordCount).toBe(61); // "Analysis" + 60 words
    expect(updated.article.keywords).toEqual(['Privacy', 'Article 21']); // Deduplicated
    expect(updated.article.coauthors[0]?.fullName).toBe('Rohan Verma');

    // Originality false rejected with 400
    const badSubmit = await app.request(`/api/author/articles/${createdId}/submit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ originalityAccepted: false, termsAccepted: true }),
    });
    expect(badSubmit.status).toBe(400);

    // Valid submit succeeds
    const submitRes = await app.request(`/api/author/articles/${createdId}/submit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ originalityAccepted: true, termsAccepted: true }),
    });
    expect(submitRes.status).toBe(200);
    const submitted = (await submitRes.json()) as {
      article: { status: string; canEdit: boolean };
    };
    expect(submitted.article.status).toBe('submitted');
    expect(submitted.article.canEdit).toBe(true);

    // Editing STILL allowed in `submitted` before any reviewer is assigned
    const editBeforeReview = await app.request(`/api/author/articles/${createdId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ title: 'Digital Rights and Article 21 (Polished)' }),
    });
    expect(editBeforeReview.status).toBe(200);

    // Simulate first reviewer assignment -> editing locks IMMEDIATELY (PO Decision #1)
    const stored = authorArticleRepo.records.get(createdId)!;
    stored.hasAssignedReviewer = true;

    const lockedEdit = await app.request(`/api/author/articles/${createdId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ title: 'Should Fail' }),
    });
    expect(lockedEdit.status).toBe(409);

    // Simulate revision request with anonymous feedback & new revision snapshot on edit
    currentTime = new Date('2026-12-28T10:00:00.000Z');
    stored.hasAssignedReviewer = false;
    stored.status = 'revision_requested';
    stored.feedback = [
      {
        recommendation: 'minor_revision',
        commentsToAuthor: 'Expand discussion of comparative EU standards.',
        submittedAt: '2026-12-27T18:00:00.000Z',
      },
    ];

    const revisionEdit = await app.request(`/api/author/articles/${createdId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ contentJson: makeRichDoc(80) }),
    });
    expect(revisionEdit.status).toBe(200);
    const revised = (await revisionEdit.json()) as {
      article: { revisionCount: number; wordCount: number; feedback: unknown[] };
    };
    expect(revised.article.revisionCount).toBe(2);
    expect(revised.article.wordCount).toBe(81);
    expect(revised.article.feedback).toHaveLength(1);

    // Resubmit transitions back to `submitted` and logs `article.resubmitted`
    const resubmitRes = await app.request(`/api/author/articles/${createdId}/submit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ originalityAccepted: true, termsAccepted: true }),
    });
    expect(resubmitRes.status).toBe(200);
    expect(authorArticleRepo.auditLogs.some((l) => l.action === 'article.resubmitted')).toBe(true);

    // Cannot withdraw once published
    stored.status = 'published';
    const withdrawPublished = await app.request(`/api/author/articles/${createdId}/withdraw`, {
      method: 'POST',
      headers: { cookie },
    });
    expect(withdrawPublished.status).toBe(409);

    // Can withdraw when submitted
    stored.status = 'submitted';
    const withdrawSubmitted = await app.request(`/api/author/articles/${createdId}/withdraw`, {
      method: 'POST',
      headers: { cookie },
    });
    expect(withdrawSubmitted.status).toBe(200);
  });
});
