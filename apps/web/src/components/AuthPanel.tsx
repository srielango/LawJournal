import { useState, type FormEvent } from 'react';
import { LoginRequestSchema, RegisterRequestSchema } from '@lawjournal/shared';
import { useAuth } from '../contexts/AuthContext';
import { ApiError } from '../lib/api';

type AuthMode = 'login' | 'register';

interface AuthPanelProps {
  onSuccess?: () => void;
}

export function AuthPanel({ onSuccess }: AuthPanelProps) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [college, setCollege] = useState('');
  const [collegeId, setCollegeId] = useState('');
  const [mobile, setMobile] = useState('');

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
    setFieldErrors({});
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    if (mode === 'login') {
      const parsed = LoginRequestSchema.safeParse({ email, password });
      if (!parsed.success) {
        setFieldErrors(parsed.error.flatten().fieldErrors);
        return;
      }

      setSubmitting(true);
      try {
        await login(parsed.data);
        onSuccess?.();
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Unable to sign in');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const parsed = RegisterRequestSchema.safeParse({
      email,
      password,
      fullName,
      college,
      collegeId,
      mobile,
    });
    if (!parsed.success) {
      setFieldErrors(parsed.error.flatten().fieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      await register(parsed.data);
      onSuccess?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create account');
    } finally {
      setSubmitting(false);
    }
  }

  const firstFieldError = (name: string): string | undefined => fieldErrors[name]?.[0];

  return (
    <div className="mx-auto max-w-lg rounded-xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex rounded-lg bg-stone-100 p-1 text-sm font-medium">
        <button
          type="button"
          onClick={() => switchMode('login')}
          className={`flex-1 rounded-md px-3 py-2 transition ${
            mode === 'login'
              ? 'bg-white text-blue-950 shadow-sm'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => switchMode('register')}
          className={`flex-1 rounded-md px-3 py-2 transition ${
            mode === 'register'
              ? 'bg-white text-blue-950 shadow-sm'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          Register as Author
        </button>
      </div>

      <h2 className="mt-5 font-serif text-xl font-bold text-stone-900">
        {mode === 'login' ? 'Sign in to Law Journal' : 'Create your Author account'}
      </h2>
      <p className="mt-1 text-xs text-stone-500">
        {mode === 'login'
          ? 'Access your author profile, drafts, and editorial status updates.'
          : 'Your college ID and mobile number remain strictly private and are never shown to reviewers or public readers.'}
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
        {mode === 'register' && (
          <>
            <div>
              <label htmlFor="fullName" className="block text-xs font-medium text-stone-700">
                Full Name
              </label>
              <input
                id="fullName"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-blue-900 focus:outline-none focus:ring-1 focus:ring-blue-900"
                placeholder="e.g., Ananya Sharma"
              />
              {firstFieldError('fullName') && (
                <p className="mt-1 text-xs text-red-700">{firstFieldError('fullName')}</p>
              )}
            </div>

            <div>
              <label htmlFor="college" className="block text-xs font-medium text-stone-700">
                College / Law School
              </label>
              <input
                id="college"
                type="text"
                autoComplete="organization"
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-blue-900 focus:outline-none focus:ring-1 focus:ring-blue-900"
                placeholder="e.g., National Law University, Delhi"
              />
              {firstFieldError('college') && (
                <p className="mt-1 text-xs text-red-700">{firstFieldError('college')}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="collegeId" className="block text-xs font-medium text-stone-700">
                  College ID <span className="text-stone-400">(Private)</span>
                </label>
                <input
                  id="collegeId"
                  type="text"
                  value={collegeId}
                  onChange={(e) => setCollegeId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-blue-900 focus:outline-none focus:ring-1 focus:ring-blue-900"
                  placeholder="e.g., NLUD-2026-101"
                />
                {firstFieldError('collegeId') && (
                  <p className="mt-1 text-xs text-red-700">{firstFieldError('collegeId')}</p>
                )}
              </div>

              <div>
                <label htmlFor="mobile" className="block text-xs font-medium text-stone-700">
                  Mobile Number <span className="text-stone-400">(Private)</span>
                </label>
                <input
                  id="mobile"
                  type="tel"
                  autoComplete="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-blue-900 focus:outline-none focus:ring-1 focus:ring-blue-900"
                  placeholder="+91 9876543210"
                />
                {firstFieldError('mobile') && (
                  <p className="mt-1 text-xs text-red-700">{firstFieldError('mobile')}</p>
                )}
              </div>
            </div>
          </>
        )}

        <div>
          <label htmlFor="email" className="block text-xs font-medium text-stone-700">
            Email Address
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-blue-900 focus:outline-none focus:ring-1 focus:ring-blue-900"
            placeholder="you@lawcollege.edu.in"
          />
          {firstFieldError('email') && (
            <p className="mt-1 text-xs text-red-700">{firstFieldError('email')}</p>
          )}
        </div>

        <div>
          <label htmlFor="password" className="block text-xs font-medium text-stone-700">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-blue-900 focus:outline-none focus:ring-1 focus:ring-blue-900"
            placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter password'}
          />
          {firstFieldError('password') && (
            <p className="mt-1 text-xs text-red-700">{firstFieldError('password')}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-blue-950 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-900 disabled:opacity-60"
        >
          {submitting
            ? 'Please wait...'
            : mode === 'login'
              ? 'Sign In'
              : 'Create Author Account'}
        </button>
      </form>
    </div>
  );
}
