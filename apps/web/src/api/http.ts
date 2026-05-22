const API_BASE = '/api';

type ApiErrorBody = {
  message?: string | string[];
};

export async function request<T>(path: string, init: RequestInit = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...init.headers,
    },
    ...init,
  });

  const data = (await response.json().catch(() => null)) as T | ApiErrorBody | null;

  if (!response.ok) {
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
