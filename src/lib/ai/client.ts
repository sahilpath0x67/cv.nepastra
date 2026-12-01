'use client';

/** An AI request failed. `code` (from the server, or "network"/"failed") lets the interface show a translated message. */
export class RequestError extends Error {
  constructor(message: string, readonly code: string, readonly vars: Record<string, number> = {}) {
    super(message);
  }
}

/** POST to an AI route; throws RequestError with an English message and a code. */
export async function postAI<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/ai/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new RequestError('Could not reach the server. Check your connection.', 'network');
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string; code?: string; n?: number }) | null;
  if (!res.ok || !data) {
    // A non-JSON 5xx comes from a proxy in front of the app (e.g. Cloudflare's "error code: 502"), not from the app itself.
    const code = data?.code || (!data && res.status >= 500 ? 'gateway' : 'failed');
    throw new RequestError(data?.error || `Request failed (${res.status}).`, code, { status: res.status, ...(typeof data?.n === 'number' ? { n: data.n } : {}) });
  }
  return data;
}
