import type { HealthResponse } from '@lawjournal/shared';
import type { HealthRepository } from '../ports/health-repository.js';

export class HealthService {
  constructor(private readonly healthRepo: HealthRepository) {}

  async getStatus(): Promise<HealthResponse> {
    const dbOk = await this.healthRepo.ping();
    return {
      status: dbOk ? 'ok' : 'degraded',
      service: 'lawjournal-api',
      database: dbOk ? 'connected' : 'error',
      timestamp: new Date().toISOString(),
    };
  }
}
