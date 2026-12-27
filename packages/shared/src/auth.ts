import { z } from 'zod';
import { UserRoleSchema, type UserRole } from './workflow.js';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  moderator_admin: 'Moderator Administrator',
  moderator: 'Moderator',
  reviewer: 'Reviewer',
  author: 'Author',
};

const EDITORIAL_ROLES: ReadonlySet<UserRole> = new Set([
  'admin',
  'moderator_admin',
  'moderator',
]);

const ADMIN_ROLES: ReadonlySet<UserRole> = new Set([
  'admin',
  'moderator_admin',
]);

export function isPlatformAdmin(role: UserRole): boolean {
  return role === 'admin';
}

export function hasAnyRole(role: UserRole, allowed: readonly UserRole[]): boolean {
  return allowed.includes(role);
}

export function isEditorialRole(role: UserRole): boolean {
  return EDITORIAL_ROLES.has(role);
}

export function isAdminRole(role: UserRole): boolean {
  return ADMIN_ROLES.has(role);
}

export const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(254);

export const PasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters');

export const MobileSchema = z
  .string()
  .trim()
  .regex(/^[+\d][\d\s-]{6,19}$/, 'Enter a valid mobile number');

export const RegisterRequestSchema = z.object({
  email: EmailSchema,
  password: PasswordSchema,
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  college: z.string().trim().min(2, 'College or institution is required').max(200),
  collegeId: z.string().trim().min(2, 'College ID is required').max(64),
  mobile: MobileSchema,
});

export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const LoginRequestSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1, 'Password is required').max(128),
});

export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const UpdateProfileRequestSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  college: z.string().trim().min(2, 'College or institution is required').max(200),
  collegeId: z.string().trim().min(2, 'College ID is required').max(64),
  mobile: MobileSchema,
  bio: z.string().trim().max(1000, 'Bio must be at most 1000 characters').nullable().optional(),
});

export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;

export const UserSummarySchema = z.object({
  id: z.string(),
  email: z.string().email(),
  role: UserRoleSchema,
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type UserSummary = z.infer<typeof UserSummarySchema>;

export const AuthorProfileSchema = z.object({
  userId: z.string(),
  fullName: z.string(),
  college: z.string(),
  collegeId: z.string(),
  mobile: z.string(),
  bio: z.string().nullable(),
  updatedAt: z.string(),
});

export type AuthorProfile = z.infer<typeof AuthorProfileSchema>;

/**
 * Public-safe projection of an author profile.
 * Confirmed PO rule: only fullName and college are displayed publicly.
 * Strictly excludes collegeId, mobile, email, and bio.
 */
export const PublicAuthorProfileSchema = z.object({
  fullName: z.string(),
  college: z.string(),
});

export type PublicAuthorProfile = z.infer<typeof PublicAuthorProfileSchema>;

export const AuthMeResponseSchema = z.object({
  user: UserSummarySchema,
  profile: AuthorProfileSchema.nullable(),
});

export type AuthMeResponse = z.infer<typeof AuthMeResponseSchema>;

export const ProfileResponseSchema = z.object({
  profile: AuthorProfileSchema,
});

export type ProfileResponse = z.infer<typeof ProfileResponseSchema>;

export const LogoutResponseSchema = z.object({
  ok: z.literal(true),
});

export type LogoutResponse = z.infer<typeof LogoutResponseSchema>;

export const CallForPapersStatusSchema = z.enum(['draft', 'open', 'closed', 'archived']);
export type CallForPapersStatus = z.infer<typeof CallForPapersStatusSchema>;

export const ReviewAssignmentStatusSchema = z.enum([
  'assigned',
  'in_progress',
  'completed',
  'cancelled',
]);
export type ReviewAssignmentStatus = z.infer<typeof ReviewAssignmentStatusSchema>;

export const ReviewRecommendationSchema = z.enum([
  'accept',
  'minor_revision',
  'major_revision',
  'reject',
]);
export type ReviewRecommendation = z.infer<typeof ReviewRecommendationSchema>;

export const PdfEntitlementStatusSchema = z.enum(['pending', 'granted', 'revoked']);
export type PdfEntitlementStatus = z.infer<typeof PdfEntitlementStatusSchema>;

export const AdminUserSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  role: UserRoleSchema,
  college: z.string(),
  createdAt: z.string(),
});

export type AdminUserSummary = z.infer<typeof AdminUserSummarySchema>;

export const AdminUsersListResponseSchema = z.object({
  items: z.array(AdminUserSummarySchema),
});

export type AdminUsersListResponse = z.infer<typeof AdminUsersListResponseSchema>;

export const UpdateUserRoleRequestSchema = z.object({
  role: UserRoleSchema,
});

export type UpdateUserRoleRequest = z.infer<typeof UpdateUserRoleRequestSchema>;

export const UpdateUserRoleResponseSchema = z.object({
  user: AdminUserSummarySchema,
});

export type UpdateUserRoleResponse = z.infer<typeof UpdateUserRoleResponseSchema>;
