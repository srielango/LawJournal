import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import {
  CreateCfpRequestSchema,
  UpdateCfpRequestSchema,
} from '@lawjournal/shared';
import { UnauthorizedError, ValidationError } from '../errors.js';
import { requireRoles, type AppEnv } from '../middleware/auth.js';
import type { CfpService } from '../services/cfp-service.js';

export function createAdminCfpRoutes(cfpService: CfpService): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  router.use('*', requireRoles('moderator_admin', 'platform_admin'));

  router.get('/', async (c) => {
    const items = await cfpService.listAllForAdmin();
    return c.json({ items }, 200);
  });

  router.get('/:id', async (c) => {
    const callForPapers = await cfpService.getByIdForAdmin(c.req.param('id'));
    return c.json({ callForPapers }, 200);
  });

  router.post(
    '/',
    zValidator('json', CreateCfpRequestSchema, (result) => {
      if (!result.success) {
        throw new ValidationError('Invalid Call for Papers payload', result.error.flatten());
      }
    }),
    async (c) => {
      const auth = c.get('auth');
      if (!auth) {
        throw new UnauthorizedError();
      }
      const payload = c.req.valid('json');
      const callForPapers = await cfpService.create(payload, {
        id: auth.user.id,
        role: auth.user.role,
      });
      return c.json({ callForPapers }, 201);
    },
  );

  router.patch(
    '/:id',
    zValidator('json', UpdateCfpRequestSchema, (result) => {
      if (!result.success) {
        throw new ValidationError('Invalid Call for Papers update', result.error.flatten());
      }
    }),
    async (c) => {
      const auth = c.get('auth');
      if (!auth) {
        throw new UnauthorizedError();
      }
      const payload = c.req.valid('json');
      const callForPapers = await cfpService.update(c.req.param('id'), payload, {
        id: auth.user.id,
        role: auth.user.role,
      });
      return c.json({ callForPapers }, 200);
    },
  );

  return router;
}
