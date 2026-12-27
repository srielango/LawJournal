import {
  canAuthorEditArticleStatus,
  canTransitionArticleStatus,
  countTiptapWords,
  MIN_SUBMISSION_WORDS,
  type AuthorArticleDetail,
  type AuthorArticleSummary,
  type CreateAuthorArticleRequest,
  type SubmitAuthorArticleRequest,
  type UpdateAuthorArticleRequest,
  type UserRole,
} from '@lawjournal/shared';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../errors.js';
import type {
  AuthorArticleRecord,
  AuthorArticleRepository,
} from '../ports/author-article-repository.js';
import { generateId } from './crypto.js';
import { slugify } from './slug.js';

function toDetail(record: AuthorArticleRecord): AuthorArticleDetail {
  const canEdit = canAuthorEditArticleStatus(record.status, record.hasAssignedReviewer);
  return {
    id: record.id,
    slug: record.slug,
    title: record.title,
    abstract: record.abstract,
    keywords: record.keywords,
    subjectCategory: record.subjectCategory,
    citationStyle: record.citationStyle,
    status: record.status,
    callForPapersId: record.callForPapersId,
    wordCount: record.wordCount,
    coauthorCount: record.coauthors.length,
    revisionCount: record.revisions.length,
    hasAssignedReviewer: record.hasAssignedReviewer,
    canEdit,
    submittedAt: record.submittedAt,
    publishedAt: record.publishedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    contentJson: record.contentJson,
    referencesText: record.referencesText,
    coauthors: record.coauthors,
    revisions: record.revisions,
    originalityAccepted: record.originalityAccepted,
    originalityAcceptedAt: record.originalityAcceptedAt,
    termsAccepted: record.termsAccepted,
    termsAcceptedAt: record.termsAcceptedAt,
    feedback: record.feedback,
  };
}

function normalizeKeywords(keywords: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of keywords) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export class AuthorArticleService {
  constructor(
    private readonly repo: AuthorArticleRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private async getOwnedArticleOrThrow(
    articleId: string,
    actorId: string,
  ): Promise<AuthorArticleRecord> {
    const record = await this.repo.findById(articleId);
    if (!record) {
      throw new NotFoundError('Article not found');
    }
    if (record.authorId !== actorId) {
      throw new ForbiddenError('You do not have permission to access this article');
    }
    return record;
  }

  private async generateUniqueSlug(title: string): Promise<string> {
    const base = slugify(title, 80);
    if (!(await this.repo.slugExists(base))) {
      return base;
    }
    return `${base}-${generateId().slice(0, 6)}`;
  }

  async listMyArticles(authorId: string): Promise<AuthorArticleSummary[]> {
    return this.repo.listByAuthor(authorId);
  }

  async getMyArticle(articleId: string, actorId: string): Promise<AuthorArticleDetail> {
    const record = await this.getOwnedArticleOrThrow(articleId, actorId);
    return toDetail(record);
  }

  async createDraft(
    input: CreateAuthorArticleRequest,
    actor: { id: string; role: UserRole },
  ): Promise<AuthorArticleDetail> {
    const nowIso = this.now().toISOString();
    const articleId = generateId();
    const revisionId = generateId();
    const slug = await this.generateUniqueSlug(input.title);
    const wordCount = countTiptapWords(input.contentJson);
    const keywords = normalizeKeywords(input.keywords);
    const subjectCategory = input.subjectCategory.trim() || 'General Legal Studies';

    await this.repo.createDraft({
      article: {
        id: articleId,
        slug,
        authorId: actor.id,
        callForPapersId: input.callForPapersId ?? null,
        title: input.title.trim(),
        abstract: input.abstract.trim(),
        keywords,
        subjectCategory,
        citationStyle: input.citationStyle.trim(),
        status: 'draft',
        currentRevisionId: revisionId,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      revision: {
        id: revisionId,
        articleId,
        revisionNumber: 1,
        title: input.title.trim(),
        abstract: input.abstract.trim(),
        contentJson: input.contentJson,
        referencesText: input.referencesText,
        wordCount,
        createdBy: actor.id,
        createdAt: nowIso,
      },
      coauthors: input.coauthors.map((c, index) => ({
        id: generateId(),
        articleId,
        fullName: c.fullName.trim(),
        college: c.college.trim(),
        email: c.email ? c.email.trim().toLowerCase() : null,
        sortOrder: index,
        createdAt: nowIso,
      })),
      auditLog: {
        id: generateId(),
        actorId: actor.id,
        actorRole: actor.role,
        action: 'article.draft_created',
        entityType: 'article',
        entityId: articleId,
        metadata: { slug, wordCount },
        createdAt: nowIso,
      },
    });

    const created = await this.repo.findById(articleId);
    if (!created) {
      throw new NotFoundError('Article not found after creation');
    }
    return toDetail(created);
  }

  async updateDraft(
    articleId: string,
    input: UpdateAuthorArticleRequest,
    actor: { id: string; role: UserRole },
  ): Promise<AuthorArticleDetail> {
    const record = await this.getOwnedArticleOrThrow(articleId, actor.id);

    if (!canAuthorEditArticleStatus(record.status, record.hasAssignedReviewer)) {
      const reason = record.hasAssignedReviewer
        ? 'Editing is locked because the first reviewer has already been assigned.'
        : `Editing is not allowed while the article is in "${record.status}" status.`;
      throw new ConflictError(reason);
    }

    const nowIso = this.now().toISOString();
    const nextTitle = input.title !== undefined ? input.title.trim() : record.title;
    const nextAbstract = input.abstract !== undefined ? input.abstract.trim() : record.abstract;
    const nextKeywords =
      input.keywords !== undefined ? normalizeKeywords(input.keywords) : record.keywords;
    const nextSubject =
      input.subjectCategory !== undefined
        ? input.subjectCategory.trim()
        : record.subjectCategory;
    const nextCitationStyle =
      input.citationStyle !== undefined ? input.citationStyle.trim() : record.citationStyle;
    const nextCfpId =
      input.callForPapersId !== undefined ? input.callForPapersId : record.callForPapersId;
    const nextContent = input.contentJson ?? record.contentJson;
    const nextReferences = input.referencesText ?? record.referencesText;
    const wordCount = countTiptapWords(nextContent);

    // Keep prior submitted snapshots immutable when editing after a revision request.
    const shouldCreateNewRevision =
      record.currentRevisionId === null ||
      (record.status === 'revision_requested' &&
        record.submittedAt !== null &&
        record.currentRevisionCreatedAt !== null &&
        record.currentRevisionCreatedAt <= record.submittedAt);

    const revisionId = shouldCreateNewRevision
      ? generateId()
      : record.currentRevisionId ?? generateId();

    await this.repo.saveDraft({
      articleId,
      articlePatch: {
        title: nextTitle,
        abstract: nextAbstract,
        keywords: nextKeywords,
        subjectCategory: nextSubject,
        citationStyle: nextCitationStyle,
        callForPapersId: nextCfpId,
        currentRevisionId: revisionId,
        updatedAt: nowIso,
      },
      revisionAction: shouldCreateNewRevision
        ? {
            mode: 'insert',
            id: revisionId,
            revisionNumber: record.currentRevisionNumber + 1,
            title: nextTitle,
            abstract: nextAbstract,
            contentJson: nextContent,
            referencesText: nextReferences,
            wordCount,
            createdBy: actor.id,
            createdAt: nowIso,
          }
        : {
            mode: 'update',
            revisionId,
            title: nextTitle,
            abstract: nextAbstract,
            contentJson: nextContent,
            referencesText: nextReferences,
            wordCount,
          },
      ...(input.coauthors !== undefined
        ? {
            replaceCoauthors: input.coauthors.map((c, index) => ({
              id: generateId(),
              articleId,
              fullName: c.fullName.trim(),
              college: c.college.trim(),
              email: c.email ? c.email.trim().toLowerCase() : null,
              sortOrder: index,
              createdAt: nowIso,
            })),
          }
        : {}),
      auditLog: {
        id: generateId(),
        actorId: actor.id,
        actorRole: actor.role,
        action: 'article.draft_saved',
        entityType: 'article',
        entityId: articleId,
        metadata: {
          wordCount,
          newRevision: shouldCreateNewRevision,
          revisionNumber: shouldCreateNewRevision
            ? record.currentRevisionNumber + 1
            : record.currentRevisionNumber,
        },
        createdAt: nowIso,
      },
    });

    const updated = await this.repo.findById(articleId);
    if (!updated) {
      throw new NotFoundError('Article not found after update');
    }
    return toDetail(updated);
  }

  async submitArticle(
    articleId: string,
    input: SubmitAuthorArticleRequest,
    actor: { id: string; role: UserRole },
  ): Promise<AuthorArticleDetail> {
    const record = await this.getOwnedArticleOrThrow(articleId, actor.id);

    if (!canTransitionArticleStatus(record.status, 'submitted')) {
      throw new ConflictError(
        `Cannot submit an article currently in "${record.status}" status.`,
      );
    }

    const missing: string[] = [];
    if (record.title.trim().length < 5) missing.push('Title must be at least 5 characters');
    if (record.abstract.trim().length < 30) {
      missing.push('Abstract must be at least 30 characters');
    }
    if (record.keywords.length === 0) missing.push('Add at least one keyword');
    if (record.subjectCategory.trim().length < 2) missing.push('Subject category is required');
    if (record.wordCount < MIN_SUBMISSION_WORDS) {
      missing.push(`Manuscript body must contain at least ${MIN_SUBMISSION_WORDS} words`);
    }

    if (missing.length > 0) {
      throw new ValidationError('Manuscript is incomplete and cannot be submitted yet', {
        issues: missing,
      });
    }

    const isResubmission = record.status === 'revision_requested';
    const nowIso = this.now().toISOString();

    await this.repo.transitionStatus({
      articleId,
      status: 'submitted',
      originalityAccepted: input.originalityAccepted,
      originalityAcceptedAt: nowIso,
      termsAccepted: input.termsAccepted,
      termsAcceptedAt: nowIso,
      submittedAt: nowIso,
      updatedAt: nowIso,
      auditLog: {
        id: generateId(),
        actorId: actor.id,
        actorRole: actor.role,
        action: isResubmission ? 'article.resubmitted' : 'article.submitted',
        entityType: 'article',
        entityId: articleId,
        metadata: {
          previousStatus: record.status,
          revisionNumber: record.currentRevisionNumber,
          wordCount: record.wordCount,
        },
        createdAt: nowIso,
      },
    });

    const updated = await this.repo.findById(articleId);
    if (!updated) {
      throw new NotFoundError('Article not found after submission');
    }
    return toDetail(updated);
  }

  async withdrawArticle(
    articleId: string,
    actor: { id: string; role: UserRole },
  ): Promise<AuthorArticleDetail> {
    const record = await this.getOwnedArticleOrThrow(articleId, actor.id);

    if (!canTransitionArticleStatus(record.status, 'withdrawn')) {
      throw new ConflictError(
        `Cannot withdraw an article currently in "${record.status}" status.`,
      );
    }

    const nowIso = this.now().toISOString();
    await this.repo.transitionStatus({
      articleId,
      status: 'withdrawn',
      updatedAt: nowIso,
      auditLog: {
        id: generateId(),
        actorId: actor.id,
        actorRole: actor.role,
        action: 'article.withdrawn',
        entityType: 'article',
        entityId: articleId,
        metadata: { previousStatus: record.status },
        createdAt: nowIso,
      },
    });

    const updated = await this.repo.findById(articleId);
    if (!updated) {
      throw new NotFoundError('Article not found after withdrawal');
    }
    return toDetail(updated);
  }
}
