import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ALLOWED_ARTICLE_TRANSITIONS,
  ARTICLE_STATUS_LABELS,
  isAdminRole,
  REVIEW_RECOMMENDATION_LABELS,
  type ArticleStatus,
  type AuditLogEntry,
  type EditorialArticleDetail,
  type EditorialArticleSummary,
  type EditorialReviewerOption,
} from '@lawjournal/shared';
import { useAuth } from '../contexts/AuthContext';
import { api, ApiError } from '../lib/api';
import { TiptapDocumentRenderer } from './TiptapDocumentRenderer';

const STATUS_FILTERS: readonly (ArticleStatus | 'all')[] = [
  'all',
  'submitted',
  'in_progress',
  'revision_requested',
  'approved',
  'published',
  'rejected',
  'withdrawn',
  'taken_down',
  'retracted',
];

const DECISION_LABELS: Partial<Record<ArticleStatus, string>> = {
  in_progress: 'Start Review',
  revision_requested: 'Request Revision',
  approved: 'Approve',
  rejected: 'Reject',
  published: 'Publish',
  withdrawn: 'Mark Withdrawn',
  taken_down: 'Take Down',
  retracted: 'Retract',
};

export function EditorialDashboard() {
  const { user } = useAuth();
  const canViewAuditAndGovernance = Boolean(user && isAdminRole(user.role));

  const [tab, setTab] = useState<'queue' | 'audit'>('queue');
  const [statusFilter, setStatusFilter] = useState<ArticleStatus | 'all'>('all');
  const [articles, setArticles] = useState<EditorialArticleSummary[]>([]);
  const [reviewers, setReviewers] = useState<EditorialReviewerOption[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [active, setActive] = useState<EditorialArticleDetail | null>(null);

  const [assignReviewerId, setAssignReviewerId] = useState('');
  const [assignDueDate, setAssignDueDate] = useState('');
  const [decisionReason, setDecisionReason] = useState('');

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [articlesRes, reviewersRes] = await Promise.all([
        api.listEditorialArticles(statusFilter === 'all' ? undefined : statusFilter),
        api.listEligibleReviewers(),
      ]);
      setArticles(articlesRes.items);
      setReviewers(reviewersRes.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load editorial queue');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  const loadAudit = useCallback(async () => {
    if (!canViewAuditAndGovernance) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.listAuditLogs();
      setAuditLogs(res.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load audit logs');
    } finally {
      setLoading(false);
    }
  }, [canViewAuditAndGovernance]);

  useEffect(() => {
    if (tab === 'queue') {
      void loadQueue();
    } else {
      void loadAudit();
    }
  }, [tab, loadQueue, loadAudit]);

  async function handleOpenArticle(id: string) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await api.getEditorialArticle(id);
      setActive(res.article);
      setAssignReviewerId('');
      setAssignDueDate('');
      setDecisionReason('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load article details');
    } finally {
      setBusy(false);
    }
  }

  async function handleAssign(e: FormEvent) {
    e.preventDefault();
    if (!active || !assignReviewerId) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await api.assignReviewer(active.id, {
        reviewerId: assignReviewerId,
        dueDate: assignDueDate || null,
      });
      setActive(res.article);
      setAssignReviewerId('');
      setAssignDueDate('');
      setNotice('Reviewer assigned and notification logged.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to assign reviewer');
    } finally {
      setBusy(false);
    }
  }

  async function handleDecision(nextStatus: ArticleStatus) {
    if (!active) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await api.applyEditorialDecision(active.id, {
        status: nextStatus,
        reason: decisionReason.trim() || undefined,
      });
      setActive(res.article);
      setDecisionReason('');
      setNotice(`Status updated to ${ARTICLE_STATUS_LABELS[nextStatus]}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update status');
    } finally {
      setBusy(false);
    }
  }

  if (active) {
    const allowedNext = ALLOWED_ARTICLE_TRANSITIONS[active.status].filter((next) => {
      if (next === 'taken_down' || next === 'retracted') return canViewAuditAndGovernance;
      if (active.status === 'taken_down' && next === 'published') {
        return canViewAuditAndGovernance;
      }
      return true;
    });

    const canAssign = active.status === 'submitted' || active.status === 'in_progress';

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => {
            setActive(null);
            void loadQueue();
          }}
          className="text-sm font-medium text-blue-900 hover:underline"
        >
          ← Back to Editorial Queue
        </button>

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}
        {notice && (
          <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {notice}
          </div>
        )}

        <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="rounded-full bg-blue-50 px-3 py-1 font-semibold text-blue-900">
              {ARTICLE_STATUS_LABELS[active.status]}
            </span>
            <span className="text-stone-500">
              {active.subjectCategory} · Rev {active.revisionNumber} · {active.wordCount} words
            </span>
          </div>
          <h1 className="font-serif text-2xl font-bold text-stone-900">{active.title}</h1>
          <div className="rounded-lg bg-stone-50 p-3 text-xs text-stone-700">
            <strong>Primary Author (Editorial View):</strong> {active.primaryAuthorName} (
            {active.primaryAuthorCollege}) · {active.primaryAuthorEmail}
            {active.coauthors.length > 0 && (
              <div className="mt-1">
                <strong>Co-Authors:</strong>{' '}
                {active.coauthors
                  .map((c) => `${c.fullName} (${c.college})${c.email ? ` <${c.email}>` : ''}`)
                  .join(', ')}
              </div>
            )}
          </div>
        </section>

        <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
          <h2 className="font-serif text-lg font-bold text-stone-900">Editorial Decisions</h2>
          <input
            value={decisionReason}
            onChange={(e) => setDecisionReason(e.target.value)}
            placeholder="Optional editorial note or reason (recorded in audit log & author email)"
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
          />
          {allowedNext.length === 0 ? (
            <p className="text-xs text-stone-500">
              No further status transitions are available from{' '}
              <strong>{ARTICLE_STATUS_LABELS[active.status]}</strong>.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {allowedNext.map((next) => (
                <button
                  key={next}
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDecision(next)}
                  className={`rounded-lg px-4 py-2 text-xs font-medium transition disabled:opacity-50 ${
                    next === 'published' || next === 'approved'
                      ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                      : next === 'rejected' || next === 'taken_down' || next === 'retracted'
                        ? 'border border-red-300 bg-red-50 text-red-800 hover:bg-red-100'
                        : 'bg-blue-950 text-white hover:bg-blue-900'
                  }`}
                >
                  {DECISION_LABELS[next] ?? ARTICLE_STATUS_LABELS[next]}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
          <h2 className="font-serif text-lg font-bold text-stone-900">
            Double-Blind Reviewer Assignments
          </h2>
          {canAssign && (
            <form onSubmit={handleAssign} className="grid gap-3 sm:grid-cols-4">
              <select
                value={assignReviewerId}
                onChange={(e) => setAssignReviewerId(e.target.value)}
                className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs sm:col-span-2"
              >
                <option value="">Select Reviewer...</option>
                {reviewers.map((rev) => (
                  <option key={rev.id} value={rev.id}>
                    {rev.name} ({rev.role}) — {rev.email}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={assignDueDate}
                onChange={(e) => setAssignDueDate(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busy || !assignReviewerId}
                className="rounded-lg bg-blue-950 px-4 py-2 text-xs font-medium text-white hover:bg-blue-900 disabled:opacity-50"
              >
                Assign Reviewer
              </button>
            </form>
          )}

          {active.assignments.length === 0 ? (
            <p className="text-xs text-stone-500">No reviewers assigned yet.</p>
          ) : (
            <div className="space-y-3">
              {active.assignments.map((a) => (
                <div key={a.id} className="rounded-lg border border-stone-200 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-stone-900">
                      {a.reviewerName} <span className="font-normal text-stone-500">({a.reviewerEmail})</span>
                    </span>
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 font-medium capitalize text-stone-700">
                      {a.status}
                    </span>
                  </div>
                  {a.review && (
                    <div className="mt-3 space-y-2 border-t border-stone-100 pt-3">
                      <p className="font-semibold text-indigo-900">
                        Recommendation: {REVIEW_RECOMMENDATION_LABELS[a.review.recommendation]}
                      </p>
                      <p className="whitespace-pre-line text-stone-700">
                        <strong>Comments to Author:</strong> {a.review.commentsToAuthor}
                      </p>
                      {a.review.confidentialCommentsToEditor && (
                        <p className="whitespace-pre-line rounded bg-amber-50 p-2 text-amber-950">
                          <strong>Confidential Editor Note:</strong>{' '}
                          {a.review.confidentialCommentsToEditor}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <article className="space-y-5 rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
          <h2 className="font-serif text-lg font-bold text-stone-900">Manuscript Preview</h2>
          <p className="rounded-lg bg-stone-50 p-4 text-sm text-stone-700">{active.abstract}</p>
          <TiptapDocumentRenderer doc={active.contentJson} />
          {active.referencesText.trim().length > 0 && (
            <div className="border-t border-stone-200 pt-4">
              <h3 className="font-serif text-base font-bold text-stone-900">References</h3>
              <p className="mt-1 whitespace-pre-line text-xs text-stone-700">
                {active.referencesText}
              </p>
            </div>
          )}
        </article>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-stone-900">Editorial Dashboard</h1>
          <p className="mt-1 text-sm text-stone-600">
            Triage submissions, assign double-blind reviewers, issue editorial decisions, and
            publish approved scholarship.
          </p>
        </div>

        {canViewAuditAndGovernance && (
          <div className="flex rounded-lg bg-stone-100 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setTab('queue')}
              className={`rounded-md px-3 py-1.5 ${
                tab === 'queue' ? 'bg-white text-blue-950 shadow-sm' : 'text-stone-600'
              }`}
            >
              Submissions Queue
            </button>
            <button
              type="button"
              onClick={() => setTab('audit')}
              className={`rounded-md px-3 py-1.5 ${
                tab === 'audit' ? 'bg-white text-blue-950 shadow-sm' : 'text-stone-600'
              }`}
            >
              Audit Log
            </button>
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {tab === 'audit' ? (
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-stone-200 text-left text-xs">
            <thead className="bg-stone-50 uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Actor Role</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-stone-500">
                    Loading audit logs...
                  </td>
                </tr>
              ) : auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-stone-500">
                    No audit events recorded yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-4 py-2.5 text-stone-500">
                      {new Date(entry.createdAt).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-medium text-blue-950">
                      {entry.action}
                    </td>
                    <td className="px-4 py-2.5 text-stone-600">{entry.actorRole ?? '—'}</td>
                    <td className="px-4 py-2.5 text-stone-600">
                      {entry.entityType}: <code className="text-[11px]">{entry.entityId.slice(0, 8)}</code>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-stone-500">
                      {entry.metadata ? JSON.stringify(entry.metadata) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  statusFilter === s
                    ? 'bg-blue-950 text-white'
                    : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {s === 'all' ? 'All Submissions' : ARTICLE_STATUS_LABELS[s]}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="text-sm text-stone-500">Loading submissions...</p>
          ) : articles.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-600">
              No submissions found for this status filter.
            </div>
          ) : (
            <div className="space-y-3">
              {articles.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-medium text-blue-900">
                        {ARTICLE_STATUS_LABELS[item.status]}
                      </span>
                      <span className="text-stone-500">{item.subjectCategory}</span>
                    </div>
                    <h2 className="font-serif text-lg font-bold text-stone-900">{item.title}</h2>
                    <p className="text-xs text-stone-500">
                      Author: {item.primaryAuthorName} ({item.primaryAuthorCollege}) ·{' '}
                      {item.wordCount} words · {item.activeAssignmentCount} active /{' '}
                      {item.completedReviewCount} completed review(s)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleOpenArticle(item.id)}
                    className="rounded-lg border border-blue-900 bg-blue-50 px-4 py-2 text-xs font-medium text-blue-950 hover:bg-blue-100"
                  >
                    Manage Submission
                  </button>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
