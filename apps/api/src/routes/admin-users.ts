import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { UpdateUserRoleRequestSchema } from '@lawjournal/shared';
import { UnauthorizedError, ValidationError } from '../errors.js';
import { requireRoles, type AppEnv } from '../middleware/auth.js';
import type { AdminUserService } from '../services/admin-user-service.js';

export function createAdminUsersRoutes(adminUserService: AdminUserService): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  router.use('*', requireRoles('admin'));

  router.get('/', async (c) => {
    const roleFilter = c.req.query('role');
    const items = await adminUserService.listUsers(roleFilter);
    return c.json({ items }, 200);
  });

  router.patch(
    '/:id/role',
    zValidator('json', UpdateUserRoleRequestSchema, (result) => {
      if (!result.success) {
        throw new ValidationError('Invalid role update payload', result.error.flatten());
      }
    }),
    async (c) => {
      const auth = c.get('auth');
      if (!auth) {
        throw new UnauthorizedError();
      }
      const payload = c.req.valid('json');
      const user = await adminUserService.updateUserRole(c.req.param('id'), payload.role, {
        id: auth.user.id,
        role: auth.user.role,
      });
      return c.json({ user }, 200);
    },
  );

  return router;
}
