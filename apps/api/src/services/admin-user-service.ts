import {
  UserRoleSchema,
  type AdminUserSummary,
  type UserRole,
} from '@lawjournal/shared';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../errors.js';
import type { AuthRepository } from '../ports/auth-repository.js';
import { generateId } from './crypto.js';

export class AdminUserService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async listUsers(roleFilter?: string): Promise<AdminUserSummary[]> {
    if (roleFilter === undefined || roleFilter.trim().length === 0) {
      return this.repo.listUsers();
    }

    const parsedRole = UserRoleSchema.safeParse(roleFilter.trim());
    if (!parsedRole.success) {
      throw new ValidationError('Invalid role filter');
    }

    return this.repo.listUsers({ role: parsedRole.data });
  }

  async updateUserRole(
    targetUserId: string,
    rawNextRole: UserRole,
    actor: { id: string; role: UserRole },
  ): Promise<AdminUserSummary> {
    const parsedRole = UserRoleSchema.safeParse(rawNextRole);
    if (!parsedRole.success) {
      throw new ValidationError('Invalid role value');
    }
    const nextRole = parsedRole.data;

    const target = await this.repo.findUserById(targetUserId);
    if (!target) {
      throw new NotFoundError('User not found');
    }

    if (target.role === nextRole) {
      const existingSummary = await this.repo.findAdminUserSummaryById(targetUserId);
      if (!existingSummary) {
        throw new NotFoundError('User not found');
      }
      return existingSummary;
    }

    // Safety guard: never leave the platform without at least one admin.
    if (target.role === 'admin' && nextRole !== 'admin') {
      const adminCount = await this.repo.countUsersByRole('admin');
      if (adminCount <= 1) {
        throw new ConflictError(
          'Cannot demote the last remaining admin. Promote another user to admin first.',
        );
      }
    }

    const nowIso = this.now().toISOString();
    await this.repo.updateUserRoleWithAudit(targetUserId, nextRole, nowIso, {
      id: generateId(),
      actorId: actor.id,
      actorRole: actor.role,
      action: 'admin.user_role_updated',
      entityType: 'user',
      entityId: targetUserId,
      metadata: {
        previousRole: target.role,
        nextRole,
      },
      createdAt: nowIso,
    });

    const updated = await this.repo.findAdminUserSummaryById(targetUserId);
    if (!updated) {
      throw new NotFoundError('User not found');
    }
    return updated;
  }
}
