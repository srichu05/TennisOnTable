export function resolveApiBaseUrl(
  configuredUrl: string | undefined,
  isProduction: boolean
): string {
  const rawUrl = configuredUrl?.trim();
  if (!rawUrl) {
    if (isProduction) throw new Error('VITE_API_URL must be configured for production');
    return 'http://localhost:5000';
  }

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error('VITE_API_URL must be an absolute HTTP(S) URL');
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error('VITE_API_URL must be an absolute HTTP(S) URL without credentials or query');
  }
  if (isProduction && url.protocol !== 'https:') {
    throw new Error('VITE_API_URL must use HTTPS in production');
  }

  return rawUrl.replace(/\/+$/, '');
}

const API_BASE_URL = resolveApiBaseUrl(
  import.meta.env.VITE_API_URL,
  import.meta.env.PROD
);

type TokenGetter = (skipCache?: boolean) => Promise<string | null>;

let tokenGetter: TokenGetter | null = null;

export function registerTokenGetter(getter: TokenGetter | null): void {
  tokenGetter = getter;
}

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export async function getAuthToken(skipCache = false): Promise<string | null> {
  if (!tokenGetter) return null;
  try {
    return await tokenGetter(skipCache);
  } catch {
    return null;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
}

export async function apiFetch<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const token = await getAuthToken();
  const headers = new Headers(options.headers);

  if (!headers.has('Content-Type') && options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    let errorMessage = `Request failed with status ${response.status}`;
    try {
      const data = await response.json();
      if (data && typeof data.error === 'string') {
        errorMessage = data.error;
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(errorMessage);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export class AuthenticatedEventSource extends EventTarget {
  private readonly path: string;
  private closed = false;
  private controller: AbortController | null = null;

  constructor(path: string) {
    super();
    this.path = path;
  }

  connect(initialToken: string): void {
    void this.run(initialToken);
  }

  close(): void {
    this.closed = true;
    this.controller?.abort();
  }

  private async run(initialToken: string): Promise<void> {
    let token: string | null = initialToken;
    let retryDelay = 1000;

    while (!this.closed) {
      if (!token) token = await getAuthToken(true);
      if (!token || this.closed) {
        this.dispatchEvent(new Event('error'));
        return;
      }

      this.controller = new AbortController();
      try {
        const response = await fetch(`${API_BASE_URL}${this.path}`, {
          headers: {
            Accept: 'text/event-stream',
            Authorization: `Bearer ${token}`,
          },
          signal: this.controller.signal,
        });

        if (!response.ok || !response.body) {
          this.dispatchEvent(new Event('error'));
          if (response.status === 401 || response.status === 403) {
            this.close();
            return;
          }
          token = null;
        } else {
          retryDelay = 1000;
          await this.readEvents(response.body, this.controller.signal);
          token = null;
        }
      } catch (error) {
        if (this.closed || (error instanceof DOMException && error.name === 'AbortError')) return;
        this.dispatchEvent(new Event('error'));
        token = null;
      }

      if (!this.closed) {
        await new Promise((resolve) => setTimeout(resolve, retryDelay));
        retryDelay = Math.min(retryDelay * 2, 30_000);
      }
    }
  }

  private async readEvents(body: ReadableStream<Uint8Array>, signal: AbortSignal): Promise<void> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let eventName = 'message';
    let dataLines: string[] = [];

    const processLine = (rawLine: string) => {
      const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
      if (!line) {
        if (dataLines.length) {
          this.dispatchEvent(new MessageEvent(eventName, { data: dataLines.join('\n') }));
        }
        eventName = 'message';
        dataLines = [];
        return;
      }
      if (line.startsWith(':')) return;

      const separator = line.indexOf(':');
      const field = separator < 0 ? line : line.slice(0, separator);
      const value = separator < 0 ? '' : line.slice(separator + 1).replace(/^ /, '');
      if (field === 'event') eventName = value;
      if (field === 'data') dataLines.push(value);
    };

    try {
      while (!this.closed && !signal.aborted) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let newlineIndex = buffer.indexOf('\n');
        while (newlineIndex >= 0) {
          processLine(buffer.slice(0, newlineIndex));
          buffer = buffer.slice(newlineIndex + 1);
          newlineIndex = buffer.indexOf('\n');
        }
      }
    } finally {
      reader.releaseLock();
    }
  }
}

export async function openAuthenticatedEventSource(
  path: string
): Promise<AuthenticatedEventSource | null> {
  const token = await getAuthToken(true);
  if (!token) return null;

  const eventSource = new AuthenticatedEventSource(path);
  eventSource.connect(token);
  return eventSource;
}
