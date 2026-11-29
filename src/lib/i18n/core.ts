import type { en } from './en';

/*
 * A small, typed translation layer. No dependency: the app needs string
 * lookup, {placeholders}, plurals and number/date formatting, which Intl
 * already provides.
 *
 * Adding a language: copy ne.ts, translate every value (the compiler flags any
 * missing key), and add it to LOCALES and LOADERS in locales.ts.
 */

type Widen<T> = { [K in keyof T]: T[K] extends string ? string : T[K] extends readonly string[] ? string[] : Widen<T[K]> };
export type Messages = Widen<typeof en>;

type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : T[K] extends readonly unknown[] ? never : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

type Lists<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? never : T[K] extends readonly string[] ? `${P}${K}` : Lists<T[K], `${P}${K}.`>;
}[keyof T & string];

export type MsgKey = Leaves<typeof en>;
export type ListKey = Lists<typeof en>;
/** Keys that come in `_one` / `_other` pairs, without the suffix. */
export type PluralKey = MsgKey extends infer K ? K extends `${infer B}_one` ? B : never : never;

export type LocaleId = 'en' | 'ne' | 'hi';
export type Vars = Record<string, string | number>;

export interface Translator {
  (key: MsgKey, vars?: Vars): string;
  /** Plural form for `count`, which is also available as {n}. */
  n: (key: PluralKey, count: number, vars?: Vars) => string;
  /** True if `key` exists (for codes that come from the server). */
  has: (key: string) => boolean;
  /** Same as calling t, for keys built at runtime. Falls back to `fallback` when missing. */
  dyn: (key: string, vars?: Vars, fallback?: string) => string;
  /** A list of strings, such as bullet points. */
  list: (key: ListKey) => string[];
  /** "a, b and c" in the current language. */
  join: (items: string[]) => string;
  num: (value: number) => string;
  locale: LocaleId;
  /** BCP 47 tag for Intl and the html lang attribute. */
  tag: string;
}

function walk(messages: unknown, key: string): unknown {
  let cur: unknown = messages;
  for (const part of key.split('.')) {
    if (!cur || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

function lookup(messages: unknown, key: string): string | undefined {
  const v = walk(messages, key);
  return typeof v === 'string' ? v : undefined;
}

export function createTranslator(locale: LocaleId, tag: string, messages: Messages, fallback: Messages): Translator {
  const nf = new Intl.NumberFormat(tag);
  const plural = new Intl.PluralRules(tag);
  const fill = (text: string, vars?: Vars) =>
    vars ? text.replace(/\{(\w+)\}/g, (m, name: string) => {
      const v = vars[name];
      return v === undefined ? m : typeof v === 'number' ? nf.format(v) : v;
    }) : text;
  const get = (key: string) => lookup(messages, key) ?? lookup(fallback, key);

  const t = ((key: MsgKey, vars?: Vars) => fill(get(key) ?? key, vars)) as Translator;
  t.n = (key, count, vars) => {
    const form = plural.select(count) === 'one' ? 'one' : 'other';
    const text = get(`${key}_${form}`) ?? get(`${key}_other`) ?? key;
    return fill(text, { n: count, ...vars });
  };
  t.has = key => get(key) !== undefined;
  t.dyn = (key, vars, fb) => {
    const text = get(key);
    return text === undefined ? (fb ?? key) : fill(text, vars);
  };
  t.list = key => {
    const v = walk(messages, key) ?? walk(fallback, key);
    return Array.isArray(v) ? (v as string[]) : [];
  };
  let lf: Intl.ListFormat | null = null;
  try { lf = new Intl.ListFormat(tag, { style: 'long', type: 'conjunction' }); } catch { /* older browsers */ }
  t.join = items => (lf ? lf.format(items) : items.join(', '));
  t.num = v => nf.format(v);
  t.locale = locale;
  t.tag = tag;
  return t;
}
