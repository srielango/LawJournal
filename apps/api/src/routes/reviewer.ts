import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { SubmitReviewRequestSchema } from '@lawjournal/shared';
import { UnauthorizedError, ValidationError } from '../errors.js';
import { requireRoles, type AppEnv } from '../middleware/auth.js';
import type { EditorialService } from '../services/editorial-service.js';

export function createReviewerRoutes(editorialService: EditorialService): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  router.use('*', requireRoles('reviewer', 'moderator', 'moderator_admin', 'admin'));

  router.get('/assignments', async (c) => {
    const auth = c.get('auth');
    if (!auth) throw new UnauthorizedError();
    const items = await editorialService.listReviewerAssignments(auth.user.id);
    return c.json({ items }, 200);
  });

  router.get('/assignments/:assignmentId', async (c) => {
    const auth = c.get('auth');
    if (!auth) throw new UnauthorizedError();
    const assignment = await editorialService.getReviewerAssignment(
      c.req.param('assignmentId'),
      auth.user.id,
    );
    return c.json({ assignment }, 200);
  });

  router.post(
    '/assignments/:assignmentId/review',
    zValidator('json', SubmitReviewRequestSchema, (result) => {
      if (!result.success) {
        throw new ValidationError('Invalid review payload', result.error.flatten());
      }
    }),
    async (c) => {
      const auth = c.get('auth');
      if (!auth) throw new UnauthorizedError();
      const payload = c.req.valid('json');
      const assignment = await editorialService.submitReview(
        c.req.param('assignmentId'),
        payload,
        { id: auth.user.id, role: auth.user.role },
      );
      return c.json({ assignment }, 200);
    },
  );

  return router;
}
