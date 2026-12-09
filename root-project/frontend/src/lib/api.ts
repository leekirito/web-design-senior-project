const TOKEN_KEY = 'spa_api_token';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/$/, '');

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  auth?: boolean;
  responseType?: 'json' | 'blob';
}

export class ApiError extends Error {
  readonly status: number;
  readonly errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token === null) {
    localStorage.removeItem(TOKEN_KEY);
  } else {
    localStorage.setItem(TOKEN_KEY, token);
  }
}

export function clearToken(): void {
  setToken(null);
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { body, auth = true, headers, responseType = 'json', ...requestInit } = options;
  const token = getToken();
  const multipart = body instanceof FormData;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...requestInit,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined && !multipart ? { 'Content-Type': 'application/json' } : {}),
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: multipart ? body : body === undefined ? undefined : JSON.stringify(body),
  });

  if (response.ok && responseType === 'blob') {
    return (await response.blob()) as T;
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401) {
      clearToken();
    }

    const errors =
      isRecord(payload) && isRecord(payload.errors)
        ? (payload.errors as Record<string, string[]>)
        : undefined;
    const message =
      isRecord(payload) && typeof payload.message === 'string'
        ? payload.message
        : response.status === 413
          ? 'The upload exceeded the server size limit.'
          : `Request failed with status ${response.status}`;

    throw new ApiError(message, response.status, errors);
  }

  return payload as T;
}

export function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    return (
      Object.values(error.errors ?? {})
        .flat()
        .join(' ') || error.message
    );
  }

  return 'Unable to reach the API. Try again.';
}

export async function downloadFile(path: string, filename: string): Promise<void> {
  const blob = await apiRequest<Blob>(path, { responseType: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
