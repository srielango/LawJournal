import type {
  AuthorProfile,
  AuthMeResponse,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  UserSummary,
} from '@lawjournal/shared';
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../errors.js';
import type {
  AuthorProfileRecord,
  AuthRepository,
  UserRecord,
} from '../ports/auth-repository.js';
import {
  generateId,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from './crypto.js';

export const DEFAULT_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AuthSessionResult {
  auth: AuthMeResponse;
  sessionToken: string;
  sessionExpiresAt: string;
}

export interface AuthenticatedContext {
  sessionId: string;
  user: UserSummary;
  profile: AuthorProfile | null;
}

function toUserSummary(record: UserRecord): UserSummary {
  return {
    id: record.id,
    email: record.email,
    role: record.role,
    isActive: record.isActive,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function toAuthorProfile(record: AuthorProfileRecord): AuthorProfile {
  return {
    userId: record.userId,
    fullName: record.fullName,
    college: record.college,
    collegeId: record.collegeId,
    mobile: record.mobile,
    bio: record.bio,
    updatedAt: record.updatedAt,
  };
}

export class AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly options: {
      sessionTtlSeconds?: number;
      now?: () => Date;
      bootstrapAdminEmail?: string;
    } = {},
  ) {}

  private getNow(): Date {
    return this.options.now ? this.options.now() : new Date();
  }

  private getSessionTtlSeconds(): number {
    return this.options.sessionTtlSeconds ?? DEFAULT_SESSION_TTL_SECONDS;
  }

  async register(input: RegisterRequest): Promise<AuthSessionResult> {
    const email = input.email.trim().toLowerCase();
    const existing = await this.repo.findUserByEmail(email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const nowDate = this.getNow();
    const now = nowDate.toISOString();
    const expiresAt = new Date(
      nowDate.getTime() + this.getSessionTtlSeconds() * 1000,
    ).toISOString();

    const userId = generateId();
    const sessionId = generateId();
    const sessionToken = generateSessionToken();
    const [passwordHash, tokenHash] = await Promise.all([
      hashPassword(input.password),
      hashSessionToken(sessionToken),
    ]);

    // Never trust client role input. Only an exact match against BOOTSTRAP_ADMIN_EMAIL grants `admin`.
    const normalizedBootstrapEmail = this.options.bootstrapAdminEmail?.trim().toLowerCase();
    const assignedRole =
      normalizedBootstrapEmail && normalizedBootstrapEmail === email ? 'admin' : 'author';

    const user: UserRecord = {
      id: userId,
      email,
      passwordHash,
      role: assignedRole,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };

    const profile: AuthorProfileRecord = {
      userId,
      fullName: input.fullName.trim(),
      college: input.college.trim(),
      collegeId: input.collegeId.trim(),
      mobile: input.mobile.trim(),
      bio: null,
      createdAt: now,
      updatedAt: now,
    };

    await this.repo.createUserWithProfileAndSession({
      user,
      profile,
      session: {
        id: sessionId,
        tokenHash,
        userId,
        expiresAt,
        revokedAt: null,
        createdAt: now,
      },
      auditLog: {
        id: generateId(),
        actorId: userId,
        actorRole: user.role,
        action: 'auth.registered',
        entityType: 'user',
        entityId: userId,
        createdAt: now,
      },
    });

    return {
      auth: {
        user: toUserSummary(user),
        profile: toAuthorProfile(profile),
      },
      sessionToken,
      sessionExpiresAt: expiresAt,
    };
  }

  async login(input: LoginRequest): Promise<AuthSessionResult> {
    const email = input.email.trim().toLowerCase();
    const user = await this.repo.findUserByEmail(email);

    if (!user || !user.isActive) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const validPassword = await verifyPassword(input.password, user.passwordHash);
    if (!validPassword) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const nowDate = this.getNow();
    const now = nowDate.toISOString();
    const expiresAt = new Date(
      nowDate.getTime() + this.getSessionTtlSeconds() * 1000,
    ).toISOString();

    const sessionToken = generateSessionToken();
    const tokenHash = await hashSessionToken(sessionToken);

    await this.repo.createSession({
      id: generateId(),
      tokenHash,
      userId: user.id,
      expiresAt,
      revokedAt: null,
      createdAt: now,
    });

    await this.repo.recordAuditLog({
      id: generateId(),
      actorId: user.id,
      actorRole: user.role,
      action: 'auth.logged_in',
      entityType: 'user',
      entityId: user.id,
      createdAt: now,
    });

    const profile = await this.repo.findProfileByUserId(user.id);

    return {
      auth: {
        user: toUserSummary(user),
        profile: profile ? toAuthorProfile(profile) : null,
      },
      sessionToken,
      sessionExpiresAt: expiresAt,
    };
  }

  async logout(sessionToken: string | undefined): Promise<void> {
    if (!sessionToken) return;

    const tokenHash = await hashSessionToken(sessionToken);
    const session = await this.repo.findSessionByTokenHash(tokenHash);
    if (!session || session.revokedAt) return;

    const now = this.getNow().toISOString();
    await this.repo.revokeSessionByTokenHash(tokenHash, now);

    const user = await this.repo.findUserById(session.userId);
    await this.repo.recordAuditLog({
      id: generateId(),
      actorId: session.userId,
      actorRole: user?.role ?? null,
      action: 'auth.logged_out',
      entityType: 'session',
      entityId: session.id,
      createdAt: now,
    });
  }

  async authenticateSession(sessionToken: string | undefined): Promise<AuthenticatedContext | null> {
    if (!sessionToken) return null;

    const tokenHash = await hashSessionToken(sessionToken);
    const session = await this.repo.findSessionByTokenHash(tokenHash);
    if (!session || session.revokedAt) return null;

    if (Date.parse(session.expiresAt) <= this.getNow().getTime()) {
      return null;
    }

    const user = await this.repo.findUserById(session.userId);
    if (!user || !user.isActive) return null;

    const profile = await this.repo.findProfileByUserId(user.id);

    return {
      sessionId: session.id,
      user: toUserSummary(user),
      profile: profile ? toAuthorProfile(profile) : null,
    };
  }

  async getProfile(userId: string): Promise<AuthorProfile> {
    const profile = await this.repo.findProfileByUserId(userId);
    if (!profile) {
      throw new NotFoundError('Author profile not found');
    }
    return toAuthorProfile(profile);
  }

  async updateProfile(userId: string, input: UpdateProfileRequest): Promise<AuthorProfile> {
    const user = await this.repo.findUserById(userId);
    if (!user || !user.isActive) {
      throw new NotFoundError('User account not found');
    }

    const now = this.getNow().toISOString();
    const updated = await this.repo.upsertProfile({
      userId,
      fullName: input.fullName.trim(),
      college: input.college.trim(),
      collegeId: input.collegeId.trim(),
      mobile: input.mobile.trim(),
      bio: input.bio !== undefined && input.bio !== null && input.bio.trim().length > 0
        ? input.bio.trim()
        : null,
      updatedAt: now,
    });

    await this.repo.recordAuditLog({
      id: generateId(),
      actorId: userId,
      actorRole: user.role,
      action: 'profile.updated',
      entityType: 'author_profile',
      entityId: userId,
      createdAt: now,
    });

    return toAuthorProfile(updated);
  }
}
