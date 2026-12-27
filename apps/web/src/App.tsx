import { useEffect, useState } from 'react';
import { isPlatformAdmin, type HealthResponse } from '@lawjournal/shared';
import { AdminUsersView } from './components/AdminUsersView';
import { PublishedArticlesView } from './components/ArticlesViews';
import { AuthPanel } from './components/AuthPanel';
import { AdminCfpPanel, CfpPublicView } from './components/CfpViews';
import { GuidelinesPoliciesView } from './components/GuidelinesPoliciesView';
import { HomePage } from './components/HomePage';
import { ProfileView } from './components/ProfileView';
import { TiptapSandbox } from './components/TiptapSandbox';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { api } from './lib/api';

type ActiveView =
  | 'home'
  | 'cfp'
  | 'admin_cfp'
  | 'admin_users'
  | 'articles'
  | 'guidelines'
  | 'account'
  | 'editor';

function AppShell() {
  const { user, profile, loading, logout } = useAuth();
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [selectedCfpSlug, setSelectedCfpSlug] = useState<string | null>(null);
  const [selectedArticleSlug, setSelectedArticleSlug] = useState<string | null>(null);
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

  function navigateToCfp(slug?: string) {
    setSelectedCfpSlug(slug ?? null);
    setActiveView('cfp');
  }

  function navigateToArticles(slug?: string) {
    setSelectedArticleSlug(slug ?? null);
    setActiveView('articles');
  }

  async function handleLogout() {
    await logout();
    setActiveView('home');
  }

  const navButtonClass = (view: ActiveView) =>
    activeView === view
      ? 'text-blue-950 font-semibold'
      : 'text-stone-600 hover:text-blue-900';

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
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

          <nav className="flex flex-wrap items-center gap-4 text-sm font-medium sm:gap-5">
            <button type="button" onClick={() => setActiveView('home')} className={navButtonClass('home')}>
              Home
            </button>
            <button type="button" onClick={() => navigateToCfp()} className={navButtonClass('cfp')}>
              Calls for Papers
            </button>
            <button
              type="button"
              onClick={() => navigateToArticles()}
              className={navButtonClass('articles')}
            >
              Articles
            </button>
            <button
              type="button"
              onClick={() => setActiveView('guidelines')}
              className={navButtonClass('guidelines')}
            >
              Guidelines
            </button>
            <button
              type="button"
              onClick={() => setActiveView('editor')}
              className={navButtonClass('editor')}
            >
              Editor
            </button>
            {user && isPlatformAdmin(user.role) && (
              <button
                type="button"
                onClick={() => setActiveView('admin_users')}
                className={navButtonClass('admin_users')}
              >
                Users &amp; Roles
              </button>
            )}
            {loading ? (
              <span className="text-xs text-stone-400">Checking session...</span>
            ) : user ? (
              <div className="flex items-center gap-2.5">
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

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        {activeView === 'home' && (
          <HomePage
            health={health}
            healthError={healthError}
            isSignedIn={Boolean(user)}
            onNavigateCfp={navigateToCfp}
            onNavigateArticles={navigateToArticles}
            onNavigateGuidelines={() => setActiveView('guidelines')}
            onNavigateAccount={() => setActiveView('account')}
          />
        )}

        {activeView === 'cfp' && (
          <CfpPublicView
            selectedSlug={selectedCfpSlug}
            onSelectSlug={setSelectedCfpSlug}
            onOpenAdmin={() => setActiveView('admin_cfp')}
          />
        )}

        {activeView === 'admin_cfp' && (
          <AdminCfpPanel onBackToPublic={() => navigateToCfp()} />
        )}

        {activeView === 'admin_users' && <AdminUsersView />}

        {activeView === 'articles' && (
          <PublishedArticlesView
            selectedSlug={selectedArticleSlug}
            onSelectSlug={setSelectedArticleSlug}
          />
        )}

        {activeView === 'guidelines' && <GuidelinesPoliciesView />}

        {activeView === 'account' && (
          <section className="space-y-4">
            {user ? <ProfileView /> : <AuthPanel onSuccess={() => setActiveView('account')} />}
          </section>
        )}

        {activeView === 'editor' && (
          <section className="space-y-3">
            <div>
              <h1 className="font-serif text-2xl font-bold text-stone-900">
                Rich-Text Editor Preview (Tiptap)
              </h1>
              <p className="text-sm text-stone-600">
                Baseline editor sandbox. Full article authoring, co-authors, and submission
                workflows arrive in Milestone 3.
              </p>
            </div>
            <TiptapSandbox />
          </section>
        )}
      </main>

      <footer className="border-t border-stone-200 bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-stone-500">
          <span>Law Journal · Double-Blind Peer-Reviewed Legal Research Platform</span>
          <div className="flex gap-4">
            <button type="button" onClick={() => setActiveView('guidelines')} className="hover:text-blue-900">
              Policies & Guidelines
            </button>
            <button type="button" onClick={() => navigateToCfp()} className="hover:text-blue-900">
              Calls for Papers
            </button>
            <button type="button" onClick={() => navigateToArticles()} className="hover:text-blue-900">
              Published Archive
            </button>
          </div>
        </div>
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
