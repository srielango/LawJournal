import {
  ApiErrorBodySchema,
  AuthMeResponseSchema,
  HealthResponseSchema,
  LogoutResponseSchema,
  ProfileResponseSchema,
  type AuthMeResponse,
  type HealthResponse,
  type LoginRequest,
  type ProfileResponse,
  type RegisterRequest,
  type UpdateProfileRequest,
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
};
