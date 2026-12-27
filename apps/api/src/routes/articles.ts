import { Hono } from 'hono';
import type { PublishedArticleService } from '../services/published-article-service.js';

export function createPublicArticleRoutes(
  articleService: PublishedArticleService,
): Hono {
  const router = new Hono();

  router.get('/', async (c) => {
    const subjectCategory = c.req.query('subject')?.trim() || undefined;
    const callForPapersId = c.req.query('cfpId')?.trim() || undefined;
    const items = await articleService.listPublished({
      ...(subjectCategory ? { subjectCategory } : {}),
      ...(callForPapersId ? { callForPapersId } : {}),
    });
    return c.json({ items }, 200);
  });

  router.get('/:slug', async (c) => {
    const article = await articleService.getPublishedBySlug(c.req.param('slug'));
    return c.json({ article }, 200);
  });

  return router;
}
