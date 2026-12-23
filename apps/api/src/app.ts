import { Hono } from 'hono';
import type { HealthRepository } from './ports/health-repository.js';
import { createHealthRoutes } from './routes/health.js';
import { HealthService } from './services/health-service.js';

export interface AppDependencies {
  healthRepo: HealthRepository;
}

export function createApp(deps: AppDependencies): Hono {
  const app = new Hono();
  const healthService = new HealthService(deps.healthRepo);

  app.route('/api/health', createHealthRoutes(healthService));

  app.notFound((c) => c.json({ error: { code: 'NOT_FOUND', message: 'Route not found' } }, 404));

  return app;
}
