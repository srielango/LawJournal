import { desc, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  UserRoleSchema,
  type AdminUserSummary,
  type UserRole,
} from '@lawjournal/shared';
import {
  auditLogs,
  authorProfiles,
  sessions,
  users,
} from '../db/schema.js';
import type {
  AuditLogInput,
  AuthorProfileRecord,
  AuthRepository,
  CreateUserWithProfileInput,
  SessionRecord,
  UpdateAuthorProfileInput,
  UserRecord,
} from '../ports/auth-repository.js';

function parseStoredRole(role: string): UserRole {
  const roleParsed = UserRoleSchema.safeParse(role);
  return roleParsed.success ? roleParsed.data : 'author';
}

function mapUserRow(row: typeof users.$inferSelect): UserRecord {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.passwordHash,
    role: parseStoredRole(row.role),
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapProfileRow(row: typeof authorProfiles.$inferSelect): AuthorProfileRecord {
  return {
    userId: row.userId,
    fullName: row.fullName,
    college: row.college,
    collegeId: row.collegeId,
    mobile: row.mobile,
    bio: row.bio ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapSessionRow(row: typeof sessions.$inferSelect): SessionRecord {
  return {
    id: row.id,
    tokenHash: row.tokenHash,
    userId: row.userId,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt ?? null,
    createdAt: row.createdAt,
  };
}

export class D1AuthRepository implements AuthRepository {
  private readonly orm;

  constructor(db: D1Database) {
    this.orm = drizzle(db);
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const rows = await this.orm
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    const row = rows[0];
    return row ? mapUserRow(row) : null;
  }

  async findUserById(userId: string): Promise<UserRecord | null> {
    const rows = await this.orm
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const row = rows[0];
    return row ? mapUserRow(row) : null;
  }

  async findProfileByUserId(userId: string): Promise<AuthorProfileRecord | null> {
    const rows = await this.orm
      .select()
      .from(authorProfiles)
      .where(eq(authorProfiles.userId, userId))
      .limit(1);
    const row = rows[0];
    return row ? mapProfileRow(row) : null;
  }

  async createUserWithProfileAndSession(input: CreateUserWithProfileInput): Promise<void> {
    await this.orm.batch([
      this.orm.insert(users).values({
        id: input.user.id,
        email: input.user.email,
        passwordHash: input.user.passwordHash,
        role: input.user.role,
        isActive: input.user.isActive,
        createdAt: input.user.createdAt,
        updatedAt: input.user.updatedAt,
      }),
      this.orm.insert(authorProfiles).values({
        userId: input.profile.userId,
        fullName: input.profile.fullName,
        college: input.profile.college,
        collegeId: input.profile.collegeId,
        mobile: input.profile.mobile,
        bio: input.profile.bio,
        createdAt: input.profile.createdAt,
        updatedAt: input.profile.updatedAt,
      }),
      this.orm.insert(sessions).values({
        id: input.session.id,
        tokenHash: input.session.tokenHash,
        userId: input.session.userId,
        expiresAt: input.session.expiresAt,
        revokedAt: input.session.revokedAt,
        createdAt: input.session.createdAt,
      }),
      this.orm.insert(auditLogs).values({
        id: input.auditLog.id,
        actorId: input.auditLog.actorId,
        actorRole: input.auditLog.actorRole,
        action: input.auditLog.action,
        entityType: input.auditLog.entityType,
        entityId: input.auditLog.entityId,
        metadataJson: input.auditLog.metadata ?? null,
        createdAt: input.auditLog.createdAt,
      }),
    ]);
  }

  async createSession(session: SessionRecord): Promise<void> {
    await this.orm.insert(sessions).values({
      id: session.id,
      tokenHash: session.tokenHash,
      userId: session.userId,
      expiresAt: session.expiresAt,
      revokedAt: session.revokedAt,
      createdAt: session.createdAt,
    });
  }

  async findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const rows = await this.orm
      .select()
      .from(sessions)
      .where(eq(sessions.tokenHash, tokenHash))
      .limit(1);
    const row = rows[0];
    return row ? mapSessionRow(row) : null;
  }

  async revokeSessionByTokenHash(tokenHash: string, revokedAt: string): Promise<void> {
    await this.orm
      .update(sessions)
      .set({ revokedAt })
      .where(eq(sessions.tokenHash, tokenHash));
  }

  async upsertProfile(input: UpdateAuthorProfileInput): Promise<AuthorProfileRecord> {
    const existing = await this.findProfileByUserId(input.userId);
    if (existing) {
      await this.orm
        .update(authorProfiles)
        .set({
          fullName: input.fullName,
          college: input.college,
          collegeId: input.collegeId,
          mobile: input.mobile,
          bio: input.bio,
          updatedAt: input.updatedAt,
        })
        .where(eq(authorProfiles.userId, input.userId));

      return {
        ...existing,
        fullName: input.fullName,
        college: input.college,
        collegeId: input.collegeId,
        mobile: input.mobile,
        bio: input.bio,
        updatedAt: input.updatedAt,
      };
    }

    const record: AuthorProfileRecord = {
      userId: input.userId,
      fullName: input.fullName,
      college: input.college,
      collegeId: input.collegeId,
      mobile: input.mobile,
      bio: input.bio,
      createdAt: input.updatedAt,
      updatedAt: input.updatedAt,
    };

    await this.orm.insert(authorProfiles).values(record);
    return record;
  }

  async recordAuditLog(input: AuditLogInput): Promise<void> {
    await this.orm.insert(auditLogs).values({
      id: input.id,
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      metadataJson: input.metadata ?? null,
      createdAt: input.createdAt,
    });
  }

  async listUsers(filter?: { role?: UserRole }): Promise<AdminUserSummary[]> {
    const baseQuery = this.orm
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
        fullName: authorProfiles.fullName,
        college: authorProfiles.college,
      })
      .from(users)
      .leftJoin(authorProfiles, eq(users.id, authorProfiles.userId));

    const rows = filter?.role
      ? await baseQuery.where(eq(users.role, filter.role)).orderBy(desc(users.createdAt))
      : await baseQuery.orderBy(desc(users.createdAt));

    return rows.map((row) => ({
      id: row.id,
      name: row.fullName ?? row.email,
      email: row.email,
      role: parseStoredRole(row.role),
      college: row.college ?? '',
      createdAt: row.createdAt,
    }));
  }

  async findAdminUserSummaryById(userId: string): Promise<AdminUserSummary | null> {
    const rows = await this.orm
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
        fullName: authorProfiles.fullName,
        college: authorProfiles.college,
      })
      .from(users)
      .leftJoin(authorProfiles, eq(users.id, authorProfiles.userId))
      .where(eq(users.id, userId))
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    return {
      id: row.id,
      name: row.fullName ?? row.email,
      email: row.email,
      role: parseStoredRole(row.role),
      college: row.college ?? '',
      createdAt: row.createdAt,
    };
  }

  async countUsersByRole(role: UserRole): Promise<number> {
    const rows = await this.orm
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(eq(users.role, role));
    return Number(rows[0]?.count ?? 0);
  }

  async updateUserRoleWithAudit(
    userId: string,
    role: UserRole,
    updatedAt: string,
    auditLog: AuditLogInput,
  ): Promise<void> {
    await this.orm.batch([
      this.orm.update(users).set({ role, updatedAt }).where(eq(users.id, userId)),
      this.orm.insert(auditLogs).values({
        id: auditLog.id,
        actorId: auditLog.actorId,
        actorRole: auditLog.actorRole,
        action: auditLog.action,
        entityType: auditLog.entityType,
        entityId: auditLog.entityId,
        metadataJson: auditLog.metadata ?? null,
        createdAt: auditLog.createdAt,
      }),
    ]);
  }
}
