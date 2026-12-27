export function GuidelinesPoliciesView() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
        <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-900">
          About & Governance
        </span>
        <h1 className="mt-4 font-serif text-3xl font-bold text-stone-900">
          Submission Guidelines & Editorial Policies
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-stone-600">
          Law Journal is an independent online legal research publishing platform focused on
          rigorous, accessible student scholarship. Please review these policies carefully before
          submitting your manuscript.
        </p>
      </header>

      <section className="rounded-xl border border-stone-200 bg-white p-8 space-y-4">
        <h2 className="font-serif text-xl font-bold text-stone-900">
          1. Author Eligibility & Registration
        </h2>
        <p className="text-sm leading-relaxed text-stone-700">
          Authors must register an account with their full name, college or law school, college
          ID, mobile number, and email address. College ID, mobile number, and email remain
          strictly private for editorial verification and communication. Only an author&apos;s{' '}
          <strong>name</strong> and <strong>college</strong> are displayed publicly on published
          articles.
        </p>
        <p className="text-sm leading-relaxed text-stone-700">
          Co-authors may be recorded as structured metadata directly on the article submission
          (name, college, and optional email) without requiring a separate registered account.
        </p>
      </section>

      <section className="rounded-xl border border-stone-200 bg-white p-8 space-y-4">
        <h2 className="font-serif text-xl font-bold text-stone-900">
          2. Online Manuscript Preparation
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-stone-700">
          <li>
            All manuscripts must be authored directly in the Law Journal online rich-text editor;
            external Word (<code>.docx</code>) or PDF manuscript uploads are not accepted.
          </li>
          <li>
            Organize submissions with a concise title, abstract, keywords, subject category,
            clearly titled sections, properly attributed quotations, and a complete references
            section.
          </li>
          <li>
            Remove all self-identifying references inside the article body (such as author names,
            college names, or personal acknowledgements) to preserve double-blind review integrity.
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-stone-200 bg-white p-8 space-y-4">
        <h2 className="font-serif text-xl font-bold text-stone-900">
          3. Double-Blind Editorial Workflow
        </h2>
        <div className="rounded-lg bg-stone-50 px-4 py-3 font-mono text-xs text-stone-700">
          Draft → Submitted → In Progress → Revision Requested / Approved / Rejected → Published
        </div>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-stone-700">
          <li>
            <strong>Edit Lock Rule:</strong> Authors may edit manuscripts in <code>Draft</code>,{' '}
            <code>Revision Requested</code>, and <code>Submitted</code> until the{' '}
            <strong>first reviewer is assigned</strong>. Once a reviewer is assigned (or review is
            active), author editing locks automatically.
          </li>
          <li>
            <strong>Double-Blind Protection:</strong> Assigned reviewers receive only the
            manuscript content and references. Author and co-author identities are stripped
            server-side before any reviewer response is returned.
          </li>
          <li>
            <strong>Editorial Decisions:</strong> Moderators triage submissions, assign
            reviewers, communicate revision requests, and authorize final publication.
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-stone-200 bg-white p-8 space-y-4">
        <h2 className="font-serif text-xl font-bold text-stone-900">
          4. Originality, Ethics & Post-Publication Integrity
        </h2>
        <p className="text-sm leading-relaxed text-stone-700">
          Every submission requires explicit confirmation of originality and acceptance of Law
          Journal publication terms. Plagiarism, undisclosed concurrent submissions, or fabricated
          citations are grounds for rejection or post-publication retraction.
        </p>
        <p className="text-sm leading-relaxed text-stone-700">
          Published articles cannot be directly overwritten. Withdrawal, takedown, and retraction
          actions are logged permanently in the platform audit trail to uphold scholarly
          accountability.
        </p>
      </section>
    </div>
  );
}
