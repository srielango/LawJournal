import type { CallForPapersStatus } from '@lawjournal/shared';
import type { AuditLogInput } from './auth-repository.js';

export interface CfpRecord {
  id: string;
  slug: string;
  title: string;
  description: string;
  themes: string[];
  guidelines: string;
  submissionDeadline: string;
  status: CallForPapersStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CfpUpdatePatch {
  title?: string;
  description?: string;
  themes?: string[];
  guidelines?: string;
  submissionDeadline?: string;
  status?: CallForPapersStatus;
  updatedAt: string;
}

export interface CfpRepository {
  listByStatuses(statuses: readonly CallForPapersStatus[]): Promise<CfpRecord[]>;
  listAll(): Promise<CfpRecord[]>;
  findById(id: string): Promise<CfpRecord | null>;
  findBySlug(slug: string): Promise<CfpRecord | null>;
  createWithAudit(record: CfpRecord, auditLog: AuditLogInput): Promise<void>;
  updateWithAudit(
    id: string,
    patch: CfpUpdatePatch,
    auditLog: AuditLogInput,
  ): Promise<CfpRecord | null>;
}
