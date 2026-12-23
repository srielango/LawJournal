import { drizzle } from 'drizzle-orm/d1';
import { journalMetadata } from '../db/schema.js';
import type { HealthRepository } from '../ports/health-repository.js';

export class D1HealthRepository implements HealthRepository {
  constructor(private readonly db: D1Database) {}

  async ping(): Promise<boolean> {
    try {
      const orm = drizzle(this.db);
      await orm.select({ key: journalMetadata.key }).from(journalMetadata).limit(1);
      return true;
    } catch {
      return false;
    }
  }
}
