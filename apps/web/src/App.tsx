import { useEffect, useState } from 'react';
import { HealthResponseSchema, type HealthResponse } from '@lawjournal/shared';
import { TiptapSandbox } from './components/TiptapSandbox';

export function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then(async (res) => {
        const json: unknown = await res.json();
        const parsed = HealthResponseSchema.safeParse(json);
        if (!active) return;
        if (parsed.success) {
          setHealth(parsed.data);
          setHealthError(null);
        } else {
          setHealthError('Unexpected health response');
        }
      })
      .catch(() => {
        if (active) {
          setHealthError('API unreachable');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div>
            <span className="font-serif text-xl font-bold tracking-tight text-blue-950">
              Law Journal
            </span>
            <p className="text-xs text-stone-500">
              Peer-Reviewed Legal Research Platform
            </p>
          </div>
          <nav className="hidden gap-6 text-sm font-medium text-stone-700 md:flex">
            <a href="#home" className="hover:text-blue-900">Home</a>
            <a href="#cfp" className="hover:text-blue-900">Calls for Papers</a>
            <a href="#articles" className="hover:text-blue-900">Published Articles</a>
            <a href="#editor-preview" className="hover:text-blue-900">Author Portal</a>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 space-y-10">
        <section id="home" className="rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-900">
              Milestone 0 — Local Foundation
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

          <h1 className="mt-4 font-serif text-3xl font-bold text-stone-900">
            Student Legal Scholarship, Written and Reviewed Online
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-600">
            Law Journal enables law students to draft, submit, and revise legal research articles
            online through a double-blind editorial review workflow, culminating in open public
            reading and formatted publication PDFs.
          </p>
        </section>

        <section id="editor-preview" className="space-y-3">
          <div>
            <h2 className="font-serif text-xl font-semibold text-stone-900">
              Rich-Text Editor Verification (Tiptap)
            </h2>
            <p className="text-sm text-stone-600">
              Interactive baseline check verifying React, Tailwind CSS, and Tiptap integration.
            </p>
          </div>
          <TiptapSandbox />
        </section>
      </main>

      <footer className="border-t border-stone-200 bg-white py-5 text-center text-xs text-stone-500">
        Law Journal · Local Development Environment
      </footer>
    </div>
  );
}
