import { createMiddleware } from 'hono/factory';
import { getCookie } from 'hono/cookie';
import { hasAnyRole, type UserRole } from '@lawjournal/shared';
import { ForbiddenError, UnauthorizedError } from '../errors.js';
import type { AuthenticatedContext, AuthService } from '../services/auth-service.js';

export const SESSION_COOKIE_NAME = 'lj_session';

export interface AppVariables {
  auth: AuthenticatedContext | null;
}

export type AppEnv = {
  Variables: AppVariables;
};

export function attachSession(authService: AuthService) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE_NAME);
    const auth = await authService.authenticateSession(token);
    c.set('auth', auth);
    await next();
  });
}

export function requireAuth() {
  return createMiddleware<AppEnv>(async (c, next) => {
    const auth = c.get('auth');
    if (!auth) {
      throw new UnauthorizedError('Authentication required');
    }
    await next();
  });
}

export function requireRoles(...allowedRoles: UserRole[]) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const auth = c.get('auth');
    if (!auth) {
      throw new UnauthorizedError('Authentication required');
    }
    if (!hasAnyRole(auth.user.role, allowedRoles)) {
      throw new ForbiddenError('Insufficient permissions for this action');
    }
    await next();
  });
}
