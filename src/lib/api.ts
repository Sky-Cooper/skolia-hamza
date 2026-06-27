import { getAccessToken, getRefreshToken, setTokens, clearTokens } from './tokens';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8010/api';

/** Error carrying the parsed DRF error body. */
export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(status: number, data: unknown, message?: string) {
    super(message ?? `Request failed (${status})`);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }

  /** First human-readable message from a DRF error body. */
  get firstMessage(): string {
    return firstErrorMessage(this.data) ?? this.message;
  }

  /** Field-keyed error messages, e.g. { email: 'A user with this email…' }. */
  get fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {};
    if (this.data && typeof this.data === 'object') {
      for (const [key, val] of Object.entries(this.data as Record<string, unknown>)) {
        if (key === 'detail') continue;
        out[key] = Array.isArray(val) ? String(val[0]) : String(val);
      }
    }
    return out;
  }
}

function firstErrorMessage(data: unknown): string | undefined {
  if (!data) return undefined;
  if (typeof data === 'string') return data;
  if (typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (obj.detail) return Array.isArray(obj.detail) ? String(obj.detail[0]) : String(obj.detail);
    const first = Object.values(obj)[0];
    if (Array.isArray(first)) return String(first[0]);
    if (first != null) return String(first);
  }
  return undefined;
}

interface RequestOptions {
  method?: string;
  /** Plain object (sent as JSON) or FormData (sent as multipart). */
  body?: unknown;
  /** Attach the bearer token + retry once on 401. */
  auth?: boolean;
}

async function raw(path: string, { method = 'GET', body, auth = false }: RequestOptions, retry = true): Promise<Response> {
  const headers: Record<string, string> = {};
  const isForm = body instanceof FormData;
  let payload: BodyInit | undefined;

  if (body !== undefined) {
    if (isForm) {
      payload = body as FormData;
    } else {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
  }

  if (auth) {
    const token = getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, { method, headers, body: payload });

  // Transparent one-shot refresh on an expired access token.
  if (res.status === 401 && auth && retry) {
    const refreshed = await tryRefresh();
    if (refreshed) return raw(path, { method, body, auth }, false);
  }

  return res;
}

let refreshing: Promise<boolean> | null = null;

function tryRefresh(): Promise<boolean> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const refresh = getRefreshToken();
    if (!refresh) return false;
    try {
      const res = await fetch(`${BASE_URL}/auth/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh }),
      });
      if (!res.ok) {
        clearTokens();
        return false;
      }
      const data = (await res.json()) as { access: string; refresh: string };
      setTokens(data.access, data.refresh);
      return true;
    } catch {
      clearTokens();
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** Typed JSON request. Throws `ApiError` on non-2xx. */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const res = await raw(path, options);
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}

/**
 * Aggregate helper — returns only the DRF `count` for a filtered list, without
 * downloading the rows (`page_size=1`). Lets KPIs be computed server-side via
 * the existing endpoints instead of fetching the whole table and counting in JS.
 */
export async function fetchCount(
  basePath: string,
  params: Record<string, string | number | boolean | null | undefined> = {},
): Promise<number> {
  const qs = Object.entries(params)
    .filter(([, v]) => v !== '' && v != null)
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&');
  const sep = basePath.includes('?') ? '&' : '?';
  const r = await api<{ count?: number }>(`${basePath}${sep}page_size=1${qs ? `&${qs}` : ''}`, { auth: true });
  return r.count ?? 0;
}

/**
 * Authenticated request returning a binary `Blob` (for file downloads).
 * Treats 202 (still generating) and any non-2xx as an `ApiError`.
 */
export async function apiBlob(path: string, options: RequestOptions = {}): Promise<Blob> {
  const res = await raw(path, { ...options, auth: true });
  if (res.ok && res.status !== 202) return res.blob();

  let data: unknown = null;
  try {
    data = JSON.parse(await res.text());
  } catch {
    /* non-JSON body */
  }
  throw new ApiError(res.status, data);
}
