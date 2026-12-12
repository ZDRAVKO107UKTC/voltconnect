// Thin fetch wrapper: attaches the in-memory access token, refreshes it once on 401 using the
// HttpOnly refresh cookie, and turns error bodies into ApiError.
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fieldErrors?: Record<string, string>) {
    super(message);
  }
}

let accessToken: string | null = null;
let refreshing: Promise<string | null> | null = null;
let onSessionExpired: (() => void) | null = null;

export const tokenStore = {
  get: () => accessToken,
  set: (t: string | null) => { accessToken = t; },
  onExpired: (fn: () => void) => { onSessionExpired = fn; },
};

type Query = Record<string, string | number | boolean | null | undefined>;
interface Options { method?: string; body?: unknown; query?: Query; auth?: boolean; signal?: AbortSignal }

export function buildUrl(path: string, query?: Query) {
  const qs = new URLSearchParams();
  Object.entries(query || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') qs.set(k, String(v)); });
  const s = qs.toString();
  return `/api/v1${path}${s ? `?${s}` : ''}`;
}

async function refreshToken(): Promise<string | null> {
  if (!refreshing) {
    refreshing = fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' } })
      .then(async (r) => (r.ok ? ((await r.json()) as { accessToken: string }).accessToken : null))
      .catch(() => null)
      .then((t) => { accessToken = t; return t; })
      .finally(() => { setTimeout(() => { refreshing = null; }, 0); });
  }
  return refreshing;
}
export { refreshToken };

async function raw(path: string, opts: Options = {}, retried = false): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Language': localStorage.getItem('vc-lang') || 'bg' };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const res = await fetch(buildUrl(path, opts.query), {
    method: opts.method || 'GET', headers, credentials: 'include', signal: opts.signal,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  if (res.status === 401 && !retried && !path.startsWith('/auth/')) {
    const t = await refreshToken();
    if (t) return raw(path, opts, true);
    onSessionExpired?.();
  }
  if (!res.ok) {
    let body: { code?: string; message?: string; fieldErrors?: Record<string, string> } = {};
    try { body = await res.json(); } catch { /* not json */ }
    throw new ApiError(res.status, body.code || `HTTP_${res.status}`, body.message || res.statusText, body.fieldErrors);
  }
  return res;
}

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  const res = await raw(path, opts);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Downloads a binary response (PDF/CSV) through the authenticated client. */
export async function download(path: string, query?: Query, fallbackName = 'download') {
  const res = await raw(path, { query });
  const blob = await res.blob();
  const cd = res.headers.get('Content-Disposition') || '';
  const name = /filename="?([^"]+)"?/.exec(cd)?.[1] || fallbackName;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
