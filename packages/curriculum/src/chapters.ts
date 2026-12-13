/**
 * Chapter studio (अध्याय स्टूडियो): one colourful mind map (माइंड मैप) and 25 board-style questions for every chapter of
 * CBSE Accountancy 2026-27, plus three classroom ideas that are common in Western schools and rare in Indian ones:
 *
 *  1. Confidence-based marking (आत्मविश्वास-आधारित अंकन) — University College London's scheme (Gardner-Medwin): the
 *     student says how sure they are when they answer. Sure and right earns most; sure and wrong costs most, because a
 *     confident mistake is the one that is never revised.
 *  2. Blank-map recall (खाली मैप से स्मरण) — the retrieval-practice routine from US classrooms (Karpicke & Blunt, 2011):
 *     the map's details are hidden, the student recalls each one before revealing it and marks it honestly.
 *  3. Exit ticket 3-2-1 (निकास पर्ची) — the US/UK formative-assessment routine: 3 things I learnt, 2 questions or
 *     connections, 1 muddiest point. Kept on this device.
 *
 * Content lives in `chapter-bank/*.ts`; this file holds the types, the chapter list (each chapter names the syllabus
 * clauses it covers) and the pure scoring rules. Hindi follows the owner's style: the Hindi term in brackets beside
 * the English term. Hindi is DRAFT until a Hindi reviewer has read it (D10).
 */
import { clauseById, unitById, type ClassLevel, type Route } from './syllabus';
import { CHAPTER_BANK } from './chapter-bank';
import { AR_OPTIONS, TF_OPTIONS, type ChapterContent, type ChapterQ } from './chapter-kit';
export * from './chapter-kit';

export interface Chapter {
  readonly id: string;
  readonly cls: ClassLevel;
  readonly no: number;
  readonly en: string;
  readonly hi: string;
  /** Syllabus clauses covered, in teaching order. */
  readonly clauses: readonly string[];
}

const ch = (id: string, cls: ClassLevel, no: number, en: string, hi: string, clauses: string[]): Chapter => ({ id, cls, no, en, hi, clauses });

/** Chapters follow the NCERT order used in class; each one is tied to the clauses of the official 2026-27 syllabus. */
export const CHAPTERS: readonly Chapter[] = [
  ch('xi01', 'XI', 1, 'Introduction to Accounting', 'लेखांकन का परिचय', ['XI.1.intro', 'XI.1.terms']),
  ch('xi02', 'XI', 2, 'Theory Base of Accounting', 'लेखांकन का सैद्धांतिक आधार', ['XI.1.concepts', 'XI.1.basis', 'XI.1.standards', 'XI.1.gst']),
  ch('xi03', 'XI', 3, 'Recording of Transactions I', 'लेन-देनों का अभिलेखन I', ['XI.2.vouchers', 'XI.2.equation', 'XI.2.rules', 'XI.2.journal', 'XI.2.ledger']),
  ch('xi04', 'XI', 4, 'Recording of Transactions II', 'लेन-देनों का अभिलेखन II', ['XI.2.cashbook', 'XI.2.subsidiary']),
  ch('xi05', 'XI', 5, 'Bank Reconciliation Statement', 'बैंक समाधान विवरण', ['XI.2.brs']),
  ch('xi06', 'XI', 6, 'Depreciation, Provisions and Reserves', 'मूल्यह्रास, प्रावधान एवं संचय', ['XI.2.depreciation', 'XI.2.provisions']),
  ch('xi07', 'XI', 7, 'Trial Balance and Rectification of Errors', 'तलपट एवं अशुद्धियों का संशोधन', ['XI.2.tb', 'XI.2.errors']),
  ch('xi08', 'XI', 8, 'Financial Statements I', 'वित्तीय विवरण I', ['XI.3.concepts', 'XI.3.trading-pl', 'XI.3.balance-sheet']),
  ch('xi09', 'XI', 9, 'Financial Statements II (Adjustments)', 'वित्तीय विवरण II (समायोजन)', ['XI.3.adjustments']),
  ch('xi10', 'XI', 10, 'Incomplete Records', 'अपूर्ण अभिलेख', ['XI.3.incomplete']),
  ch('xii01', 'XII', 1, 'Partnership: Basic Concepts', 'साझेदारी: आधारभूत अवधारणाएँ', ['XII.1.fundamentals', 'XII.1.capital', 'XII.1.appropriation', 'XII.1.guarantee', 'XII.1.past-adjustments']),
  ch('xii02', 'XII', 2, 'Goodwill: Nature and Valuation', 'ख्याति: प्रकृति एवं मूल्यांकन', ['XII.1.goodwill']),
  ch('xii03', 'XII', 3, 'Change in Profit-Sharing Ratio', 'लाभ-विभाजन अनुपात में परिवर्तन', ['XII.1.ratio-change']),
  ch('xii04', 'XII', 4, 'Admission of a Partner', 'साझेदार का प्रवेश', ['XII.1.admission']),
  ch('xii05', 'XII', 5, 'Retirement and Death of a Partner', 'साझेदार की सेवानिवृत्ति एवं मृत्यु', ['XII.1.retirement', 'XII.1.death']),
  ch('xii06', 'XII', 6, 'Dissolution of a Partnership Firm', 'साझेदारी फर्म का विघटन', ['XII.1.dissolution']),
  ch('xii07', 'XII', 7, 'Accounting for Share Capital', 'अंश पूँजी के लिए लेखांकन', ['XII.2.fundamentals', 'XII.2.issue', 'XII.2.forfeiture', 'XII.2.concepts', 'XII.2.disclosure']),
  ch('xii08', 'XII', 8, 'Issue of Debentures', 'ऋणपत्रों का निर्गमन', ['XII.2.debentures']),
  ch('xii09', 'XII', 9, 'Financial Statements of a Company', 'कंपनी के वित्तीय विवरण', ['XII.3.statements']),
  ch('xii10', 'XII', 10, 'Comparative and Common-size Statements', 'तुलनात्मक एवं समरूप विवरण', ['XII.3.comparative', 'XII.3.common-size']),
  ch('xii11', 'XII', 11, 'Accounting Ratios', 'लेखांकन अनुपात', ['XII.3.liquidity', 'XII.3.solvency', 'XII.3.activity', 'XII.3.profitability']),
  ch('xii12', 'XII', 12, 'Cash Flow Statement', 'रोकड़ प्रवाह विवरण', ['XII.4.classification', 'XII.4.preparation']),
  ch('xii13', 'XII', 13, 'Computerised Accounting System', 'कम्प्यूटरीकृत लेखांकन प्रणाली', ['XII.C.cas', 'XII.C.spreadsheet', 'XII.C.using']),
];

export const QUESTIONS_PER_CHAPTER = 25;

export const chapterById = (id: string): Chapter | undefined => CHAPTERS.find(c => c.id === id);
export const contentOf = (id: string): ChapterContent | undefined => CHAPTER_BANK[id];
/** The syllabus route of a chapter (Option I / Option II units appear only on that route). */
export function routeOfChapter(c: Chapter): Route {
  return unitById(clauseById(c.clauses[0]!)!.unit)!.route;
}
/** Chapters a student on this class and route studies, in order. */
export function chaptersFor(cls: ClassLevel, route: Route | string = 'OPTION_I_ANALYSIS'): Chapter[] {
  return CHAPTERS.filter(c => c.cls === cls && (routeOfChapter(c) === 'COMMON' || routeOfChapter(c) === route));
}

/** Options in the order shown. Assertion–reason and true/false keep their board order; others are shuffled by seed. */
export function optionsOf(q: ChapterQ, seed: number): string[] {
  if (q.kind === 'AR') return [...AR_OPTIONS];
  if (q.kind === 'TF') return [...TF_OPTIONS];
  const all = [q.a, ...q.w];
  let s = seed >>> 0 || 1;
  for (let i = all.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [all[i], all[j]] = [all[j]!, all[i]!];
  }
  return all;
}

// ── 1. Confidence-based marking (UCL scheme) ─────────────────────────────────────────────────────────────────────
export type Confidence = 1 | 2 | 3;
/** Marks for [right, wrong] at each confidence level (Gardner-Medwin, UCL). */
export const CBM_MARKS: Readonly<Record<Confidence, readonly [number, number]>> = { 1: [1, 0], 2: [2, -2], 3: [3, -6] };
export const cbmMark = (right: boolean, c: Confidence): number => CBM_MARKS[c][right ? 0 : 1];

export interface QuizAnswer {
  readonly right: boolean;
  readonly conf: Confidence;
}
export interface Calibration {
  readonly conf: Confidence;
  readonly n: number;
  readonly right: number;
  /** null when no answer was given at this level. */
  readonly accuracy: number | null;
}
export interface QuizSummary {
  readonly answered: number;
  readonly right: number;
  /** Plain score as a fraction of the questions answered. */
  readonly accuracy: number;
  readonly cbm: number;
  /** Highest possible CBM score for this many answers (all right and sure). */
  readonly cbmMax: number;
  readonly calibration: readonly Calibration[];
  /** Answers given as "sure" that were wrong: the hidden gaps to revise first. */
  readonly confidentWrong: number;
  readonly verdict: 'well-calibrated' | 'over-confident' | 'under-confident' | 'too-few';
}

/**
 * Calibration verdict: over-confident when "sure" answers are right less than 80% of the time (UCL's break-even
 * point between levels 2 and 3), under-confident when "guess" answers are right at least 67% of the time (break-even
 * between levels 1 and 2) or "think so" answers at least 80%. Needs at least 5 answers.
 */
export function summariseQuiz(answers: readonly QuizAnswer[]): QuizSummary {
  const right = answers.filter(a => a.right).length;
  const calibration = ([1, 2, 3] as Confidence[]).map(conf => {
    const at = answers.filter(a => a.conf === conf);
    const r = at.filter(a => a.right).length;
    return { conf, n: at.length, right: r, accuracy: at.length ? r / at.length : null };
  });
  const cbm = answers.reduce((t, a) => t + cbmMark(a.right, a.conf), 0);
  const confidentWrong = answers.filter(a => a.conf === 3 && !a.right).length;
  const [g, t, s] = calibration;
  let verdict: QuizSummary['verdict'] = 'well-calibrated';
  if (answers.length < 5) verdict = 'too-few';
  else if (s!.n > 0 && s!.accuracy! < 0.8) verdict = 'over-confident';
  else if ((g!.n > 0 && g!.accuracy! >= 2 / 3) || (t!.n > 0 && t!.accuracy! >= 0.8)) verdict = 'under-confident';
  return { answered: answers.length, right, accuracy: answers.length ? right / answers.length : 0, cbm, cbmMax: answers.length * 3, calibration, confidentWrong, verdict };
}

// ── 2. Blank-map recall ──────────────────────────────────────────────────────────────────────────────────────────
export type RecallMark = 'recalled' | 'missed';
/** Every leaf of the map, as `branchIndex.leafIndex` keys, in reading order. */
export function leafKeys(c: ChapterContent): string[] {
  return c.branches.flatMap((b, i) => b.leaves.map((_, k) => `${i}.${k}`));
}
export interface RecallSummary {
  readonly total: number;
  readonly marked: number;
  readonly recalled: number;
  /** Branch indexes with at least one missed leaf, to re-read first. */
  readonly weakBranches: readonly number[];
  readonly done: boolean;
}
export function summariseRecall(c: ChapterContent, marks: Readonly<Record<string, RecallMark>>): RecallSummary {
  const keys = leafKeys(c);
  const marked = keys.filter(k => marks[k]).length;
  const recalled = keys.filter(k => marks[k] === 'recalled').length;
  const weakBranches = c.branches.map((_, i) => i).filter(i => keys.some(k => k.startsWith(`${i}.`) && marks[k] === 'missed'));
  return { total: keys.length, marked, recalled, weakBranches, done: marked === keys.length };
}

// ── 3. Exit ticket 3-2-1 ─────────────────────────────────────────────────────────────────────────────────────────
export interface ExitTicket {
  readonly learnt: readonly [string, string, string];
  readonly questions: readonly [string, string];
  readonly muddiest: string;
}
export const TICKET_MAX = 200;
/** Every refusal is a sentence the student can act on; null when the ticket is complete. */
export function checkTicket(t: ExitTicket): { en: string; hi: string } | null {
  const filled = (s: string) => s.trim().length >= 3;
  const missing: string[] = [];
  const missingHi: string[] = [];
  const learnt = t.learnt.filter(filled).length;
  if (learnt < 3) {
    missing.push(`${3 - learnt} more thing${3 - learnt > 1 ? 's' : ''} you learnt`);
    missingHi.push(`${3 - learnt} और सीखी बात`);
  }
  const qs = t.questions.filter(filled).length;
  if (qs < 2) {
    missing.push(`${2 - qs} more question or connection`);
    missingHi.push(`${2 - qs} और प्रश्न या संबंध`);
  }
  if (!filled(t.muddiest)) {
    missing.push('your muddiest point');
    missingHi.push('सबसे उलझा हुआ बिंदु');
  }
  const long = [...t.learnt, ...t.questions, t.muddiest].some(s => s.length > TICKET_MAX);
  if (missing.length) return { en: `Write ${missing.join(', ')} (at least 3 letters each).`, hi: `लिखिए: ${missingHi.join(', ')} (हर एक में कम से कम 3 अक्षर)।` };
  if (long) return { en: `Keep each line under ${TICKET_MAX} letters.`, hi: `हर पंक्ति ${TICKET_MAX} अक्षरों से छोटी रखिए।` };
  return null;
}
