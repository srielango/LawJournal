import { useEffect, useState, type FormEvent } from 'react';
import {
  CallForPapersStatusSchema,
  CreateCfpRequestSchema,
  isAdminRole,
  type CallForPapersStatus,
  type CfpDetail,
  type CfpSummary,
} from '@lawjournal/shared';
import { useAuth } from '../contexts/AuthContext';
import { api, ApiError } from '../lib/api';

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function StatusBadge({ status }: { status: CallForPapersStatus }) {
  const styles: Record<CallForPapersStatus, string> = {
    open: 'bg-emerald-50 text-emerald-800',
    closed: 'bg-stone-100 text-stone-700',
    draft: 'bg-amber-50 text-amber-800',
    archived: 'bg-stone-200 text-stone-600',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${styles[status]}`}
    >
      {status}
    </span>
  );
}

interface CfpViewProps {
  selectedSlug: string | null;
  onSelectSlug: (slug: string | null) => void;
  onOpenAdmin: () => void;
}

export function CfpPublicView({ selectedSlug, onSelectSlug, onOpenAdmin }: CfpViewProps) {
  const { user } = useAuth();
  const [items, setItems] = useState<CfpSummary[]>([]);
  const [detail, setDetail] = useState<CfpDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    if (selectedSlug) {
      api
        .getPublicCfp(selectedSlug)
        .then((res) => {
          if (active) setDetail(res.callForPapers);
        })
        .catch((err) => {
          if (active) {
            setDetail(null);
            setError(err instanceof ApiError ? err.message : 'Unable to load Call for Papers');
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }

    setDetail(null);
    api
      .listPublicCfps()
      .then((res) => {
        if (active) setItems(res.items);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load Calls for Papers');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedSlug]);

  if (selectedSlug) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <button
          type="button"
          onClick={() => onSelectSlug(null)}
          className="text-sm font-medium text-blue-900 hover:underline"
        >
          ← Back to all Calls for Papers
        </button>

        {loading && <p className="text-sm text-stone-500">Loading call details...</p>}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}
        {detail && (
          <article className="space-y-6 rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <StatusBadge status={detail.status} />
              <span className="text-xs font-medium text-stone-600">
                Submission Deadline: <strong>{formatDate(detail.submissionDeadline)}</strong>
              </span>
            </div>

            <h1 className="font-serif text-3xl font-bold text-stone-900">{detail.title}</h1>
            <p className="whitespace-pre-line text-sm leading-relaxed text-stone-700">
              {detail.description}
            </p>

            <div>
              <h2 className="font-serif text-lg font-bold text-stone-900">Key Themes</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {detail.themes.map((theme) => (
                  <span
                    key={theme}
                    className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-900"
                  >
                    {theme}
                  </span>
                ))}
              </div>
            </div>

            <div className="border-t border-stone-200 pt-5">
              <h2 className="font-serif text-lg font-bold text-stone-900">
                Submission Guidelines
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-stone-700">
                {detail.guidelines}
              </p>
            </div>
          </article>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-stone-900">Calls for Papers</h1>
          <p className="mt-1 text-sm text-stone-600">
            Browse open and closed publication calls issued by the Law Journal editorial board.
          </p>
        </div>
        {user && isAdminRole(user.role) && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="rounded-lg bg-blue-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-900"
          >
            Manage CFPs (Admin)
          </button>
        )}
      </div>

      {loading && <p className="text-sm text-stone-500">Loading Calls for Papers...</p>}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-600">
          There are no published Calls for Papers yet.
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((cfp) => (
          <article
            key={cfp.id}
            className="flex flex-col rounded-xl border border-stone-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <StatusBadge status={cfp.status} />
              <span className="text-stone-500">
                Deadline: {formatDate(cfp.submissionDeadline)}
              </span>
            </div>
            <h2 className="mt-3 font-serif text-xl font-bold text-stone-900">{cfp.title}</h2>
            <p className="mt-2 flex-1 text-sm text-stone-600">{cfp.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {cfp.themes.map((theme) => (
                <span
                  key={theme}
                  className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-medium text-stone-700"
                >
                  {theme}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onSelectSlug(cfp.slug)}
              className="mt-4 text-left text-sm font-medium text-blue-900 hover:underline"
            >
              View full call & guidelines →
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}

interface AdminCfpPanelProps {
  onBackToPublic: () => void;
}

export function AdminCfpPanel({ onBackToPublic }: AdminCfpPanelProps) {
  const { user } = useAuth();
  const [items, setItems] = useState<CfpSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [themesInput, setThemesInput] = useState('');
  const [guidelines, setGuidelines] = useState('');
  const [submissionDeadline, setSubmissionDeadline] = useState('');
  const [status, setStatus] = useState<CallForPapersStatus>('draft');
  const [saving, setSaving] = useState(false);

  async function loadItems() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listAdminCfps();
      setItems(res.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load admin CFP list');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadItems();
  }, []);

  if (!user || !isAdminRole(user.role)) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        Only Moderator Administrators and Platform Administrators may manage Calls for Papers.
      </div>
    );
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const themes = themesInput
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    const parsed = CreateCfpRequestSchema.safeParse({
      title,
      description,
      themes,
      guidelines,
      submissionDeadline,
      status,
    });

    if (!parsed.success) {
      setError('Please complete all fields (title, description, themes, guidelines, and valid deadline).');
      return;
    }

    setSaving(true);
    try {
      await api.createCfp(parsed.data);
      setTitle('');
      setDescription('');
      setThemesInput('');
      setGuidelines('');
      setSubmissionDeadline('');
      setStatus('draft');
      setNotice('Call for Papers created.');
      await loadItems();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create Call for Papers');
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(id: string, nextStatus: CallForPapersStatus) {
    setError(null);
    setNotice(null);
    try {
      await api.updateCfp(id, { status: nextStatus });
      setNotice(`Updated status to ${nextStatus}.`);
      await loadItems();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update CFP status');
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-stone-900">
            Manage Calls for Papers
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Draft, publish, close, or archive Calls for Papers. Only <code>open</code> and{' '}
            <code>closed</code> calls appear publicly.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToPublic}
          className="text-sm font-medium text-blue-900 hover:underline"
        >
          ← Public CFP Listing
        </button>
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

      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-xl border border-stone-200 bg-white p-6 shadow-sm"
      >
        <h2 className="font-serif text-xl font-bold text-stone-900">Create New Call for Papers</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="cfp-title" className="block text-xs font-medium text-stone-700">
              Title
            </label>
            <input
              id="cfp-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
              placeholder="Volume 1, Issue 1 — Contemporary Legal Issues"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="cfp-description" className="block text-xs font-medium text-stone-700">
              Summary / Description
            </label>
            <textarea
              id="cfp-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="cfp-themes" className="block text-xs font-medium text-stone-700">
              Themes (comma-separated)
            </label>
            <input
              id="cfp-themes"
              value={themesInput}
              onChange={(e) => setThemesInput(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
              placeholder="Constitutional Law, Criminal Law"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cfp-deadline" className="block text-xs font-medium text-stone-700">
                Deadline
              </label>
              <input
                id="cfp-deadline"
                type="date"
                value={submissionDeadline}
                onChange={(e) => setSubmissionDeadline(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cfp-status" className="block text-xs font-medium text-stone-700">
                Initial Status
              </label>
              <select
                id="cfp-status"
                value={status}
                onChange={(e) => {
                  const parsed = CallForPapersStatusSchema.safeParse(e.target.value);
                  if (parsed.success) setStatus(parsed.data);
                }}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
              >
                <option value="draft">Draft</option>
                <option value="open">Open</option>
                <option value="closed">Closed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="cfp-guidelines" className="block text-xs font-medium text-stone-700">
              Submission Guidelines
            </label>
            <textarea
              id="cfp-guidelines"
              rows={4}
              value={guidelines}
              onChange={(e) => setGuidelines(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-blue-950 px-5 py-2 text-sm font-medium text-white transition hover:bg-blue-900 disabled:opacity-60"
        >
          {saving ? 'Creating...' : 'Create Call for Papers'}
        </button>
      </form>

      <section className="space-y-3">
        <h2 className="font-serif text-xl font-bold text-stone-900">All Calls for Papers</h2>
        {loading ? (
          <p className="text-sm text-stone-500">Loading...</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-stone-500">No Calls for Papers created yet.</p>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200 bg-white p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={item.status} />
                    <span className="font-serif text-base font-bold text-stone-900">
                      {item.title}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-stone-500">
                    Slug: <code>{item.slug}</code> · Due {formatDate(item.submissionDeadline)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  {(['draft', 'open', 'closed', 'archived'] as const)
                    .filter((s) => s !== item.status)
                    .map((next) => (
                      <button
                        key={next}
                        type="button"
                        onClick={() => void handleStatusChange(item.id, next)}
                        className="rounded-md border border-stone-300 px-2.5 py-1 capitalize text-stone-700 hover:bg-stone-50"
                      >
                        Mark {next}
                      </button>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
