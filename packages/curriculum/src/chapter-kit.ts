/** Types and authoring helpers for the chapter studio (see chapters.ts). Kept apart so chapter-bank files can import them without a cycle. */
/** Question kinds, each with its own colour in the app. */
export type QKind = 'MCQ' | 'AR' | 'CASE' | 'NUM' | 'TF';
/** CBSE typology bands: Remembering & Understanding, Applying, Analysing/Evaluating/Creating. */
export type QLevel = 'RU' | 'AP' | 'AEC';

export interface ChapterQ {
  readonly kind: QKind;
  readonly lv: QLevel;
  readonly clause: string;
  /** Question text, English with Hindi in brackets beside key terms. Assertion–reason questions hold both lines. */
  readonly q: string;
  /** The correct option, exactly as shown. */
  readonly a: string;
  /** Wrong options: three, or one for a true/false question. */
  readonly w: readonly string[];
  /** Why the answer is right (shown after checking). */
  readonly why: string;
}

export interface MapLeaf {
  readonly en: string;
  readonly hi?: string;
}
export interface MapBranch {
  readonly en: string;
  readonly hi: string;
  readonly leaves: readonly MapLeaf[];
}
export interface ChapterContent {
  readonly branches: readonly MapBranch[];
  readonly questions: readonly ChapterQ[];
}

// ── Assertion–reason: the four board options, always in this order ─────────────────────────────────────────────
export const AR_OPTIONS = [
  'Both Assertion (A) and Reason (R) are true, and Reason (R) is the correct explanation of Assertion (A).',
  'Both Assertion (A) and Reason (R) are true, but Reason (R) is not the correct explanation of Assertion (A).',
  'Assertion (A) is true, but Reason (R) is false.',
  'Assertion (A) is false, but Reason (R) is true.',
] as const;
export const TF_OPTIONS = ['True (सही)', 'False (गलत)'] as const;

// ── Authoring helpers used by chapter-bank files ───────────────────────────────────────────────────────────────
export const mcq = (lv: QLevel, clause: string, q: string, a: string, w: [string, string, string], why: string): ChapterQ => ({ kind: 'MCQ', lv, clause, q, a, w, why });
export const num = (lv: QLevel, clause: string, q: string, a: string, w: [string, string, string], why: string): ChapterQ => ({ kind: 'NUM', lv, clause, q, a, w, why });
export const cas = (lv: QLevel, clause: string, q: string, a: string, w: [string, string, string], why: string): ChapterQ => ({ kind: 'CASE', lv, clause, q, a, w, why });
export const tf = (lv: QLevel, clause: string, statement: string, isTrue: boolean, why: string): ChapterQ => ({
  kind: 'TF',
  lv,
  clause,
  q: statement,
  a: isTrue ? TF_OPTIONS[0] : TF_OPTIONS[1],
  w: [isTrue ? TF_OPTIONS[1] : TF_OPTIONS[0]],
  why,
});
/** code: 'a' both true and R explains A · 'b' both true, R does not explain · 'c' A true, R false · 'd' A false, R true. */
export const ar = (lv: QLevel, clause: string, assertion: string, reason: string, code: 'a' | 'b' | 'c' | 'd', why: string): ChapterQ => {
  const i = 'abcd'.indexOf(code);
  return { kind: 'AR', lv, clause, q: `Assertion (A): ${assertion}\nReason (R): ${reason}`, a: AR_OPTIONS[i]!, w: AR_OPTIONS.filter((_, k) => k !== i), why };
};
