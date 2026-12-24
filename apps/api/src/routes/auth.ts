import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { zValidator } from '@hono/zod-validator';
import {
  LoginRequestSchema,
  RegisterRequestSchema,
} from '@lawjournal/shared';
import {
  requireAuth,
  SESSION_COOKIE_NAME,
  type AppEnv,
} from '../middleware/auth.js';
import { UnauthorizedError, ValidationError } from '../errors.js';
import type { AuthService } from '../services/auth-service.js';

function isSecureRequest(c: Context): boolean {
  try {
    return new URL(c.req.url).protocol === 'https:';
  } catch {
    return false;
  }
}

function setSessionCookie(c: Context, token: string, expiresAtIso: string): void {
  setCookie(c, SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    secure: isSecureRequest(c),
    expires: new Date(expiresAtIso),
  });
}

function handleValidationResult(result: {
  success: boolean;
  error?: { flatten: () => unknown };
}): void {
  if (!result.success) {
    throw new ValidationError('Invalid request payload', result.error?.flatten());
  }
}

export function createAuthRoutes(authService: AuthService): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  router.post(
    '/register',
    zValidator('json', RegisterRequestSchema, (result) => handleValidationResult(result)),
    async (c) => {
      const payload = c.req.valid('json');
      const result = await authService.register(payload);
      setSessionCookie(c, result.sessionToken, result.sessionExpiresAt);
      return c.json(result.auth, 201);
    },
  );

  router.post(
    '/login',
    zValidator('json', LoginRequestSchema, (result) => handleValidationResult(result)),
    async (c) => {
      const payload = c.req.valid('json');
      const result = await authService.login(payload);
      setSessionCookie(c, result.sessionToken, result.sessionExpiresAt);
      return c.json(result.auth, 200);
    },
  );

  router.post('/logout', async (c) => {
    const token = getCookie(c, SESSION_COOKIE_NAME);
    await authService.logout(token);
    deleteCookie(c, SESSION_COOKIE_NAME, {
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
      secure: isSecureRequest(c),
    });
    return c.json({ ok: true as const }, 200);
  });

  router.get('/me', requireAuth(), async (c) => {
    const auth = c.get('auth');
    if (!auth) {
      throw new UnauthorizedError();
    }
    return c.json(
      {
        user: auth.user,
        profile: auth.profile,
      },
      200,
    );
  });

  return router;
}
