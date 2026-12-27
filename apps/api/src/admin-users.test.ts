import { describe, expect, it } from 'vitest';
import type { AdminUserSummary, UserRole } from '@lawjournal/shared';
import { createApp } from './app.js';
import type {
  AuditLogInput,
  AuthorProfileRecord,
  AuthRepository,
  CreateUserWithProfileInput,
  SessionRecord,
  UpdateAuthorProfileInput,
  UserRecord,
} from './ports/auth-repository.js';
import type { HealthRepository } from './ports/health-repository.js';

class InMemoryAuthRepository implements AuthRepository {
  usersById = new Map<string, UserRecord>();
  profilesByUserId = new Map<string, AuthorProfileRecord>();
  sessionsByTokenHash = new Map<string, SessionRecord>();
  auditLogs: AuditLogInput[] = [];

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    for (const user of this.usersById.values()) {
      if (user.email === email) return { ...user };
    }
    return null;
  }

  async findUserById(userId: string): Promise<UserRecord | null> {
    const user = this.usersById.get(userId);
    return user ? { ...user } : null;
  }

  async findProfileByUserId(userId: string): Promise<AuthorProfileRecord | null> {
    const profile = this.profilesByUserId.get(userId);
    return profile ? { ...profile } : null;
  }

  async createUserWithProfileAndSession(input: CreateUserWithProfileInput): Promise<void> {
    this.usersById.set(input.user.id, { ...input.user });
    this.profilesByUserId.set(input.profile.userId, { ...input.profile });
    this.sessionsByTokenHash.set(input.session.tokenHash, { ...input.session });
    this.auditLogs.push({ ...input.auditLog });
  }

  async createSession(session: SessionRecord): Promise<void> {
    this.sessionsByTokenHash.set(session.tokenHash, { ...session });
  }

  async findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const session = this.sessionsByTokenHash.get(tokenHash);
    return session ? { ...session } : null;
  }

  async revokeSessionByTokenHash(tokenHash: string, revokedAt: string): Promise<void> {
    const session = this.sessionsByTokenHash.get(tokenHash);
    if (session) this.sessionsByTokenHash.set(tokenHash, { ...session, revokedAt });
  }

  async upsertProfile(input: UpdateAuthorProfileInput): Promise<AuthorProfileRecord> {
    const updated: AuthorProfileRecord = {
      userId: input.userId,
      fullName: input.fullName,
      college: input.college,
      collegeId: input.collegeId,
      mobile: input.mobile,
      bio: input.bio,
      createdAt: input.updatedAt,
      updatedAt: input.updatedAt,
    };
    this.profilesByUserId.set(input.userId, updated);
    return { ...updated };
  }

  async recordAuditLog(input: AuditLogInput): Promise<void> {
    this.auditLogs.push({ ...input });
  }

  async listUsers(filter?: { role?: UserRole }): Promise<AdminUserSummary[]> {
    return [...this.usersById.values()]
      .filter((u) => !filter?.role || u.role === filter.role)
      .map((u) => {
        const profile = this.profilesByUserId.get(u.id);
        return {
          id: u.id,
          name: profile?.fullName ?? u.email,
          email: u.email,
          role: u.role,
          college: profile?.college ?? '',
          createdAt: u.createdAt,
        };
      });
  }

  async findAdminUserSummaryById(userId: string): Promise<AdminUserSummary | null> {
    const u = this.usersById.get(userId);
    if (!u) return null;
    const profile = this.profilesByUserId.get(u.id);
    return {
      id: u.id,
      name: profile?.fullName ?? u.email,
      email: u.email,
      role: u.role,
      college: profile?.college ?? '',
      createdAt: u.createdAt,
    };
  }

  async countUsersByRole(role: UserRole): Promise<number> {
    let count = 0;
    for (const u of this.usersById.values()) {
      if (u.role === role) count += 1;
    }
    return count;
  }

  async updateUserRoleWithAudit(
    userId: string,
    role: UserRole,
    updatedAt: string,
    auditLog: AuditLogInput,
  ): Promise<void> {
    const u = this.usersById.get(userId);
    if (u) {
      this.usersById.set(userId, { ...u, role, updatedAt });
    }
    this.auditLogs.push({ ...auditLog });
  }
}

const okHealthRepo: HealthRepository = { ping: async () => true };

function extractCookie(res: Response): string {
  const header = res.headers.get('set-cookie') ?? '';
  const match = header.match(/lj_session=([^;]+)/);
  if (!match?.[1]) throw new Error('Missing lj_session cookie');
  return `lj_session=${match[1]}`;
}

async function registerUser(
  app: ReturnType<typeof createApp>,
  email: string,
  fullName: string,
): Promise<{ id: string; role: string; cookie: string }> {
  const res = await app.request('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      email,
      password: 'StrongPassword!123',
      fullName,
      college: 'National Law University',
      collegeId: 'NLU-001',
      mobile: '9876543210',
    }),
  });
  const body = (await res.json()) as { user: { id: string; role: string } };
  return { id: body.user.id, role: body.user.role, cookie: extractCookie(res) };
}

describe('Admin Bootstrapping & Admin Users API', () => {
  it('assigns admin when registering with BOOTSTRAP_ADMIN_EMAIL (normalized) and author otherwise', async () => {
    const authRepo = new InMemoryAuthRepository();
    const app = createApp({
      healthRepo: okHealthRepo,
      authRepo,
      authServiceOptions: { bootstrapAdminEmail: '  Founder@LawJournal.EDU.IN  ' },
    });

    const founder = await registerUser(app, 'founder@lawjournal.edu.in', 'Founder Admin');
    expect(founder.role).toBe('admin');

    const regular = await registerUser(app, 'student@lawcollege.edu.in', 'Student Author');
    expect(regular.role).toBe('author');
  });

  it('returns 401 for unauthenticated and 403 for non-admin roles on /api/admin/users', async () => {
    const authRepo = new InMemoryAuthRepository();
    const app = createApp({
      healthRepo: okHealthRepo,
      authRepo,
      authServiceOptions: { bootstrapAdminEmail: 'admin@law.edu' },
    });

    expect((await app.request('/api/admin/users')).status).toBe(401);

    const admin = await registerUser(app, 'admin@law.edu', 'Admin User');
    const author = await registerUser(app, 'author@law.edu', 'Author User');

    // Author gets 403 on list and role update
    expect(
      (await app.request('/api/admin/users', { headers: { cookie: author.cookie } })).status,
    ).toBe(403);
    expect(
      (
        await app.request(`/api/admin/users/${author.id}/role`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: author.cookie },
          body: JSON.stringify({ role: 'admin' }),
        })
      ).status,
    ).toBe(403);

    // Even moderator_admin must receive 403 on /api/admin/users
    await app.request(`/api/admin/users/${author.id}/role`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: admin.cookie },
      body: JSON.stringify({ role: 'moderator_admin' }),
    });
    expect(
      (await app.request('/api/admin/users', { headers: { cookie: author.cookie } })).status,
    ).toBe(403);
  });

  it('lists users without secrets, filters by role, and promotes authors across roles', async () => {
    const authRepo = new InMemoryAuthRepository();
    const app = createApp({
      healthRepo: okHealthRepo,
      authRepo,
      authServiceOptions: { bootstrapAdminEmail: 'admin@law.edu' },
    });

    const admin = await registerUser(app, 'admin@law.edu', 'Root Admin');
    const student = await registerUser(app, 'student@law.edu', 'Riya Mehta');

    const listRes = await app.request('/api/admin/users', {
      headers: { cookie: admin.cookie },
    });
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { items: Array<Record<string, unknown>> };
    expect(listBody.items).toHaveLength(2);
    for (const item of listBody.items) {
      expect(item).not.toHaveProperty('passwordHash');
      expect(item).not.toHaveProperty('collegeId');
      expect(item).not.toHaveProperty('mobile');
    }

    // Promote through reviewer -> moderator -> moderator_admin
    for (const role of ['reviewer', 'moderator', 'moderator_admin'] as const) {
      const promoteRes = await app.request(`/api/admin/users/${student.id}/role`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie: admin.cookie },
        body: JSON.stringify({ role }),
      });
      expect(promoteRes.status).toBe(200);
      const body = (await promoteRes.json()) as { user: { role: string } };
      expect(body.user.role).toBe(role);
    }

    // Filter by role
    const filteredRes = await app.request('/api/admin/users?role=moderator_admin', {
      headers: { cookie: admin.cookie },
    });
    expect(filteredRes.status).toBe(200);
    const filteredBody = (await filteredRes.json()) as { items: Array<{ id: string }> };
    expect(filteredBody.items.map((i) => i.id)).toEqual([student.id]);

    // Invalid role filter & payload return 400
    expect(
      (
        await app.request('/api/admin/users?role=invalid_role', {
          headers: { cookie: admin.cookie },
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await app.request(`/api/admin/users/${student.id}/role`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: admin.cookie },
          body: JSON.stringify({ role: 'platform_admin' }),
        })
      ).status,
    ).toBe(400);

    // Unknown user returns 404
    expect(
      (
        await app.request('/api/admin/users/nonexistent-id/role', {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: admin.cookie },
          body: JSON.stringify({ role: 'reviewer' }),
        })
      ).status,
    ).toBe(404);

    expect(authRepo.auditLogs.some((log) => log.action === 'admin.user_role_updated')).toBe(true);
  });

  it('blocks demoting the last remaining admin with 409 and allows demotion once a second admin exists', async () => {
    const authRepo = new InMemoryAuthRepository();
    const app = createApp({
      healthRepo: okHealthRepo,
      authRepo,
      authServiceOptions: { bootstrapAdminEmail: 'admin@law.edu' },
    });

    const admin = await registerUser(app, 'admin@law.edu', 'Sole Admin');
    const peer = await registerUser(app, 'peer@law.edu', 'Peer User');

    // Attempt to self-demote while sole admin -> 409 Conflict
    const blockedRes = await app.request(`/api/admin/users/${admin.id}/role`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: admin.cookie },
      body: JSON.stringify({ role: 'author' }),
    });
    expect(blockedRes.status).toBe(409);

    // Promote peer to admin
    const promotePeer = await app.request(`/api/admin/users/${peer.id}/role`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: admin.cookie },
      body: JSON.stringify({ role: 'admin' }),
    });
    expect(promotePeer.status).toBe(200);

    // Now original admin can safely step down to moderator_admin
    const demoteRes = await app.request(`/api/admin/users/${admin.id}/role`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: admin.cookie },
      body: JSON.stringify({ role: 'moderator_admin' }),
    });
    expect(demoteRes.status).toBe(200);
    expect(((await demoteRes.json()) as { user: { role: string } }).user.role).toBe(
      'moderator_admin',
    );
  });
});
