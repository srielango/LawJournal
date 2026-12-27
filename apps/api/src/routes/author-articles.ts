import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import {
  CreateAuthorArticleRequestSchema,
  SubmitAuthorArticleRequestSchema,
  UpdateAuthorArticleRequestSchema,
} from '@lawjournal/shared';
import { UnauthorizedError, ValidationError } from '../errors.js';
import { requireAuth, type AppEnv } from '../middleware/auth.js';
import type { AuthorArticleService } from '../services/author-article-service.js';

export function createAuthorArticleRoutes(
  articleService: AuthorArticleService,
): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  router.use('*', requireAuth());

  router.get('/', async (c) => {
    const auth = c.get('auth');
    if (!auth) throw new UnauthorizedError();
    const items = await articleService.listMyArticles(auth.user.id);
    return c.json({ items }, 200);
  });

  router.post(
    '/',
    zValidator('json', CreateAuthorArticleRequestSchema, (result) => {
      if (!result.success) {
        throw new ValidationError('Invalid article draft payload', result.error.flatten());
      }
    }),
    async (c) => {
      const auth = c.get('auth');
      if (!auth) throw new UnauthorizedError();
      const payload = c.req.valid('json');
      const article = await articleService.createDraft(payload, {
        id: auth.user.id,
        role: auth.user.role,
      });
      return c.json({ article }, 201);
    },
  );

  router.get('/:id', async (c) => {
    const auth = c.get('auth');
    if (!auth) throw new UnauthorizedError();
    const article = await articleService.getMyArticle(c.req.param('id'), auth.user.id);
    return c.json({ article }, 200);
  });

  router.patch(
    '/:id',
    zValidator('json', UpdateAuthorArticleRequestSchema, (result) => {
      if (!result.success) {
        throw new ValidationError('Invalid article update payload', result.error.flatten());
      }
    }),
    async (c) => {
      const auth = c.get('auth');
      if (!auth) throw new UnauthorizedError();
      const payload = c.req.valid('json');
      const article = await articleService.updateDraft(c.req.param('id'), payload, {
        id: auth.user.id,
        role: auth.user.role,
      });
      return c.json({ article }, 200);
    },
  );

  router.post(
    '/:id/submit',
    zValidator('json', SubmitAuthorArticleRequestSchema, (result) => {
      if (!result.success) {
        throw new ValidationError(
          'Originality confirmation and publication terms acceptance are required',
          result.error.flatten(),
        );
      }
    }),
    async (c) => {
      const auth = c.get('auth');
      if (!auth) throw new UnauthorizedError();
      const payload = c.req.valid('json');
      const article = await articleService.submitArticle(c.req.param('id'), payload, {
        id: auth.user.id,
        role: auth.user.role,
      });
      return c.json({ article }, 200);
    },
  );

  router.post('/:id/withdraw', async (c) => {
    const auth = c.get('auth');
    if (!auth) throw new UnauthorizedError();
    const article = await articleService.withdrawArticle(c.req.param('id'), {
      id: auth.user.id,
      role: auth.user.role,
    });
    return c.json({ article }, 200);
  });

  return router;
}
