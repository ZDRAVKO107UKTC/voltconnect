import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, tokenStore } from '../api';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => { vi.restoreAllMocks(); tokenStore.set(null); });

describe('api client', () => {
  it('sends the bearer token', async () => {
    tokenStore.set('abc');
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(200, { ok: true }));
    await api('/users/me');
    const headers = f.mock.calls[0][1]!.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer abc');
  });

  it('refreshes once on 401 and retries with the new token', async () => {
    tokenStore.set('old');
    const f = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json(401, { code: 'UNAUTHORIZED' }))
      .mockResolvedValueOnce(json(200, { accessToken: 'new' }))
      .mockResolvedValueOnce(json(200, { id: 1 }));
    await expect(api('/users/me')).resolves.toEqual({ id: 1 });
    expect(f.mock.calls[1][0]).toBe('/api/v1/auth/refresh');
    expect((f.mock.calls[2][1]!.headers as Record<string, string>).Authorization).toBe('Bearer new');
  });

  it('maps error bodies to ApiError with field errors', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(400, { code: 'VALIDATION_ERROR', message: 'bad', fieldErrors: { email: 'invalid' } }));
    const err = (await api('/auth/register', { method: 'POST', body: {} }).catch((e: unknown) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(400);
    expect(err.fieldErrors).toEqual({ email: 'invalid' });
  });

  it('returns undefined for 204', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }));
    await expect(api('/sessions/active')).resolves.toBeUndefined();
  });
});
