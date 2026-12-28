import {
  AdminUsersListResponseSchema,
  ApiErrorBodySchema,
  AuditLogsListResponseSchema,
  AuthorArticleDetailResponseSchema,
  AuthorArticleListResponseSchema,
  AuthMeResponseSchema,
  CfpDetailResponseSchema,
  CfpListResponseSchema,
  EditorialArticleDetailResponseSchema,
  EditorialArticlesListResponseSchema,
  EditorialReviewersListResponseSchema,
  HealthResponseSchema,
  LogoutResponseSchema,
  ProfileResponseSchema,
  PublishedArticleDetailResponseSchema,
  PublishedArticlesListResponseSchema,
  ReviewerAssignmentDetailResponseSchema,
  ReviewerAssignmentsListResponseSchema,
  UpdateUserRoleResponseSchema,
  type AdminUsersListResponse,
  type ArticleStatus,
  type AssignReviewerRequest,
  type AuditLogEntry,
  type AuthorArticleDetailResponse,
  type AuthorArticleListResponse,
  type AuthMeResponse,
  type CfpDetailResponse,
  type CfpListResponse,
  type CreateAuthorArticleRequest,
  type CreateCfpRequest,
  type EditorialArticleDetail,
  type EditorialArticleSummary,
  type EditorialDecisionRequest,
  type EditorialReviewerOption,
  type HealthResponse,
  type LoginRequest,
  type ProfileResponse,
  type PublishedArticleDetailResponse,
  type PublishedArticlesListResponse,
  type RegisterRequest,
  type ReviewerAssignmentDetail,
  type ReviewerAssignmentSummary,
  type SubmitAuthorArticleRequest,
  type SubmitReviewRequest,
  type UpdateAuthorArticleRequest,
  type UpdateCfpRequest,
  type UpdateProfileRequest,
  type UpdateUserRoleResponse,
  type UserRole,
} from '@lawjournal/shared';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit,
  parse: (data: unknown) => T,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const parsedError = ApiErrorBodySchema.safeParse(payload);
    if (parsedError.success) {
      throw new ApiError(
        res.status,
        parsedError.data.error.code,
        parsedError.data.error.message,
        parsedError.data.error.details,
      );
    }
    throw new ApiError(res.status, 'HTTP_ERROR', `Request failed (${res.status})`);
  }

  return parse(payload);
}

export const api = {
  getHealth(): Promise<HealthResponse> {
    return requestJson('/api/health', { method: 'GET' }, (data) =>
      HealthResponseSchema.parse(data),
    );
  },

  register(input: RegisterRequest): Promise<AuthMeResponse> {
    return requestJson(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(input) },
      (data) => AuthMeResponseSchema.parse(data),
    );
  },

  login(input: LoginRequest): Promise<AuthMeResponse> {
    return requestJson(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(input) },
      (data) => AuthMeResponseSchema.parse(data),
    );
  },

  logout(): Promise<{ ok: true }> {
    return requestJson('/api/auth/logout', { method: 'POST' }, (data) =>
      LogoutResponseSchema.parse(data),
    );
  },

  getMe(): Promise<AuthMeResponse> {
    return requestJson('/api/auth/me', { method: 'GET' }, (data) =>
      AuthMeResponseSchema.parse(data),
    );
  },

  getProfile(): Promise<ProfileResponse> {
    return requestJson('/api/profile', { method: 'GET' }, (data) =>
      ProfileResponseSchema.parse(data),
    );
  },

  updateProfile(input: UpdateProfileRequest): Promise<ProfileResponse> {
    return requestJson(
      '/api/profile',
      { method: 'PATCH', body: JSON.stringify(input) },
      (data) => ProfileResponseSchema.parse(data),
    );
  },

  listPublicCfps(): Promise<CfpListResponse> {
    return requestJson('/api/cfp', { method: 'GET' }, (data) =>
      CfpListResponseSchema.parse(data),
    );
  },

  getPublicCfp(slug: string): Promise<CfpDetailResponse> {
    return requestJson(
      `/api/cfp/${encodeURIComponent(slug)}`,
      { method: 'GET' },
      (data) => CfpDetailResponseSchema.parse(data),
    );
  },

  listAdminCfps(): Promise<CfpListResponse> {
    return requestJson('/api/admin/cfp', { method: 'GET' }, (data) =>
      CfpListResponseSchema.parse(data),
    );
  },

  getAdminCfp(id: string): Promise<CfpDetailResponse> {
    return requestJson(
      `/api/admin/cfp/${encodeURIComponent(id)}`,
      { method: 'GET' },
      (data) => CfpDetailResponseSchema.parse(data),
    );
  },

  createCfp(input: CreateCfpRequest): Promise<CfpDetailResponse> {
    return requestJson(
      '/api/admin/cfp',
      { method: 'POST', body: JSON.stringify(input) },
      (data) => CfpDetailResponseSchema.parse(data),
    );
  },

  updateCfp(id: string, input: UpdateCfpRequest): Promise<CfpDetailResponse> {
    return requestJson(
      `/api/admin/cfp/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(input) },
      (data) => CfpDetailResponseSchema.parse(data),
    );
  },

  listPublishedArticles(params?: {
    subject?: string;
    cfpId?: string;
  }): Promise<PublishedArticlesListResponse> {
    const query = new URLSearchParams();
    if (params?.subject) query.set('subject', params.subject);
    if (params?.cfpId) query.set('cfpId', params.cfpId);
    const qs = query.toString();
    return requestJson(
      `/api/articles${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
      (data) => PublishedArticlesListResponseSchema.parse(data),
    );
  },

  getPublishedArticle(slug: string): Promise<PublishedArticleDetailResponse> {
    return requestJson(
      `/api/articles/${encodeURIComponent(slug)}`,
      { method: 'GET' },
      (data) => PublishedArticleDetailResponseSchema.parse(data),
    );
  },

  listAdminUsers(role?: UserRole): Promise<AdminUsersListResponse> {
    const qs = role ? `?role=${encodeURIComponent(role)}` : '';
    return requestJson(
      `/api/admin/users${qs}`,
      { method: 'GET' },
      (data) => AdminUsersListResponseSchema.parse(data),
    );
  },

  updateAdminUserRole(userId: string, role: UserRole): Promise<UpdateUserRoleResponse> {
    return requestJson(
      `/api/admin/users/${encodeURIComponent(userId)}/role`,
      { method: 'PATCH', body: JSON.stringify({ role }) },
      (data) => UpdateUserRoleResponseSchema.parse(data),
    );
  },

  listMyArticles(): Promise<AuthorArticleListResponse> {
    return requestJson('/api/author/articles', { method: 'GET' }, (data) =>
      AuthorArticleListResponseSchema.parse(data),
    );
  },

  getMyArticle(articleId: string): Promise<AuthorArticleDetailResponse> {
    return requestJson(
      `/api/author/articles/${encodeURIComponent(articleId)}`,
      { method: 'GET' },
      (data) => AuthorArticleDetailResponseSchema.parse(data),
    );
  },

  createDraft(input: CreateAuthorArticleRequest): Promise<AuthorArticleDetailResponse> {
    return requestJson(
      '/api/author/articles',
      { method: 'POST', body: JSON.stringify(input) },
      (data) => AuthorArticleDetailResponseSchema.parse(data),
    );
  },

  updateDraft(
    articleId: string,
    input: UpdateAuthorArticleRequest,
  ): Promise<AuthorArticleDetailResponse> {
    return requestJson(
      `/api/author/articles/${encodeURIComponent(articleId)}`,
      { method: 'PATCH', body: JSON.stringify(input) },
      (data) => AuthorArticleDetailResponseSchema.parse(data),
    );
  },

  submitArticle(
    articleId: string,
    input: SubmitAuthorArticleRequest,
  ): Promise<AuthorArticleDetailResponse> {
    return requestJson(
      `/api/author/articles/${encodeURIComponent(articleId)}/submit`,
      { method: 'POST', body: JSON.stringify(input) },
      (data) => AuthorArticleDetailResponseSchema.parse(data),
    );
  },

  withdrawArticle(articleId: string): Promise<AuthorArticleDetailResponse> {
    return requestJson(
      `/api/author/articles/${encodeURIComponent(articleId)}/withdraw`,
      { method: 'POST' },
      (data) => AuthorArticleDetailResponseSchema.parse(data),
    );
  },

  listEditorialArticles(status?: ArticleStatus): Promise<{ items: EditorialArticleSummary[] }> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return requestJson(`/api/editorial/articles${qs}`, { method: 'GET' }, (data) =>
      EditorialArticlesListResponseSchema.parse(data),
    );
  },

  getEditorialArticle(articleId: string): Promise<{ article: EditorialArticleDetail }> {
    return requestJson(
      `/api/editorial/articles/${encodeURIComponent(articleId)}`,
      { method: 'GET' },
      (data) => EditorialArticleDetailResponseSchema.parse(data),
    );
  },

  listEligibleReviewers(): Promise<{ items: EditorialReviewerOption[] }> {
    return requestJson('/api/editorial/reviewers', { method: 'GET' }, (data) =>
      EditorialReviewersListResponseSchema.parse(data),
    );
  },

  assignReviewer(
    articleId: string,
    input: AssignReviewerRequest,
  ): Promise<{ article: EditorialArticleDetail }> {
    return requestJson(
      `/api/editorial/articles/${encodeURIComponent(articleId)}/assignments`,
      { method: 'POST', body: JSON.stringify(input) },
      (data) => EditorialArticleDetailResponseSchema.parse(data),
    );
  },

  applyEditorialDecision(
    articleId: string,
    input: EditorialDecisionRequest,
  ): Promise<{ article: EditorialArticleDetail }> {
    return requestJson(
      `/api/editorial/articles/${encodeURIComponent(articleId)}/decision`,
      { method: 'POST', body: JSON.stringify(input) },
      (data) => EditorialArticleDetailResponseSchema.parse(data),
    );
  },

  listAuditLogs(): Promise<{ items: AuditLogEntry[] }> {
    return requestJson('/api/editorial/audit-logs', { method: 'GET' }, (data) =>
      AuditLogsListResponseSchema.parse(data),
    );
  },

  listReviewerAssignments(): Promise<{ items: ReviewerAssignmentSummary[] }> {
    return requestJson('/api/reviewer/assignments', { method: 'GET' }, (data) =>
      ReviewerAssignmentsListResponseSchema.parse(data),
    );
  },

  getReviewerAssignment(
    assignmentId: string,
  ): Promise<{ assignment: ReviewerAssignmentDetail }> {
    return requestJson(
      `/api/reviewer/assignments/${encodeURIComponent(assignmentId)}`,
      { method: 'GET' },
      (data) => ReviewerAssignmentDetailResponseSchema.parse(data),
    );
  },

  submitReview(
    assignmentId: string,
    input: SubmitReviewRequest,
  ): Promise<{ assignment: ReviewerAssignmentDetail }> {
    return requestJson(
      `/api/reviewer/assignments/${encodeURIComponent(assignmentId)}/review`,
      { method: 'POST', body: JSON.stringify(input) },
      (data) => ReviewerAssignmentDetailResponseSchema.parse(data),
    );
  },
};
