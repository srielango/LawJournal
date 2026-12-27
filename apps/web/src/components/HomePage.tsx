import { useEffect, useState } from 'react';
import type { CfpSummary, HealthResponse, PublishedArticleSummary } from '@lawjournal/shared';
import { api } from '../lib/api';

interface HomePageProps {
  health: HealthResponse | null;
  healthError: string | null;
  isSignedIn: boolean;
  onNavigateCfp: (slug?: string) => void;
  onNavigateArticles: (slug?: string) => void;
  onNavigateGuidelines: () => void;
  onNavigateAccount: () => void;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function HomePage({
  health,
  healthError,
  isSignedIn,
  onNavigateCfp,
  onNavigateArticles,
  onNavigateGuidelines,
  onNavigateAccount,
}: HomePageProps) {
  const [openCfps, setOpenCfps] = useState<CfpSummary[]>([]);
  const [recentArticles, setRecentArticles] = useState<PublishedArticleSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([api.listPublicCfps(), api.listPublishedArticles()])
      .then(([cfpRes, articlesRes]) => {
        if (!active) return;
        setOpenCfps(cfpRes.items.filter((item) => item.status === 'open').slice(0, 3));
        setRecentArticles(articlesRes.items.slice(0, 3));
      })
      .catch(() => {
        if (!active) return;
        setOpenCfps([]);
        setRecentArticles([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-10">
      <section className="rounded-xl border border-stone-200 bg-white p-8 shadow-sm sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-900">
            Student-Led · Double-Blind Peer Reviewed
          </span>
          <div className="text-xs">
            {health ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${
                  health.status === 'ok'
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    health.status === 'ok' ? 'bg-emerald-600' : 'bg-amber-600'
                  }`}
                />
                API: {health.status} · D1: {health.database}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1 font-medium text-stone-600">
                {healthError ?? 'Checking local API...'}
              </span>
            )}
          </div>
        </div>

        <h1 className="mt-5 max-w-3xl font-serif text-3xl font-bold leading-tight text-stone-900 sm:text-4xl">
          Law Journal: Online Legal Research Publishing for Indian Law Students
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-stone-600 sm:text-base">
          Write, format, and submit original legal scholarship directly online. Every submission
          undergoes rigorous double-blind editorial review before open publication and formatted
          PDF archiving.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigateCfp()}
            className="rounded-lg bg-blue-950 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-900"
          >
            View Calls for Papers
          </button>
          <button
            type="button"
            onClick={onNavigateAccount}
            className="rounded-lg border border-stone-300 bg-white px-5 py-2.5 text-sm font-medium text-stone-800 transition hover:bg-stone-50"
          >
            {isSignedIn ? 'Go to Author Profile' : 'Register / Sign In'}
          </button>
          <button
            type="button"
            onClick={onNavigateGuidelines}
            className="px-2 py-2.5 text-sm font-medium text-blue-900 hover:underline"
          >
            Submission Guidelines →
          </button>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          {
            step: '01',
            title: 'Draft Online',
            body: 'Register your author profile and compose structured articles with headings, blockquotes, and citations directly in the browser.',
          },
          {
            step: '02',
            title: 'Double-Blind Review',
            body: 'Moderators assign independent reviewers with author and co-author identities stripped. Editing locks automatically once the first reviewer is assigned.',
          },
          {
            step: '03',
            title: 'Publish & Archive',
            body: 'Approved manuscripts are published openly with author name and college attribution, preserving full revision and audit history.',
          },
        ].map((card) => (
          <div key={card.step} className="rounded-xl border border-stone-200 bg-white p-6">
            <span className="font-mono text-xs font-semibold text-blue-900">{card.step}</span>
            <h2 className="mt-2 font-serif text-lg font-bold text-stone-900">{card.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">{card.body}</p>
          </div>
        ))}
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-bold text-stone-900">
              Active Calls for Papers
            </h2>
            <p className="text-sm text-stone-600">
              Open publication opportunities accepting online student submissions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateCfp()}
            className="text-sm font-medium text-blue-900 hover:underline"
          >
            View all →
          </button>
        </div>

        {loading ? (
          <p className="text-sm text-stone-500">Loading active calls...</p>
        ) : openCfps.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-sm text-stone-600">
            No active Calls for Papers are open right now. Check back soon or review the{' '}
            <button
              type="button"
              onClick={onNavigateGuidelines}
              className="font-medium text-blue-900 underline"
            >
              submission guidelines
            </button>{' '}
            to prepare your manuscript.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {openCfps.map((cfp) => (
              <article
                key={cfp.id}
                className="flex flex-col rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-800">
                    Open
                  </span>
                  <span className="text-stone-500">Due {formatDate(cfp.submissionDeadline)}</span>
                </div>
                <h3 className="mt-3 font-serif text-lg font-bold text-stone-900">{cfp.title}</h3>
                <p className="mt-2 line-clamp-3 flex-1 text-sm text-stone-600">
                  {cfp.description}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateCfp(cfp.slug)}
                  className="mt-4 text-left text-sm font-medium text-blue-900 hover:underline"
                >
                  Read Call & Guidelines →
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-bold text-stone-900">
              Recently Published Articles
            </h2>
            <p className="text-sm text-stone-600">
              Peer-reviewed articles published in Law Journal.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateArticles()}
            className="text-sm font-medium text-blue-900 hover:underline"
          >
            Browse archive →
          </button>
        </div>

        {loading ? (
          <p className="text-sm text-stone-500">Loading published articles...</p>
        ) : recentArticles.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-sm text-stone-600">
            The inaugural issue is currently in preparation. Published articles will appear here
            once editorial review completes.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {recentArticles.map((article) => (
              <article
                key={article.id}
                className="flex flex-col rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
              >
                <span className="text-xs font-medium text-blue-900">
                  {article.subjectCategory}
                </span>
                <h3 className="mt-2 font-serif text-lg font-bold text-stone-900">
                  {article.title}
                </h3>
                <p className="mt-1 text-xs text-stone-500">
                  {article.authors.map((a) => `${a.fullName} (${a.college})`).join(', ')}
                </p>
                <p className="mt-2 line-clamp-3 flex-1 text-sm text-stone-600">
                  {article.abstract}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateArticles(article.slug)}
                  className="mt-4 text-left text-sm font-medium text-blue-900 hover:underline"
                >
                  Read article →
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
