import { Hono } from 'hono';
import type { HealthService } from '../services/health-service.js';

export function createHealthRoutes(healthService: HealthService): Hono {
  const router = new Hono();

  router.get('/', async (c) => {
    const result = await healthService.getStatus();
    return c.json(result, result.status === 'ok' ? 200 : 503);
  });

  return router;
}
