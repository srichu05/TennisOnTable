import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getApiBaseUrl,
  openAuthenticatedEventSource,
  registerTokenGetter,
  resolveApiBaseUrl,
} from './apiClient';

describe('authenticated SSE transport', () => {
  afterEach(() => {
    registerTokenGetter(null);
    vi.unstubAllGlobals();
  });

  describe('production API URL configuration', () => {
    it('requires an HTTPS API endpoint in production', () => {
      expect(() => resolveApiBaseUrl(undefined, true)).toThrow(/must be configured/);
      expect(() => resolveApiBaseUrl('http://localhost:5000', true)).toThrow(/must use HTTPS/);
      expect(resolveApiBaseUrl('https://api.example.test/', true)).toBe(
        'https://api.example.test'
      );
    });
  });

  it('sends Clerk credentials in the Authorization header, never in the URL', async () => {
    const fetchMock = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        })
    );
    const tokenGetter = vi.fn(async () => 'clerk-session-secret');
    vi.stubGlobal('fetch', fetchMock);
    registerTokenGetter(tokenGetter);

    const stream = await openAuthenticatedEventSource('/api/events/dashboard');
    expect(stream).not.toBeNull();
    expect(tokenGetter).toHaveBeenCalledWith(true);

    const [requestUrl, requestInit] = fetchMock.mock.calls[0];
    expect(String(requestUrl)).toBe(`${getApiBaseUrl()}/api/events/dashboard`);
    expect(new URL(String(requestUrl)).searchParams.has('token')).toBe(false);
    expect(new Headers(requestInit.headers).get('authorization')).toBe(
      'Bearer clerk-session-secret'
    );

    stream?.close();
  });
});
