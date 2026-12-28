import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  REVIEW_RECOMMENDATION_LABELS,
  ReviewRecommendationSchema,
  SubmitReviewRequestSchema,
  type ReviewerAssignmentDetail,
  type ReviewerAssignmentSummary,
  type ReviewRecommendation,
} from '@lawjournal/shared';
import { api, ApiError } from '../lib/api';
import { TiptapDocumentRenderer } from './TiptapDocumentRenderer';

export function ReviewerWorkspace() {
  const [assignments, setAssignments] = useState<ReviewerAssignmentSummary[]>([]);
  const [active, setActive] = useState<ReviewerAssignmentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [recommendation, setRecommendation] = useState<ReviewRecommendation>('minor_revision');
  const [commentsToAuthor, setCommentsToAuthor] = useState('');
  const [confidentialComments, setConfidentialComments] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listReviewerAssignments();
      setAssignments(res.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load review assignments');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  async function handleOpen(assignmentId: string) {
    setOpeningId(assignmentId);
    setError(null);
    setNotice(null);
    try {
      const res = await api.getReviewerAssignment(assignmentId);
      setActive(res.assignment);
      setRecommendation(res.assignment.myReview?.recommendation ?? 'minor_revision');
      setCommentsToAuthor(res.assignment.myReview?.commentsToAuthor ?? '');
      setConfidentialComments(res.assignment.myReview?.confidentialCommentsToEditor ?? '');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to open assignment');
    } finally {
      setOpeningId(null);
    }
  }

  async function handleSubmitReview(e: FormEvent) {
    e.preventDefault();
    if (!active) return;

    setError(null);
    setNotice(null);
    const parsed = SubmitReviewRequestSchema.safeParse({
      recommendation,
      commentsToAuthor,
      confidentialCommentsToEditor:
        confidentialComments.trim().length > 0 ? confidentialComments : null,
    });
    if (!parsed.success) {
      setError('Please provide at least 10 characters of constructive feedback for the author.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitReview(active.assignmentId, parsed.data);
      setActive(res.assignment);
      setNotice('Review submitted successfully. Thank you for your evaluation.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit review');
    } finally {
      setSubmitting(false);
    }
  }

  if (active) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => {
            setActive(null);
            void loadAssignments();
          }}
          className="text-sm font-medium text-blue-900 hover:underline"
        >
          ← Back to Review Queue
        </button>

        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-950">
          <strong>Double-Blind Review:</strong> Author and co-author identities have been redacted
          server-side. Please evaluate the manuscript purely on scholarly merit.
        </div>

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

        <article className="space-y-6 rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
            <span className="rounded-full bg-stone-100 px-3 py-1 font-medium text-stone-700">
              {active.subjectCategory}
            </span>
            <span>
              Rev {active.revisionNumber} · {active.wordCount} words ·{' '}
              {active.citationStyle.toUpperCase()}
              {active.dueDate
                ? ` · Due ${new Date(active.dueDate).toLocaleDateString('en-IN')}`
                : ''}
            </span>
          </div>
          <h1 className="font-serif text-3xl font-bold leading-tight text-stone-900">
            {active.title}
          </h1>
          <section className="rounded-lg bg-stone-50 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-stone-500">
              Abstract
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-800">{active.abstract}</p>
            {active.keywords.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {active.keywords.map((kw) => (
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
          <TiptapDocumentRenderer doc={active.contentJson} />
          {active.referencesText.trim().length > 0 && (
            <section className="border-t border-stone-200 pt-5">
              <h2 className="font-serif text-lg font-bold text-stone-900">
                References &amp; Citations
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-stone-700">
                {active.referencesText}
              </p>
            </section>
          )}
        </article>

        <form
          onSubmit={handleSubmitReview}
          className="space-y-4 rounded-xl border border-stone-200 bg-white p-6 shadow-sm"
        >
          <h2 className="font-serif text-xl font-bold text-stone-900">
            {active.myReview ? 'Update Your Review' : 'Submit Review Feedback'}
          </h2>
          <div>
            <label htmlFor="rev-rec" className="block text-xs font-medium text-stone-700">
              Recommendation
            </label>
            <select
              id="rev-rec"
              value={recommendation}
              onChange={(e) => {
                const parsed = ReviewRecommendationSchema.safeParse(e.target.value);
                if (parsed.success) setRecommendation(parsed.data);
              }}
              className="mt-1 w-full max-w-xs rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            >
              {(['accept', 'minor_revision', 'major_revision', 'reject'] as const).map((rec) => (
                <option key={rec} value={rec}>
                  {REVIEW_RECOMMENDATION_LABELS[rec]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rev-author-comments" className="block text-xs font-medium text-stone-700">
              Comments to Author <span className="text-stone-400">(Shown anonymously)</span>
            </label>
            <textarea
              id="rev-author-comments"
              rows={5}
              value={commentsToAuthor}
              onChange={(e) => setCommentsToAuthor(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              placeholder="Provide constructive feedback on legal reasoning, structure, originality, and citations."
            />
          </div>
          <div>
            <label htmlFor="rev-conf-comments" className="block text-xs font-medium text-stone-700">
              Confidential Comments to Editor <span className="text-stone-400">(Optional, never shown to author)</span>
            </label>
            <textarea
              id="rev-conf-comments"
              rows={3}
              value={confidentialComments}
              onChange={(e) => setConfidentialComments(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              placeholder="Private notes for the editorial board."
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-blue-950 px-5 py-2 text-sm font-medium text-white hover:bg-blue-900 disabled:opacity-60"
          >
            {submitting
              ? 'Submitting...'
              : active.myReview
                ? 'Update Review'
                : 'Submit Review'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-stone-900">Review Queue</h1>
        <p className="mt-1 text-sm text-stone-600">
          Manuscripts assigned to you for double-blind peer review. Author identities are strictly
          redacted.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-stone-500">Loading assigned manuscripts...</p>
      ) : assignments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-600">
          No manuscripts are currently assigned to you.
        </div>
      ) : (
        <div className="space-y-3">
          {assignments.map((item) => (
            <article
              key={item.assignmentId}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-medium capitalize ${
                      item.assignmentStatus === 'completed'
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-blue-50 text-blue-900'
                    }`}
                  >
                    {item.assignmentStatus}
                  </span>
                  <span className="text-stone-500">{item.subjectCategory}</span>
                  {item.myRecommendation && (
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-medium text-indigo-900">
                      {REVIEW_RECOMMENDATION_LABELS[item.myRecommendation]}
                    </span>
                  )}
                </div>
                <h2 className="font-serif text-lg font-bold text-stone-900">{item.title}</h2>
                <p className="text-xs text-stone-500">
                  {item.wordCount} words
                  {item.dueDate
                    ? ` · Due ${new Date(item.dueDate).toLocaleDateString('en-IN')}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                disabled={openingId === item.assignmentId}
                onClick={() => void handleOpen(item.assignmentId)}
                className="rounded-lg border border-blue-900 bg-blue-50 px-4 py-2 text-xs font-medium text-blue-950 hover:bg-blue-100 disabled:opacity-60"
              >
                {openingId === item.assignmentId
                  ? 'Opening...'
                  : item.assignmentStatus === 'completed'
                    ? 'View / Update Review'
                    : 'Review Manuscript'}
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
