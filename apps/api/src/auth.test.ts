import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import type { AdminUserSummary, UserRole } from '@lawjournal/shared';
import { createApp } from './app.js';
import { attachSession, requireRoles, type AppEnv } from './middleware/auth.js';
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
import { AuthService } from './services/auth-service.js';
import { hashPassword, verifyPassword } from './services/crypto.js';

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
    if (session) {
      this.sessionsByTokenHash.set(tokenHash, { ...session, revokedAt });
    }
  }

  async upsertProfile(input: UpdateAuthorProfileInput): Promise<AuthorProfileRecord> {
    const existing = this.profilesByUserId.get(input.userId);
    const updated: AuthorProfileRecord = {
      userId: input.userId,
      fullName: input.fullName,
      college: input.college,
      collegeId: input.collegeId,
      mobile: input.mobile,
      bio: input.bio,
      createdAt: existing?.createdAt ?? input.updatedAt,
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

function extractSessionCookie(res: Response): string {
  const setCookie = res.headers.get('set-cookie');
  if (!setCookie) {
    throw new Error('Expected Set-Cookie header to be present');
  }
  const match = setCookie.match(/lj_session=([^;]+)/);
  if (!match?.[1]) {
    throw new Error(`Could not extract lj_session cookie from: ${setCookie}`);
  }
  return `lj_session=${match[1]}`;
}

const sampleRegistration = {
  email: 'Ananya.Sharma@LawCollege.edu.in',
  password: 'StrongPassword!123',
  fullName: 'Ananya Sharma',
  college: 'National Law University, Delhi',
  collegeId: 'NLUD-2026-101',
  mobile: '+91 9876543210',
};

describe('crypto helpers', () => {
  it('hashes passwords with PBKDF2-SHA256 and verifies correctly', async () => {
    const hash = await hashPassword('CorrectHorseBatteryStaple!');
    expect(hash.startsWith('pbkdf2_sha256$100000$')).toBe(true);
    expect(await verifyPassword('CorrectHorseBatteryStaple!', hash)).toBe(true);
    expect(await verifyPassword('WrongPassword!', hash)).toBe(false);
    expect(await verifyPassword('anything', 'invalid-hash')).toBe(false);
  });
});

describe('auth and profile API', () => {
  it('registers an author, sets an HTTP-only cookie, forces author role, and omits passwordHash', async () => {
    const authRepo = new InMemoryAuthRepository();
    const app = createApp({ healthRepo: okHealthRepo, authRepo });

    const res = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        ...sampleRegistration,
        role: 'admin', // Attempted privilege escalation must be ignored
      }),
    });

    expect(res.status).toBe(201);
    const setCookie = res.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain('lj_session=');
    expect(setCookie.toLowerCase()).toContain('httponly');
    expect(setCookie.toLowerCase()).toContain('samesite=lax');

    const body = (await res.json()) as {
      user: Record<string, unknown>;
      profile: Record<string, unknown>;
    };
    expect(body.user.email).toBe('ananya.sharma@lawcollege.edu.in');
    expect(body.user.role).toBe('author');
    expect(body.user).not.toHaveProperty('passwordHash');
    expect(body.profile.fullName).toBe('Ananya Sharma');
    expect(authRepo.auditLogs.some((log) => log.action === 'auth.registered')).toBe(true);

    // Session cookie authenticates /api/auth/me
    const cookie = extractSessionCookie(res);
    const meRes = await app.request('/api/auth/me', {
      headers: { cookie },
    });
    expect(meRes.status).toBe(200);
    const meBody = (await meRes.json()) as { user: { email: string } };
    expect(meBody.user.email).toBe('ananya.sharma@lawcollege.edu.in');
  });

  it('rejects duplicate email registration with 409', async () => {
    const authRepo = new InMemoryAuthRepository();
    const app = createApp({ healthRepo: okHealthRepo, authRepo });

    const first = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(sampleRegistration),
    });
    expect(first.status).toBe(201);

    const dup = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        ...sampleRegistration,
        email: 'ananya.sharma@lawcollege.edu.in',
      }),
    });
    expect(dup.status).toBe(409);
  });

  it('handles login, wrong password, inactive accounts, and logout revocation', async () => {
    const authRepo = new InMemoryAuthRepository();
    const app = createApp({ healthRepo: okHealthRepo, authRepo });

    const regRes = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(sampleRegistration),
    });
    expect(regRes.status).toBe(201);

    // Wrong password
    const badLogin = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: sampleRegistration.email, password: 'WrongPassword!' }),
    });
    expect(badLogin.status).toBe(401);

    // Unknown email returns same 401 message
    const unknownLogin = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@example.com', password: 'WrongPassword!' }),
    });
    expect(unknownLogin.status).toBe(401);

    // Valid login
    const loginRes = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: sampleRegistration.email,
        password: sampleRegistration.password,
      }),
    });
    expect(loginRes.status).toBe(200);
    const loginCookie = extractSessionCookie(loginRes);

    // Logout revokes the session token
    const logoutRes = await app.request('/api/auth/logout', {
      method: 'POST',
      headers: { cookie: loginCookie },
    });
    expect(logoutRes.status).toBe(200);

    const afterLogout = await app.request('/api/auth/me', {
      headers: { cookie: loginCookie },
    });
    expect(afterLogout.status).toBe(401);

    // Deactivated user cannot log in
    for (const [id, user] of authRepo.usersById.entries()) {
      authRepo.usersById.set(id, { ...user, isActive: false });
    }
    const inactiveLogin = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: sampleRegistration.email,
        password: sampleRegistration.password,
      }),
    });
    expect(inactiveLogin.status).toBe(401);
  });

  it('rejects expired and tampered session cookies', async () => {
    let currentTime = new Date('2026-01-01T00:00:00.000Z');
    const authRepo = new InMemoryAuthRepository();
    const app = createApp({
      healthRepo: okHealthRepo,
      authRepo,
      authServiceOptions: {
        sessionTtlSeconds: 60,
        now: () => currentTime,
      },
    });

    const regRes = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(sampleRegistration),
    });
    const cookie = extractSessionCookie(regRes);

    // Tampered token
    const tampered = await app.request('/api/auth/me', {
      headers: { cookie: 'lj_session=tampered-invalid-token' },
    });
    expect(tampered.status).toBe(401);

    // Expired token
    currentTime = new Date('2026-01-01T00:02:00.000Z');
    const expired = await app.request('/api/auth/me', {
      headers: { cookie },
    });
    expect(expired.status).toBe(401);
  });

  it('reads and updates the authenticated author profile with validation', async () => {
    const authRepo = new InMemoryAuthRepository();
    const app = createApp({ healthRepo: okHealthRepo, authRepo });

    // Unauthenticated access denied
    const unauthGet = await app.request('/api/profile');
    expect(unauthGet.status).toBe(401);

    const regRes = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(sampleRegistration),
    });
    const cookie = extractSessionCookie(regRes);

    // Update profile
    const patchRes = await app.request('/api/profile', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        fullName: 'Ananya K. Sharma',
        college: 'NLUD',
        collegeId: 'NLUD-2026-101',
        mobile: '9876543210',
        bio: 'Final-year LL.B. student researching constitutional law.',
      }),
    });
    expect(patchRes.status).toBe(200);
    const patchBody = (await patchRes.json()) as {
      profile: { fullName: string; college: string; bio: string | null };
    };
    expect(patchBody.profile.fullName).toBe('Ananya K. Sharma');
    expect(patchBody.profile.college).toBe('NLUD');
    expect(patchBody.profile.bio).toContain('constitutional law');
    expect(authRepo.auditLogs.some((log) => log.action === 'profile.updated')).toBe(true);

    // Validation failure
    const invalidPatch = await app.request('/api/profile', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        fullName: 'A',
        college: 'X',
        collegeId: '1',
        mobile: 'not-a-number',
      }),
    });
    expect(invalidPatch.status).toBe(400);

    // Malformed JSON
    const badJson = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{bad json',
    });
    expect(badJson.status).toBe(400);
  });

  it('enforces RBAC role requirements via requireRoles middleware', async () => {
    const authRepo = new InMemoryAuthRepository();
    const authService = new AuthService(authRepo);
    const testApp = new Hono<AppEnv>();
    testApp.use('*', attachSession(authService));
    testApp.get('/editorial-only', requireRoles('moderator', 'moderator_admin', 'admin'), (c) =>
      c.json({ ok: true }),
    );
    testApp.onError((err, c) => {
      const status = 'statusCode' in err && typeof err.statusCode === 'number' ? err.statusCode : 500;
      return c.json({ error: { message: err.message } }, status as 401 | 403 | 500);
    });

    // Unauthenticated
    const unauth = await testApp.request('/editorial-only');
    expect(unauth.status).toBe(401);

    // Author denied
    const authorSession = await authService.register(sampleRegistration);
    const authorRes = await testApp.request('/editorial-only', {
      headers: { cookie: `lj_session=${authorSession.sessionToken}` },
    });
    expect(authorRes.status).toBe(403);

    // Promote user to moderator and verify access granted
    const userId = authorSession.auth.user.id;
    const stored = authRepo.usersById.get(userId)!;
    authRepo.usersById.set(userId, { ...stored, role: 'moderator' });

    const modRes = await testApp.request('/editorial-only', {
      headers: { cookie: `lj_session=${authorSession.sessionToken}` },
    });
    expect(modRes.status).toBe(200);
  });
});
