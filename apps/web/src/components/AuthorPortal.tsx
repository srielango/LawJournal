import { useCallback, useEffect, useState } from 'react';
import {
  ARTICLE_STATUS_LABELS,
  type ArticleStatus,
  type AuthorArticleDetail,
  type AuthorArticleSummary,
  type CfpSummary,
} from '@lawjournal/shared';
import { api, ApiError } from '../lib/api';
import { ArticleEditor } from './ArticleEditor';

const STATUS_BADGE_STYLES: Record<ArticleStatus, string> = {
  draft: 'bg-stone-100 text-stone-700',
  submitted: 'bg-blue-50 text-blue-900',
  in_progress: 'bg-indigo-50 text-indigo-900',
  revision_requested: 'bg-amber-50 text-amber-900',
  approved: 'bg-teal-50 text-teal-900',
  rejected: 'bg-red-50 text-red-800',
  published: 'bg-emerald-50 text-emerald-800',
  withdrawn: 'bg-stone-200 text-stone-600',
  taken_down: 'bg-red-100 text-red-900',
  retracted: 'bg-red-100 text-red-900',
};

export function AuthorPortal() {
  const [articles, setArticles] = useState<AuthorArticleSummary[]>([]);
  const [openCfps, setOpenCfps] = useState<CfpSummary[]>([]);
  const [activeArticle, setActiveArticle] = useState<AuthorArticleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [articlesRes, cfpRes] = await Promise.all([
        api.listMyArticles(),
        api.listPublicCfps(),
      ]);
      setArticles(articlesRes.items);
      setOpenCfps(cfpRes.items.filter((c) => c.status === 'open'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load your manuscripts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleCreateDraft() {
    setCreating(true);
    setError(null);
    try {
      const res = await api.createDraft({
        title: 'Untitled Legal Manuscript',
        abstract: '',
        keywords: [],
        subjectCategory: 'Constitutional Law',
        citationStyle: 'ili',
        contentJson: {
          type: 'doc',
          content: [
            {
              type: 'heading',
              attrs: { level: 2 },
              content: [{ type: 'text', text: 'I. Introduction' }],
            },
            { type: 'paragraph' },
          ],
        },
        referencesText: '',
        coauthors: [],
      });
      setActiveArticle(res.article);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create draft');
    } finally {
      setCreating(false);
    }
  }

  async function handleOpenArticle(id: string) {
    setOpeningId(id);
    setError(null);
    try {
      const res = await api.getMyArticle(id);
      setActiveArticle(res.article);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to open manuscript');
    } finally {
      setOpeningId(null);
    }
  }

  if (activeArticle) {
    return (
      <ArticleEditor
        article={activeArticle}
        openCfps={openCfps}
        onBack={() => {
          setActiveArticle(null);
          void loadDashboard();
        }}
        onUpdated={(updated) => setActiveArticle(updated)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-stone-900">Author Portal</h1>
          <p className="mt-1 text-sm text-stone-600">
            Draft, manage co-authors, preview, submit, and track your legal research manuscripts.
          </p>
        </div>
        <button
          type="button"
          disabled={creating}
          onClick={() => void handleCreateDraft()}
          className="rounded-lg bg-blue-950 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-900 disabled:opacity-60"
        >
          {creating ? 'Creating Draft...' : '+ New Draft'}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-stone-500">Loading your manuscripts...</p>
      ) : articles.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <h2 className="font-serif text-lg font-bold text-stone-900">No manuscripts yet</h2>
          <p className="mt-2 text-sm text-stone-600">
            Start writing directly in the online Tiptap editor. Save drafts anytime and submit when
            ready.
          </p>
          <button
            type="button"
            disabled={creating}
            onClick={() => void handleCreateDraft()}
            className="mt-5 rounded-lg bg-blue-950 px-5 py-2 text-sm font-medium text-white hover:bg-blue-900"
          >
            Create Your First Draft
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {articles.map((item) => (
            <article
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE_STYLES[item.status]}`}
                  >
                    {ARTICLE_STATUS_LABELS[item.status]}
                  </span>
                  <span className="text-xs text-stone-500">{item.subjectCategory}</span>
                  {!item.canEdit && (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                      Locked
                    </span>
                  )}
                </div>
                <h2 className="font-serif text-lg font-bold text-stone-900">{item.title}</h2>
                <p className="text-xs text-stone-500">
                  {item.wordCount} words · {item.coauthorCount} co-author(s) · Rev{' '}
                  {item.revisionCount} · Updated{' '}
                  {new Date(item.updatedAt).toLocaleDateString('en-IN')}
                </p>
              </div>
              <button
                type="button"
                disabled={openingId === item.id}
                onClick={() => void handleOpenArticle(item.id)}
                className="rounded-lg border border-blue-900 bg-blue-50 px-4 py-2 text-xs font-medium text-blue-950 hover:bg-blue-100 disabled:opacity-60"
              >
                {openingId === item.id
                  ? 'Opening...'
                  : item.canEdit
                    ? item.status === 'revision_requested'
                      ? 'Revise & Resubmit'
                      : 'Open Editor'
                    : 'View Manuscript'}
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
