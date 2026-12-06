import 'server-only';
import { AIError } from './gemini';

/* ── Rate limiting ───────────────────────────────────────────────────────────
 * In-memory, per server instance. Good enough for a single Node server or a
 * low-traffic serverless deployment; swap for Redis/Upstash if you scale out.
 */

interface Bucket {
  minute: { count: number; resetAt: number };
  day: { count: number; resetAt: number };
}

const buckets = new Map<string, Bucket>();
const PER_MINUTE = 6;
const PER_DAY = Number(process.env.AI_DAILY_LIMIT) || 40;

/**
 * The visitor's address. Cloudflare (in front of cv.nepastra.com) sets
 * CF-Connecting-IP to the real client; a proxy between Cloudflare and the app
 * may rewrite X-Forwarded-For, which would otherwise put every visitor in one
 * shared daily bucket.
 */
function clientIp(req: Request): string {
  const cf = req.headers.get('cf-connecting-ip');
  if (cf) return cf.trim();
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'local';
}

function consume(ip: string): { ok: true } | { ok: false; retryAfter: number; message: string; code: 'rate_day' | 'rate_minute'; n: number } {
  const now = Date.now();
  let b = buckets.get(ip);
  if (!b) {
    b = { minute: { count: 0, resetAt: now + 60_000 }, day: { count: 0, resetAt: now + 86_400_000 } };
    buckets.set(ip, b);
  }
  if (now > b.minute.resetAt) b.minute = { count: 0, resetAt: now + 60_000 };
  if (now > b.day.resetAt) b.day = { count: 0, resetAt: now + 86_400_000 };

  if (b.day.count >= PER_DAY) {
    const hours = Math.ceil((b.day.resetAt - now) / 3_600_000);
    return { ok: false, retryAfter: Math.ceil((b.day.resetAt - now) / 1000), message: `Daily AI limit reached. It resets in about ${hours} hour${hours === 1 ? '' : 's'}.`, code: 'rate_day', n: hours };
  }
  if (b.minute.count >= PER_MINUTE) {
    const secs = Math.ceil((b.minute.resetAt - now) / 1000);
    return { ok: false, retryAfter: secs, message: `Too many requests. Try again in ${secs} seconds.`, code: 'rate_minute', n: secs };
  }
  b.minute.count++;
  b.day.count++;

  if (buckets.size > 5000) {
    for (const [key, value] of buckets) if (now > value.day.resetAt) buckets.delete(key);
  }
  return { ok: true };
}

/* ── Request handling ────────────────────────────────────────────────────── */

const MAX_BODY = 64 * 1024;

/** `code` is a stable id the client translates; the message is the English fallback. */
export class BadRequest extends Error {
  constructor(message: string, readonly code = 'invalid') {
    super(message);
  }
}

function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true; // non-browser clients; rate limit still applies
  try {
    return new URL(origin).host === (req.headers.get('x-forwarded-host') || req.headers.get('host'));
  } catch {
    return false;
  }
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

/**
 * Wraps an AI route: origin check, size limit, rate limit, JSON parsing and
 * uniform error responses. Handlers throw BadRequest for invalid input.
 */
export function aiRoute<In, Out>(validate: (body: unknown) => In, handler: (input: In) => Promise<Out>) {
  return async function POST(req: Request) {
    if (!sameOrigin(req)) return json({ error: 'Cross-origin requests are not allowed.', code: 'cross_origin' }, 403);

    const raw = await req.text();
    if (raw.length > MAX_BODY) return json({ error: 'That is too much text. Shorten it and try again.', code: 'too_long' }, 413);

    let input: In;
    try {
      input = validate(JSON.parse(raw));
    } catch (err) {
      return json(err instanceof BadRequest ? { error: err.message, code: err.code } : { error: 'Invalid request.', code: 'invalid' }, 400);
    }

    const limit = consume(clientIp(req));
    if (!limit.ok) return json({ error: limit.message, code: limit.code, n: limit.n }, 429, { 'Retry-After': String(limit.retryAfter) });

    try {
      return json(await handler(input));
    } catch (err) {
      if (err instanceof AIError) {
        console.error('[ai]', err.message);
        // Never 502 or 504: Cloudflare (and most proxies) replace those with their own page, which hides this message and its code from the user.
        const status = err.code === 'ai_config' ? 500 : err.status === 429 || err.status >= 500 ? 503 : err.status;
        return json({ error: err.publicMessage, code: err.code }, status, status === 503 ? { 'Retry-After': '30' } : {});
      }
      if (err instanceof BadRequest) return json({ error: err.message, code: err.code }, 400);
      console.error('[ai] unexpected', err);
      return json({ error: 'Something went wrong on our side. Try again.', code: 'server' }, 500);
    }
  };
}

/* ── Validation helpers ──────────────────────────────────────────────────── */

export function text(value: unknown, field: string, max: number, required = false): string {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string') throw new BadRequest(`${field} must be text.`);
  const trimmed = value.trim();
  if (required && !trimmed) throw new BadRequest(`${field} is required.`);
  if (trimmed.length > max) throw new BadRequest(`${field} is too long (max ${max} characters).`);
  return trimmed;
}

export function record(value: unknown, field: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequest(`${field} is missing.`);
  return value as Record<string, unknown>;
}
