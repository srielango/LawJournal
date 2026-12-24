import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { DomainError } from './errors.js';
import { attachSession, type AppEnv } from './middleware/auth.js';
import type { AuthRepository } from './ports/auth-repository.js';
import type { HealthRepository } from './ports/health-repository.js';
import { createAuthRoutes } from './routes/auth.js';
import { createHealthRoutes } from './routes/health.js';
import { createProfileRoutes } from './routes/profile.js';
import { AuthService } from './services/auth-service.js';
import { HealthService } from './services/health-service.js';

export interface AppDependencies {
  healthRepo: HealthRepository;
  authRepo?: AuthRepository;
  authServiceOptions?: {
    sessionTtlSeconds?: number;
    now?: () => Date;
  };
}

export function createApp(deps: AppDependencies): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  const healthService = new HealthService(deps.healthRepo);

  app.onError((err, c) => {
    if (err instanceof DomainError) {
      const body =
        err.details !== undefined
          ? { error: { code: err.code, message: err.message, details: err.details } }
          : { error: { code: err.code, message: err.message } };
      return c.json(body, err.statusCode);
    }

    if (err instanceof HTTPException) {
      return c.json(
        {
          error: {
            code: err.status === 400 ? 'BAD_REQUEST' : 'HTTP_ERROR',
            message: err.message,
          },
        },
        err.status,
      );
    }

    if (err instanceof SyntaxError) {
      return c.json(
        { error: { code: 'INVALID_JSON', message: 'Malformed JSON request body' } },
        400,
      );
    }

    console.error('[lawjournal-api] Unhandled error:', err);
    return c.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' } },
      500,
    );
  });

  app.route('/api/health', createHealthRoutes(healthService));

  if (deps.authRepo) {
    const authService = new AuthService(deps.authRepo, deps.authServiceOptions);
    app.use('/api/auth/*', attachSession(authService));
    app.use('/api/profile', attachSession(authService));
    app.use('/api/profile/*', attachSession(authService));
    app.route('/api/auth', createAuthRoutes(authService));
    app.route('/api/profile', createProfileRoutes(authService));
  }

  app.notFound((c) => c.json({ error: { code: 'NOT_FOUND', message: 'Route not found' } }, 404));

  return app;
}
