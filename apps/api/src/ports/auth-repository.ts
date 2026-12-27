import type { AdminUserSummary, UserRole } from '@lawjournal/shared';

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthorProfileRecord {
  userId: string;
  fullName: string;
  college: string;
  collegeId: string;
  mobile: string;
  bio: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SessionRecord {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface AuditLogInput {
  id: string;
  actorId: string | null;
  actorRole: UserRole | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface CreateUserWithProfileInput {
  user: UserRecord;
  profile: AuthorProfileRecord;
  session: SessionRecord;
  auditLog: AuditLogInput;
}

export interface UpdateAuthorProfileInput {
  userId: string;
  fullName: string;
  college: string;
  collegeId: string;
  mobile: string;
  bio: string | null;
  updatedAt: string;
}

export interface AuthRepository {
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(userId: string): Promise<UserRecord | null>;
  findProfileByUserId(userId: string): Promise<AuthorProfileRecord | null>;
  createUserWithProfileAndSession(input: CreateUserWithProfileInput): Promise<void>;
  createSession(session: SessionRecord): Promise<void>;
  findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null>;
  revokeSessionByTokenHash(tokenHash: string, revokedAt: string): Promise<void>;
  upsertProfile(input: UpdateAuthorProfileInput): Promise<AuthorProfileRecord>;
  recordAuditLog(input: AuditLogInput): Promise<void>;
  listUsers(filter?: { role?: UserRole }): Promise<AdminUserSummary[]>;
  findAdminUserSummaryById(userId: string): Promise<AdminUserSummary | null>;
  countUsersByRole(role: UserRole): Promise<number>;
  updateUserRoleWithAudit(
    userId: string,
    role: UserRole,
    updatedAt: string,
    auditLog: AuditLogInput,
  ): Promise<void>;
}
