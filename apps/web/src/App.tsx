import { useEffect, useState } from 'react';
import { ROLE_LABELS, type HealthResponse } from '@lawjournal/shared';
import { AuthPanel } from './components/AuthPanel';
import { ProfileView } from './components/ProfileView';
import { TiptapSandbox } from './components/TiptapSandbox';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { api } from './lib/api';

type ActiveView = 'home' | 'account' | 'editor';

function AppShell() {
  const { user, profile, loading, logout } = useAuth();
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getHealth()
      .then((res) => {
        if (!active) return;
        setHealth(res);
        setHealthError(null);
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

  async function handleLogout() {
    await logout();
    setActiveView('home');
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4">
          <button
            type="button"
            onClick={() => setActiveView('home')}
            className="text-left"
          >
            <span className="font-serif text-xl font-bold tracking-tight text-blue-950">
              Law Journal
            </span>
            <p className="text-xs text-stone-500">
              Peer-Reviewed Legal Research Platform
            </p>
          </button>

          <nav className="flex items-center gap-4 text-sm font-medium text-stone-700 sm:gap-6">
            <button
              type="button"
              onClick={() => setActiveView('home')}
              className={activeView === 'home' ? 'text-blue-950 font-semibold' : 'hover:text-blue-900'}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => setActiveView('editor')}
              className={activeView === 'editor' ? 'text-blue-950 font-semibold' : 'hover:text-blue-900'}
            >
              Editor Preview
            </button>
            {loading ? (
              <span className="text-xs text-stone-400">Checking session...</span>
            ) : user ? (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveView('account')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    activeView === 'account'
                      ? 'bg-blue-950 text-white'
                      : 'bg-blue-50 text-blue-950 hover:bg-blue-100'
                  }`}
                >
                  {profile?.fullName ?? user.email}
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="text-xs text-stone-600 hover:text-stone-900"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setActiveView('account')}
                className="rounded-lg bg-blue-950 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-blue-900"
              >
                Sign In / Register
              </button>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 space-y-10">
        {activeView === 'home' && (
          <>
            <section className="rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-900">
                  Milestone 1 — Schema, Auth & Author Profiles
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

              <div className="mt-6 flex flex-wrap items-center gap-3">
                {user ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveView('account')}
                      className="rounded-lg bg-blue-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-900"
                    >
                      Manage Author Profile
                    </button>
                    <span className="text-xs text-stone-500">
                      Signed in as <strong>{user.email}</strong> ({ROLE_LABELS[user.role]})
                    </span>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveView('account')}
                    className="rounded-lg bg-blue-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-900"
                  >
                    Author Sign In / Register
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveView('editor')}
                  className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition hover:bg-stone-50"
                >
                  Open Editor Preview
                </button>
              </div>
            </section>
          </>
        )}

        {activeView === 'account' && (
          <section className="space-y-4">
            {user ? <ProfileView /> : <AuthPanel onSuccess={() => setActiveView('account')} />}
          </section>
        )}

        {activeView === 'editor' && (
          <section className="space-y-3">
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
        )}
      </main>

      <footer className="border-t border-stone-200 bg-white py-5 text-center text-xs text-stone-500">
        Law Journal · Local Development Environment
      </footer>
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
