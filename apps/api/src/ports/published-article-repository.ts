import type {
  PublishedArticleDetail,
  PublishedArticleSummary,
} from '@lawjournal/shared';

export interface PublishedArticleFilters {
  subjectCategory?: string;
  callForPapersId?: string;
}

export interface PublishedArticleRepository {
  listPublished(filters?: PublishedArticleFilters): Promise<PublishedArticleSummary[]>;
  findPublishedBySlug(slug: string): Promise<PublishedArticleDetail | null>;
}
