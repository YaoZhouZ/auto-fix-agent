import { clearStoredAuthToken, redirectToLogin } from '../features/auth/auth-session';

const API_BASE = '/api';

let authToken = '';

type ApiErrorBody = {
  message?: string | string[];
};

export function setAuthToken(token: string) {
  authToken = token;
}

export function getAuthToken() {
  return authToken;
}

export async function request<T>(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);

  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;

  if (!headers.has('Content-Type') && !isFormData) {
    headers.set('Content-Type', 'application/json');
  }

  if (authToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  const data = (await response.json().catch(() => null)) as T | ApiErrorBody | null;

  if (!response.ok) {
    if (response.status === 401) {
      authToken = '';
      clearStoredAuthToken();
      redirectToLogin();
    }

    throw new Error(formatApiError(data, response.status));
  }

  return data as T;
}

function formatApiError(data: unknown, statusCode: number) {
  if (isApiErrorBody(data)) {
    const message = data.message;

    if (Array.isArray(message)) {
      return message.join('；');
    }

    if (typeof message === 'string' && message.length > 0) {
      return message;
    }
  }

  return `请求失败：${statusCode}`;
}

function isApiErrorBody(data: unknown): data is ApiErrorBody {
  return data !== null && typeof data === 'object' && 'message' in data;
}
