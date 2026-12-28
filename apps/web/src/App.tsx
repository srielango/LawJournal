import { useEffect, useState } from 'react';
import {
  hasAnyRole,
  isEditorialRole,
  isPlatformAdmin,
  type HealthResponse,
} from '@lawjournal/shared';
import { AdminUsersView } from './components/AdminUsersView';
import { PublishedArticlesView } from './components/ArticlesViews';
import { AuthorPortal } from './components/AuthorPortal';
import { AuthPanel } from './components/AuthPanel';
import { AdminCfpPanel, CfpPublicView } from './components/CfpViews';
import { EditorialDashboard } from './components/EditorialDashboard';
import { GuidelinesPoliciesView } from './components/GuidelinesPoliciesView';
import { HomePage } from './components/HomePage';
import { ProfileView } from './components/ProfileView';
import { ReviewerWorkspace } from './components/ReviewerWorkspace';
import { TiptapSandbox } from './components/TiptapSandbox';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { api } from './lib/api';

type ActiveView =
  | 'home'
  | 'cfp'
  | 'admin_cfp'
  | 'admin_users'
  | 'editorial'
  | 'reviewer'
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
              Author Portal
            </button>
            {user &&
              hasAnyRole(user.role, ['reviewer', 'moderator', 'moderator_admin', 'admin']) && (
                <button
                  type="button"
                  onClick={() => setActiveView('reviewer')}
                  className={navButtonClass('reviewer')}
                >
                  Review Queue
                </button>
              )}
            {user && isEditorialRole(user.role) && (
              <button
                type="button"
                onClick={() => setActiveView('editorial')}
                className={navButtonClass('editorial')}
              >
                Editorial
              </button>
            )}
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

        {activeView === 'editorial' && <EditorialDashboard />}

        {activeView === 'reviewer' && <ReviewerWorkspace />}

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

        {activeView === 'editor' &&
          (user ? (
            <AuthorPortal />
          ) : (
            <section className="space-y-6">
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-6 text-sm text-blue-950">
                <p className="font-serif text-lg font-bold">Sign in to use the Author Portal</p>
                <p className="mt-1 text-xs text-blue-900/80">
                  Register or sign in to create drafts, manage co-authors, preview, and submit
                  articles for double-blind review. You can test the rich-text editor below.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveView('account')}
                  className="mt-4 rounded-lg bg-blue-950 px-4 py-2 text-xs font-medium text-white hover:bg-blue-900"
                >
                  Sign In / Register
                </button>
              </div>
              <div className="space-y-2">
                <h2 className="font-serif text-lg font-semibold text-stone-900">
                  Rich-Text Editor Preview
                </h2>
                <TiptapSandbox />
              </div>
            </section>
          ))}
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
