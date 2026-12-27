import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  isPlatformAdmin,
  ROLE_LABELS,
  UserRoleSchema,
  type AdminUserSummary,
  type UserRole,
} from '@lawjournal/shared';
import { useAuth } from '../contexts/AuthContext';
import { api, ApiError } from '../lib/api';

const ALL_ROLES: readonly UserRole[] = [
  'admin',
  'moderator_admin',
  'moderator',
  'reviewer',
  'author',
];

const ROLE_BADGE_STYLES: Record<UserRole, string> = {
  admin: 'bg-blue-950 text-white',
  moderator_admin: 'bg-indigo-50 text-indigo-900',
  moderator: 'bg-sky-50 text-sky-900',
  reviewer: 'bg-emerald-50 text-emerald-800',
  author: 'bg-stone-100 text-stone-700',
};

export function AdminUsersView() {
  const { user: currentUser } = useAuth();
  const [allUsers, setAllUsers] = useState<AdminUserSummary[]>([]);
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');
  const [draftRoles, setDraftRoles] = useState<Record<string, UserRole>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listAdminUsers();
      setAllUsers(res.items);
      const nextDrafts: Record<string, UserRole> = {};
      for (const u of res.items) {
        nextDrafts[u.id] = u.role;
      }
      setDraftRoles(nextDrafts);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (currentUser && isPlatformAdmin(currentUser.role)) {
      void loadUsers();
    } else {
      setLoading(false);
    }
  }, [currentUser, loadUsers]);

  const adminCount = useMemo(
    () => allUsers.filter((u) => u.role === 'admin').length,
    [allUsers],
  );

  const visibleUsers = useMemo(() => {
    if (roleFilter === 'all') return allUsers;
    return allUsers.filter((u) => u.role === roleFilter);
  }, [allUsers, roleFilter]);

  if (!currentUser || !isPlatformAdmin(currentUser.role)) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        Access restricted. Only Admin users can manage platform users and roles.
      </div>
    );
  }

  async function handleSaveRole(target: AdminUserSummary) {
    const nextRole = draftRoles[target.id] ?? target.role;
    if (nextRole === target.role) return;

    setError(null);
    setNotice(null);
    setSavingId(target.id);
    try {
      const res = await api.updateAdminUserRole(target.id, nextRole);
      setAllUsers((prev) =>
        prev.map((u) => (u.id === target.id ? res.user : u)),
      );
      setDraftRoles((prev) => ({ ...prev, [target.id]: res.user.role }));
      setNotice(
        `Updated ${res.user.name}'s role to ${ROLE_LABELS[res.user.role]}.`,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update user role');
      setDraftRoles((prev) => ({ ...prev, [target.id]: target.role }));
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-stone-900">
            Users &amp; Roles
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Promote or update member roles across the editorial team. At least one{' '}
            <strong>Admin</strong> account must always remain active.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadUsers()}
          disabled={loading}
          className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-50 disabled:opacity-60"
        >
          {loading ? 'Refreshing...' : 'Refresh List'}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setRoleFilter('all')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
            roleFilter === 'all'
              ? 'bg-blue-950 text-white'
              : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
          }`}
        >
          All ({allUsers.length})
        </button>
        {ALL_ROLES.map((role) => {
          const count = allUsers.filter((u) => u.role === role).length;
          return (
            <button
              key={role}
              type="button"
              onClick={() => setRoleFilter(role)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                roleFilter === role
                  ? 'bg-blue-950 text-white'
                  : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
              }`}
            >
              {ROLE_LABELS[role]} ({count})
            </button>
          );
        })}
      </div>

      {adminCount === 1 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <strong>Safety notice:</strong> Only 1 Admin account currently exists.
          Demoting this account is disabled until another user is promoted to Admin.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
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

      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
          <thead className="bg-stone-50 text-xs font-semibold uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">College</th>
              <th className="px-4 py-3">Current Role</th>
              <th className="px-4 py-3">Change Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-stone-500">
                  Loading users...
                </td>
              </tr>
            ) : visibleUsers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-stone-500">
                  No users found for this filter.
                </td>
              </tr>
            ) : (
              visibleUsers.map((row) => {
                const selectedRole = draftRoles[row.id] ?? row.role;
                const isLastAdminDemotion =
                  row.role === 'admin' && selectedRole !== 'admin' && adminCount <= 1;
                const isUnchanged = selectedRole === row.role;
                const isSaving = savingId === row.id;

                return (
                  <tr key={row.id} className="hover:bg-stone-50/60">
                    <td className="px-4 py-3 font-medium text-stone-900">
                      {row.name}
                      {row.id === currentUser.id && (
                        <span className="ml-2 text-[11px] font-normal text-stone-400">
                          (You)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-stone-600">{row.email}</td>
                    <td className="px-4 py-3 text-stone-600">
                      {row.college || <span className="text-stone-400">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${ROLE_BADGE_STYLES[row.role]}`}
                      >
                        {ROLE_LABELS[row.role]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Select role for ${row.name}`}
                          value={selectedRole}
                          onChange={(e) => {
                            const parsed = UserRoleSchema.safeParse(e.target.value);
                            if (parsed.success) {
                              setDraftRoles((prev) => ({
                                ...prev,
                                [row.id]: parsed.data,
                              }));
                            }
                          }}
                          className="rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-800 focus:border-blue-900 focus:outline-none"
                        >
                          {ALL_ROLES.map((role) => (
                            <option key={role} value={role}>
                              {ROLE_LABELS[role]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={isUnchanged || isLastAdminDemotion || isSaving}
                          onClick={() => void handleSaveRole(row)}
                          className="rounded-md bg-blue-950 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isSaving ? 'Saving...' : 'Save'}
                        </button>
                      </div>
                      {isLastAdminDemotion && (
                        <p className="mt-1 text-[11px] text-amber-800">
                          Cannot demote the last remaining Admin.
                        </p>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
