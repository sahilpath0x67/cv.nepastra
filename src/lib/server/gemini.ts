import 'server-only';

/**
 * Minimal Gemini client over the REST API. No SDK: one fetch, structured JSON
 * output via responseSchema, model fallback on quota / availability errors.
 */

const API = 'https://generativelanguage.googleapis.com/v1beta/models';

/*
 * Best first, then faster fallbacks. Checked December 2026: the 2.5 models return
 * 404 for newer API keys, and gemini-flash-latest / 3.7 / 3.8 Flash often ran past
 * the timeout, which made every request wait 45s before falling back.
 */
const DEFAULT_MODELS = ['gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest'];

function models(): string[] {
  const configured = (process.env.GEMINI_MODELS || process.env.GEMINI_MODEL || '')
    .split(',')
    .map(m => m.trim())
    .filter(Boolean);
  return [...new Set([...configured, ...DEFAULT_MODELS])];
}

/** Subset of the OpenAPI schema Gemini accepts. */
export type Schema =
  | { type: 'STRING'; description?: string }
  | { type: 'INTEGER' | 'NUMBER' | 'BOOLEAN'; description?: string }
  | { type: 'ARRAY'; items: Schema; description?: string }
  | { type: 'OBJECT'; properties: Record<string, Schema>; required?: string[]; description?: string };

export type AIErrorCode = 'ai_down' | 'ai_busy' | 'ai_config' | 'ai_declined' | 'ai_empty';

export class AIError extends Error {
  /** `code` lets the client show the message in the user's language; `publicMessage` is the English fallback. */
  constructor(message: string, readonly status: number, readonly publicMessage: string, readonly code: AIErrorCode = 'ai_busy') {
    super(message);
  }
}

interface Turn {
  role: 'user' | 'model';
  text: string;
}

interface CallOptions {
  system: string;
  turns: Turn[];
  schema?: Schema;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
}

const RETRYABLE = new Set([404, 429, 500, 502, 503, 504]);

async function callOnce(model: string, key: string, opts: CallOptions): Promise<string> {
  const body = {
    systemInstruction: { parts: [{ text: opts.system }] },
    contents: opts.turns.map(t => ({ role: t.role, parts: [{ text: t.text }] })),
    generationConfig: {
      temperature: opts.temperature ?? 0.5,
      // Generous: thinking models spend output tokens before answering, and a
      // truncated JSON answer is worse than a slightly slower one.
      maxOutputTokens: opts.maxOutputTokens ?? 8192,
      ...(opts.schema ? { responseMimeType: 'application/json', responseSchema: opts.schema } : {}),
    },
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 45_000);
  let res: Response;
  try {
    res = await fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
      signal: controller.signal,
      cache: 'no-store',
    });
  } catch (err) {
    throw new AIError(`Network error calling ${model}: ${String(err)}`, 503, 'The AI service did not respond. Try again in a moment.', 'ai_down');
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    if (res.status === 400 && /API key/i.test(detail)) {
      throw new AIError(`Invalid key: ${detail}`, 500, 'The AI service is misconfigured. The site owner needs to check the API key.', 'ai_config');
    }
    if (res.status === 403) {
      throw new AIError(`Forbidden: ${detail}`, 500, 'The AI service rejected the request. The site owner needs to check the API key.', 'ai_config');
    }
    throw new AIError(`${model} returned ${res.status}: ${detail.slice(0, 500)}`, res.status, 'The AI service is busy. Try again in a minute.', 'ai_busy');
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
  };

  if (data.promptFeedback?.blockReason) {
    throw new AIError(`Blocked: ${data.promptFeedback.blockReason}`, 422, 'The AI declined this request. Try rewording the text.', 'ai_declined');
  }
  const candidate = data.candidates?.[0];
  const text = (candidate?.content?.parts ?? [])
    .filter(p => !p.thought)
    .map(p => p.text ?? '')
    .join('')
    .trim();
  if (!text) {
    throw new AIError(`Empty response (finishReason=${candidate?.finishReason})`, 502, 'The AI returned an empty answer. Try again.', 'ai_empty');
  }
  return text;
}

async function call(opts: CallOptions): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AIError('GEMINI_API_KEY is not set', 500, 'AI features are not configured on this server.', 'ai_config');

  let last: unknown;
  for (const model of models()) {
    try {
      return await callOnce(model, key, opts);
    } catch (err) {
      last = err;
      if (err instanceof AIError && RETRYABLE.has(err.status)) {
        console.warn(`[ai] ${err.message.slice(0, 200)} — trying next model`);
        continue;
      }
      throw err;
    }
  }
  throw last instanceof AIError ? last : new AIError(String(last), 503, 'The AI service is unavailable right now. Try again later.', 'ai_down');
}

function parseJSON<T>(raw: string): T {
  const text = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(text) as T;
  } catch {
    const start = text.search(/[[{]/);
    const end = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
    if (start >= 0 && end > start) return JSON.parse(text.slice(start, end + 1)) as T;
    throw new AIError(`Unparseable JSON: ${text.slice(0, 300)}`, 502, 'The AI returned a malformed answer. Try again.', 'ai_empty');
  }
}

export interface Conversation<T> {
  value: T;
  /** Ask the model to fix its previous answer. Returns a new value. */
  revise: (feedback: string) => Promise<T>;
}

export async function generateJSON<T>(opts: Omit<CallOptions, 'turns'> & { prompt: string; schema: Schema }): Promise<Conversation<T>> {
  const turns: Turn[] = [{ role: 'user', text: opts.prompt }];
  const first = await call({ ...opts, turns });
  const make = (raw: string, history: Turn[]): Conversation<T> => ({
    value: parseJSON<T>(raw),
    revise: async feedback => {
      const next: Turn[] = [...history, { role: 'model', text: raw }, { role: 'user', text: feedback }];
      const revised = await call({ ...opts, turns: next, temperature: Math.min(opts.temperature ?? 0.5, 0.4) });
      return parseJSON<T>(revised);
    },
  });
  return make(first, turns);
}
