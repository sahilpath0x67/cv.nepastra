/**
 * Keyword coverage between a job description and the resume. Deterministic and
 * local: it lists the terms the ad repeats or names explicitly, and checks
 * which of those the resume contains. It is a gap-finding aid. It is not an
 * ATS score, and it does not predict how any hiring system or person will
 * rank the resume.
 *
 * How terms are found:
 *  - Text is split into phrases at commas, sentence ends, brackets, slashes
 *    between words and spaced dashes. Two-word terms are only formed inside a
 *    phrase, so "Python, SQL" never becomes the term "Python SQL".
 *  - A word counts once per mention; a two-word phrase 0.9 per mention.
 *    Anything written like a name (capitalised mid-sentence, all caps, digits
 *    or symbols: React, AWS, S3, C#) gets +1.6. A capital at the start of a
 *    line or after a colon only counts when it heads a list of capitalised
 *    items ("Skills: Python, Django, AWS"), not "Location: Remote".
 *  - Go, R and C only count when capitalised, not after a label ("Grade C"),
 *    and not as the first word of a line unless they head such a list.
 *  - Hyphenated and joined spellings are treated as the same term:
 *    "front-end", "front end" and "frontend" all match each other.
 *  - Punctuation: an ellipsis ends a phrase, and a full stop with no space
 *    before a capital ("experience.SQL") ends a sentence instead of gluing
 *    two words. "ASP.NET" counts for ".NET"; "example.net" doesn't.
 */

const STOP = new Set(`a about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each etc few for from further had has have having he her here hers him his how i if in into is it its itself just me more most my no nor not now of off on once only or other our ours out over own same she should so some such than that the their theirs them then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours
ability able across actively additional along already among apply applicant applicants applications around based benefits best bonus candidate candidates career careers closely company competitive culture daily day days deliver demonstrated desired develop drive duties eg employee employees employer employment encouraged ensure environment equal excellent exciting experience experienced extensive familiarity familiar field full get good great grow growth help high highly hiring ideal ie impact including individual job join key knowledge least level like looking make must new nice offer offers opportunities opportunity part people per plus position preferred proven qualifications qualified related relevant required requirements responsibilities responsible role salary seeking several skills solid strong success successful support team teams time tools understanding using various way well within work working world year years
deep broad hands-on hands proficiency proficient expertise expert exposure practical advanced basic minimum must-have nice-to-have youll youre were weve youve theyll theyre dont wont cant build building use own and/or w/o w/ n/a`.split(/\s+/));

/** Short terms that are real skills despite their length. */
const SHORT_OK = new Set(['go', 'r', 'c', 'c#', 'c++', 'ai', 'ml', 'ui', 'ux', 'qa', 'bi', 'hr', 'pr', 'seo', 'sql', 'aws', 'gcp', 'api', 'css', 'php', 'ios', 'erp', 'crm', 'sap', 'etl', 'kpi', 'b2b', 'b2c', 'ci', 'cd', 'git', 'llm', 'nlp']);

/**
 * Short skill names that are also ordinary words or letters ("go live",
 * "grade C", an initial). They only count when written with a capital and
 * not as the first word of a line or bullet.
 */
const AMBIGUOUS = new Set(['go', 'r', 'c']);

/** A capital letter after these is a label, not a language: "Grade C", "Vitamin C", "Plan R". */
const QUALIFIERS = new Set(['grade', 'vitamin', 'type', 'class', 'section', 'series', 'plan', 'tier', 'category', 'level', 'part', 'appendix', 'schedule', 'round', 'rating', 'form', 'model', 'phase', 'option', 'step', 'unit', 'block', 'zone', 'size', 'room', 'floor', 'gate', 'group', 'batch']);

/** Hyphen prefixes that are glued on, so "non-technical" is one word and never matches "technical". */
const PREFIXES = new Set(['e', 'non', 'un', 'anti', 'co', 're', 'pre', 'sub', 'semi', 'multi', 'inter', 'intra', 'self']);

/** Second halves that only qualify the first: "Python-based" counts as "Python". */
const MODIFIERS = new Set(['based', 'backed', 'hosted', 'powered', 'focused', 'oriented', 'related', 'centric', 'friendly', 'heavy', 'facing', 'enabled', 'ready', 'specific']);

/** Spellings of the same tool. Kept small and unambiguous. */
const ALIASES: Record<string, string> = { reactjs: 'react', vuejs: 'vue', golang: 'go', postgres: 'postgresql', k8s: 'kubernetes' };

/* ── Tokenising ────────────────────────────────────────────────────────── */

interface Tok {
  /** Normalised word parts: "Front-End" → ["front", "end"], "Node.js" → ["nodejs"]. */
  parts: string[];
  /** The parts as written, for display. */
  shown: string[];
  /** Looks like a tool, product or standard name. */
  named: boolean;
  /** Written with a leading capital. */
  cap: boolean;
  /** An ambiguous short word ("go", "c") that should not count as a keyword here. */
  weak: boolean;
}

const URLISH = /\b(?:https?:\/\/|www\.)\S+|\S+@\S+\.\S+/gi;
// .NET; short slash pairs kept whole (CI/CD, A/B, UI/UX); otherwise a word with inner + # & . ' - allowed.
const TOKEN = /\.net\b|[a-z]{1,3}\/[a-z]{1,3}(?![a-z0-9/])|[a-z0-9][a-z0-9+#&.'’-]*/gi;
// Anything in the gap between two words that ends a phrase.
const BREAK = /[,;:!?()[\]{}<>|"“”•·…*/\\]|\.(?:\s|$)|\s[-–—]\s|[–—]|\s&\s/;
// A capital after these says nothing about whether the word is a name. Semicolons are left
// out on purpose: "Docker; Kubernetes" is a list, and the capital marks a name.
const SENTENCE = /[.!?:•·*]|(?:^|\s)[-–—]\s*$/;
const LINE_START = /[.!?•·*]|(?:^|\s)[-–—]\s*$/;

function partsOf(clean: string): { parts: string[]; shown: string[] } {
  if (/^\.net$/i.test(clean)) return { parts: ['dotnet'], shown: [clean] };
  if (clean.includes('/')) return { parts: [clean.toLowerCase()], shown: [clean] };
  const parts: string[] = [];
  const shown: string[] = [];
  for (const seg of clean.split('-').filter(Boolean)) {
    const norm = seg.toLowerCase().replace(/['’.]/g, '');
    if (!norm) continue;
    const last = parts.length - 1;
    if (last >= 0 && PREFIXES.has(parts[last])) {
      parts[last] += norm;
      shown[last] += `-${seg}`;
    } else {
      parts.push(norm);
      shown.push(seg);
    }
  }
  if (parts.length > 1 && MODIFIERS.has(parts[parts.length - 1])) {
    parts.pop();
    shown.pop();
  }
  return { parts: parts.map(p => ALIASES[p] ?? p), shown };
}

/**
 * True when the text from `start` to the end of its sentence is a list of two
 * or more short items, every word capitalised: "Python, Django and AWS".
 * A capital at the start of a line or after a colon usually says nothing, but
 * at the head of such a list it marks a name. "Location: Remote" (one item)
 * and "Health insurance, paid leave" (lowercase words) don't qualify.
 */
function opensNameList(line: string, start: number): boolean {
  const sentence = line.slice(start).split(/[.!?:;](?:\s|$)/)[0];
  const items = sentence.split(/,|\s(?:and|or|&)\s|\//).map(s => s.trim()).filter(Boolean);
  const capital = (w: string) => /^[A-Z0-9.]|^[a-z]+[A-Z]/.test(w);
  // In a list of three or more, the last item may trail off in lowercase ("and Python daily").
  return items.length >= 2 && items.every((item, i) => {
    const words = item.split(/\s+/);
    if (words.length > 3) return false;
    return i === items.length - 1 && items.length >= 3 ? capital(words[0]) : words.every(capital);
  });
}

/** Splits text into phrases of tokens. Two-word terms are only formed inside one phrase. */
function chunks(text: string): Tok[][] {
  const out: Tok[][] = [];
  // A full stop with no space before a capitalised word ("experience.Strong SQL") ends a
  // sentence; it doesn't join two words. "Node.js", "ASP.NET" and "e.g." are left alone.
  const spaced = text.replace(URLISH, ' , ').replace(/([a-z]{2})\.([A-Z])/g, '$1. $2');
  for (const line of spaced.split('\n')) {
    // A line in capitals ("WHAT WE OFFER") is a heading; its words aren't names.
    const heading = !/[a-z]/.test(line) && /[A-Z]{4,}/.test(line);
    let chunk: Tok[] = [];
    let prevEnd = 0;
    let prev: Tok | null = null;
    // The previous word, lowercased, for "Grade C"-style labels.
    let prevWord = '';
    TOKEN.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = TOKEN.exec(line))) {
      let clean = m[0].replace(/[.'’&-]+$/, '');
      if (!/^\.net$/i.test(clean)) clean = clean.replace(/['’]s$/i, '');
      if (!clean) continue;
      const start = m.index;
      const end = start + m[0].replace(/[.'’&-]+$/, '').length;
      const gap = line.slice(prevEnd, start);
      const first = prevEnd === 0;
      const sentenceStart = first || SENTENCE.test(gap);
      const lineStart = first || LINE_START.test(gap);
      if (BREAK.test(gap) && chunk.length) {
        out.push(chunk);
        chunk = [];
      }
      const qualified = /^\s+$/.test(gap) && QUALIFIERS.has(prevWord);
      prevWord = clean.toLowerCase();
      prevEnd = end;

      // "Aarati R. Shrestha": a capital letter between two names is an initial, not the R language.
      if (/^[A-Z]$/.test(clean) && prev?.cap && /^\.\s+[A-Z]/.test(line.slice(end))) {
        if (chunk.length) out.push(chunk);
        chunk = [];
        prev = null;
        continue;
      }

      const { parts, shown } = partsOf(clean);
      if (!parts.length) continue;
      const cap = /^[A-Z]/.test(clean);
      const inner = /[A-Z].*[A-Z]|[0-9+#]/.test(clean) || clean.startsWith('.');
      const inList = cap && (sentenceStart || lineStart) && opensNameList(line, start);
      const tok: Tok = {
        parts,
        shown,
        cap,
        named: !heading && ((cap && (!sentenceStart || inList)) || inner),
        weak: parts.length === 1 && AMBIGUOUS.has(parts[0]) && clean.toLowerCase() !== 'golang'
          && (!cap || qualified || (lineStart && !inList)),
      };
      chunk.push(tok);
      prev = tok;
    }
    if (chunk.length) out.push(chunk);
  }
  return out;
}

function undouble(s: string): string {
  return /([b-df-hj-np-tv-z])\1$/.test(s) && !/(?:ll|ss|zz|ff)$/.test(s) ? s.slice(0, -1) : s;
}

/** Light suffix stripping so "databases", "database"; "managed", "managing", "manage" compare equal. */
export function stem(word: string): string {
  if (SHORT_OK.has(word) || word.length <= 3 || /[^a-z]/.test(word)) return word;
  let s = word;
  if (s.endsWith('ies') && s.length > 4) s = `${s.slice(0, -3)}y`;
  else if (/(?:ss|x|ch|sh|z)es$/.test(s)) s = s.slice(0, -2);
  else if (s.endsWith('s') && !/(?:ss|us)$/.test(s) && !(s.length > 4 && s.endsWith('is'))) s = s.slice(0, -1);
  else if (s.endsWith('ing') && s.length >= 6 && /[aeiouy]/.test(s.slice(0, -3))) s = undouble(s.slice(0, -3));
  else if (/[^e]ed$/.test(s) && s.length >= 5) s = undouble(s.slice(0, -2));
  if (s.length >= 4 && /[^e]e$/.test(s)) s = s.slice(0, -1);
  return s;
}

function useful(word: string): boolean {
  if (SHORT_OK.has(word)) return true;
  if (word.length < 3 || STOP.has(word)) return false;
  if (/^\d+$/.test(word)) return false;
  return /[a-z]/.test(word);
}

/* ── Matching ──────────────────────────────────────────────────────────── */

export interface MatchTerm {
  /** Normalised key, stable across re-runs; used to ignore a term. */
  key: string;
  /** As written in the ad. */
  term: string;
  /** 1 for a single word, 2–3 for a phrase. */
  words: number;
  /** Mentions in the ad. */
  count: number;
  /** Written like a tool, product or standard name. */
  named: boolean;
  weight: number;
  found: boolean;
  /** The resume wording that matched. */
  foundAs?: string;
  /** Multi-word term not found as a phrase, though each word appears somewhere. No credit given. */
  partial: boolean;
  /** Set aside by the user; excluded from coverage. */
  ignored: boolean;
  /** Plain-language account of why the term is listed and how it was matched. */
  why: string;
}

export interface MatchReport {
  terms: MatchTerm[];
  /** 0..1: weight of found terms over weight of all terms that aren't ignored. */
  coverage: number;
  /** Terms left out automatically, with the reason. */
  excluded: { term: string; reason: string }[];
}

export interface MatchOptions {
  /** Company name from the job form. Its words are left out when the ad only uses them as a name. */
  company?: string;
  /** Term keys the user chose to ignore. */
  ignored?: string[];
}

interface Count {
  display: string;
  hits: number;
  weight: number;
  words: number;
  /** Stem of the words written together, for "front end" ↔ "frontend". */
  glued: string;
}

const keyOf = (parts: string[]) => parts.map(stem).join(' ');
const gluedOf = (parts: string[]) => stem(parts.join(''));

/** Every word, phrase and joined spelling in the resume, mapped to how it was written. */
function indexResume(text: string): Map<string, string> {
  const idx = new Map<string, string>();
  const add = (key: string, shown: string) => { if (key && !idx.has(key)) idx.set(key, shown); };
  for (const chunk of chunks(text)) {
    const flat: { part: string; shown: string }[] = [];
    for (const tok of chunk) {
      if (tok.weak) { flat.push({ part: '', shown: '' }); continue; }
      if (tok.parts.length > 1) {
        add(keyOf(tok.parts), tok.shown.join('-'));
        add(gluedOf(tok.parts), tok.shown.join('-'));
      }
      // ASP.NET and VB.NET are .NET experience. Case-sensitive, so a domain like example.net isn't.
      if (tok.parts.length === 1 && /^[A-Za-z]+\.NET$/.test(tok.shown[0])) add('dotnet', tok.shown[0]);
      tok.parts.forEach((part, i) => {
        // "go-live" must not count as Go.
        const skip = AMBIGUOUS.has(part) && tok.parts.length > 1;
        flat.push({ part: skip ? '' : part, shown: tok.shown[i] });
      });
    }
    flat.forEach((w, i) => {
      if (!w.part) return;
      add(stem(w.part), w.shown);
      const b = flat[i + 1];
      if (!b?.part) return;
      add(`${stem(w.part)} ${stem(b.part)}`, `${w.shown} ${b.shown}`);
      if (useful(w.part) && useful(b.part)) add(gluedOf([w.part, b.part]), `${w.shown} ${b.shown}`);
      const c = flat[i + 2];
      if (c?.part) add(`${stem(w.part)} ${stem(b.part)} ${stem(c.part)}`, `${w.shown} ${b.shown} ${c.shown}`);
    });
  }
  return idx;
}

function times(n: number): string {
  return n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;
}

function explain(t: Omit<MatchTerm, 'why'>, mentionWeight: number): string {
  const parts: string[] = [];
  parts.push(`The ad mentions ${t.words > 1 ? 'this phrase' : 'it'} ${times(t.count)}${t.named ? ', written like a tool or product name' : ''}.`);
  const calc = [`${Math.round(mentionWeight * 10) / 10} for ${t.count === 1 ? 'the mention' : 'the mentions'}`];
  if (t.named) calc.push('1.6 for a name');
  parts.push(`Weight ${t.weight} (${calc.join(' + ')}).`);
  if (t.found) parts.push(`Found in your resume as "${t.foundAs}".`);
  else if (t.partial) parts.push('Each word appears in your resume, but not next to each other, so it isn\'t counted.');
  else if (t.words === 2) {
    const [a, b] = t.term.toLowerCase().split(/[\s-]+/);
    parts.push(`Not in your resume. "${a} ${b}", "${a}-${b}" and "${a}${b}" would all count.`);
  } else parts.push(t.words > 1 ? 'Not in your resume as this phrase.' : 'Not in your resume. Plural and -ing/-ed forms would also count.');
  return parts.join(' ');
}

export function matchJob(jobDescription: string, resumeText: string, options: MatchOptions = {}): MatchReport {
  const counts = new Map<string, Count>();
  const named = new Set<string>();
  const lowerSeen = new Set<string>();
  const bump = (key: string, display: string, words: number, by: number, glued: string) => {
    const cur = counts.get(key);
    if (cur) {
      cur.hits += 1;
      cur.weight += by;
      // Prefer a capitalised spelling for display ("PostgreSQL" over "postgresql").
      if (!/[A-Z]/.test(cur.display) && /[A-Z]/.test(display)) cur.display = display;
    } else counts.set(key, { display, hits: 1, weight: by, words, glued });
  };

  for (const chunk of chunks(jobDescription)) {
    chunk.forEach(tok => {
      if (tok.weak) return;
      tok.parts.forEach(p => {
        if (tok.named) named.add(stem(p));
        if (!tok.cap) lowerSeen.add(stem(p));
      });
      const usefulParts = tok.parts.filter(useful);
      if (tok.parts.length > 1 && usefulParts.length === tok.parts.length) {
        // An explicit compound such as "front-end" or "event-driven": one term.
        const key = keyOf(tok.parts);
        if (tok.named) named.add(key);
        bump(key, tok.shown.join('-'), tok.parts.length, 1, gluedOf(tok.parts));
      } else {
        tok.parts.forEach((p, i) => { if (useful(p)) bump(stem(p), tok.shown[i], 1, 1, stem(p)); });
      }
    });

    // Adjacent single words inside one phrase: "machine learning", "PCI DSS".
    // Three in a row only when all three look like names: "Google Cloud Platform".
    const single = (t: Tok | undefined): t is Tok => !!t && !t.weak && t.parts.length === 1 && useful(t.parts[0]);
    for (let i = 0; i < chunk.length - 1; i++) {
      const a = chunk[i];
      const b = chunk[i + 1];
      if (!single(a) || !single(b)) continue;
      bump(keyOf([a.parts[0], b.parts[0]]), `${a.shown[0]} ${b.shown[0]}`, 2, 0.9, gluedOf([a.parts[0], b.parts[0]]));
      const c = chunk[i + 2];
      if (single(c) && a.named && b.named && c.named) {
        bump(keyOf([a.parts[0], b.parts[0], c.parts[0]]), `${a.shown[0]} ${b.shown[0]} ${c.shown[0]}`, 3, 0.9, gluedOf([a.parts[0], b.parts[0], c.parts[0]]));
      }
    }
  }

  const isNamed = (key: string) => named.has(key) || key.split(' ').every(k => named.has(k));

  // The company's own name is not a skill gap, unless the ad also uses the word in lowercase.
  const companyWords = new Set(chunks(options.company ?? '').flat().flatMap(t => t.parts.map(stem)));
  const excluded: MatchReport['excluded'] = [];
  const isCompany = (key: string) => companyWords.size > 0 && key.split(' ').every(k => companyWords.has(k) && !lowerSeen.has(k));

  const ranked = [...counts.entries()]
    .map(([key, v]) => ({ key, ...v, named: isNamed(key), score: v.weight + (isNamed(key) ? 1.6 : 0) }))
    // A word needs two mentions; a phrase two mentions as well (2 × 0.9); a name one.
    .filter(t => t.score >= (t.words > 1 ? 1.8 : 1.5) || t.named)
    .filter(t => {
      if (!isCompany(t.key)) return true;
      excluded.push({ term: t.display, reason: 'company name' });
      return false;
    })
    .sort((x, y) => y.score - x.score || y.words - x.words);

  // Prefer the longer term when it is about as strong as its parts ("PCI DSS" over "PCI" and "DSS").
  const picked = ranked
    .filter(t => !ranked.some(l => l.words > t.words && ` ${l.key} `.includes(` ${t.key} `) && l.score >= t.score - 0.2))
    .slice(0, 30);

  const idx = indexResume(resumeText);
  const ignored = new Set(options.ignored ?? []);

  const terms: MatchTerm[] = picked.map(t => {
    const hit = idx.has(t.key) ? t.key : t.words > 1 && idx.has(t.glued) ? t.glued : null;
    const base = {
      key: t.key,
      term: t.display,
      words: t.words,
      count: t.hits,
      named: t.named,
      weight: Math.round(t.score * 10) / 10,
      found: hit !== null,
      foundAs: hit !== null ? idx.get(hit) : undefined,
      partial: hit === null && t.words > 1 && t.key.split(' ').every(k => idx.has(k)),
      ignored: ignored.has(t.key),
    };
    return { ...base, why: explain(base, t.weight) };
  });

  const counted = terms.filter(t => !t.ignored);
  const total = counted.reduce((s, t) => s + t.weight, 0);
  const got = counted.filter(t => t.found).reduce((s, t) => s + t.weight, 0);
  // Report "Himal Pay" once, not also "Himal" and "Pay".
  const shown = excluded.filter(e => !excluded.some(o => o !== e && ` ${o.term.toLowerCase()} `.includes(` ${e.term.toLowerCase()} `)));
  return { terms, coverage: total ? got / total : 0, excluded: shown };
}
