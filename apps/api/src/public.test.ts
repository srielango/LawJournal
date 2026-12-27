import { describe, expect, it } from 'vitest';
import type {
  AdminUserSummary,
  CallForPapersStatus,
  PublishedArticleDetail,
  PublishedArticleSummary,
  UserRole,
} from '@lawjournal/shared';
import { createApp } from './app.js';
import type {
  AuditLogInput,
  AuthorProfileRecord,
  AuthRepository,
  CreateUserWithProfileInput,
  SessionRecord,
  UpdateAuthorProfileInput,
  UserRecord,
} from './ports/auth-repository.js';
import type {
  CfpRecord,
  CfpRepository,
  CfpUpdatePatch,
} from './ports/cfp-repository.js';
import type { HealthRepository } from './ports/health-repository.js';
import type {
  PublishedArticleFilters,
  PublishedArticleRepository,
} from './ports/published-article-repository.js';

class InMemoryAuthRepository implements AuthRepository {
  usersById = new Map<string, UserRecord>();
  profilesByUserId = new Map<string, AuthorProfileRecord>();
  sessionsByTokenHash = new Map<string, SessionRecord>();
  auditLogs: AuditLogInput[] = [];

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    for (const user of this.usersById.values()) {
      if (user.email === email) return { ...user };
    }
    return null;
  }

  async findUserById(userId: string): Promise<UserRecord | null> {
    const user = this.usersById.get(userId);
    return user ? { ...user } : null;
  }

  async findProfileByUserId(userId: string): Promise<AuthorProfileRecord | null> {
    const profile = this.profilesByUserId.get(userId);
    return profile ? { ...profile } : null;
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
    const session = this.sessionsByTokenHash.get(tokenHash);
    return session ? { ...session } : null;
  }

  async revokeSessionByTokenHash(tokenHash: string, revokedAt: string): Promise<void> {
    const session = this.sessionsByTokenHash.get(tokenHash);
    if (session) this.sessionsByTokenHash.set(tokenHash, { ...session, revokedAt });
  }

  async upsertProfile(input: UpdateAuthorProfileInput): Promise<AuthorProfileRecord> {
    const updated: AuthorProfileRecord = {
      userId: input.userId,
      fullName: input.fullName,
      college: input.college,
      collegeId: input.collegeId,
      mobile: input.mobile,
      bio: input.bio,
      createdAt: input.updatedAt,
      updatedAt: input.updatedAt,
    };
    this.profilesByUserId.set(input.userId, updated);
    return { ...updated };
  }

  async recordAuditLog(input: AuditLogInput): Promise<void> {
    this.auditLogs.push({ ...input });
  }

  async listUsers(filter?: { role?: UserRole }): Promise<AdminUserSummary[]> {
    return [...this.usersById.values()]
      .filter((u) => !filter?.role || u.role === filter.role)
      .map((u) => {
        const profile = this.profilesByUserId.get(u.id);
        return {
          id: u.id,
          name: profile?.fullName ?? u.email,
          email: u.email,
          role: u.role,
          college: profile?.college ?? '',
          createdAt: u.createdAt,
        };
      });
  }

  async findAdminUserSummaryById(userId: string): Promise<AdminUserSummary | null> {
    const u = this.usersById.get(userId);
    if (!u) return null;
    const profile = this.profilesByUserId.get(u.id);
    return {
      id: u.id,
      name: profile?.fullName ?? u.email,
      email: u.email,
      role: u.role,
      college: profile?.college ?? '',
      createdAt: u.createdAt,
    };
  }

  async countUsersByRole(role: UserRole): Promise<number> {
    let count = 0;
    for (const u of this.usersById.values()) {
      if (u.role === role) count += 1;
    }
    return count;
  }

  async updateUserRoleWithAudit(
    userId: string,
    role: UserRole,
    updatedAt: string,
    auditLog: AuditLogInput,
  ): Promise<void> {
    const u = this.usersById.get(userId);
    if (u) {
      this.usersById.set(userId, { ...u, role, updatedAt });
    }
    this.auditLogs.push({ ...auditLog });
  }
}

class InMemoryCfpRepository implements CfpRepository {
  records = new Map<string, CfpRecord>();
  auditLogs: AuditLogInput[] = [];

  async listByStatuses(statuses: readonly CallForPapersStatus[]): Promise<CfpRecord[]> {
    return [...this.records.values()]
      .filter((r) => statuses.includes(r.status))
      .sort((a, b) => a.submissionDeadline.localeCompare(b.submissionDeadline));
  }

  async listAll(): Promise<CfpRecord[]> {
    return [...this.records.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async findById(id: string): Promise<CfpRecord | null> {
    const row = this.records.get(id);
    return row ? { ...row } : null;
  }

  async findBySlug(slug: string): Promise<CfpRecord | null> {
    for (const row of this.records.values()) {
      if (row.slug === slug) return { ...row };
    }
    return null;
  }

  async createWithAudit(record: CfpRecord, auditLog: AuditLogInput): Promise<void> {
    this.records.set(record.id, { ...record });
    this.auditLogs.push({ ...auditLog });
  }

  async updateWithAudit(
    id: string,
    patch: CfpUpdatePatch,
    auditLog: AuditLogInput,
  ): Promise<CfpRecord | null> {
    const existing = this.records.get(id);
    if (!existing) return null;
    const updated: CfpRecord = {
      ...existing,
      ...patch,
    };
    this.records.set(id, updated);
    this.auditLogs.push({ ...auditLog });
    return { ...updated };
  }
}

class InMemoryPublishedArticleRepository implements PublishedArticleRepository {
  constructor(private readonly items: PublishedArticleDetail[]) {}

  async listPublished(filters?: PublishedArticleFilters): Promise<PublishedArticleSummary[]> {
    return this.items
      .filter((item) => {
        if (filters?.subjectCategory && item.subjectCategory !== filters.subjectCategory) {
          return false;
        }
        if (filters?.callForPapersId && item.callForPapersId !== filters.callForPapersId) {
          return false;
        }
        return true;
      })
      .map(({ contentJson: _c, referencesText: _r, callForPapersId: _cfp, ...summary }) => summary);
  }

  async findPublishedBySlug(slug: string): Promise<PublishedArticleDetail | null> {
    return this.items.find((item) => item.slug === slug) ?? null;
  }
}

const okHealthRepo: HealthRepository = { ping: async () => true };

function extractCookie(res: Response): string {
  const header = res.headers.get('set-cookie') ?? '';
  const match = header.match(/lj_session=([^;]+)/);
  if (!match?.[1]) throw new Error('Missing lj_session cookie');
  return `lj_session=${match[1]}`;
}

async function registerUser(
  app: ReturnType<typeof createApp>,
  authRepo: InMemoryAuthRepository,
  email: string,
  role: UserRecord['role'] = 'author',
): Promise<string> {
  const res = await app.request('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      email,
      password: 'StrongPassword!123',
      fullName: 'Test User',
      college: 'National Law School',
      collegeId: 'NLS-001',
      mobile: '9876543210',
    }),
  });
  const body = (await res.json()) as { user: { id: string } };
  if (role !== 'author') {
    const stored = authRepo.usersById.get(body.user.id)!;
    authRepo.usersById.set(body.user.id, { ...stored, role });
  }
  return extractCookie(res);
}

describe('Calls for Papers API (public & admin RBAC)', () => {
  it('allows only moderator_admin and admin to manage CFPs and hides drafts publicly', async () => {
    const authRepo = new InMemoryAuthRepository();
    const cfpRepo = new InMemoryCfpRepository();
    const app = createApp({ healthRepo: okHealthRepo, authRepo, cfpRepo });

    const authorCookie = await registerUser(app, authRepo, 'author@law.edu', 'author');
    const modCookie = await registerUser(app, authRepo, 'mod@law.edu', 'moderator');
    const adminCookie = await registerUser(app, authRepo, 'admin@law.edu', 'moderator_admin');

    const payload = {
      title: 'Volume 1, Issue 1 — Constitutional Futures',
      description:
        'Inviting original legal research papers analyzing constitutional jurisprudence in India.',
      themes: ['Constitutional Law', 'Administrative Law'],
      guidelines:
        'Submit original student research directly through the Law Journal online editor with citations.',
      submissionDeadline: '2027-03-31T23:59:59.000Z',
      status: 'draft',
    };

    // Unauthenticated, author, and regular moderator cannot create CFPs
    expect(
      (
        await app.request('/api/admin/cfp', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        })
      ).status,
    ).toBe(401);

    expect(
      (
        await app.request('/api/admin/cfp', {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: authorCookie },
          body: JSON.stringify(payload),
        })
      ).status,
    ).toBe(403);

    expect(
      (
        await app.request('/api/admin/cfp', {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: modCookie },
          body: JSON.stringify(payload),
        })
      ).status,
    ).toBe(403);

    // Moderator Admin creates draft CFP
    const createRes = await app.request('/api/admin/cfp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie },
      body: JSON.stringify(payload),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      callForPapers: { id: string; slug: string; status: string };
    };
    expect(created.callForPapers.status).toBe('draft');

    // Duplicate slug rejected
    const dupRes = await app.request('/api/admin/cfp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie },
      body: JSON.stringify({ ...payload, slug: created.callForPapers.slug }),
    });
    expect(dupRes.status).toBe(409);

    // Draft CFP is hidden from public list and detail
    const pubListDraft = await app.request('/api/cfp');
    expect(((await pubListDraft.json()) as { items: unknown[] }).items).toHaveLength(0);
    expect((await app.request(`/api/cfp/${created.callForPapers.slug}`)).status).toBe(404);

    // Publish CFP (status -> open)
    const openRes = await app.request(`/api/admin/cfp/${created.callForPapers.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: adminCookie },
      body: JSON.stringify({ status: 'open' }),
    });
    expect(openRes.status).toBe(200);

    // Now visible publicly
    const pubListOpen = await app.request('/api/cfp');
    const pubItems = ((await pubListOpen.json()) as { items: Array<{ slug: string }> }).items;
    expect(pubItems).toHaveLength(1);
    expect(pubItems[0]?.slug).toBe(created.callForPapers.slug);

    const pubDetail = await app.request(`/api/cfp/${created.callForPapers.slug}`);
    expect(pubDetail.status).toBe(200);
    expect(cfpRepo.auditLogs.length).toBe(2);
  });
});

describe('Published articles public API', () => {
  it('filters published articles and strictly exposes only fullName and college for authors', async () => {
    const sampleArticle: PublishedArticleDetail = {
      id: 'art-1',
      slug: 'digital-privacy-article-21',
      title: 'Digital Privacy under Article 21',
      abstract: 'An examination of proportionality standards in Indian privacy jurisprudence.',
      keywords: ['Privacy', 'Article 21'],
      subjectCategory: 'Constitutional Law',
      citationStyle: 'ili',
      authors: [
        // Simulate accidental extra fields arriving from repo layer
        {
          fullName: 'Ananya Sharma',
          college: 'NLUD',
          email: 'secret@law.edu',
          mobile: '9999999999',
          collegeId: 'SECRET-ID',
        } as unknown as { fullName: string; college: string },
      ],
      publishedAt: '2026-12-01T10:00:00.000Z',
      wordCount: 3200,
      contentJson: {
        type: 'doc',
        content: [
          { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Introduction' }] },
          { type: 'paragraph', content: [{ type: 'text', text: 'Privacy is a fundamental right.' }] },
        ],
      },
      referencesText: 'K.S. Puttaswamy v. Union of India, (2017) 10 SCC 1.',
      callForPapersId: 'cfp-1',
    };

    const app = createApp({
      healthRepo: okHealthRepo,
      publishedArticleRepo: new InMemoryPublishedArticleRepository([sampleArticle]),
    });

    const listRes = await app.request('/api/articles?subject=Constitutional%20Law');
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      items: Array<{ slug: string; authors: Array<Record<string, unknown>> }>;
    };
    expect(listBody.items).toHaveLength(1);
    const author = listBody.items[0]?.authors[0];
    expect(author).toEqual({ fullName: 'Ananya Sharma', college: 'NLUD' });
    expect(author).not.toHaveProperty('email');
    expect(author).not.toHaveProperty('mobile');
    expect(author).not.toHaveProperty('collegeId');

    const emptyFilter = await app.request('/api/articles?subject=Criminal%20Law');
    expect(((await emptyFilter.json()) as { items: unknown[] }).items).toHaveLength(0);

    const detailRes = await app.request('/api/articles/digital-privacy-article-21');
    expect(detailRes.status).toBe(200);
    const detailBody = (await detailRes.json()) as {
      article: { authors: Array<Record<string, unknown>>; referencesText: string };
    };
    expect(detailBody.article.authors[0]).toEqual({
      fullName: 'Ananya Sharma',
      college: 'NLUD',
    });
    expect(detailBody.article.referencesText).toContain('Puttaswamy');

    expect((await app.request('/api/articles/missing-slug')).status).toBe(404);
  });
});
