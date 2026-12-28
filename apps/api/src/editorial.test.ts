import { describe, expect, it } from 'vitest';
import type {
  AdminUserSummary,
  ArticleStatus,
  AuditLogEntry,
  EditorialArticleDetail,
  EditorialArticleSummary,
  EditorialReviewerOption,
  ReviewerAssignmentDetail,
  ReviewerAssignmentSummary,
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
  CreateAssignmentInput,
  EditorialRepository,
  EditorialTransitionInput,
  ReviewerAssignmentOwnershipRecord,
  SaveReviewInput,
} from './ports/editorial-repository.js';
import type { EmailMessage, EmailSender } from './ports/email-sender.js';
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
    const rec: AuthorProfileRecord = { ...input, createdAt: input.updatedAt };
    this.profilesByUserId.set(input.userId, rec);
    return { ...rec };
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

class InMemoryEditorialRepository implements EditorialRepository {
  articles = new Map<string, EditorialArticleDetail>();
  auditLogs: AuditLogEntry[] = [];

  constructor(private readonly authRepo: InMemoryAuthRepository) {}

  async listArticlesForEditorial(statusFilter?: ArticleStatus): Promise<EditorialArticleSummary[]> {
    return [...this.articles.values()]
      .filter((a) => (statusFilter ? a.status === statusFilter : a.status !== 'draft'))
      .map(({ abstract: _a, keywords: _k, callForPapersId: _cfp, primaryAuthorEmail: _e, coauthors: _co, revisionId: _rid, revisionNumber: _rn, contentJson: _cj, referencesText: _rt, assignments: _asg, ...summary }) => summary);
  }

  async findArticleForEditorial(articleId: string): Promise<EditorialArticleDetail | null> {
    const a = this.articles.get(articleId);
    return a ? structuredClone(a) : null;
  }

  async listEligibleReviewers(): Promise<EditorialReviewerOption[]> {
    return [...this.authRepo.usersById.values()]
      .filter((u) => u.role !== 'author')
      .map((u) => ({
        id: u.id,
        name: this.authRepo.profilesByUserId.get(u.id)?.fullName ?? u.email,
        email: u.email,
        role: u.role,
        college: this.authRepo.profilesByUserId.get(u.id)?.college ?? '',
      }));
  }

  async findUserEmailById(userId: string): Promise<string | null> {
    return this.authRepo.usersById.get(userId)?.email ?? null;
  }

  async findActiveAssignment(articleId: string, reviewerId: string) {
    const a = this.articles.get(articleId);
    const match = a?.assignments.find((x) => x.reviewerId === reviewerId);
    return match ? { id: match.id, status: match.status } : null;
  }

  async createAssignmentWithAudit(input: CreateAssignmentInput): Promise<void> {
    const article = this.articles.get(input.assignment.articleId);
    if (!article) return;
    const reviewer = this.authRepo.usersById.get(input.assignment.reviewerId);
    const reviewerProfile = this.authRepo.profilesByUserId.get(input.assignment.reviewerId);
    article.assignments.push({
      id: input.assignment.id,
      articleId: input.assignment.articleId,
      reviewerId: input.assignment.reviewerId,
      reviewerName: reviewerProfile?.fullName ?? reviewer?.email ?? 'Reviewer',
      reviewerEmail: reviewer?.email ?? 'unknown@example.com',
      status: input.assignment.status,
      dueDate: input.assignment.dueDate,
      assignedAt: input.assignment.assignedAt,
      completedAt: null,
      review: null,
    });
    article.activeAssignmentCount += 1;
    if (input.transitionArticleToInProgress) article.status = 'in_progress';
    article.updatedAt = input.updatedAt;
    this.auditLogs.push({
      ...input.auditLog,
      metadata: input.auditLog.metadata ?? null,
    });
  }

  async transitionArticleWithAudit(input: EditorialTransitionInput): Promise<void> {
    const article = this.articles.get(input.articleId);
    if (!article) return;
    article.status = input.status;
    article.updatedAt = input.updatedAt;
    if (input.publishedAt !== undefined) article.publishedAt = input.publishedAt;
    if (input.cancelActiveAssignments) {
      article.assignments = article.assignments.map((a) =>
        a.status === 'assigned' || a.status === 'in_progress'
          ? { ...a, status: 'cancelled' }
          : a,
      );
      article.activeAssignmentCount = 0;
    }
    this.auditLogs.push({
      ...input.auditLog,
      metadata: input.auditLog.metadata ?? null,
    });
  }

  async listAssignmentsForReviewer(reviewerId: string): Promise<ReviewerAssignmentSummary[]> {
    const out: ReviewerAssignmentSummary[] = [];
    for (const article of this.articles.values()) {
      for (const a of article.assignments) {
        if (a.reviewerId === reviewerId && a.status !== 'cancelled') {
          // Intentionally leak extra author fields here to verify service-layer redaction!
          out.push({
            assignmentId: a.id,
            articleId: article.id,
            title: article.title,
            subjectCategory: article.subjectCategory,
            citationStyle: article.citationStyle,
            wordCount: article.wordCount,
            articleStatus: article.status,
            assignmentStatus: a.status,
            dueDate: a.dueDate,
            assignedAt: a.assignedAt,
            completedAt: a.completedAt,
            myRecommendation: a.review?.recommendation ?? null,
            authorName: 'LEAKED_AUTHOR_NAME',
            authorEmail: 'leaked@law.edu',
          } as unknown as ReviewerAssignmentSummary);
        }
      }
    }
    return out;
  }

  async findAssignmentForReviewer(
    assignmentId: string,
  ): Promise<ReviewerAssignmentOwnershipRecord | null> {
    for (const article of this.articles.values()) {
      const a = article.assignments.find((x) => x.id === assignmentId);
      if (a) {
        // Intentionally inject leaked PII to prove double-blind allowlist projection strips it.
        const detail = {
          assignmentId: a.id,
          articleId: article.id,
          title: article.title,
          subjectCategory: article.subjectCategory,
          citationStyle: article.citationStyle,
          wordCount: article.wordCount,
          articleStatus: article.status,
          assignmentStatus: a.status,
          dueDate: a.dueDate,
          assignedAt: a.assignedAt,
          completedAt: a.completedAt,
          myRecommendation: a.review?.recommendation ?? null,
          revisionId: article.revisionId,
          revisionNumber: article.revisionNumber,
          abstract: article.abstract,
          keywords: article.keywords,
          contentJson: article.contentJson,
          referencesText: article.referencesText,
          myReview: a.review
            ? {
                id: a.review.id,
                recommendation: a.review.recommendation,
                commentsToAuthor: a.review.commentsToAuthor,
                confidentialCommentsToEditor: a.review.confidentialCommentsToEditor,
                submittedAt: a.review.submittedAt,
                updatedAt: a.review.updatedAt,
              }
            : null,
          primaryAuthorName: article.primaryAuthorName,
          primaryAuthorEmail: article.primaryAuthorEmail,
          coauthors: article.coauthors,
        } as unknown as ReviewerAssignmentDetail;

        return {
          assignmentId: a.id,
          articleId: article.id,
          reviewerId: a.reviewerId,
          assignmentStatus: a.status,
          currentRevisionId: article.revisionId,
          detail,
        };
      }
    }
    return null;
  }

  async saveReviewWithAudit(input: SaveReviewInput): Promise<void> {
    const article = this.articles.get(input.review.articleId);
    const assignment = article?.assignments.find((a) => a.id === input.review.assignmentId);
    if (!article || !assignment) return;
    assignment.status = 'completed';
    assignment.completedAt = input.assignmentCompletedAt;
    assignment.review = {
      ...input.review,
      reviewerName: assignment.reviewerName,
    };
    article.completedReviewCount = article.assignments.filter((a) => a.review).length;
    article.activeAssignmentCount = article.assignments.filter(
      (a) => a.status === 'assigned' || a.status === 'in_progress',
    ).length;
    this.auditLogs.push({
      ...input.auditLog,
      metadata: input.auditLog.metadata ?? null,
    });
  }

  async listAuditLogs(): Promise<AuditLogEntry[]> {
    return [...this.auditLogs].reverse();
  }
}

class SpyEmailSender implements EmailSender {
  sent: EmailMessage[] = [];
  async send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
  }
}

const okHealthRepo: HealthRepository = { ping: async () => true };

function extractCookie(res: Response): string {
  const match = (res.headers.get('set-cookie') ?? '').match(/lj_session=([^;]+)/);
  if (!match?.[1]) throw new Error('Missing lj_session cookie');
  return `lj_session=${match[1]}`;
}

async function createUserWithRole(
  app: ReturnType<typeof createApp>,
  authRepo: InMemoryAuthRepository,
  email: string,
  fullName: string,
  role: UserRole,
) {
  const res = await app.request('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      email,
      password: 'StrongPassword!123',
      fullName,
      college: 'NLU Delhi',
      collegeId: 'NLUD-999',
      mobile: '9876543210',
    }),
  });
  const body = (await res.json()) as { user: { id: string } };
  const stored = authRepo.usersById.get(body.user.id)!;
  authRepo.usersById.set(body.user.id, { ...stored, role });
  return { id: body.user.id, cookie: extractCookie(res) };
}

function seedSubmittedArticle(repo: InMemoryEditorialRepository): EditorialArticleDetail {
  const article: EditorialArticleDetail = {
    id: 'art-1',
    slug: 'constitutional-privacy',
    title: 'Constitutional Privacy and Data Governance',
    abstract: 'Analyzing proportionality principles under Article 21.',
    keywords: ['Privacy', 'Article 21'],
    subjectCategory: 'Constitutional Law',
    citationStyle: 'ili',
    status: 'submitted',
    callForPapersId: null,
    primaryAuthorName: 'Secret Author Name',
    primaryAuthorCollege: 'Secret College Name',
    primaryAuthorEmail: 'secret-author@law.edu',
    coauthorCount: 1,
    coauthors: [
      {
        id: 'co-1',
        fullName: 'Secret Coauthor',
        college: 'Secret Coauthor College',
        email: 'coauthor@law.edu',
        sortOrder: 0,
      },
    ],
    revisionId: 'rev-1',
    revisionNumber: 1,
    wordCount: 2500,
    contentJson: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Manuscript body.' }] }],
    },
    referencesText: 'K.S. Puttaswamy v. Union of India, (2017) 10 SCC 1.',
    activeAssignmentCount: 0,
    completedReviewCount: 0,
    submittedAt: '2026-12-27T09:00:00.000Z',
    publishedAt: null,
    updatedAt: '2026-12-27T09:00:00.000Z',
    assignments: [],
  };
  repo.articles.set(article.id, article);
  return article;
}

describe('Editorial & Double-Blind Review Workflow API', () => {
  it('enforces RBAC, double-blind identity redaction, assignment isolation, and full lifecycle transitions', async () => {
    const authRepo = new InMemoryAuthRepository();
    const editorialRepo = new InMemoryEditorialRepository(authRepo);
    const emailSender = new SpyEmailSender();
    const app = createApp({
      healthRepo: okHealthRepo,
      authRepo,
      editorialRepo,
      emailSender,
    });

    const author = await createUserWithRole(app, authRepo, 'author@law.edu', 'Author', 'author');
    const rev1 = await createUserWithRole(app, authRepo, 'rev1@law.edu', 'Reviewer 1', 'reviewer');
    const rev2 = await createUserWithRole(app, authRepo, 'rev2@law.edu', 'Reviewer 2', 'reviewer');
    const mod = await createUserWithRole(app, authRepo, 'mod@law.edu', 'Moderator', 'moderator');
    const modAdmin = await createUserWithRole(
      app,
      authRepo,
      'modadmin@law.edu',
      'Mod Admin',
      'moderator_admin',
    );

    seedSubmittedArticle(editorialRepo);

    // Author and reviewer denied from editorial routes
    expect(
      (await app.request('/api/editorial/articles', { headers: { cookie: author.cookie } })).status,
    ).toBe(403);
    expect(
      (await app.request('/api/editorial/articles', { headers: { cookie: rev1.cookie } })).status,
    ).toBe(403);

    // Regular moderator denied from audit-logs viewer
    expect(
      (await app.request('/api/editorial/audit-logs', { headers: { cookie: mod.cookie } })).status,
    ).toBe(403);

    // Moderator assigns Reviewer 1 -> auto-transitions submitted -> in_progress + sends email
    const assignRes = await app.request('/api/editorial/articles/art-1/assignments', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: mod.cookie },
      body: JSON.stringify({ reviewerId: rev1.id, dueDate: '2027-01-15' }),
    });
    expect(assignRes.status).toBe(201);
    const assignedBody = (await assignRes.json()) as {
      article: { status: string; assignments: Array<{ id: string }> };
    };
    expect(assignedBody.article.status).toBe('in_progress');
    const assignmentId = assignedBody.article.assignments[0]!.id;
    expect(emailSender.sent.some((m) => m.to === 'rev1@law.edu')).toBe(true);

    // Duplicate assignment rejected with 409
    expect(
      (
        await app.request('/api/editorial/articles/art-1/assignments', {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: mod.cookie },
          body: JSON.stringify({ reviewerId: rev1.id }),
        })
      ).status,
    ).toBe(409);

    // Reviewer 1 fetches assignments & detail -> STRICT DOUBLE-BLIND REDACTION
    const revListRes = await app.request('/api/reviewer/assignments', {
      headers: { cookie: rev1.cookie },
    });
    expect(revListRes.status).toBe(200);
    const revListText = await revListRes.text();
    expect(revListText).not.toContain('Secret Author Name');
    expect(revListText).not.toContain('LEAKED_AUTHOR_NAME');
    expect(revListText).not.toContain('leaked@law.edu');

    const revDetailRes = await app.request(`/api/reviewer/assignments/${assignmentId}`, {
      headers: { cookie: rev1.cookie },
    });
    expect(revDetailRes.status).toBe(200);
    const revDetailText = await revDetailRes.text();
    expect(revDetailText).not.toContain('Secret Author Name');
    expect(revDetailText).not.toContain('Secret College Name');
    expect(revDetailText).not.toContain('secret-author@law.edu');
    expect(revDetailText).not.toContain('Secret Coauthor');
    expect(revDetailText).not.toContain('coauthor@law.edu');

    // Reviewer 2 CANNOT access or submit review on Reviewer 1's assignment
    expect(
      (
        await app.request(`/api/reviewer/assignments/${assignmentId}`, {
          headers: { cookie: rev2.cookie },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request(`/api/reviewer/assignments/${assignmentId}/review`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: rev2.cookie },
          body: JSON.stringify({
            recommendation: 'accept',
            commentsToAuthor: 'Attempted unauthorized review submission.',
          }),
        })
      ).status,
    ).toBe(403);

    // Reviewer 1 submits structured review
    const reviewRes = await app.request(`/api/reviewer/assignments/${assignmentId}/review`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: rev1.cookie },
      body: JSON.stringify({
        recommendation: 'accept',
        commentsToAuthor: 'Well-argued paper with strong Supreme Court citations.',
        confidentialCommentsToEditor: 'Ready to publish with minimal copyediting.',
      }),
    });
    expect(reviewRes.status).toBe(200);
    const reviewed = (await reviewRes.json()) as {
      assignment: { assignmentStatus: string; myRecommendation: string };
    };
    expect(reviewed.assignment.assignmentStatus).toBe('completed');
    expect(reviewed.assignment.myRecommendation).toBe('accept');

    // Moderator approves -> publishes
    expect(
      (
        await app.request('/api/editorial/articles/art-1/decision', {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: mod.cookie },
          body: JSON.stringify({ status: 'approved' }),
        })
      ).status,
    ).toBe(200);

    const pubRes = await app.request('/api/editorial/articles/art-1/decision', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: mod.cookie },
      body: JSON.stringify({ status: 'published' }),
    });
    expect(pubRes.status).toBe(200);
    expect(((await pubRes.json()) as { article: { publishedAt: string | null } }).article.publishedAt).toBeTruthy();

    // Illegal transition published -> draft rejected with 409
    expect(
      (
        await app.request('/api/editorial/articles/art-1/decision', {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: modAdmin.cookie },
          body: JSON.stringify({ status: 'draft' }),
        })
      ).status,
    ).toBe(409);

    // Regular moderator CANNOT take down or retract published article (403)
    expect(
      (
        await app.request('/api/editorial/articles/art-1/decision', {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: mod.cookie },
          body: JSON.stringify({ status: 'taken_down', reason: 'Pending check' }),
        })
      ).status,
    ).toBe(403);

    // Moderator Admin CAN take down, restore, and retract + view audit logs
    expect(
      (
        await app.request('/api/editorial/articles/art-1/decision', {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: modAdmin.cookie },
          body: JSON.stringify({ status: 'taken_down', reason: 'Verification requested' }),
        })
      ).status,
    ).toBe(200);

    expect(
      (
        await app.request('/api/editorial/articles/art-1/decision', {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: modAdmin.cookie },
          body: JSON.stringify({ status: 'published', reason: 'Cleared verification' }),
        })
      ).status,
    ).toBe(200);

    expect(
      (
        await app.request('/api/editorial/articles/art-1/decision', {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: modAdmin.cookie },
          body: JSON.stringify({ status: 'retracted', reason: 'Duplicate publication discovered' }),
        })
      ).status,
    ).toBe(200);

    const auditRes = await app.request('/api/editorial/audit-logs', {
      headers: { cookie: modAdmin.cookie },
    });
    expect(auditRes.status).toBe(200);
    const auditBody = (await auditRes.json()) as { items: Array<{ action: string }> };
    expect(auditBody.items.some((a) => a.action === 'editorial.reviewer_assigned')).toBe(true);
    expect(auditBody.items.some((a) => a.action === 'review.submitted')).toBe(true);
    expect(auditBody.items.some((a) => a.action === 'editorial.status_retracted')).toBe(true);
  });
});
