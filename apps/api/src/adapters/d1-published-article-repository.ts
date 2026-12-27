import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  TiptapDocSchema,
  type PublicAuthorProfile,
  type PublishedArticleDetail,
  type PublishedArticleSummary,
} from '@lawjournal/shared';
import {
  articleCoauthors,
  articleRevisions,
  articles,
  authorProfiles,
} from '../db/schema.js';
import type {
  PublishedArticleFilters,
  PublishedArticleRepository,
} from '../ports/published-article-repository.js';

export class D1PublishedArticleRepository implements PublishedArticleRepository {
  private readonly orm;

  constructor(db: D1Database) {
    this.orm = drizzle(db);
  }

  private async loadAuthorsByArticleIds(
    articleRows: ReadonlyArray<{ id: string; authorId: string }>,
  ): Promise<Map<string, PublicAuthorProfile[]>> {
    const result = new Map<string, PublicAuthorProfile[]>();
    if (articleRows.length === 0) return result;

    const articleIds = articleRows.map((row) => row.id);
    const primaryAuthorIds = [...new Set(articleRows.map((row) => row.authorId))];

    const [profileRows, coauthorRows] = await Promise.all([
      this.orm
        .select({
          userId: authorProfiles.userId,
          fullName: authorProfiles.fullName,
          college: authorProfiles.college,
        })
        .from(authorProfiles)
        .where(inArray(authorProfiles.userId, primaryAuthorIds)),
      this.orm
        .select({
          articleId: articleCoauthors.articleId,
          fullName: articleCoauthors.fullName,
          college: articleCoauthors.college,
          sortOrder: articleCoauthors.sortOrder,
        })
        .from(articleCoauthors)
        .where(inArray(articleCoauthors.articleId, articleIds))
        .orderBy(asc(articleCoauthors.sortOrder)),
    ]);

    const profileMap = new Map<string, PublicAuthorProfile>();
    for (const p of profileRows) {
      profileMap.set(p.userId, { fullName: p.fullName, college: p.college });
    }

    for (const article of articleRows) {
      const list: PublicAuthorProfile[] = [];
      const primary = profileMap.get(article.authorId);
      if (primary) {
        list.push(primary);
      }
      for (const coauthor of coauthorRows) {
        if (coauthor.articleId === article.id) {
          list.push({ fullName: coauthor.fullName, college: coauthor.college });
        }
      }
      result.set(article.id, list);
    }

    return result;
  }

  async listPublished(filters?: PublishedArticleFilters): Promise<PublishedArticleSummary[]> {
    const conditions = [eq(articles.status, 'published')];
    if (filters?.subjectCategory) {
      conditions.push(eq(articles.subjectCategory, filters.subjectCategory));
    }
    if (filters?.callForPapersId) {
      conditions.push(eq(articles.callForPapersId, filters.callForPapersId));
    }

    const rows = await this.orm
      .select({
        id: articles.id,
        slug: articles.slug,
        authorId: articles.authorId,
        title: articles.title,
        abstract: articles.abstract,
        keywordsJson: articles.keywordsJson,
        subjectCategory: articles.subjectCategory,
        citationStyle: articles.citationStyle,
        currentRevisionId: articles.currentRevisionId,
        publishedAt: articles.publishedAt,
        updatedAt: articles.updatedAt,
      })
      .from(articles)
      .where(and(...conditions))
      .orderBy(desc(articles.publishedAt), desc(articles.updatedAt));

    if (rows.length === 0) return [];

    const revisionIds = rows
      .map((row) => row.currentRevisionId)
      .filter((id): id is string => Boolean(id));

    const [authorsMap, revisionRows] = await Promise.all([
      this.loadAuthorsByArticleIds(rows),
      revisionIds.length > 0
        ? this.orm
            .select({
              id: articleRevisions.id,
              wordCount: articleRevisions.wordCount,
            })
            .from(articleRevisions)
            .where(inArray(articleRevisions.id, revisionIds))
        : Promise.resolve([]),
    ]);

    const wordCountMap = new Map<string, number>();
    for (const rev of revisionRows) {
      wordCountMap.set(rev.id, rev.wordCount);
    }

    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      abstract: row.abstract,
      keywords: Array.isArray(row.keywordsJson) ? row.keywordsJson : [],
      subjectCategory: row.subjectCategory,
      citationStyle: row.citationStyle,
      authors: authorsMap.get(row.id) ?? [],
      publishedAt: row.publishedAt ?? row.updatedAt,
      wordCount: row.currentRevisionId ? (wordCountMap.get(row.currentRevisionId) ?? 0) : 0,
    }));
  }

  async findPublishedBySlug(slug: string): Promise<PublishedArticleDetail | null> {
    const rows = await this.orm
      .select({
        id: articles.id,
        slug: articles.slug,
        authorId: articles.authorId,
        callForPapersId: articles.callForPapersId,
        title: articles.title,
        abstract: articles.abstract,
        keywordsJson: articles.keywordsJson,
        subjectCategory: articles.subjectCategory,
        citationStyle: articles.citationStyle,
        currentRevisionId: articles.currentRevisionId,
        publishedAt: articles.publishedAt,
        updatedAt: articles.updatedAt,
      })
      .from(articles)
      .where(and(eq(articles.slug, slug), eq(articles.status, 'published')))
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    const [authorsMap, revisionRows] = await Promise.all([
      this.loadAuthorsByArticleIds([row]),
      row.currentRevisionId
        ? this.orm
            .select({
              contentJson: articleRevisions.contentJson,
              referencesText: articleRevisions.referencesText,
              wordCount: articleRevisions.wordCount,
            })
            .from(articleRevisions)
            .where(eq(articleRevisions.id, row.currentRevisionId))
            .limit(1)
        : this.orm
            .select({
              contentJson: articleRevisions.contentJson,
              referencesText: articleRevisions.referencesText,
              wordCount: articleRevisions.wordCount,
            })
            .from(articleRevisions)
            .where(eq(articleRevisions.articleId, row.id))
            .orderBy(desc(articleRevisions.revisionNumber))
            .limit(1),
    ]);

    const revision = revisionRows[0];
    const parsedDoc = TiptapDocSchema.safeParse(revision?.contentJson);

    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      abstract: row.abstract,
      keywords: Array.isArray(row.keywordsJson) ? row.keywordsJson : [],
      subjectCategory: row.subjectCategory,
      citationStyle: row.citationStyle,
      authors: authorsMap.get(row.id) ?? [],
      publishedAt: row.publishedAt ?? row.updatedAt,
      wordCount: revision?.wordCount ?? 0,
      contentJson: parsedDoc.success ? parsedDoc.data : { type: 'doc', content: [] },
      referencesText: revision?.referencesText ?? '',
      callForPapersId: row.callForPapersId ?? null,
    };
  }
}
