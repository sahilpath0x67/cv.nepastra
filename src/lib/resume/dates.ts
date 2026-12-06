/**
 * Lenient parser for the free-text date fields on experience and education
 * entries. It only recognises a few common shapes and says "unknown" for
 * everything else, so checks built on it can skip what they can't read
 * instead of guessing.
 */

export type ParsedDate =
  | { kind: 'empty' }
  | { kind: 'present'; raw: string }
  | {
      kind: 'date';
      raw: string;
      year: number;
      /** 1–12, or null for a bare year. */
      month: number | null;
      /** Human label of the shape, used to spot mixed formats, e.g. "Mar 2022", "03/2022", "2022". Null when ambiguous ("May 2022"). */
      format: string | null;
      /** Earliest and latest month index (year * 12 + month - 1) the text could mean. */
      lo: number;
      hi: number;
    }
  | { kind: 'unknown'; raw: string; reason: 'range' | 'unreadable' };

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const SEASONS: Record<string, number> = { spring: 3, summer: 6, fall: 9, autumn: 9, winter: 12 };
const PRESENT = /^(?:present|current|currently|now|today|ongoing|to date|till date|till now|until now|हालसम्म|अहिलेसम्म|हाल|वर्तमान|अहिले|अब तक|आज तक|वर्तमान में|जारी)$/i;

/** Devanagari digits (०–९) to ASCII, so "मार्च २०२२" and "2022" compare. Years in Bikram Sambat read as plain years: consistent within one resume, which is all these checks need. */
export const asciiDigits = (s: string) => s.replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x0966));

function fullYear(y: string): number {
  if (y.startsWith("'") || y.startsWith('’')) y = y.slice(1);
  const n = Number(y);
  return y.length === 2 ? 2000 + n : n;
}

function make(raw: string, year: number, month: number | null, format: string | null): ParsedDate {
  if (year < 1950 || year > 2100) return { kind: 'unknown', raw, reason: 'unreadable' };
  const base = year * 12;
  return month
    ? { kind: 'date', raw, year, month, format, lo: base + month - 1, hi: base + month - 1 }
    : { kind: 'date', raw, year, month: null, format, lo: base, hi: base + 11 };
}

/** True for an end date that means "still here" (Present, Current, हालसम्म, वर्तमान...). */
export const isPresent = (input: string) => PRESENT.test(asciiDigits(input.trim()));

export function parseDate(input: string): ParsedDate {
  const raw = asciiDigits(input.trim());
  if (!raw) return { kind: 'empty' };
  if (PRESENT.test(raw)) return { kind: 'present', raw };

  // "Mar 2022 - Jun 2023" or "2019-2022" typed into one field.
  const halves = /^\d{4}-\d{4}$/.test(raw) ? raw.split('-') : raw.split(/\s+(?:-|to)\s+|\s*[–—]\s*/i);
  if (halves.length === 2 && halves.every(h => h && parseDate(h).kind !== 'unknown')) {
    return { kind: 'unknown', raw, reason: 'range' };
  }

  const s = raw.replace(/^(?:expected|exp\.?|anticipated|since|from)\s+/i, '');
  let m: RegExpMatchArray | null;

  // Mar 2022, March 2022, Sept. 2021, Mar '22
  if ((m = s.match(/^([a-z]{3,9})\.?,?\s+('?’?\d{2}|\d{4})$/i))) {
    const word = m[1].toLowerCase();
    const idx = MONTHS.findIndex(mon => word.startsWith(mon) && (word.length === 3 || word === 'sept' || isFullMonth(word)));
    if (idx >= 0) {
      const short = /^\d{2}$|^['’]/.test(m[2]);
      // May, June and July read the same in short and long styles, so they can't show a mix.
      const style = ['may', 'june', 'july'].includes(word) ? null : word.length <= 4 ? 'Mon' : 'Month';
      return make(raw, fullYear(m[2]), idx + 1, style ? `${style} ${short ? "'YY" : 'YYYY'}` : null);
    }
    if (word in SEASONS) return make(raw, fullYear(m[2]), SEASONS[word], 'Season YYYY');
    return { kind: 'unknown', raw, reason: 'unreadable' };
  }
  // 03/2022, 3-2022, 03.2022
  if ((m = s.match(/^(\d{1,2})([/.-])(\d{4})$/))) {
    const month = Number(m[1]);
    if (month >= 1 && month <= 12) return make(raw, Number(m[3]), month, `MM${m[2]}YYYY`);
    return { kind: 'unknown', raw, reason: 'unreadable' };
  }
  // 2022-03, 2022/03
  if ((m = s.match(/^(\d{4})([/.-])(\d{1,2})$/))) {
    const month = Number(m[3]);
    if (month >= 1 && month <= 12) return make(raw, Number(m[1]), month, `YYYY${m[2]}MM`);
    return { kind: 'unknown', raw, reason: 'unreadable' };
  }
  // 2022
  if ((m = s.match(/^(\d{4})$/))) return make(raw, Number(m[1]), null, 'YYYY');

  return { kind: 'unknown', raw, reason: 'unreadable' };
}

const FULL = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
function isFullMonth(word: string): boolean {
  return FULL.includes(word);
}

/** True only when `a` is definitely earlier than `b` (no reading of either overlaps). */
export function definitelyBefore(a: ParsedDate, b: ParsedDate): boolean {
  if (a.kind !== 'date') return false;
  if (b.kind === 'present') return true;
  if (b.kind !== 'date') return false;
  return a.hi < b.lo;
}
