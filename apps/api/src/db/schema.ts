import { sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * Baseline metadata table verifying Drizzle + Cloudflare D1 schema and migrations.
 * Domain tables (users, articles, reviews, calls_for_papers, audit_logs) are added in Milestone 1+.
 */
export const journalMetadata = sqliteTable('journal_metadata', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: text('updated_at').notNull(),
});
