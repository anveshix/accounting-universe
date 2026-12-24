/**
 * The Accounting Coach brain: retrieval + level-aware answers + next-step advice. Pure (no DOM, no network).
 * Search is MiniSearch (https://github.com/lucaong/minisearch, MIT): fuzzy, prefix and field-weighted, in the browser.
 * Level comes from the student's own recorded answers (topicStats); the coach never sees anything else about them.
 */
import MiniSearch from 'minisearch';
import type { TopicStat } from '@accounting-universe/curriculum';
import { buildKb, type KbEntry } from './kb';
import { normalise } from './sitemap';

export type Lang = 'en' | 'hi';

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

export type Intent = 'who' | 'find' | 'level' | 'quiz' | 'plan' | 'hello' | 'ask';
export function intentOf(q: string): Intent {
  const t = `${q.toLowerCase()} ${normalise(q)}`;
  if (/\b(who are you|who is (luca|pacioli)|luca pacioli|father of accounting|aap kaun|tum kaun)\b|आप कौन|तुम कौन|लूका|पैसियोली|पचिओली/.test(t)) return 'who';
  if (/\b(my level|how am i|kaisa chal|mera level)\b|मेरा स्तर/.test(t)) return 'level';
  if (/\b(quiz|test me|practi[cs]e me|check me|ask me)\b/.test(t) && !/\bwhat is\b/.test(t)) return 'quiz';
  if (/\b(what should i|what next|suggest|study next|kya padhu|aage kya|next topic)\b|क्या पढ़ूँ|क्या पढूं|आगे क्या/.test(t)) return 'plan';
  if (/\b(where|find|locate|open|navigate|take me|show me|go to|kahan|kahaan|kidhar)\b/.test(t)) return 'find';
  if (/^\s*(hi|hello|hey|namaste|namaskar)\b|^\s*(नमस्ते|नमस्कार)/.test(t)) return 'hello';
  return 'ask';
}

/** One answer, shaped to the level and the language. Hindi is used where the app has it; otherwise English with a plain note. */
export interface Shaped {
  readonly title: string;
  readonly lines: readonly string[];
  readonly tip: string;
  readonly href: string;
  readonly note?: string;
}
const TIPS: Record<Level, { en: string; hi: string }> = {
  starter: { en: 'Take it one rule at a time, then say \u201cquiz me\u201d to check it.', hi: 'एक-एक नियम समझें, फिर \u201cquiz me\u201d बोलकर जाँचें।' },
  building: { en: 'Try a question on it now; say \u201cquiz me\u201d.', hi: 'अब इस पर एक प्रश्न हल करें; \u201cquiz me\u201d बोलें।' },
  confident: { en: 'You are at exam level: try the weak-topic set or a board-style paper.', hi: 'आप परीक्षा स्तर पर हैं: कमज़ोर टॉपिक सेट या बोर्ड-शैली पेपर आज़माएँ।' },
};
export function shape(e: KbEntry, level: Level, lang: Lang = 'en'): Shaped {
  const hasHi = lang === 'hi' && !!(e.hiSummary || e.hiPoints?.length);
  const summary = hasHi && e.hiSummary ? e.hiSummary : e.summary;
  const points = hasHi && e.hiPoints?.length ? e.hiPoints : e.points;
  const n = level === 'starter' ? 3 : level === 'building' ? 5 : 6;
  const lines: string[] = [summary, ...points.slice(0, n)];
  if (!hasHi) {
    if (level === 'starter' && e.example) lines.push(`Example: ${e.example.q} \u2192 ${e.example.a}`);
    if (level === 'building' && e.steps.length) lines.push(`Method: ${e.steps.join(' \u2192 ')}`);
    if (level === 'confident') {
      if (e.formats.length) lines.push(`Formats: ${e.formats.slice(0, 3).join(' | ')}`);
      if (e.mistakes.length) lines.push(`Marks are lost by: ${e.mistakes.slice(0, 3).join(' \u00b7 ')}`);
    }
  }
  return {
    title: e.title,
    lines,
    tip: TIPS[level][lang],
    href: e.href,
    ...(lang === 'hi' && !hasHi
      ? {
          note: '\u0907\u0938 \u091f\u0949\u092a\u093f\u0915 \u0915\u093e \u0939\u093f\u0902\u0926\u0940 \u0909\u0924\u094d\u0924\u0930 \u0905\u092d\u0940 \u0909\u092a\u0932\u092c\u094d\u0927 \u0928\u0939\u0940\u0902; \u0905\u0902\u0917\u094d\u0930\u0947\u091c\u093c\u0940 \u0926\u093f\u0916\u093e \u0930\u0939\u093e \u0939\u0942\u0901\u0964',
        }
      : {}),
  };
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
