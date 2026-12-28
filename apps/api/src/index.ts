import { ConsoleEmailSender } from './adapters/console-email-sender.js';
import { D1AuthorArticleRepository } from './adapters/d1-author-article-repository.js';
import { D1AuthRepository } from './adapters/d1-auth-repository.js';
import { D1CfpRepository } from './adapters/d1-cfp-repository.js';
import { D1EditorialRepository } from './adapters/d1-editorial-repository.js';
import { D1HealthRepository } from './adapters/d1-health-repository.js';
import { D1PublishedArticleRepository } from './adapters/d1-published-article-repository.js';
import { createApp } from './app.js';

export interface Env {
  DB: D1Database;
  BOOTSTRAP_ADMIN_EMAIL?: string;
}

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> | Response {
    const app = createApp({
      healthRepo: new D1HealthRepository(env.DB),
      authRepo: new D1AuthRepository(env.DB),
      cfpRepo: new D1CfpRepository(env.DB),
      publishedArticleRepo: new D1PublishedArticleRepository(env.DB),
      authorArticleRepo: new D1AuthorArticleRepository(env.DB),
      editorialRepo: new D1EditorialRepository(env.DB),
      emailSender: new ConsoleEmailSender(),
      authServiceOptions: {
        bootstrapAdminEmail: env.BOOTSTRAP_ADMIN_EMAIL,
      },
    });
    return app.fetch(request, env, ctx);
  },
};
