/**
 * Printable worksheets for any topic, with an answer key. The teacher picks topics and how many questions each; the
 * questions come from the same generators as practice (every answer computed by the engine), plus any of the
 * teacher's own questions that they have checked. A short set code records the topics, the count and the seed, so the
 * same sheet can be printed again next year or by a colleague.
 */
import { Money } from '../../engine/src';
import { SKILLS } from './skills';
import { makeQuestion, type PartKind, type Question } from './questions';
import { ownAnswerText, type OwnQuestion } from './own-questions';
import { Rng } from './rng';
import { CLAUSES, clauseById } from './syllabus';

export const WS_MAX_PER_TOPIC = 10;
export const WS_MAX_ITEMS = 120;

export interface WsPart {
  readonly label: string;
  readonly kind: PartKind;
  readonly marks: number;
  readonly options?: readonly string[];
  readonly unit?: string;
  /** The answer as it is printed in the key. */
  readonly answer: string;
}
export interface WsItem {
  readonly no: number;
  readonly clause: string;
  readonly topic: string;
  readonly source: 'bank' | 'own';
  /** skill#seed for a generated question, the question's id for the teacher's own. */
  readonly ref: string;
  readonly stem: string;
  readonly parts: readonly WsPart[];
  readonly marks: number;
  readonly working: readonly string[];
  /** The Hindi version, where the question type has one (draft Hindi, see HindiText): used when the app is in Hindi. */
  readonly hi?: WsHindi;
}
export interface WsHindi {
  readonly stem: string;
  /** One per part, index-aligned with parts. */
  readonly labels: readonly string[];
  /** Choice options in Hindi, one list per part (undefined for a part that is not a choice). */
  readonly options: readonly (readonly string[] | undefined)[];
  /** The answer as printed in the Hindi key: the Hindi option for a choice, otherwise the same as the English answer. */
  readonly answers: readonly string[];
  readonly working: readonly string[];
}
export interface Worksheet {
  readonly title: string;
  readonly code: string;
  readonly seed: number;
  readonly perTopic: number;
  readonly clauses: readonly string[];
  readonly items: readonly WsItem[];
  readonly marks: number;
  /** How many of the teacher's own checked questions are on the sheet. */
  readonly own: number;
}

const shown = (kind: PartKind, answer: string, unit?: string) => {
  const a = kind === 'MONEY' ? Money.parse(answer).format() : answer;
  return unit ? (unit === '%' ? `${a}%` : `${a} ${unit}`) : a;
};

function hindiOf(q: Question): WsHindi {
  const hi = q.hi!;
  const options = q.parts.map((p, k) => (p.options ? (hi.options?.[k] ?? p.options) : undefined));
  return {
    stem: hi.stem,
    labels: q.parts.map((p, k) => hi.parts[k] ?? p.label),
    options,
    answers: q.parts.map((p, k) => (p.kind === 'CHOICE' && p.options ? (options[k]?.[p.options.indexOf(p.answer)] ?? p.answer) : shown(p.kind, p.answer, p.unit))),
    working: hi.working,
  };
}

/** Topic codes in syllabus order, so the set code is short: W-<seed>-<per topic>-<topic numbers in base 36>. */
export function worksheetCode(seed: number, perTopic: number, clauses: readonly string[]): string {
  const idx = clauses.map(c => CLAUSES.findIndex(x => x.id === c));
  if (idx.some(i => i < 0)) throw new RangeError('Unknown topic');
  return `W-${seed}-${perTopic}-${idx.map(i => i.toString(36)).join('.')}`;
}
export function parseWorksheetCode(code: string): { seed: number; perTopic: number; clauses: string[] } | null {
  const m = /^W-(\d{1,9})-(\d{1,2})-([0-9a-z]{1,2}(?:\.[0-9a-z]{1,2}){0,80})$/i.exec(code.trim());
  if (!m) return null;
  const seed = Number(m[1]);
  const perTopic = Number(m[2]);
  if (seed < 1 || perTopic < 1 || perTopic > WS_MAX_PER_TOPIC) return null;
  const clauses = m[3]!.split('.').map(x => CLAUSES[parseInt(x, 36)]?.id);
  if (clauses.some(c => !c)) return null;
  return { seed, perTopic, clauses: [...new Set(clauses as string[])] };
}

export function makeWorksheet(o: { title?: string; clauses: readonly string[]; perTopic: number; seed: number; own?: readonly OwnQuestion[] }): Worksheet {
  const clauses = CLAUSES.map(c => c.id).filter(id => o.clauses.includes(id));
  if (clauses.length === 0) throw new RangeError('Choose at least one topic');
  if (o.clauses.some(c => !clauseById(c))) throw new RangeError('Unknown topic');
  if (!Number.isInteger(o.perTopic) || o.perTopic < 1 || o.perTopic > WS_MAX_PER_TOPIC) throw new RangeError(`Questions per topic must be 1 to ${WS_MAX_PER_TOPIC}`);
  if (!Number.isInteger(o.seed) || o.seed < 1 || o.seed > 999_999_999) throw new RangeError('The set number must be 1 to 999999999');
  const own = (o.own ?? []).filter(q => q.checked && clauses.includes(q.clause));
  if (clauses.length * o.perTopic + own.length > WS_MAX_ITEMS) throw new RangeError(`A worksheet can hold at most ${WS_MAX_ITEMS} questions; choose fewer topics or fewer per topic`);
  const rng = new Rng(o.seed);
  const items: WsItem[] = [];
  for (const clause of clauses) {
    const topic = clauseById(clause)!.title;
    const pool = SKILLS.filter(s => s.clause === clause).map(s => s.skill);
    // shuffle once, then walk round the pool: different question types first, repeats only when the topic has fewer types than asked
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [pool[i], pool[j]] = [pool[j]!, pool[i]!];
    }
    for (let k = 0; k < o.perTopic; k++) {
      const skill = pool[k % pool.length]!;
      const q = makeQuestion(skill, 1 + Math.floor(rng.next() * 999_999_999));
      items.push({
        no: items.length + 1,
        clause,
        topic,
        source: 'bank',
        ref: q.id,
        stem: q.stem,
        parts: q.parts.map(p => ({
          label: p.label,
          kind: p.kind,
          marks: p.marks,
          answer: shown(p.kind, p.answer, p.unit),
          ...(p.options ? { options: p.options } : {}),
          ...(p.unit ? { unit: p.unit } : {}),
        })),
        marks: q.marks,
        working: q.working,
        ...(q.hi ? { hi: hindiOf(q) } : {}),
      });
    }
    for (const q of own.filter(x => x.clause === clause))
      items.push({
        no: items.length + 1,
        clause,
        topic,
        source: 'own',
        ref: q.id,
        stem: q.stem,
        parts: [{ label: '', kind: q.kind, marks: q.marks, answer: ownAnswerText(q), ...(q.options ? { options: q.options } : {}) }],
        marks: q.marks,
        working: q.explanation ? [q.explanation] : [],
      });
  }
  return {
    title: (o.title ?? '').trim().slice(0, 80) || 'Worksheet',
    code: worksheetCode(o.seed, o.perTopic, clauses),
    seed: o.seed,
    perTopic: o.perTopic,
    clauses,
    items,
    marks: items.reduce((a, i) => a + i.marks, 0),
    own: own.length,
  };
}
