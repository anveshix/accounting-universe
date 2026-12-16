/**
 * The Accounting Coach brain: retrieval + level-aware answers + next-step advice. Pure (no DOM, no network).
 * Search is MiniSearch (https://github.com/lucaong/minisearch, MIT): fuzzy, prefix and field-weighted, in the browser.
 * Level comes from the student's own recorded answers (topicStats); the coach never sees anything else about them.
 */
import MiniSearch from 'minisearch';
import type { TopicStat } from '@accounting-universe/curriculum';
import { buildKb, type KbEntry } from './kb';

export type Level = 'starter' | 'building' | 'confident';
export interface LevelInfo {
  readonly level: Level;
  /** topics with at least one recorded answer */
  readonly tested: number;
  readonly total: number;
  /** mean mastery over tested topics, 0..1 (null when nothing tested) */
  readonly mean: number | null;
}

/** starter: too little evidence or low mastery; confident: most tested topics strong. */
export function levelFrom(stats: readonly TopicStat[]): LevelInfo {
  const tested = stats.filter(s => s.mastery !== null);
  const total = stats.length;
  if (tested.length < 3) return { level: 'starter', tested: tested.length, total, mean: tested.length ? avg(tested) : null };
  const mean = avg(tested);
  return { level: mean >= 0.75 ? 'confident' : mean >= 0.55 ? 'building' : 'starter', tested: tested.length, total, mean };
}
const avg = (a: readonly TopicStat[]) => a.reduce((s, x) => s + (x.mastery ?? 0), 0) / a.length;

/** Hinglish / Hindi words students type, mapped to the English terms the notes use. */
const SYNONYMS: Readonly<Record<string, string>> = {
  naam: 'debit',
  jama: 'credit',
  kharcha: 'expense',
  kharch: 'expense',
  aay: 'income',
  nafa: 'profit',
  labh: 'profit',
  nuksan: 'loss',
  saajhedari: 'partnership',
  sajhedari: 'partnership',
  hisaab: 'account',
  khata: 'account',
  bahi: 'journal',
  rokad: 'cash',
  udhaar: 'credit',
  maal: 'goods',
  kharid: 'purchase',
  bikri: 'sales',
  pooji: 'capital',
  punji: 'capital',
  hras: 'depreciation',
  saakh: 'goodwill',
};
const normalise = (q: string) =>
  q
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .map(w => SYNONYMS[w] ?? w)
    .join(' ');

export interface Hit {
  readonly entry: KbEntry;
  readonly score: number;
}

export class CoachIndex {
  private readonly kb: KbEntry[];
  private readonly ms: MiniSearch<KbEntry>;
  constructor(kb: KbEntry[] = buildKb()) {
    this.kb = kb;
    this.ms = new MiniSearch<KbEntry>({
      fields: ['title', 'summary', 'points', 'keywords', 'mistakes'],
      storeFields: ['id'],
      extractField: (d, f) => {
        const v = (d as unknown as Record<string, unknown>)[f];
        return Array.isArray(v) ? v.join(' ') : String(v ?? '');
      },
      searchOptions: { boost: { title: 4, keywords: 3, summary: 2 }, prefix: true, fuzzy: 0.2, combineWith: 'OR' },
    });
    this.ms.addAll(kb);
  }
  search(q: string, limit = 3): Hit[] {
    const text = normalise(q);
    if (!text) return [];
    const byId = new Map(this.kb.map(e => [e.id, e]));
    return this.ms
      .search(text)
      .slice(0, limit)
      .map(r => ({ entry: byId.get(r.id as string)!, score: r.score }));
  }
}

export type Intent = 'level' | 'quiz' | 'plan' | 'hello' | 'ask';
export function intentOf(q: string): Intent {
  const t = q.toLowerCase();
  if (/\b(my level|how am i|kaisa chal|mera level|progress)\b/.test(t)) return 'level';
  if (/\b(quiz|test me|practi[cs]e|question|check me|sawal|sawaal)\b/.test(t) && !/\bwhat is\b/.test(t)) return 'quiz';
  if (/\b(what should i|what next|suggest|plan|study next|kya padhu|aage kya|next topic)\b/.test(t)) return 'plan';
  if (/^\s*(hi|hello|hey|namaste|namaskar)\b/.test(t)) return 'hello';
  return 'ask';
}

/** One answer, shaped to the level: starter gets plain words + example; building gets rules + method; confident gets pitfalls + formats. */
export interface Shaped {
  readonly title: string;
  readonly lines: readonly string[];
  readonly tip: string;
  readonly href: string;
  readonly hi?: string;
}
export function shape(e: KbEntry, level: Level): Shaped {
  const lines: string[] = [e.summary];
  let tip: string;
  if (level === 'starter') {
    lines.push(...e.points.slice(0, 3));
    if (e.example) lines.push(`Example: ${e.example.q} → ${e.example.a}`);
    tip = 'Take it one rule at a time, then say “quiz me” to check it.';
  } else if (level === 'building') {
    lines.push(...e.points.slice(0, 5));
    if (e.steps.length) lines.push(`Method: ${e.steps.join(' → ')}`);
    tip = 'Try a question on it now; say “quiz me”.';
  } else {
    lines.push(...e.points.slice(0, 6));
    if (e.formats.length) lines.push(`Formats: ${e.formats.slice(0, 3).join(' | ')}`);
    if (e.mistakes.length) lines.push(`Marks are lost by: ${e.mistakes.slice(0, 3).join(' · ')}`);
    tip = 'You are at exam level: try the weak-topic set or a board-style paper.';
  }
  return { title: e.title, lines, tip, href: e.href, ...(e.hi ? { hi: e.hi } : {}) };
}

export interface Step {
  readonly label: string;
  readonly href: string;
  readonly why: string;
}
/** The next three things to do, from the student's own stats: weakest first, then untested topics, then stretch. */
export function nextSteps(stats: readonly TopicStat[], titleOf: (clause: string) => string): Step[] {
  const weak = stats.filter(s => s.status === 'weak' || s.status === 'shaky').sort((a, b) => b.weakness - a.weakness);
  const untested = stats.filter(s => s.status === 'untested');
  const out: Step[] = [];
  for (const s of weak.slice(0, 2)) out.push({ label: titleOf(s.clause), href: `#/weak/${s.clause}`, why: s.status === 'weak' ? 'Weak: practise this first' : 'Shaky: one more set will fix it' });
  if (untested[0]) out.push({ label: titleOf(untested[0].clause), href: `#/study/${untested[0].clause}`, why: 'Not tried yet: read the note, then practise' });
  if (!out.length) out.push({ label: 'Board-style practice paper', href: '#/paper', why: 'Strong everywhere you have tried: test yourself under exam conditions' });
  return out.slice(0, 3);
}
