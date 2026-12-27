import { Hono } from 'hono';
import type { CfpService } from '../services/cfp-service.js';

export function createPublicCfpRoutes(cfpService: CfpService): Hono {
  const router = new Hono();

  router.get('/', async (c) => {
    const items = await cfpService.listPublic();
    return c.json({ items }, 200);
  });

  router.get('/:slug', async (c) => {
    const slug = c.req.param('slug');
    const callForPapers = await cfpService.getPublicBySlug(slug);
    return c.json({ callForPapers }, 200);
  });

  return router;
}
