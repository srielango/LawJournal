import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import type { HealthRepository } from './ports/health-repository.js';

describe('GET /api/health', () => {
  it('returns 200 ok when database check succeeds', async () => {
    const okRepo: HealthRepository = { ping: async () => true };
    const app = createApp({ healthRepo: okRepo });

    const res = await app.request('/api/health');
    expect(res.status).toBe(200);

    const body = (await res.json()) as { status: string; database: string; service: string };
    expect(body.status).toBe('ok');
    expect(body.database).toBe('connected');
    expect(body.service).toBe('lawjournal-api');
  });

  it('returns 503 degraded when database check fails', async () => {
    const failingRepo: HealthRepository = { ping: async () => false };
    const app = createApp({ healthRepo: failingRepo });

    const res = await app.request('/api/health');
    expect(res.status).toBe(503);

    const body = (await res.json()) as { status: string; database: string };
    expect(body.status).toBe('degraded');
    expect(body.database).toBe('error');
  });
});
