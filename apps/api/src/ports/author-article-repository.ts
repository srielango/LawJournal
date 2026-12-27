import type {
  ArticleCoauthor,
  ArticleStatus,
  AuthorArticleRevisionSummary,
  AuthorArticleSummary,
  AuthorFeedbackItem,
  TiptapDoc,
} from '@lawjournal/shared';
import type { AuditLogInput } from './auth-repository.js';

export interface AuthorArticleRecord {
  id: string;
  slug: string;
  authorId: string;
  callForPapersId: string | null;
  title: string;
  abstract: string;
  keywords: string[];
  subjectCategory: string;
  citationStyle: string;
  status: ArticleStatus;
  currentRevisionId: string | null;
  originalityAccepted: boolean;
  originalityAcceptedAt: string | null;
  termsAccepted: boolean;
  termsAcceptedAt: string | null;
  submittedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  contentJson: TiptapDoc;
  referencesText: string;
  wordCount: number;
  currentRevisionNumber: number;
  currentRevisionCreatedAt: string | null;
  coauthors: ArticleCoauthor[];
  revisions: AuthorArticleRevisionSummary[];
  hasAssignedReviewer: boolean;
  /** Strictly redacted author-facing reviewer feedback (never reviewerId or confidential notes). */
  feedback: AuthorFeedbackItem[];
}

export interface CreateDraftInput {
  article: {
    id: string;
    slug: string;
    authorId: string;
    callForPapersId: string | null;
    title: string;
    abstract: string;
    keywords: string[];
    subjectCategory: string;
    citationStyle: string;
    status: ArticleStatus;
    currentRevisionId: string;
    createdAt: string;
    updatedAt: string;
  };
  revision: {
    id: string;
    articleId: string;
    revisionNumber: number;
    title: string;
    abstract: string;
    contentJson: TiptapDoc;
    referencesText: string;
    wordCount: number;
    createdBy: string;
    createdAt: string;
  };
  coauthors: Array<{
    id: string;
    articleId: string;
    fullName: string;
    college: string;
    email: string | null;
    sortOrder: number;
    createdAt: string;
  }>;
  auditLog: AuditLogInput;
}

export interface SaveArticleDraftInput {
  articleId: string;
  articlePatch: {
    title: string;
    abstract: string;
    keywords: string[];
    subjectCategory: string;
    citationStyle: string;
    callForPapersId: string | null;
    currentRevisionId: string;
    updatedAt: string;
  };
  revisionAction:
    | {
        mode: 'update';
        revisionId: string;
        title: string;
        abstract: string;
        contentJson: TiptapDoc;
        referencesText: string;
        wordCount: number;
      }
    | {
        mode: 'insert';
        id: string;
        revisionNumber: number;
        title: string;
        abstract: string;
        contentJson: TiptapDoc;
        referencesText: string;
        wordCount: number;
        createdBy: string;
        createdAt: string;
      };
  replaceCoauthors?: Array<{
    id: string;
    articleId: string;
    fullName: string;
    college: string;
    email: string | null;
    sortOrder: number;
    createdAt: string;
  }>;
  auditLog: AuditLogInput;
}

export interface TransitionArticleStatusInput {
  articleId: string;
  status: ArticleStatus;
  originalityAccepted?: boolean;
  originalityAcceptedAt?: string | null;
  termsAccepted?: boolean;
  termsAcceptedAt?: string | null;
  submittedAt?: string | null;
  updatedAt: string;
  auditLog: AuditLogInput;
}

export interface AuthorArticleRepository {
  listByAuthor(authorId: string): Promise<AuthorArticleSummary[]>;
  findById(articleId: string): Promise<AuthorArticleRecord | null>;
  slugExists(slug: string): Promise<boolean>;
  createDraft(input: CreateDraftInput): Promise<void>;
  saveDraft(input: SaveArticleDraftInput): Promise<void>;
  transitionStatus(input: TransitionArticleStatusInput): Promise<void>;
}
