import type {
  CallForPapersStatus,
  CfpDetail,
  CfpSummary,
  CreateCfpRequest,
  UpdateCfpRequest,
  UserRole,
} from '@lawjournal/shared';
import { ConflictError, NotFoundError } from '../errors.js';
import type { CfpRecord, CfpRepository } from '../ports/cfp-repository.js';
import { generateId } from './crypto.js';
import { slugify } from './slug.js';

const PUBLIC_CFP_STATUSES: readonly CallForPapersStatus[] = ['open', 'closed'];

function toCfpSummary(record: CfpRecord): CfpSummary {
  return {
    id: record.id,
    slug: record.slug,
    title: record.title,
    description: record.description,
    themes: record.themes,
    submissionDeadline: record.submissionDeadline,
    status: record.status,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function toCfpDetail(record: CfpRecord): CfpDetail {
  return {
    ...toCfpSummary(record),
    guidelines: record.guidelines,
    createdBy: record.createdBy,
  };
}

export class CfpService {
  constructor(
    private readonly repo: CfpRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async listPublic(): Promise<CfpSummary[]> {
    const records = await this.repo.listByStatuses(PUBLIC_CFP_STATUSES);
    return records.map(toCfpSummary);
  }

  async getPublicBySlug(slug: string): Promise<CfpDetail> {
    const record = await this.repo.findBySlug(slug);
    if (!record || !PUBLIC_CFP_STATUSES.includes(record.status)) {
      throw new NotFoundError('Call for Papers not found');
    }
    return toCfpDetail(record);
  }

  async listAllForAdmin(): Promise<CfpSummary[]> {
    const records = await this.repo.listAll();
    return records.map(toCfpSummary);
  }

  async getByIdForAdmin(id: string): Promise<CfpDetail> {
    const record = await this.repo.findById(id);
    if (!record) {
      throw new NotFoundError('Call for Papers not found');
    }
    return toCfpDetail(record);
  }

  async create(
    input: CreateCfpRequest,
    actor: { id: string; role: UserRole },
  ): Promise<CfpDetail> {
    const slug = input.slug ? slugify(input.slug) : slugify(input.title);
    const existing = await this.repo.findBySlug(slug);
    if (existing) {
      throw new ConflictError(`A Call for Papers with slug "${slug}" already exists`);
    }

    const nowIso = this.now().toISOString();
    const id = generateId();
    const record: CfpRecord = {
      id,
      slug,
      title: input.title.trim(),
      description: input.description.trim(),
      themes: input.themes.map((theme) => theme.trim()),
      guidelines: input.guidelines.trim(),
      submissionDeadline: new Date(input.submissionDeadline).toISOString(),
      status: input.status,
      createdBy: actor.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await this.repo.createWithAudit(record, {
      id: generateId(),
      actorId: actor.id,
      actorRole: actor.role,
      action: 'cfp.created',
      entityType: 'call_for_papers',
      entityId: id,
      metadata: { slug: record.slug, status: record.status },
      createdAt: nowIso,
    });

    return toCfpDetail(record);
  }

  async update(
    id: string,
    input: UpdateCfpRequest,
    actor: { id: string; role: UserRole },
  ): Promise<CfpDetail> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError('Call for Papers not found');
    }

    const nowIso = this.now().toISOString();
    const updated = await this.repo.updateWithAudit(
      id,
      {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description.trim() } : {}),
        ...(input.themes !== undefined
          ? { themes: input.themes.map((theme) => theme.trim()) }
          : {}),
        ...(input.guidelines !== undefined ? { guidelines: input.guidelines.trim() } : {}),
        ...(input.submissionDeadline !== undefined
          ? { submissionDeadline: new Date(input.submissionDeadline).toISOString() }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        updatedAt: nowIso,
      },
      {
        id: generateId(),
        actorId: actor.id,
        actorRole: actor.role,
        action: 'cfp.updated',
        entityType: 'call_for_papers',
        entityId: id,
        metadata: {
          previousStatus: existing.status,
          nextStatus: input.status ?? existing.status,
        },
        createdAt: nowIso,
      },
    );

    if (!updated) {
      throw new NotFoundError('Call for Papers not found');
    }

    return toCfpDetail(updated);
  }
}
