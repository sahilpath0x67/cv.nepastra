'use client';

export class RequestError extends Error {}

/** POST to an AI route; throws RequestError with a human-readable message. */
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
    throw new RequestError('Could not reach the server. Check your connection.');
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new RequestError(data?.error || `Request failed (${res.status}).`);
  return data;
}
