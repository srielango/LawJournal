import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { ConsoleEmailSender } from './adapters/console-email-sender.js';
import { DomainError } from './errors.js';
import { attachSession, type AppEnv } from './middleware/auth.js';
import type { AuthorArticleRepository } from './ports/author-article-repository.js';
import type { AuthRepository } from './ports/auth-repository.js';
import type { CfpRepository } from './ports/cfp-repository.js';
import type { EditorialRepository } from './ports/editorial-repository.js';
import type { EmailSender } from './ports/email-sender.js';
import type { HealthRepository } from './ports/health-repository.js';
import type { PublishedArticleRepository } from './ports/published-article-repository.js';
import { createAdminCfpRoutes } from './routes/admin-cfp.js';
import { createAdminUsersRoutes } from './routes/admin-users.js';
import { createPublicArticleRoutes } from './routes/articles.js';
import { createAuthorArticleRoutes } from './routes/author-articles.js';
import { createAuthRoutes } from './routes/auth.js';
import { createPublicCfpRoutes } from './routes/cfp.js';
import { createEditorialRoutes } from './routes/editorial.js';
import { createHealthRoutes } from './routes/health.js';
import { createProfileRoutes } from './routes/profile.js';
import { createReviewerRoutes } from './routes/reviewer.js';
import { AdminUserService } from './services/admin-user-service.js';
import { AuthorArticleService } from './services/author-article-service.js';
import { AuthService } from './services/auth-service.js';
import { CfpService } from './services/cfp-service.js';
import { EditorialService } from './services/editorial-service.js';
import { HealthService } from './services/health-service.js';
import { PublishedArticleService } from './services/published-article-service.js';

export interface AppDependencies {
  healthRepo: HealthRepository;
  authRepo?: AuthRepository;
  cfpRepo?: CfpRepository;
  publishedArticleRepo?: PublishedArticleRepository;
  authorArticleRepo?: AuthorArticleRepository;
  editorialRepo?: EditorialRepository;
  emailSender?: EmailSender;
  authServiceOptions?: {
    sessionTtlSeconds?: number;
    now?: () => Date;
    bootstrapAdminEmail?: string;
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

  const authService = deps.authRepo
    ? new AuthService(deps.authRepo, deps.authServiceOptions)
    : null;

  if (authService && deps.authRepo) {
    const adminUserService = new AdminUserService(
      deps.authRepo,
      deps.authServiceOptions?.now,
    );
    app.use('/api/auth/*', attachSession(authService));
    app.use('/api/profile', attachSession(authService));
    app.use('/api/profile/*', attachSession(authService));
    app.use('/api/admin/users', attachSession(authService));
    app.use('/api/admin/users/*', attachSession(authService));
    app.route('/api/auth', createAuthRoutes(authService));
    app.route('/api/profile', createProfileRoutes(authService));
    app.route('/api/admin/users', createAdminUsersRoutes(adminUserService));
  }

  if (authService && deps.authorArticleRepo) {
    const authorArticleService = new AuthorArticleService(
      deps.authorArticleRepo,
      deps.authServiceOptions?.now,
    );
    app.use('/api/author/articles', attachSession(authService));
    app.use('/api/author/articles/*', attachSession(authService));
    app.route('/api/author/articles', createAuthorArticleRoutes(authorArticleService));
  }

  if (authService && deps.editorialRepo) {
    const emailSender = deps.emailSender ?? new ConsoleEmailSender();
    const editorialService = new EditorialService(
      deps.editorialRepo,
      emailSender,
      deps.authServiceOptions?.now,
    );
    app.use('/api/editorial', attachSession(authService));
    app.use('/api/editorial/*', attachSession(authService));
    app.use('/api/reviewer', attachSession(authService));
    app.use('/api/reviewer/*', attachSession(authService));
    app.route('/api/editorial', createEditorialRoutes(editorialService));
    app.route('/api/reviewer', createReviewerRoutes(editorialService));
  }

  if (deps.cfpRepo) {
    const cfpService = new CfpService(deps.cfpRepo, deps.authServiceOptions?.now);
    app.route('/api/cfp', createPublicCfpRoutes(cfpService));

    if (authService) {
      app.use('/api/admin/cfp', attachSession(authService));
      app.use('/api/admin/cfp/*', attachSession(authService));
      app.route('/api/admin/cfp', createAdminCfpRoutes(cfpService));
    }
  }

  if (deps.publishedArticleRepo) {
    const articleService = new PublishedArticleService(deps.publishedArticleRepo);
    app.route('/api/articles', createPublicArticleRoutes(articleService));
  }

  app.notFound((c) => c.json({ error: { code: 'NOT_FOUND', message: 'Route not found' } }, 404));

  return app;
}
