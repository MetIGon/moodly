export const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)
  ? String(import.meta.env.VITE_API_URL).replace(/\/$/, '')
  : '/api';

export const TOKEN_KEY = 'moodly.token';
export const USER_CACHE_KEY = 'moodly.user';

export class ApiError extends Error {
  status: number;
  code: 'network' | 'http';

  constructor(message: string, status = 0, code: 'network' | 'http' = 'http') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }

  get isNetwork() {
    return this.code === 'network';
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* приватный режим — просто живём без сохранения */
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  auth?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal, auth = true } = options;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') throw error;
    throw new ApiError('Похоже, пропала связь. Проверь интернет и попробуй ещё раз.', 0, 'network');
  }

  if (response.status === 401 && auth && !path.startsWith('/auth/')) {
    window.dispatchEvent(new CustomEvent('moodly:unauthorized'));
  }

  if (!response.ok) {
    let message = 'Что-то пошло не так. Попробуй ещё раз.';
    try {
      const data = await response.json();
      if (data?.error) message = String(data.error);
    } catch {
      /* тело не JSON — оставляем общий текст */
    }
    throw new ApiError(message, response.status, 'http');
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  get<T>(path: string, signal?: AbortSignal) {
    return request<T>(path, { signal });
  },
  post<T>(path: string, body?: unknown) {
    return request<T>(path, { method: 'POST', body: body ?? {} });
  },
  patch<T>(path: string, body: unknown) {
    return request<T>(path, { method: 'PATCH', body });
  },
  delete<T>(path: string, body?: unknown) {
    return request<T>(path, { method: 'DELETE', body: body ?? {} });
  },
  async download(path: string, fallbackName: string) {
    const token = getToken();
    let response: Response;
    try {
      response = await fetch(`${API_BASE}${path}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
    } catch {
      throw new ApiError('Похоже, пропала связь. Экспорт не получился — попробуй ещё раз.', 0, 'network');
    }
    if (!response.ok) {
      throw new ApiError('Не получилось подготовить файл. Попробуй ещё раз.', response.status);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fallbackName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  },
  auth: {
    login: (email: string, password: string) =>
      request<{ token: string; user: import('../types').User }>('/auth/login', {
        method: 'POST',
        body: { email, password },
        auth: false,
      }),
    register: (payload: { email: string; password: string; name?: string; goal?: string | null; onboarded?: boolean }) =>
      request<{ token: string; user: import('../types').User }>('/auth/register', {
        method: 'POST',
        body: payload,
        auth: false,
      }),
  },
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'Что-то пошло не так. Попробуй ещё раз.';
}

export function isNetworkError(error: unknown): boolean {
  return error instanceof ApiError && error.isNetwork;
}
