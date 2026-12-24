/**
 * Journal and ledger answers with step marks (जर्नल और खाता उत्तर, चरण अंक).
 *
 * A question part of kind JOURNAL or LEDGER is answered the way the board paper asks for it: account by account, on
 * the debit or credit side, with an amount. Marking follows a marking scheme's spirit:
 *  - each expected line is worth two points: one for the right side, one for the right amount, once the account is right;
 *  - a line for an account that is not in the answer costs one point;
 *  - marks = the share of points, rounded DOWN to the nearest half mark (never negative);
 *  - narration is not marked, and lines may come in any order; account names are matched loosely
 *    ("Ram's Capital A/c", "Capital A/c - Ram", "To Ram's Capital" are the same account).
 * A part may list alternative correct entries (`alts`), for example one "Loss on Issue" line or a separate discount
 * line; the student gets the best of them. Every amount is Money (paise), never a float.
 */
import { Money } from '../../engine/src';
import type { Part } from './questions';

export type JSide = 'DR' | 'CR';
/** One line of an expected entry. `amount` is Money.toString() (rupees with two decimals). */
export interface JLine {
  readonly account: string;
  /** Hindi name of the account (draft, D10). */
  readonly hi?: string;
  readonly side: JSide;
  readonly amount: string;
  /** Other names the board accepts for the same account (e.g. "Bank A/c" for "Cash A/c"). */
  readonly also?: readonly string[];
}
export interface JStudentLine {
  readonly account: string;
  readonly side: JSide | '';
  readonly amount: string;
}
export type JVerdictKind = 'OK' | 'WRONG_AMOUNT' | 'WRONG_SIDE' | 'WRONG_BOTH' | 'MISSING' | 'EXTRA';
export interface JBi {
  readonly en: string;
  readonly hi: string;
}
export interface JVerdict {
  readonly kind: JVerdictKind;
  readonly expected?: JLine;
  readonly student?: JStudentLine;
  readonly points: number;
  readonly why: JBi;
}
export interface JournalMark {
  readonly marks: number;
  readonly outOf: number;
  readonly points: number;
  readonly maxPoints: number;
  readonly verdicts: readonly JVerdict[];
  /** Debit total equals credit total in what the student wrote (amounts that could be read). */
  readonly balanced: boolean;
  /** The expected entry the student was marked against (the best of the alternatives). */
  readonly against: readonly JLine[];
}

const WORD_DROP = new Set([
  'a',
  'c',
  'ac',
  'account',
  'to',
  'by',
  'the',
  'of',
  'for',
  'on',
  'and',
  'dr',
  'cr',
  'equity',
  'being',
  'transferred',
  'खाता',
  'खाते',
  'का',
  'के',
  'की',
  'को',
  'नाम',
  'जमा',
  'से',
  'द्वारा',
  'तक',
  'हेतु',
  'एवं',
  'और',
]);
const stem = (w: string) => (/^[a-z]{4,}ies$/.test(w) ? w.slice(0, -3) + 'y' : /^[a-z]{4,}[^s]s$/.test(w) ? w.slice(0, -1) : w);

/** A loose key for an account name: case, "A/c", "'s", "To/By", word order, plurals and "Equity" do not matter. */
export function entryAccountKey(name: string): string {
  const t = name
    .toLowerCase()
    .normalize('NFC')
    .replace(/a\s*\/\s*c\b|a\.c\.|\baccount\b/g, ' ')
    .replace(/['’]s\b/g, ' ')
    .replace(/s['’]/g, 's')
    .replace(/(\d+)\s*%/g, '$1%')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9%\p{Script=Devanagari}]+/gu, ' ');
  const words = t
    .split(' ')
    .filter(w => w && !WORD_DROP.has(w))
    .map(stem);
  return [...new Set(words)].sort().join(' ');
}

const keysOf = (l: JLine): Set<string> => new Set([l.account, ...(l.also ?? []), ...(l.hi ? [l.hi] : [])].map(entryAccountKey).filter(Boolean));

/** Read an amount the way a student types it: "₹1,20,000", "120000", "1,20,000.00". Null when it is not an amount. */
export function readEntryAmount(text: string): Money | null {
  const t = text.replace(/[₹,\s]|rs\.?/gi, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  try {
    return Money.parse(t);
  } catch {
    return null;
  }
}

/**
 * Read an entry typed as text, one line per account. Accepted forms:
 *  - "DR<tab>Bank A/c<tab>50000" (what the on-screen rows produce);
 *  - journal: "Bank A/c Dr 50,000" and "To Share Capital A/c 50,000";
 *  - ledger: "To Stock A/c 5,000" (debit side) and "By Building A/c 20,000" (credit side);
 *  - a leading "Dr:" / "Cr:" or a trailing "Dr" / "Cr" before the amount always decides the side.
 */
export function parseEntryText(text: string, kind: 'JOURNAL' | 'LEDGER' = 'JOURNAL'): JStudentLine[] {
  const out: JStudentLine[] = [];
  for (const raw of text.split(/\r?\n|;/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.includes('\t')) {
      const [s, account = '', amount = ''] = line.split('\t');
      out.push({ side: s === 'DR' || s === 'CR' ? s : '', account: account.trim(), amount: amount.trim() });
      continue;
    }
    const m = /^(.*?)[\s:]*((?:₹|rs\.?)?\s*[\d,]+(?:\.\d{1,2})?)\s*$/i.exec(line);
    let body = (m ? m[1]! : line).trim();
    const amount = m ? m[2]!.trim() : '';
    let side: JSide | '' = '';
    const lead = /^(dr|cr)\s*[:.]\s*/i.exec(body);
    if (lead) {
      side = lead[1]!.toUpperCase() as JSide;
      body = body.slice(lead[0].length);
    }
    const trail = /[\s.]+(dr|cr)\.?$/i.exec(body);
    if (trail) {
      side = side || (trail[1]!.toUpperCase() as JSide);
      body = body.slice(0, trail.index);
    }
    if (!side) {
      if (/^to\s/i.test(body)) side = kind === 'LEDGER' ? 'DR' : 'CR';
      else if (/^by\s/i.test(body)) side = 'CR';
      else if (kind === 'JOURNAL') side = 'DR';
    }
    out.push({ side, account: body.replace(/^(to|by)\s+/i, '').trim(), amount });
  }
  return out;
}

/** The rows of an entry as the on-screen form sends them (see parseEntryText). */
export const serialiseLines = (lines: readonly JStudentLine[]): string =>
  lines
    .filter(l => l.account.trim() || l.amount.trim())
    .map(l => `${l.side}\t${l.account.trim()}\t${l.amount.trim()}`)
    .join('\n');

const fmt = (amount: string) => Money.parse(amount).format().replace(/\.00$/, '');
/** The textbook layout of an entry, used as the part's `answer` and in marking schemes. */
export function entryText(lines: readonly JLine[], kind: 'JOURNAL' | 'LEDGER'): string {
  if (kind === 'LEDGER') return lines.map(l => `${l.side === 'DR' ? 'Dr: To' : 'Cr: By'} ${l.account} ${fmt(l.amount)}`).join('\n');
  const drs = lines.filter(l => l.side === 'DR'),
    crs = lines.filter(l => l.side === 'CR');
  return [...drs.map(l => `${l.account} Dr ${fmt(l.amount)}`), ...crs.map(l => `To ${l.account} ${fmt(l.amount)}`)].join('\n');
}

const bi = (en: string, hi: string): JBi => ({ en, hi });

function markAgainst(expected: readonly JLine[], student: readonly JStudentLine[]): { points: number; verdicts: JVerdict[] } {
  const keys = expected.map(keysOf);
  const used = new Set<number>();
  const amt = student.map(s => readEntryAmount(s.amount));
  const studentKey = student.map(s => entryAccountKey(s.account));
  const match: (number | undefined)[] = expected.map(() => undefined);
  // pass 1: account, side and amount; pass 2: account and side; pass 3: account only
  const passes: ((e: JLine, j: number) => boolean)[] = [
    (e, j) => student[j]!.side === e.side && !!amt[j] && amt[j]!.toString() === Money.parse(e.amount).toString(),
    (e, j) => student[j]!.side === e.side,
    (e, j) => !!amt[j] && amt[j]!.toString() === Money.parse(e.amount).toString(),
    () => true,
  ];
  for (const pass of passes)
    expected.forEach((e, i) => {
      if (match[i] !== undefined) return;
      const j = student.findIndex((_, k) => !used.has(k) && keys[i]!.has(studentKey[k]!) && pass(e, k));
      if (j >= 0) {
        match[i] = j;
        used.add(j);
      }
    });
  let points = 0;
  const verdicts: JVerdict[] = expected.map((e, i) => {
    const j = match[i];
    const sideWord = (s: JSide) => (s === 'DR' ? bi('debited', 'नाम') : bi('credited', 'जमा'));
    if (j === undefined)
      return {
        kind: 'MISSING',
        expected: e,
        points: 0,
        why: bi(`${e.account} is missing: it is ${sideWord(e.side).en} with ${fmt(e.amount)}.`, `${e.hi ?? e.account} छूट गया: इसे ${fmt(e.amount)} से ${sideWord(e.side).hi} करना था।`),
      };
    const s = student[j]!;
    const sideOk = s.side === e.side,
      amtOk = !!amt[j] && amt[j]!.toString() === Money.parse(e.amount).toString();
    const p = (sideOk ? 1 : 0) + (amtOk ? 1 : 0);
    points += p;
    if (sideOk && amtOk) return { kind: 'OK', expected: e, student: s, points: p, why: bi(`${e.account}: correct.`, `${e.hi ?? e.account}: सही।`) };
    if (sideOk)
      return {
        kind: 'WRONG_AMOUNT',
        expected: e,
        student: s,
        points: p,
        why: bi(`${e.account} is on the right side, but the amount should be ${fmt(e.amount)}.`, `${e.hi ?? e.account} सही पक्ष में है, पर राशि ${fmt(e.amount)} होनी चाहिए।`),
      };
    if (amtOk)
      return {
        kind: 'WRONG_SIDE',
        expected: e,
        student: s,
        points: p,
        why: bi(
          `${e.account} should be ${sideWord(e.side).en}, not ${sideWord(e.side === 'DR' ? 'CR' : 'DR').en}.`,
          `${e.hi ?? e.account} ${sideWord(e.side).hi} होना चाहिए, ${sideWord(e.side === 'DR' ? 'CR' : 'DR').hi} नहीं।`,
        ),
      };
    return {
      kind: 'WRONG_BOTH',
      expected: e,
      student: s,
      points: 0,
      why: bi(
        `${e.account} is the right account, but it is ${sideWord(e.side).en} with ${fmt(e.amount)}.`,
        `${e.hi ?? e.account} सही खाता है, पर इसे ${fmt(e.amount)} से ${sideWord(e.side).hi} करना था।`,
      ),
    };
  });
  student.forEach((s, k) => {
    if (used.has(k)) return;
    points -= 1;
    verdicts.push({
      kind: 'EXTRA',
      student: s,
      points: -1,
      why: bi(`${s.account || 'A line with no account'} is not part of this entry.`, `${s.account || 'बिना खाते की पंक्ति'} इस प्रविष्टि का भाग नहीं है।`),
    });
  });
  return { points, verdicts };
}

/** Mark a JOURNAL or LEDGER part. Empty rows are ignored. */
export function markJournal(p: Part, lines: readonly JStudentLine[]): JournalMark {
  const entry = p.entry ?? [];
  const student = lines.filter(l => l.account.trim() || l.amount.trim());
  const options = [entry, ...(p.alts ?? [])];
  let best: { points: number; verdicts: JVerdict[]; against: readonly JLine[] } | undefined;
  for (const e of options) {
    const r = markAgainst(e, student);
    const ratio = r.points / (2 * e.length);
    if (!best || ratio > best.points / (2 * best.against.length)) best = { ...r, against: e };
  }
  const b = best!;
  const maxPoints = 2 * b.against.length;
  const halves = Math.floor((2 * p.marks * Math.max(0, b.points)) / maxPoints);
  let dr = 0n,
    cr = 0n;
  for (const l of student) {
    const a = readEntryAmount(l.amount);
    if (!a) continue;
    if (l.side === 'DR') dr += a.paise;
    else if (l.side === 'CR') cr += a.paise;
  }
  return { marks: halves / 2, outOf: p.marks, points: Math.max(0, b.points), maxPoints, verdicts: b.verdicts, balanced: dr === cr && dr > 0n, against: b.against };
}

/** Marks for one part from the text in its answer box (journal and ledger parts get step marks; others all or nothing). */
export function isEntryPart(p: Part): boolean {
  return p.kind === 'JOURNAL' || p.kind === 'LEDGER';
}

/** Build a JOURNAL or LEDGER part from expected lines (amounts in whole rupees or Money). */
export function entryPart(label: string, kind: 'JOURNAL' | 'LEDGER', lines: readonly JLine[], marks: number, extra: { alts?: readonly (readonly JLine[])[]; accounts?: readonly string[] } = {}): Part {
  let dr = 0n,
    cr = 0n;
  for (const l of lines) {
    if (l.side === 'DR') dr += Money.parse(l.amount).paise;
    else cr += Money.parse(l.amount).paise;
  }
  if (dr !== cr || dr === 0n) throw new Error(`${label}: the expected entry does not balance`);
  return { label, kind, answer: entryText(lines, kind), marks, entry: lines, ...(extra.alts ? { alts: extra.alts } : {}), ...(extra.accounts ? { accounts: extra.accounts } : {}) };
}
