import { useEffect, useMemo, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  ARTICLE_STATUS_LABELS,
  canTransitionArticleStatus,
  CITATION_STYLE_OPTIONS,
  countTiptapWords,
  MIN_SUBMISSION_WORDS,
  SUGGESTED_SUBJECT_CATEGORIES,
  TiptapDocSchema,
  type AuthorArticleDetail,
  type CfpSummary,
  type CoauthorInput,
  type TiptapDoc,
} from '@lawjournal/shared';
import { useAuth } from '../contexts/AuthContext';
import { api, ApiError } from '../lib/api';
import { TiptapDocumentRenderer } from './TiptapDocumentRenderer';

const RECOMMENDATION_LABELS: Record<string, string> = {
  accept: 'Accept',
  minor_revision: 'Minor Revision',
  major_revision: 'Major Revision',
  reject: 'Reject',
};

interface ArticleEditorProps {
  article: AuthorArticleDetail;
  openCfps: CfpSummary[];
  onBack: () => void;
  onUpdated: (article: AuthorArticleDetail) => void;
}

export function ArticleEditor({
  article,
  openCfps,
  onBack,
  onUpdated,
}: ArticleEditorProps) {
  const { profile, user } = useAuth();
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [title, setTitle] = useState(article.title);
  const [abstract, setAbstract] = useState(article.abstract);
  const [keywordsText, setKeywordsText] = useState(article.keywords.join(', '));
  const [subjectCategory, setSubjectCategory] = useState(article.subjectCategory);
  const [citationStyle, setCitationStyle] = useState(article.citationStyle);
  const [callForPapersId, setCallForPapersId] = useState<string>(article.callForPapersId ?? '');
  const [referencesText, setReferencesText] = useState(article.referencesText);
  const [coauthors, setCoauthors] = useState<CoauthorInput[]>(
    article.coauthors.map((c) => ({
      fullName: c.fullName,
      college: c.college,
      email: c.email,
    })),
  );
  const [contentJson, setContentJson] = useState<TiptapDoc>(article.contentJson);

  const [newCoauthorName, setNewCoauthorName] = useState('');
  const [newCoauthorCollege, setNewCoauthorCollege] = useState('');
  const [newCoauthorEmail, setNewCoauthorEmail] = useState('');

  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [originalityAccepted, setOriginalityAccepted] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const isEditable = article.canEdit;
  const canSubmit = canTransitionArticleStatus(article.status, 'submitted');
  const canWithdraw = canTransitionArticleStatus(article.status, 'withdrawn');

  const editor = useEditor({
    extensions: [StarterKit],
    content: article.contentJson,
    editable: isEditable,
    editorProps: {
      attributes: {
        class:
          'tiptap min-h-[320px] p-5 text-[15px] leading-relaxed text-stone-800 focus:outline-none',
      },
    },
    onUpdate: ({ editor: ed }) => {
      const parsed = TiptapDocSchema.safeParse(ed.getJSON());
      if (parsed.success) {
        setContentJson(parsed.data);
      }
    },
  });

  useEffect(() => {
    editor?.setEditable(isEditable);
  }, [editor, isEditable]);

  const wordCount = useMemo(() => countTiptapWords(contentJson), [contentJson]);
  const parsedKeywords = useMemo(
    () =>
      keywordsText
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
    [keywordsText],
  );

  function extractError(err: unknown, fallback: string) {
    if (err instanceof ApiError) {
      setError(err.message);
      const detailsObj = err.details as { issues?: unknown } | undefined;
      if (detailsObj && Array.isArray(detailsObj.issues)) {
        setErrorDetails(detailsObj.issues.map(String));
      } else {
        setErrorDetails([]);
      }
      return;
    }
    setError(fallback);
    setErrorDetails([]);
  }

  async function saveCurrentDraft(): Promise<AuthorArticleDetail | null> {
    if (!isEditable) return article;
    setError(null);
    setErrorDetails([]);
    setNotice(null);
    setSaving(true);
    try {
      const res = await api.updateDraft(article.id, {
        title,
        abstract,
        keywords: parsedKeywords,
        subjectCategory,
        citationStyle,
        callForPapersId: callForPapersId || null,
        contentJson,
        referencesText,
        coauthors,
      });
      onUpdated(res.article);
      setNotice('Draft saved.');
      return res.article;
    } catch (err) {
      extractError(err, 'Unable to save draft');
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmSubmit() {
    if (!originalityAccepted || !termsAccepted) {
      setError('Please confirm both the originality declaration and publication terms.');
      return;
    }

    setError(null);
    setErrorDetails([]);
    setNotice(null);

    // Save latest editor changes before submitting so server validates up-to-date text.
    const saved = await saveCurrentDraft();
    if (!saved) return;

    setSubmitting(true);
    try {
      const res = await api.submitArticle(article.id, {
        originalityAccepted: true,
        termsAccepted: true,
      });
      onUpdated(res.article);
      setShowSubmitModal(false);
      setOriginalityAccepted(false);
      setTermsAccepted(false);
      setNotice(
        article.status === 'revision_requested'
          ? 'Revision resubmitted for editorial review.'
          : 'Manuscript submitted for editorial review.',
      );
    } catch (err) {
      extractError(err, 'Unable to submit manuscript');
      setShowSubmitModal(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleWithdraw() {
    const confirmed = window.confirm(
      'Withdraw this manuscript? This action is recorded in the audit log and cannot be undone.',
    );
    if (!confirmed) return;

    setError(null);
    setErrorDetails([]);
    setNotice(null);
    setWithdrawing(true);
    try {
      const res = await api.withdrawArticle(article.id);
      onUpdated(res.article);
      setNotice('Manuscript withdrawn.');
    } catch (err) {
      extractError(err, 'Unable to withdraw manuscript');
    } finally {
      setWithdrawing(false);
    }
  }

  function handleAddCoauthor() {
    const fullName = newCoauthorName.trim();
    const college = newCoauthorCollege.trim();
    const email = newCoauthorEmail.trim();
    if (fullName.length < 2 || college.length < 2) {
      setError('Co-author name and college are required.');
      return;
    }
    setError(null);
    setCoauthors((prev) => [
      ...prev,
      { fullName, college, email: email.length > 0 ? email : null },
    ]);
    setNewCoauthorName('');
    setNewCoauthorCollege('');
    setNewCoauthorEmail('');
  }

  function moveCoauthor(index: number, direction: -1 | 1) {
    setCoauthors((prev) => {
      const next = [...prev];
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= next.length) return prev;
      const currentItem = next[index];
      const targetItem = next[targetIndex];
      if (!currentItem || !targetItem) return prev;
      next[index] = targetItem;
      next[targetIndex] = currentItem;
      return next;
    });
  }

  const toolbarBtn = (active: boolean) =>
    `rounded px-2.5 py-1 text-xs font-medium transition ${
      active
        ? 'bg-blue-950 text-white'
        : 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
    }`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="text-sm font-medium text-blue-900 hover:underline"
        >
          ← Back to My Manuscripts
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-900">
            {ARTICLE_STATUS_LABELS[article.status]}
          </span>
          <span className="text-xs text-stone-500">
            Rev {article.revisions[0]?.revisionNumber ?? 1} · {wordCount} words
          </span>
          <div className="ml-2 flex rounded-lg bg-stone-100 p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setMode('edit')}
              className={`rounded-md px-3 py-1 ${
                mode === 'edit' ? 'bg-white text-blue-950 shadow-sm' : 'text-stone-600'
              }`}
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => setMode('preview')}
              className={`rounded-md px-3 py-1 ${
                mode === 'preview' ? 'bg-white text-blue-950 shadow-sm' : 'text-stone-600'
              }`}
            >
              Preview
            </button>
          </div>
        </div>
      </div>

      {!isEditable && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Editing locked:</strong>{' '}
          {article.hasAssignedReviewer
            ? 'The first reviewer has been assigned, so this manuscript is read-only during double-blind review.'
            : `This manuscript is currently in "${ARTICLE_STATUS_LABELS[article.status]}" status and cannot be edited.`}
        </div>
      )}

      {isEditable && (
        <div className="rounded-lg border border-stone-200 bg-stone-50 px-4 py-2.5 text-xs text-stone-600">
          <strong>Double-blind reminder:</strong> Do not include your name, co-author names, or
          college inside the manuscript body or references. Editing locks automatically once the
          first reviewer is assigned.
        </div>
      )}

      {article.feedback.length > 0 && (
        <section className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-5">
          <h2 className="font-serif text-lg font-bold text-indigo-950">
            Anonymous Reviewer Feedback
          </h2>
          {article.feedback.map((item, idx) => (
            <div key={idx} className="rounded-lg border border-indigo-100 bg-white p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                <span className="font-semibold text-indigo-900">
                  Recommendation: {RECOMMENDATION_LABELS[item.recommendation] ?? item.recommendation}
                </span>
                <span>{new Date(item.submittedAt).toLocaleDateString('en-IN')}</span>
              </div>
              <p className="mt-2 whitespace-pre-line leading-relaxed text-stone-800">
                {item.commentsToAuthor}
              </p>
            </div>
          ))}
        </section>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <p className="font-medium">{error}</p>
          {errorDetails.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-xs">
              {errorDetails.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {notice}
        </div>
      )}

      {mode === 'preview' ? (
        <article className="space-y-6 rounded-xl border border-stone-200 bg-white p-8 shadow-sm sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
            <span className="rounded-full bg-blue-50 px-3 py-1 font-medium text-blue-900">
              {subjectCategory || 'Uncategorized'}
            </span>
            <span>
              Preview · {wordCount} words · {citationStyle.toUpperCase()}
            </span>
          </div>
          <h1 className="font-serif text-3xl font-bold leading-tight text-stone-900">
            {title || 'Untitled Manuscript'}
          </h1>
          <div className="border-y border-stone-200 py-3 text-sm text-stone-700">
            <span className="font-medium text-stone-900">By </span>
            <span className="font-medium">{profile?.fullName ?? user?.email}</span>{' '}
            {profile?.college && <span className="text-stone-500">({profile.college})</span>}
            {coauthors.map((c, idx) => (
              <span key={`${c.fullName}-${idx}`}>
                , <span className="font-medium">{c.fullName}</span>{' '}
                <span className="text-stone-500">({c.college})</span>
              </span>
            ))}
          </div>
          <section className="rounded-lg bg-stone-50 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-stone-500">
              Abstract
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-800">
              {abstract || 'No abstract provided yet.'}
            </p>
            {parsedKeywords.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {parsedKeywords.map((kw) => (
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
          <TiptapDocumentRenderer doc={contentJson} />
          {referencesText.trim().length > 0 && (
            <section className="border-t border-stone-200 pt-5">
              <h2 className="font-serif text-lg font-bold text-stone-900">
                References &amp; Citations
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-stone-700">
                {referencesText}
              </p>
            </section>
          )}
        </article>
      ) : (
        <div className="space-y-6">
          <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
            <h2 className="font-serif text-lg font-bold text-stone-900">Manuscript Details</h2>
            <div>
              <label htmlFor="art-title" className="block text-xs font-medium text-stone-700">
                Title
              </label>
              <input
                id="art-title"
                disabled={!isEditable}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm font-serif text-stone-900 disabled:bg-stone-50"
                placeholder="Enter a clear, scholarly title"
              />
            </div>

            <div>
              <label htmlFor="art-abstract" className="block text-xs font-medium text-stone-700">
                Abstract
              </label>
              <textarea
                id="art-abstract"
                rows={4}
                disabled={!isEditable}
                value={abstract}
                onChange={(e) => setAbstract(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 disabled:bg-stone-50"
                placeholder="Concise summary of research question, arguments, and conclusions (min 30 chars to submit)."
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label htmlFor="art-subject" className="block text-xs font-medium text-stone-700">
                  Subject Category
                </label>
                <input
                  id="art-subject"
                  list="subject-suggestions"
                  disabled={!isEditable}
                  value={subjectCategory}
                  onChange={(e) => setSubjectCategory(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm disabled:bg-stone-50"
                  placeholder="e.g., Constitutional Law"
                />
                <datalist id="subject-suggestions">
                  {SUGGESTED_SUBJECT_CATEGORIES.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>

              <div>
                <label htmlFor="art-citation" className="block text-xs font-medium text-stone-700">
                  Citation Style
                </label>
                <select
                  id="art-citation"
                  disabled={!isEditable}
                  value={citationStyle}
                  onChange={(e) => setCitationStyle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm disabled:bg-stone-50"
                >
                  {CITATION_STYLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="art-cfp" className="block text-xs font-medium text-stone-700">
                  Call for Papers <span className="text-stone-400">(Optional)</span>
                </label>
                <select
                  id="art-cfp"
                  disabled={!isEditable}
                  value={callForPapersId}
                  onChange={(e) => setCallForPapersId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm disabled:bg-stone-50"
                >
                  <option value="">General Submission</option>
                  {openCfps.map((cfp) => (
                    <option key={cfp.id} value={cfp.id}>
                      {cfp.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="art-keywords" className="block text-xs font-medium text-stone-700">
                Keywords (comma-separated)
              </label>
              <input
                id="art-keywords"
                disabled={!isEditable}
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm disabled:bg-stone-50"
                placeholder="Article 21, Digital Privacy, Proportionality"
              />
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-2.5">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={!isEditable || !editor}
                  onClick={() => editor?.chain().focus().toggleBold().run()}
                  className={toolbarBtn(Boolean(editor?.isActive('bold')))}
                >
                  Bold
                </button>
                <button
                  type="button"
                  disabled={!isEditable || !editor}
                  onClick={() => editor?.chain().focus().toggleItalic().run()}
                  className={toolbarBtn(Boolean(editor?.isActive('italic')))}
                >
                  Italic
                </button>
                <button
                  type="button"
                  disabled={!isEditable || !editor}
                  onClick={() => editor?.chain().focus().toggleStrike().run()}
                  className={toolbarBtn(Boolean(editor?.isActive('strike')))}
                >
                  Strike
                </button>
                <button
                  type="button"
                  disabled={!isEditable || !editor}
                  onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
                  className={toolbarBtn(Boolean(editor?.isActive('heading', { level: 2 })))}
                >
                  Section (H2)
                </button>
                <button
                  type="button"
                  disabled={!isEditable || !editor}
                  onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
                  className={toolbarBtn(Boolean(editor?.isActive('heading', { level: 3 })))}
                >
                  Subheading (H3)
                </button>
                <button
                  type="button"
                  disabled={!isEditable || !editor}
                  onClick={() => editor?.chain().focus().toggleBlockquote().run()}
                  className={toolbarBtn(Boolean(editor?.isActive('blockquote')))}
                >
                  Quotation
                </button>
                <button
                  type="button"
                  disabled={!isEditable || !editor}
                  onClick={() => editor?.chain().focus().toggleBulletList().run()}
                  className={toolbarBtn(Boolean(editor?.isActive('bulletList')))}
                >
                  Bullets
                </button>
                <button
                  type="button"
                  disabled={!isEditable || !editor}
                  onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                  className={toolbarBtn(Boolean(editor?.isActive('orderedList')))}
                >
                  Numbered
                </button>
                <button
                  type="button"
                  disabled={!isEditable || !editor}
                  onClick={() => editor?.chain().focus().setHorizontalRule().run()}
                  className={toolbarBtn(false)}
                >
                  Divider
                </button>
                <button
                  type="button"
                  disabled={!isEditable || !editor?.can().undo()}
                  onClick={() => editor?.chain().focus().undo().run()}
                  className={`${toolbarBtn(false)} disabled:opacity-40`}
                >
                  Undo
                </button>
                <button
                  type="button"
                  disabled={!isEditable || !editor?.can().redo()}
                  onClick={() => editor?.chain().focus().redo().run()}
                  className={`${toolbarBtn(false)} disabled:opacity-40`}
                >
                  Redo
                </button>
              </div>
              <span
                className={`text-xs font-medium ${
                  wordCount >= MIN_SUBMISSION_WORDS ? 'text-emerald-700' : 'text-stone-500'
                }`}
              >
                {wordCount} words (min {MIN_SUBMISSION_WORDS} to submit)
              </span>
            </div>
            <EditorContent editor={editor} />
          </section>

          <section className="space-y-2 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
            <label htmlFor="art-references" className="block font-serif text-lg font-bold text-stone-900">
              Citations &amp; References
            </label>
            <p className="text-xs text-stone-500">
              List statutes, case law, books, and journal articles cited in your manuscript.
            </p>
            <textarea
              id="art-references"
              rows={5}
              disabled={!isEditable}
              value={referencesText}
              onChange={(e) => setReferencesText(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-xs leading-relaxed text-stone-800 disabled:bg-stone-50"
              placeholder="1. K.S. Puttaswamy v. Union of India, (2017) 10 SCC 1."
            />
          </section>

          <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
            <div>
              <h2 className="font-serif text-lg font-bold text-stone-900">Co-Authors</h2>
              <p className="text-xs text-stone-500">
                Add structured co-author metadata without requiring registered accounts. Only{' '}
                <strong>name</strong> and <strong>college</strong> appear publicly; email stays
                private and all identities are redacted during double-blind review.
              </p>
            </div>

            {coauthors.length > 0 && (
              <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200">
                {coauthors.map((c, idx) => (
                  <li key={`${c.fullName}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
                    <div>
                      <span className="font-medium text-stone-900">{c.fullName}</span>{' '}
                      <span className="text-stone-600">— {c.college}</span>
                      {c.email && <span className="ml-2 text-xs text-stone-400">({c.email})</span>}
                    </div>
                    {isEditable && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveCoauthor(idx, -1)}
                          className="rounded border border-stone-300 px-2 py-0.5 disabled:opacity-40"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === coauthors.length - 1}
                          onClick={() => moveCoauthor(idx, 1)}
                          className="rounded border border-stone-300 px-2 py-0.5 disabled:opacity-40"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => setCoauthors((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded border border-red-200 px-2 py-0.5 text-red-700 hover:bg-red-50"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {isEditable && (
              <div className="grid gap-3 sm:grid-cols-4">
                <input
                  placeholder="Full Name"
                  value={newCoauthorName}
                  onChange={(e) => setNewCoauthorName(e.target.value)}
                  className="rounded-lg border border-stone-300 px-3 py-2 text-xs"
                />
                <input
                  placeholder="College / Law School"
                  value={newCoauthorCollege}
                  onChange={(e) => setNewCoauthorCollege(e.target.value)}
                  className="rounded-lg border border-stone-300 px-3 py-2 text-xs"
                />
                <input
                  placeholder="Email (optional, private)"
                  value={newCoauthorEmail}
                  onChange={(e) => setNewCoauthorEmail(e.target.value)}
                  className="rounded-lg border border-stone-300 px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddCoauthor}
                  className="rounded-lg border border-blue-900 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-950 hover:bg-blue-100"
                >
                  + Add Co-Author
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4">
        <div className="flex flex-wrap gap-2">
          {canWithdraw && (
            <button
              type="button"
              disabled={withdrawing}
              onClick={() => void handleWithdraw()}
              className="rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              {withdrawing ? 'Withdrawing...' : 'Withdraw'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          {isEditable && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveCurrentDraft()}
              className="rounded-lg border border-stone-300 bg-white px-5 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Draft'}
            </button>
          )}
          {canSubmit && (
            <button
              type="button"
              disabled={saving || submitting}
              onClick={() => setShowSubmitModal(true)}
              className="rounded-lg bg-blue-950 px-5 py-2 text-sm font-medium text-white hover:bg-blue-900 disabled:opacity-60"
            >
              {article.status === 'revision_requested'
                ? 'Resubmit Revision'
                : 'Submit for Review'}
            </button>
          )}
        </div>
      </div>

      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl">
            <h3 className="font-serif text-xl font-bold text-stone-900">
              Confirm Submission
            </h3>
            <p className="text-xs leading-relaxed text-stone-600">
              Your latest draft changes will be saved and submitted to the editorial board. You may
              still edit until the first reviewer is assigned.
            </p>
            <label className="flex items-start gap-2.5 text-xs text-stone-800">
              <input
                type="checkbox"
                checked={originalityAccepted}
                onChange={(e) => setOriginalityAccepted(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I confirm this manuscript is original work authored by me (and listed co-authors),
                has not been published elsewhere, and properly attributes all sources.
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-xs text-stone-800">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I accept the Law Journal publication terms, double-blind review policy, and
                post-publication integrity rules.
              </span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || !originalityAccepted || !termsAccepted}
                onClick={() => void handleConfirmSubmit()}
                className="rounded-lg bg-blue-950 px-4 py-2 text-xs font-medium text-white hover:bg-blue-900 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
