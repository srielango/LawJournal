import { useEffect, useMemo, useState } from 'react';
import type { PublishedArticleDetail, PublishedArticleSummary } from '@lawjournal/shared';
import { api, ApiError } from '../lib/api';
import { TiptapDocumentRenderer } from './TiptapDocumentRenderer';

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

interface ArticlesViewProps {
  selectedSlug: string | null;
  onSelectSlug: (slug: string | null) => void;
}

export function PublishedArticlesView({ selectedSlug, onSelectSlug }: ArticlesViewProps) {
  const [items, setItems] = useState<PublishedArticleSummary[]>([]);
  const [article, setArticle] = useState<PublishedArticleDetail | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    if (selectedSlug) {
      api
        .getPublishedArticle(selectedSlug)
        .then((res) => {
          if (active) setArticle(res.article);
        })
        .catch((err) => {
          if (active) {
            setArticle(null);
            setError(err instanceof ApiError ? err.message : 'Unable to load article');
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }

    setArticle(null);
    api
      .listPublishedArticles()
      .then((res) => {
        if (active) setItems(res.items);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load published articles');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedSlug]);

  const subjects = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.subjectCategory) set.add(item.subjectCategory);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [items]);

  const filteredItems = useMemo(() => {
    if (!selectedSubject) return items;
    return items.filter((item) => item.subjectCategory === selectedSubject);
  }, [items, selectedSubject]);

  if (selectedSlug) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <button
          type="button"
          onClick={() => onSelectSlug(null)}
          className="text-sm font-medium text-blue-900 hover:underline"
        >
          ← Back to Published Articles
        </button>

        {loading && <p className="text-sm text-stone-500">Loading article...</p>}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {article && (
          <article className="space-y-6 rounded-xl border border-stone-200 bg-white p-8 shadow-sm sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
              <span className="rounded-full bg-blue-50 px-3 py-1 font-medium text-blue-900">
                {article.subjectCategory}
              </span>
              <span>Published {formatDate(article.publishedAt)} · {article.wordCount} words</span>
            </div>

            <h1 className="font-serif text-3xl font-bold leading-tight text-stone-900">
              {article.title}
            </h1>

            <div className="border-y border-stone-200 py-3 text-sm text-stone-700">
              <span className="font-medium text-stone-900">By </span>
              {article.authors.map((author, idx) => (
                <span key={`${author.fullName}-${idx}`}>
                  {idx > 0 ? ', ' : ''}
                  <span className="font-medium">{author.fullName}</span>{' '}
                  <span className="text-stone-500">({author.college})</span>
                </span>
              ))}
            </div>

            <section className="rounded-lg bg-stone-50 p-5">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                Abstract
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-stone-800">{article.abstract}</p>
              {article.keywords.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {article.keywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-[11px] text-stone-700"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              )}
            </section>

            <section className="pt-2">
              <TiptapDocumentRenderer doc={article.contentJson} />
            </section>

            {article.referencesText.trim().length > 0 && (
              <section className="border-t border-stone-200 pt-6">
                <h2 className="font-serif text-lg font-bold text-stone-900">
                  References & Citations
                </h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-stone-700">
                  {article.referencesText}
                </p>
              </section>
            )}
          </article>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-stone-900">Published Articles</h1>
          <p className="mt-1 text-sm text-stone-600">
            Open-access legal research articles reviewed through our double-blind workflow.
          </p>
        </div>

        {subjects.length > 0 && (
          <select
            aria-label="Filter by subject category"
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800 focus:border-blue-900 focus:outline-none"
          >
            <option value="">All Subjects</option>
            {subjects.map((subject) => (
              <option key={subject} value={subject}>
                {subject}
              </option>
            ))}
          </select>
        )}
      </div>

      {loading && <p className="text-sm text-stone-500">Loading published articles...</p>}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {!loading && !error && filteredItems.length === 0 && (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-600">
          No published articles match your selection yet.
        </div>
      )}

      <div className="space-y-4">
        {filteredItems.map((item) => (
          <article
            key={item.id}
            className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
              <span className="font-medium text-blue-900">{item.subjectCategory}</span>
              <span>Published {formatDate(item.publishedAt)}</span>
            </div>
            <h2 className="mt-2 font-serif text-xl font-bold text-stone-900">{item.title}</h2>
            <p className="mt-1 text-xs text-stone-600">
              {item.authors.map((a) => `${a.fullName} (${a.college})`).join(', ')}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-stone-700">{item.abstract}</p>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {item.keywords.map((kw) => (
                  <span
                    key={kw}
                    className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] text-stone-700"
                  >
                    {kw}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onSelectSlug(item.slug)}
                className="text-sm font-medium text-blue-900 hover:underline"
              >
                Read full article →
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
