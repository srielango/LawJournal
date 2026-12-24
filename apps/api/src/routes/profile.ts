import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { UpdateProfileRequestSchema } from '@lawjournal/shared';
import { UnauthorizedError, ValidationError } from '../errors.js';
import { requireAuth, type AppEnv } from '../middleware/auth.js';
import type { AuthService } from '../services/auth-service.js';

export function createProfileRoutes(authService: AuthService): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  router.use('*', requireAuth());

  router.get('/', async (c) => {
    const auth = c.get('auth');
    if (!auth) {
      throw new UnauthorizedError();
    }
    const profile = await authService.getProfile(auth.user.id);
    return c.json({ profile }, 200);
  });

  router.patch(
    '/',
    zValidator('json', UpdateProfileRequestSchema, (result) => {
      if (!result.success) {
        throw new ValidationError('Invalid profile details', result.error.flatten());
      }
    }),
    async (c) => {
      const auth = c.get('auth');
      if (!auth) {
        throw new UnauthorizedError();
      }
      const payload = c.req.valid('json');
      const profile = await authService.updateProfile(auth.user.id, payload);
      return c.json({ profile }, 200);
    },
  );

  return router;
}
