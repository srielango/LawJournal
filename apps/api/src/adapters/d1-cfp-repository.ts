import { asc, desc, eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { CallForPapersStatusSchema, type CallForPapersStatus } from '@lawjournal/shared';
import { auditLogs, callsForPapers } from '../db/schema.js';
import type { AuditLogInput } from '../ports/auth-repository.js';
import type {
  CfpRecord,
  CfpRepository,
  CfpUpdatePatch,
} from '../ports/cfp-repository.js';

function mapCfpRow(row: typeof callsForPapers.$inferSelect): CfpRecord {
  const statusParsed = CallForPapersStatusSchema.safeParse(row.status);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    themes: Array.isArray(row.themesJson) ? row.themesJson : [],
    guidelines: row.guidelines,
    submissionDeadline: row.submissionDeadline,
    status: statusParsed.success ? statusParsed.data : 'draft',
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class D1CfpRepository implements CfpRepository {
  private readonly orm;

  constructor(db: D1Database) {
    this.orm = drizzle(db);
  }

  async listByStatuses(statuses: readonly CallForPapersStatus[]): Promise<CfpRecord[]> {
    if (statuses.length === 0) return [];
    const rows = await this.orm
      .select()
      .from(callsForPapers)
      .where(inArray(callsForPapers.status, [...statuses]))
      .orderBy(asc(callsForPapers.submissionDeadline));
    return rows.map(mapCfpRow);
  }

  async listAll(): Promise<CfpRecord[]> {
    const rows = await this.orm
      .select()
      .from(callsForPapers)
      .orderBy(desc(callsForPapers.updatedAt));
    return rows.map(mapCfpRow);
  }

  async findById(id: string): Promise<CfpRecord | null> {
    const rows = await this.orm
      .select()
      .from(callsForPapers)
      .where(eq(callsForPapers.id, id))
      .limit(1);
    const row = rows[0];
    return row ? mapCfpRow(row) : null;
  }

  async findBySlug(slug: string): Promise<CfpRecord | null> {
    const rows = await this.orm
      .select()
      .from(callsForPapers)
      .where(eq(callsForPapers.slug, slug))
      .limit(1);
    const row = rows[0];
    return row ? mapCfpRow(row) : null;
  }

  async createWithAudit(record: CfpRecord, auditLog: AuditLogInput): Promise<void> {
    await this.orm.batch([
      this.orm.insert(callsForPapers).values({
        id: record.id,
        slug: record.slug,
        title: record.title,
        description: record.description,
        themesJson: record.themes,
        guidelines: record.guidelines,
        submissionDeadline: record.submissionDeadline,
        status: record.status,
        createdBy: record.createdBy,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      }),
      this.orm.insert(auditLogs).values({
        id: auditLog.id,
        actorId: auditLog.actorId,
        actorRole: auditLog.actorRole,
        action: auditLog.action,
        entityType: auditLog.entityType,
        entityId: auditLog.entityId,
        metadataJson: auditLog.metadata ?? null,
        createdAt: auditLog.createdAt,
      }),
    ]);
  }

  async updateWithAudit(
    id: string,
    patch: CfpUpdatePatch,
    auditLog: AuditLogInput,
  ): Promise<CfpRecord | null> {
    const values: Partial<typeof callsForPapers.$inferInsert> = {
      updatedAt: patch.updatedAt,
    };
    if (patch.title !== undefined) values.title = patch.title;
    if (patch.description !== undefined) values.description = patch.description;
    if (patch.themes !== undefined) values.themesJson = patch.themes;
    if (patch.guidelines !== undefined) values.guidelines = patch.guidelines;
    if (patch.submissionDeadline !== undefined) {
      values.submissionDeadline = patch.submissionDeadline;
    }
    if (patch.status !== undefined) values.status = patch.status;

    await this.orm.batch([
      this.orm.update(callsForPapers).set(values).where(eq(callsForPapers.id, id)),
      this.orm.insert(auditLogs).values({
        id: auditLog.id,
        actorId: auditLog.actorId,
        actorRole: auditLog.actorRole,
        action: auditLog.action,
        entityType: auditLog.entityType,
        entityId: auditLog.entityId,
        metadataJson: auditLog.metadata ?? null,
        createdAt: auditLog.createdAt,
      }),
    ]);

    return this.findById(id);
  }
}
