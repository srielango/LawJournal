import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import {
  AssignReviewerRequestSchema,
  EditorialDecisionRequestSchema,
} from '@lawjournal/shared';
import { UnauthorizedError, ValidationError } from '../errors.js';
import { requireRoles, type AppEnv } from '../middleware/auth.js';
import type { EditorialService } from '../services/editorial-service.js';

export function createEditorialRoutes(editorialService: EditorialService): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  router.use('*', requireRoles('moderator', 'moderator_admin', 'admin'));

  router.get('/articles', async (c) => {
    const status = c.req.query('status');
    const items = await editorialService.listEditorialArticles(status);
    return c.json({ items }, 200);
  });

  router.get('/articles/:id', async (c) => {
    const article = await editorialService.getEditorialArticle(c.req.param('id'));
    return c.json({ article }, 200);
  });

  router.get('/reviewers', async (c) => {
    const items = await editorialService.listEligibleReviewers();
    return c.json({ items }, 200);
  });

  router.post(
    '/articles/:id/assignments',
    zValidator('json', AssignReviewerRequestSchema, (result) => {
      if (!result.success) {
        throw new ValidationError('Invalid reviewer assignment payload', result.error.flatten());
      }
    }),
    async (c) => {
      const auth = c.get('auth');
      if (!auth) throw new UnauthorizedError();
      const payload = c.req.valid('json');
      const article = await editorialService.assignReviewer(c.req.param('id'), payload, {
        id: auth.user.id,
        role: auth.user.role,
      });
      return c.json({ article }, 201);
    },
  );

  router.post(
    '/articles/:id/decision',
    zValidator('json', EditorialDecisionRequestSchema, (result) => {
      if (!result.success) {
        throw new ValidationError('Invalid editorial decision payload', result.error.flatten());
      }
    }),
    async (c) => {
      const auth = c.get('auth');
      if (!auth) throw new UnauthorizedError();
      const payload = c.req.valid('json');
      const article = await editorialService.applyEditorialDecision(
        c.req.param('id'),
        payload,
        { id: auth.user.id, role: auth.user.role },
      );
      return c.json({ article }, 200);
    },
  );

  router.get(
    '/audit-logs',
    requireRoles('moderator_admin', 'admin'),
    async (c) => {
      const entityType = c.req.query('entityType')?.trim() || undefined;
      const entityId = c.req.query('entityId')?.trim() || undefined;
      const items = await editorialService.listAuditLogs({
        ...(entityType ? { entityType } : {}),
        ...(entityId ? { entityId } : {}),
      });
      return c.json({ items }, 200);
    },
  );

  return router;
}
