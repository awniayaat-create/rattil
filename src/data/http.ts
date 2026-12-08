export class HttpError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly url?: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export interface FetchJsonOptions {
  timeoutMs?: number;
  retries?: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** fetch + JSON with timeout and exponential back-off on network/5xx/429 errors. */
export async function fetchJson<T>(url: string, opts: FetchJsonOptions = {}): Promise<T> {
  const { timeoutMs = 15_000, retries = 2, fetchImpl = fetch } = opts;
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const onAbort = () => ctrl.abort();
    opts.signal?.addEventListener('abort', onAbort);
    try {
      const res = await fetchImpl(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
      if (res.ok) return (await res.json()) as T;
      const retryable = res.status >= 500 || res.status === 429;
      lastError = new HttpError(`HTTP ${res.status}`, res.status, url);
      if (!retryable) throw lastError;
    } catch (e) {
      if (opts.signal?.aborted) throw e;
      if (e instanceof HttpError && e.status && e.status < 500 && e.status !== 429) throw e;
      lastError = e;
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener('abort', onAbort);
    }
    if (attempt < retries) await sleep(400 * 2 ** attempt);
  }
  throw lastError instanceof Error ? lastError : new HttpError(String(lastError), undefined, url);
}
