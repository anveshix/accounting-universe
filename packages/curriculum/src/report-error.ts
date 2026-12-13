/**
 * "Report an error" (त्रुटि बताएँ) — builds the text a student or teacher shares when something in the app looks wrong.
 *
 * Nothing is sent by the app: progress and reports never leave the device on their own (AGENTS.md rule 5).
 * The student shares this text with their own teacher (WhatsApp, email) or copies it; the teacher can pass it on.
 * It names the page and, for a generated question, its exact topic and seed, so the same question can be rebuilt.
 */
export type ErrorKind = 'ANSWER' | 'WORKING' | 'LANGUAGE' | 'SYLLABUS' | 'BUG' | 'OTHER';
export const ERROR_KINDS: readonly { kind: ErrorKind; en: string; hi: string }[] = [
  { kind: 'ANSWER', en: 'The answer marked correct is wrong', hi: 'सही बताया गया उत्तर गलत है' },
  { kind: 'WORKING', en: 'The working or explanation is wrong', hi: 'हल या व्याख्या गलत है' },
  { kind: 'LANGUAGE', en: 'Spelling, English or Hindi is wrong', hi: 'वर्तनी, अंग्रेज़ी या हिन्दी गलत है' },
  { kind: 'SYLLABUS', en: 'This is not in the 2026-27 syllabus', hi: 'यह 2026-27 पाठ्यक्रम में नहीं है' },
  { kind: 'BUG', en: 'A button or page does not work', hi: 'कोई बटन या पेज काम नहीं करता' },
  { kind: 'OTHER', en: 'Something else', hi: 'कुछ और' },
];
export interface ErrorReportInput {
  readonly kind: ErrorKind;
  /** The page, as its address after "#", such as "/practice" or "/study/XII.2.admission". */
  readonly page: string;
  /** For a generated question: its skill and seed rebuild it exactly. */
  readonly question?: { readonly skill: string; readonly seed: number; readonly topic: string };
  readonly note: string;
  readonly when: Date;
}
export const NOTE_MAX = 500;

/** The report as plain text, English first and Hindi in brackets, so any teacher can read it. */
export function errorReport(r: ErrorReportInput): string {
  const k = ERROR_KINDS.find(x => x.kind === r.kind) ?? ERROR_KINDS[ERROR_KINDS.length - 1]!;
  const note = r.note.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX);
  const day = r.when.toISOString().slice(0, 10);
  return [
    'Accounting Universe — error report (त्रुटि रिपोर्ट)',
    `Problem (समस्या): ${k.en} (${k.hi})`,
    `Page (पेज): #${r.page.startsWith('/') ? r.page : '/' + r.page}`,
    ...(r.question ? [`Question (प्रश्न): ${r.question.topic} — code ${r.question.skill}, seed ${r.question.seed}`] : []),
    `Details (विवरण): ${note || '—'}`,
    `Date (तारीख): ${day}`,
  ].join('\n');
}
