import { describe, expect, it } from 'vitest';
import {
  AdminUserSummarySchema,
  hasAnyRole,
  isAdminRole,
  isEditorialRole,
  isPlatformAdmin,
  LoginRequestSchema,
  RegisterRequestSchema,
  UpdateProfileRequestSchema,
  UpdateUserRoleRequestSchema,
} from './auth.js';

describe('auth schemas and role helpers', () => {
  it('normalizes email on registration and validates required fields', () => {
    const result = RegisterRequestSchema.safeParse({
      email: '  Student@LawCollege.edu.in  ',
      password: 'strong-password-123',
      fullName: 'Ananya Sharma',
      college: 'National Law University',
      collegeId: 'NLU-2026-042',
      mobile: '+91 9876543210',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe('student@lawcollege.edu.in');
    }
  });

  it('rejects weak passwords and invalid mobile numbers on registration', () => {
    const result = RegisterRequestSchema.safeParse({
      email: 'a@b.com',
      password: 'short',
      fullName: 'A',
      college: 'X',
      collegeId: '1',
      mobile: 'abc',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const fields = Object.keys(result.error.flatten().fieldErrors);
      expect(fields).toContain('password');
      expect(fields).toContain('mobile');
      expect(fields).toContain('fullName');
      expect(fields).toContain('college');
      expect(fields).toContain('collegeId');
    }
  });

  it('normalizes email on login', () => {
    const result = LoginRequestSchema.safeParse({
      email: '  USER@Example.COM ',
      password: 'x',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe('user@example.com');
    }
  });

  it('validates profile updates with optional nullable bio', () => {
    const parsed = UpdateProfileRequestSchema.safeParse({
      fullName: 'Ananya Sharma',
      college: 'National Law University',
      collegeId: 'NLU-2026-042',
      mobile: '9876543210',
      bio: null,
    });
    expect(parsed.success).toBe(true);
  });

  it('evaluates role helpers accurately', () => {
    expect(hasAnyRole('author', ['author', 'reviewer'])).toBe(true);
    expect(hasAnyRole('author', ['moderator', 'admin'])).toBe(false);
    expect(isEditorialRole('moderator')).toBe(true);
    expect(isEditorialRole('moderator_admin')).toBe(true);
    expect(isEditorialRole('admin')).toBe(true);
    expect(isEditorialRole('reviewer')).toBe(false);
    expect(isEditorialRole('author')).toBe(false);
    expect(isAdminRole('admin')).toBe(true);
    expect(isAdminRole('moderator_admin')).toBe(true);
    expect(isAdminRole('moderator')).toBe(false);
    expect(isPlatformAdmin('admin')).toBe(true);
    expect(isPlatformAdmin('moderator_admin')).toBe(false);
  });

  it('validates admin user summary and role update contracts', () => {
    const userParsed = AdminUserSummarySchema.safeParse({
      id: 'user-1',
      name: 'Priya Nair',
      email: 'priya@law.edu',
      role: 'reviewer',
      college: 'NALSAR',
      createdAt: '2026-12-27T10:00:00.000Z',
    });
    expect(userParsed.success).toBe(true);

    expect(UpdateUserRoleRequestSchema.safeParse({ role: 'moderator_admin' }).success).toBe(true);
    expect(UpdateUserRoleRequestSchema.safeParse({ role: 'super_root' }).success).toBe(false);
    expect(UpdateUserRoleRequestSchema.safeParse({ role: 'platform_admin' }).success).toBe(false);
  });
});
