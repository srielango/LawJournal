import { useEffect, useState, type FormEvent } from 'react';
import { ROLE_LABELS, UpdateProfileRequestSchema } from '@lawjournal/shared';
import { useAuth } from '../contexts/AuthContext';
import { ApiError } from '../lib/api';

export function ProfileView() {
  const { user, profile, updateProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [college, setCollege] = useState(profile?.college ?? '');
  const [collegeId, setCollegeId] = useState(profile?.collegeId ?? '');
  const [mobile, setMobile] = useState(profile?.mobile ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    setFullName(profile?.fullName ?? '');
    setCollege(profile?.college ?? '');
    setCollegeId(profile?.collegeId ?? '');
    setMobile(profile?.mobile ?? '');
    setBio(profile?.bio ?? '');
  }, [profile]);

  if (!user) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedMessage(null);
    setFieldErrors({});

    const parsed = UpdateProfileRequestSchema.safeParse({
      fullName,
      college,
      collegeId,
      mobile,
      bio: bio.trim().length > 0 ? bio : null,
    });

    if (!parsed.success) {
      setFieldErrors(parsed.error.flatten().fieldErrors);
      return;
    }

    setSaving(true);
    try {
      await updateProfile(parsed.data);
      setSavedMessage('Profile updated successfully.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save profile');
    } finally {
      setSaving(false);
    }
  }

  const firstFieldError = (name: string): string | undefined => fieldErrors[name]?.[0];

  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 pb-4">
        <div>
          <h2 className="font-serif text-xl font-bold text-stone-900">Author Profile</h2>
          <p className="mt-1 text-sm text-stone-600">{user.email}</p>
        </div>
        <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-900">
          {ROLE_LABELS[user.role]}
        </span>
      </div>

      <p className="mt-4 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-600">
        <strong>Double-blind privacy:</strong> Author and co-author identities are hidden from
        assigned reviewers. College ID and mobile number remain strictly private and are never
        displayed publicly.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {savedMessage && (
        <div
          role="status"
          className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          {savedMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
        <div>
          <label htmlFor="profile-fullName" className="block text-xs font-medium text-stone-700">
            Full Name
          </label>
          <input
            id="profile-fullName"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-blue-900 focus:outline-none focus:ring-1 focus:ring-blue-900"
          />
          {firstFieldError('fullName') && (
            <p className="mt-1 text-xs text-red-700">{firstFieldError('fullName')}</p>
          )}
        </div>

        <div>
          <label htmlFor="profile-college" className="block text-xs font-medium text-stone-700">
            College / Law School
          </label>
          <input
            id="profile-college"
            type="text"
            value={college}
            onChange={(e) => setCollege(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-blue-900 focus:outline-none focus:ring-1 focus:ring-blue-900"
          />
          {firstFieldError('college') && (
            <p className="mt-1 text-xs text-red-700">{firstFieldError('college')}</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-collegeId" className="block text-xs font-medium text-stone-700">
              College ID <span className="text-stone-400">(Private)</span>
            </label>
            <input
              id="profile-collegeId"
              type="text"
              value={collegeId}
              onChange={(e) => setCollegeId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-blue-900 focus:outline-none focus:ring-1 focus:ring-blue-900"
            />
            {firstFieldError('collegeId') && (
              <p className="mt-1 text-xs text-red-700">{firstFieldError('collegeId')}</p>
            )}
          </div>

          <div>
            <label htmlFor="profile-mobile" className="block text-xs font-medium text-stone-700">
              Mobile Number <span className="text-stone-400">(Private)</span>
            </label>
            <input
              id="profile-mobile"
              type="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-blue-900 focus:outline-none focus:ring-1 focus:ring-blue-900"
            />
            {firstFieldError('mobile') && (
              <p className="mt-1 text-xs text-red-700">{firstFieldError('mobile')}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="profile-bio" className="block text-xs font-medium text-stone-700">
            Short Academic Bio <span className="text-stone-400">(Optional)</span>
          </label>
          <textarea
            id="profile-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-blue-900 focus:outline-none focus:ring-1 focus:ring-blue-900"
            placeholder="Degree programme, year of study, and areas of legal research interest."
          />
          {firstFieldError('bio') && (
            <p className="mt-1 text-xs text-red-700">{firstFieldError('bio')}</p>
          )}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-950 px-5 py-2 text-sm font-medium text-white transition hover:bg-blue-900 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
