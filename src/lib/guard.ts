/**
 * Slop guard. Shared by the API routes (to reject / repair model output) and
 * the Review panel (to flag the same problems in text the user typed).
 *
 * Two kinds of problems:
 *  - "slop": stock phrases recruiters read as filler or as machine-written.
 *  - "invented": numbers that appear in AI output but nowhere in the user's input.
 */

export type SlopKind = 'cliche' | 'filler' | 'weak' | 'punctuation';

interface Rule {
  re: RegExp;
  kind: SlopKind;
  /** What to do instead, shown to the user. */
  advice: string;
  /** Safe mechanical replacement, applied by scrub(). Only for rules where meaning is preserved. */
  replace?: string | ((match: string) => string);
}

const w = (body: string, flags = 'gi') => new RegExp(`\\b(?:${body})\\b`, flags);

const keepCase = (to: string) => (match: string) =>
  match[0] === match[0].toUpperCase() ? to[0].toUpperCase() + to.slice(1) : to;

const RULES: Rule[] = [
  // Inflated verbs with a plain equivalent
  { re: w('spearhead(?:ed|ing|s)?'), kind: 'cliche', advice: 'Say "led" or "started".', replace: m => keepCase(/ing$/i.test(m) ? 'leading' : /s$/i.test(m) ? 'leads' : 'led')(m) },
  { re: w('leverag(?:e|ed|es|ing)'), kind: 'cliche', advice: 'Say "used".', replace: m => keepCase(/ing$/i.test(m) ? 'using' : /es$/i.test(m) ? 'uses' : /e$/i.test(m) ? 'use' : 'used')(m) },
  { re: w('utiliz(?:e|ed|es|ing)|utilis(?:e|ed|es|ing)'), kind: 'cliche', advice: 'Say "used".', replace: m => keepCase(/ing$/i.test(m) ? 'using' : /es$/i.test(m) ? 'uses' : /e$/i.test(m) ? 'use' : 'used')(m) },
  { re: w('orchestrat(?:e|ed|es|ing)'), kind: 'cliche', advice: 'Say what you actually did: "ran", "coordinated", "planned".' },
  { re: w('harness(?:ed|es|ing)?'), kind: 'cliche', advice: 'Say "used".' },
  { re: w('fostere?d?|fostering'), kind: 'cliche', advice: 'Say what changed and how.' },
  { re: w('elevat(?:e|ed|es|ing)'), kind: 'cliche', advice: 'Say "improved" and by how much.' },
  { re: w('empower(?:ed|ing|s)?'), kind: 'cliche', advice: 'Say what people could do afterwards.' },
  { re: w('champion(?:ed|ing)'), kind: 'cliche', advice: 'Say "pushed for" or "led".' },
  { re: w('honed'), kind: 'cliche', advice: 'Say "improved" or drop it.' },
  { re: w('showcas(?:e|ed|es|ing)'), kind: 'cliche', advice: 'Say "showed" or drop it.' },
  { re: w('delv(?:e|ed|es|ing)'), kind: 'cliche', advice: 'Say "looked into" or "studied".' },
  { re: w('navigat(?:e|ed|ing) (?:the )?complexit(?:y|ies)'), kind: 'cliche', advice: 'Name the actual problem.' },
  { re: w('in order to'), kind: 'filler', advice: 'Say "to".', replace: keepCase('to') },

  // Empty adjectives and phrases
  { re: w('results[- ]driven|results[- ]oriented|detail[- ]oriented|goal[- ]oriented'), kind: 'cliche', advice: 'Show it with a result instead of claiming it.' },
  { re: w('proven track record|track record of success'), kind: 'cliche', advice: 'Replace with the record itself.' },
  { re: w('passionate about|passion for'), kind: 'cliche', advice: 'Show interest through what you built or studied.' },
  { re: w('highly motivated|self[- ]starter|go[- ]getter|team player|hard[- ]working|hardworking'), kind: 'cliche', advice: 'Every applicant says this. Cut it.' },
  { re: w('dynamic(?! programming| range| pricing)|synerg(?:y|ies|istic)|cutting[- ]edge|state[- ]of[- ]the[- ]art|best[- ]in[- ]class|world[- ]class|game[- ]chang(?:er|ing)|next[- ]generation'), kind: 'cliche', advice: 'Marketing language. Name the thing instead.' },
  { re: w('seamless(?:ly)?|robust|innovative|transformative|holistic|pivotal|unwavering|meticulous(?:ly)?|exceptional'), kind: 'cliche', advice: 'Unsupported adjective. Cut it or back it with a fact.' },
  { re: w('fast[- ]paced(?: environment)?|ever[- ](?:changing|evolving)|in today\'s'), kind: 'cliche', advice: 'Cut it.' },
  { re: w('tapestry|testament to|realm of|landscape of|journey'), kind: 'cliche', advice: 'Typical machine phrasing. Rewrite plainly.' },
  { re: w('think outside the box|wear many hats|hit the ground running|value[- ]add(?:ed)?'), kind: 'cliche', advice: 'Cut it.' },
  { re: w('commitment to excellence|drive impact|driving impact|deliver(?:ing)? value|key stakeholders'), kind: 'cliche', advice: 'Say who and what.' },
  { re: w('instrumental in|played a key role in|played a pivotal role in'), kind: 'cliche', advice: 'Say what you did yourself.' },
  { re: w('adept at|well[- ]versed in|proficient in a wide range of'), kind: 'filler', advice: 'List the skill, or show it in a bullet.' },
  { re: w('a wide (?:range|variety|array) of|various'), kind: 'filler', advice: 'Name them, or say how many.' },
  { re: w('furthermore|moreover|additionally'), kind: 'filler', advice: 'Cut the connector.' },

  // Weak openings
  { re: /^(?:responsible for|duties included|tasked with)\b/gim, kind: 'weak', advice: 'Start with what you did, not what you were assigned.' },
  { re: /^(?:helped|assisted|worked on|participated in|involved in)\b/gim, kind: 'weak', advice: 'Say what part was yours.' },

  // Cover-letter openers
  { re: /\bI am (?:writing to (?:express|apply)|excited to apply|thrilled|delighted)\b[^.]*/gi, kind: 'cliche', advice: 'Open with something specific to this job.' },
  { re: w('I believe I would be a (?:great|perfect|strong|excellent) (?:fit|addition)'), kind: 'cliche', advice: 'Show the fit; don\'t assert it.' },

  // Punctuation tells
  { re: /\s*—\s*/g, kind: 'punctuation', advice: 'Em dashes read as machine-written in resumes. Use a comma or full stop.', replace: ', ' },
];

export interface SlopHit {
  match: string;
  index: number;
  kind: SlopKind;
  advice: string;
}

export function findSlop(text: string): SlopHit[] {
  if (!text) return [];
  const hits: SlopHit[] = [];
  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.re.exec(text))) {
      hits.push({ match: m[0].trim() || m[0], index: m.index, kind: rule.kind, advice: rule.advice });
      if (m[0].length === 0) rule.re.lastIndex++;
    }
  }
  return hits.sort((a, b) => a.index - b.index);
}

/** Applies only the replacements that keep meaning. Never deletes content. */
export function scrub(text: string): string {
  let out = text;
  for (const rule of RULES) {
    if (rule.replace === undefined) continue;
    rule.re.lastIndex = 0;
    out = typeof rule.replace === 'string'
      ? out.replace(rule.re, rule.replace)
      : out.replace(rule.re, rule.replace);
  }
  return out
    .replace(/\s+,/g, ',')
    .replace(/,\s*,/g, ',')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([.;:!?])/g, '$1')
    .trim();
}

/* ── Invented numbers ─────────────────────────────────────────────────────── */

const NUMBER_WORDS: Record<string, string> = {
  one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
  eleven: '11', twelve: '12', fifteen: '15', twenty: '20', thirty: '30', forty: '40', fifty: '50', hundred: '100',
  dozen: '12',
};

function normalizeNumber(raw: string): string[] {
  const clean = raw.toLowerCase().replace(/[$€£₹,\s]/g, '');
  const m = clean.match(/^(\d+(?:\.\d+)?)(k|m|bn|b)?/);
  if (!m) return [];
  const base = m[1].replace(/\.0+$/, '');
  const mult = m[2] === 'k' ? 1e3 : m[2] === 'm' ? 1e6 : m[2] === 'b' || m[2] === 'bn' ? 1e9 : 1;
  const expanded = String(Math.round(parseFloat(base) * mult));
  return [...new Set([base, expanded])];
}

/** Devanagari digits (०–९) as ASCII, so a Nepali or Hindi draft can't slip an invented "५०%" past the number check. */
const ascii = (text: string) => text.replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x0966));

/** All numbers mentioned in a text, normalised so "50k", "50,000", "$50000" and "५०,०००" compare equal. */
export function numbersIn(text: string): Set<string> {
  text = ascii(text);
  const found = new Set<string>();
  const re = /[$€£₹]?\d[\d,]*(?:\.\d+)?\s?(?:k|m|bn|b)?\b/gi;
  for (const m of text.match(re) ?? []) normalizeNumber(m).forEach(n => found.add(n));
  for (const word of text.toLowerCase().match(/\b[a-z]+\b/g) ?? []) {
    if (NUMBER_WORDS[word]) found.add(NUMBER_WORDS[word]);
  }
  return found;
}

/** Numbers present in `output` that do not appear anywhere in `source`. */
export function inventedNumbers(output: string, source: string | Set<string>): string[] {
  output = ascii(output);
  const known = typeof source === 'string' ? numbersIn(source) : source;
  const invented: string[] = [];
  const re = /[$€£₹]?\d[\d,]*(?:\.\d+)?\s?(?:k|m|bn|b)?%?/gi;
  for (const m of output.match(re) ?? []) {
    const variants = normalizeNumber(m.replace('%', ''));
    if (variants.length && !variants.some(v => known.has(v))) invented.push(m.trim());
  }
  return [...new Set(invented)];
}

/* ── Invented names ───────────────────────────────────────────────────────── */

const NAME_OK = new Set([
  'i', "i'm", 'i’m', "i've", 'i’ve', "i'd", 'i’d', "i'll", 'i’ll', 'linkedin',
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
]);

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Name-like words in `output` (an employer, tool, place or certification) that
 * appear nowhere in `source`. A word counts as name-like when it is capitalised
 * mid-sentence, or has inner capitals, digits or symbols (AWS, PostgreSQL, S3, C#).
 * Capitals at the start of a sentence, line or " · " segment are skipped, and so
 * are lowercase tool names, so this catches most invented names but not all.
 */
export function unknownNames(output: string, source: string): string[] {
  const known = source.toLowerCase();
  // Whole word, allowing a short suffix either way: "Engineering" ↔ "engineer", "Payments" ↔ "payment".
  // "Java" does not match "javascript".
  const has = (w: string) => {
    const root = w.length > 5 ? w.replace(/(?:ing|ers|er|ed|es|s)$/, '') : w;
    return new RegExp(`(?:^|[^a-z0-9])${escapeRe(root)}[a-z]{0,3}(?:$|[^a-z0-9])`).test(known);
  };
  const found = new Set<string>();
  const re = /[A-Za-z][A-Za-z0-9+#.&'’-]*[A-Za-z0-9+#]|[A-Z]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(output))) {
    const before = output.slice(Math.max(0, m.index - 4), m.index);
    const atStart = m.index === 0 || /(?:^|[.!?:•·|\n–—"“(]|\s-)\s*$/.test(before);
    for (const part of m[0].replace(/['’]s$/i, '').split('-')) {
      if (!part) continue;
      const nameLike = /[A-Z].*[A-Z]|[0-9+#]/.test(part) || (/^[A-Z]/.test(part) && !atStart);
      const lower = part.toLowerCase();
      if (!nameLike || NAME_OK.has(lower) || has(lower) || has(lower.replace(/\./g, ''))) continue;
      found.add(part);
    }
  }
  return [...found];
}

/* ── Combined check used by the API routes ────────────────────────────────── */

export interface TextIssues {
  slop: string[];
  invented: string[];
  /** Only filled when a source text is given to checkGenerated. */
  names?: string[];
}

/** `sourceText`, when given, also enables the invented-name check. */
export function checkGenerated(text: string, sourceNumbers: Set<string>, sourceText?: string): TextIssues {
  return {
    slop: [...new Set(findSlop(text).filter(h => h.kind !== 'weak').map(h => h.match))],
    invented: inventedNumbers(text, sourceNumbers),
    ...(sourceText !== undefined ? { names: unknownNames(text, sourceText) } : {}),
  };
}

export function hasIssues(issues: TextIssues): boolean {
  return issues.slop.length > 0 || issues.invented.length > 0 || (issues.names?.length ?? 0) > 0;
}

export function issueCount(issues: TextIssues): number {
  return issues.slop.length + issues.invented.length + (issues.names?.length ?? 0);
}

/** Plain-language warnings shown to the user for problems that survived the repair attempt. */
export function issueFlags(issues: TextIssues): string[] {
  const flags: string[] = [];
  const list = (items: string[]) => items.map(n => `"${n}"`).join(', ');
  if (issues.invented.length) flags.push(`Mentions ${list(issues.invented)}, which isn't in your resume. Check it before sending.`);
  if (issues.names?.length) flags.push(`Mentions ${list(issues.names)}, which ${issues.names.length === 1 ? "isn't" : "aren't"} in your resume. Keep only what's true.`);
  if (issues.slop.length) flags.push(`Still uses ${list(issues.slop)}. Consider rewording.`);
  return flags;
}

/** Plain-language list the model gets back when its first attempt fails the checks. */
export function describeIssues(issues: { where: string; issues: TextIssues }[]): string {
  const out: string[] = [];
  for (const { where, issues: i } of issues) {
    if (i.slop.length) out.push(`${where}: remove or rephrase ${i.slop.map(s => `"${s}"`).join(', ')}`);
    if (i.invented.length) out.push(`${where}: the numbers ${i.invented.map(s => `"${s}"`).join(', ')} are not in the candidate's input. Remove them or use only numbers the candidate gave.`);
    if (i.names?.length) out.push(`${where}: ${i.names.map(s => `"${s}"`).join(', ')} ${i.names.length === 1 ? 'does' : 'do'} not appear in the candidate's input. Remove ${i.names.length === 1 ? 'it' : 'them'}; never add employers, tools, places or qualifications the candidate did not mention.`);
  }
  return out.join('\n');
}

/** Words banned in prompts, so the model avoids them up front. */
export const BANNED_FOR_PROMPT = [
  'spearheaded', 'leveraged', 'utilized', 'orchestrated', 'harnessed', 'fostered', 'elevated', 'empowered',
  'championed', 'honed', 'showcased', 'delve', 'results-driven', 'detail-oriented', 'proven track record',
  'passionate', 'dynamic', 'synergy', 'cutting-edge', 'state-of-the-art', 'world-class', 'seamless', 'robust',
  'innovative', 'transformative', 'holistic', 'pivotal', 'meticulous', 'fast-paced', 'tapestry', 'testament',
  'landscape', 'journey', 'instrumental in', 'played a key role', 'adept at', 'a wide range of', 'various',
  'furthermore', 'moreover', 'self-starter', 'team player', 'hard-working', 'go-getter', 'em dashes (—)',
];
