/**
 * A teacher's own questions (or the department's), brought in from a spreadsheet saved as CSV. Nothing is trusted on
 * the way in: every row is checked (known topic, whole marks 1 to 8, an answer, a money answer that is really an
 * amount, a choice answer that is one of its options) and every problem is reported by its line number. Rows that pass
 * still arrive as DRAFTS: the teacher reads each one and marks it checked before it can go on a worksheet. Nothing here
 * is sent anywhere; the web app keeps the questions on the teacher's own device.
 */
import { Money } from '../../engine/src';
import { clauseById } from './syllabus';
import type { Part, PartKind } from './questions';

export type OwnKind = 'MONEY' | 'TEXT' | 'CHOICE';
export interface OwnQuestion {
  /** Stable id from the topic, question and answer, so importing the same file twice adds nothing new. */
  readonly id: string;
  readonly clause: string;
  readonly stem: string;
  readonly kind: OwnKind;
  /** MONEY: canonical amount ("1250.00"). TEXT and CHOICE: the answer as written. */
  readonly answer: string;
  readonly marks: number;
  readonly options?: readonly string[];
  readonly explanation?: string;
  /** Who wrote it, for the teacher's own list only. Never printed on a student's sheet. */
  readonly author?: string;
  /** False until the teacher has read it and marked it checked. Only checked questions go on worksheets. */
  readonly checked: boolean;
}
export interface CsvProblem {
  readonly line: number;
  readonly message: string;
}
export interface OwnImport {
  readonly questions: OwnQuestion[];
  readonly problems: CsvProblem[];
  /** Rows that were already in the list passed in (same topic, question and answer). */
  readonly repeats: number;
}

export const OWN_COLUMNS = ['topic', 'question', 'answer', 'marks', 'type', 'options', 'explanation', 'author'] as const;
export const OWN_MAX_ROWS = 500;
export const OWN_MAX_MARKS = 8;
const MAX_TEXT = 1200;

/** RFC 4180 CSV: quoted fields, "" inside quotes, commas and line breaks inside quotes, CRLF or LF, a leading BOM. */
export function parseCsv(text: string): { rows: string[][]; lines: number[] } {
  const s = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  const lines: number[] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let line = 1;
  let rowLine = 1;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else {
        if (c === '\n') line++;
        field += c;
      }
      continue;
    }
    if (c === '"' && field === '') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\r') {
      /* part of CRLF */
    } else if (c === '\n') {
      row.push(field);
      rows.push(row);
      lines.push(rowLine);
      row = [];
      field = '';
      line++;
      rowLine = line;
    } else field += c;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
    lines.push(rowLine);
  }
  return { rows, lines };
}

const csvCell = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
export const toCsv = (rows: readonly (readonly string[])[]) => rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

const norm = (x: string) => x.trim().replace(/\s+/g, ' ');
const kindOf = (raw: string): OwnKind | null | undefined => {
  const k = raw.trim().toLowerCase();
  if (!k) return undefined;
  if (k === 'money' || k === 'amount' || k === 'राशि') return 'MONEY';
  if (k === 'text' || k === 'short' || k === 'short answer' || k === 'number' || k === 'लघु') return 'TEXT';
  if (k === 'choice' || k === 'mcq' || k === 'बहुविकल्पी') return 'CHOICE';
  return null;
};
const money = (raw: string): Money | null => {
  const t = raw.replace(/[₹,\s]/g, '').replace(/^rs\.?/i, '');
  if (!/^-?\d+(\.\d{1,2})?$/.test(t)) return null;
  try {
    return Money.parse(t);
  } catch {
    return null;
  }
};
/** A short stable id (FNV-1a over the normalised text). */
export function ownId(clause: string, stem: string, answer: string): string {
  let h = 0x811c9dc5;
  for (const ch of `${clause}\u0000${norm(stem).toLowerCase()}\u0000${norm(answer).toLowerCase()}`) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return 'own-' + h.toString(36);
}

/** Read a CSV of questions. `existing` is the list already on the device; rows matching it are counted, not added. */
export function parseOwnQuestions(text: string, existing: readonly OwnQuestion[] = []): OwnImport {
  const { rows, lines } = parseCsv(text);
  const problems: CsvProblem[] = [];
  const questions: OwnQuestion[] = [];
  let repeats = 0;
  if (rows.length === 0 || rows.every(r => r.every(c => !c.trim()))) return { questions, problems: [{ line: 1, message: 'The file is empty.' }], repeats };
  const head = rows[0]!.map(c => c.trim().toLowerCase());
  const col = Object.fromEntries(OWN_COLUMNS.map(c => [c, head.indexOf(c)])) as Record<(typeof OWN_COLUMNS)[number], number>;
  const missing = (['topic', 'question', 'answer', 'marks'] as const).filter(c => col[c] < 0);
  if (missing.length) return { questions, problems: [{ line: 1, message: `The first line must name the columns. Missing: ${missing.join(', ')}. Download the template to see the layout.` }], repeats };
  const seen = new Map<string, number>(existing.map(q => [q.id, 0]));
  const body = rows
    .slice(1)
    .map((r, i) => ({ r, line: lines[i + 1]! }))
    .filter(({ r }) => !r.every(c => !c.trim()) && !(r[0] ?? '').trim().startsWith('#'));
  if (body.length > OWN_MAX_ROWS) problems.push({ line: body[OWN_MAX_ROWS]!.line, message: `Only the first ${OWN_MAX_ROWS} questions are read; split the rest into another file.` });
  body.slice(0, OWN_MAX_ROWS).forEach(({ r, line }) => {
    const get = (c: (typeof OWN_COLUMNS)[number]) => (col[c] >= 0 ? (r[col[c]] ?? '').trim() : '');
    const err = (message: string) => problems.push({ line, message });
    const clause = get('topic');
    const stem = get('question');
    const rawAnswer = get('answer');
    const rawMarks = get('marks');
    if (!clauseById(clause)) return err(clause ? `Unknown topic "${clause}". Use a topic code such as XII.2.issue (the template lists them).` : 'The topic is empty.');
    if (!stem) return err('The question is empty.');
    if (stem.length > MAX_TEXT) return err(`The question is longer than ${MAX_TEXT} characters.`);
    if (!rawAnswer) return err('The answer is empty.');
    if (!/^\d+$/.test(rawMarks) || Number(rawMarks) < 1 || Number(rawMarks) > OWN_MAX_MARKS) return err(`Marks must be a whole number from 1 to ${OWN_MAX_MARKS} (found "${rawMarks}").`);
    const options = get('options').split('|').map(norm).filter(Boolean);
    const typed = kindOf(get('type'));
    if (typed === null) return err(`Unknown type "${get('type')}". Use money, text or choice.`);
    const kind: OwnKind = typed ?? (options.length ? 'CHOICE' : money(rawAnswer) ? 'MONEY' : 'TEXT');
    let answer = norm(rawAnswer);
    if (kind === 'CHOICE') {
      if (options.length < 2) return err('A choice question needs at least two options, separated by |.');
      if (new Set(options.map(o => o.toLowerCase())).size !== options.length) return err('Two options are the same.');
      const hit = options.find(o => o.toLowerCase() === answer.toLowerCase());
      if (!hit) return err(`The answer "${answer}" is not one of the options.`);
      answer = hit;
    } else if (kind === 'MONEY') {
      const m = money(rawAnswer);
      if (!m) return err(`The answer "${rawAnswer}" is not an amount (write it like 12500 or 12,500.50).`);
      answer = m.toString();
    }
    const id = ownId(clause, stem, answer);
    if (seen.has(id)) {
      const first = seen.get(id)!;
      if (first === 0) repeats++;
      else err(`This repeats the question on line ${first}.`);
      return;
    }
    seen.set(id, line);
    const explanation = get('explanation');
    const author = get('author').slice(0, 60);
    questions.push({
      id,
      clause,
      stem,
      kind,
      answer,
      marks: Number(rawMarks),
      ...(kind === 'CHOICE' ? { options } : {}),
      ...(explanation ? { explanation: explanation.slice(0, MAX_TEXT) } : {}),
      ...(author ? { author } : {}),
      checked: false,
    });
  });
  return { questions, problems, repeats };
}

/** Keep only well-formed saved questions (the device copy could have been edited by hand). */
export function sanitizeOwn(raw: unknown): OwnQuestion[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((q): q is OwnQuestion => {
      const o = q as Record<string, unknown>;
      return (
        !!o &&
        typeof o.id === 'string' &&
        typeof o.clause === 'string' &&
        !!clauseById(o.clause) &&
        typeof o.stem === 'string' &&
        typeof o.answer === 'string' &&
        (o.kind === 'MONEY' || o.kind === 'TEXT' || o.kind === 'CHOICE') &&
        Number.isInteger(o.marks) &&
        (o.marks as number) >= 1 &&
        (o.marks as number) <= OWN_MAX_MARKS &&
        typeof o.checked === 'boolean' &&
        (o.kind !== 'CHOICE' || (Array.isArray(o.options) && o.options.includes(o.answer))) &&
        (o.kind !== 'MONEY' || money(o.answer) !== null)
      );
    })
    .slice(0, OWN_MAX_ROWS * 4);
}

/** The answer as a teacher reads it in a key. */
export function ownAnswerText(q: OwnQuestion): string {
  return q.kind === 'MONEY' ? Money.parse(q.answer).format() : q.answer;
}

/** As a one-part question, so worksheets treat it like any other. */
export function ownPart(q: OwnQuestion): Part {
  const kind: PartKind = q.kind;
  return { label: '', kind, answer: q.answer, marks: q.marks, ...(q.options ? { options: q.options } : {}) };
}

/** A template with the columns, three worked rows (one of each type) and a list of every topic code. */
export function ownTemplateCsv(clauses: readonly { id: string; title: string }[]): string {
  const rows: string[][] = [
    [...OWN_COLUMNS],
    [
      'XII.2.forfeiture',
      'A company forfeits 200 shares of ₹10 each (₹8 called up) for non-payment of the first call of ₹2. How much is credited to Share Forfeiture A/c?',
      '1200',
      '1',
      'money',
      '',
      'Amount received on the shares: 200 × (8 − 2) = ₹1,200.',
      'Accounts department',
    ],
    [
      'XII.1.fundamentals',
      'In the absence of a partnership deed, interest on a partner’s loan is allowed at',
      '6% p.a.',
      '1',
      'choice',
      '6% p.a.|8% p.a.|10% p.a.|Not allowed',
      'Indian Partnership Act, 1932, section 13(d).',
      '',
    ],
    ['XI.1.terms', 'Name the amount withdrawn by the owner for personal use.', 'Drawings', '1', 'text', '', '', ''],
    [],
    ['# Topic codes (copy one into the topic column; lines starting with # are notes and can be deleted)'],
    ...clauses.map(c => [`# ${c.id}`, c.title]),
  ];
  return toCsv(rows);
}
