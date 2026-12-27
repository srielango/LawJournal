import type {
  PublishedArticleDetail,
  PublishedArticleSummary,
} from '@lawjournal/shared';
import { NotFoundError } from '../errors.js';
import type {
  PublishedArticleFilters,
  PublishedArticleRepository,
} from '../ports/published-article-repository.js';

/**
 * Serves strictly published articles with public-safe author attribution.
 * Per PO decision: only `fullName` and `college` are included in public responses.
 */
export class PublishedArticleService {
  constructor(private readonly repo: PublishedArticleRepository) {}

  async listPublished(filters?: PublishedArticleFilters): Promise<PublishedArticleSummary[]> {
    const items = await this.repo.listPublished(filters);
    return items.map((item) => ({
      ...item,
      authors: item.authors.map((author) => ({
        fullName: author.fullName,
        college: author.college,
      })),
    }));
  }

  async getPublishedBySlug(slug: string): Promise<PublishedArticleDetail> {
    const article = await this.repo.findPublishedBySlug(slug);
    if (!article) {
      throw new NotFoundError('Published article not found');
    }
    return {
      ...article,
      authors: article.authors.map((author) => ({
        fullName: author.fullName,
        college: author.college,
      })),
    };
  }
}
