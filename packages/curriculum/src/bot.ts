/**
 * The offline tutor. It does not generate text: it finds the syllabus topic a question is about and answers from the course's own
 * notes in Bloom order: definition, then a worked example, then a question that checks understanding. When it is not confident
 * enough (or is asked to solve the learner's own figures) it says so and offers an email report to the developer. Pure.
 */
import { BLOOM_BANK, bloomHindi, type BloomItem } from './bloom';
import { STUDY } from './study';
import { STUDY_HI, TITLE_HI } from './study-hi';
import { clauseById, CLAUSES } from './syllabus';

export type BotLang = 'en' | 'hi';
export const CONFIDENCE_MIN = 0.6;
export const QUESTION_MAX = 500;

export interface BotCheck {
  readonly question: string;
  readonly options: readonly string[];
  readonly answer: string;
  readonly why: string;
}
export type BotReply =
  | {
      readonly kind: 'ANSWER';
      readonly confidence: number;
      readonly clause: string;
      readonly title: string;
      readonly definition: readonly string[];
      readonly example: { readonly q: string; readonly a: string } | null;
      readonly check: BotCheck;
    }
  | { readonly kind: 'UNSURE'; readonly reason: 'LOW_CONFIDENCE' | 'OWN_FIGURES' | 'EMPTY'; readonly confidence: number; readonly clause: string | null };

export const UNSURE_MESSAGE: Record<BotLang, string> = {
  en: 'I am not sure enough to answer this, and I will not guess. You can report it to the developer, or ask your teacher.',
  hi: 'इसका जवाब मैं पूरे भरोसे से नहीं दे सकता, इसलिए अनुमान नहीं लगाऊँगा। आप इसे developer को भेज सकते हैं या अपने शिक्षक से पूछें।',
};

/** Words and phrases (English, Hinglish, Hindi) that name a topic outright. Longer phrases win over shorter ones. */
const ALIASES: Readonly<Record<string, readonly string[]>> = {
  'XI.1.intro': ['what is accounting', 'book-keeping', 'bookkeeping', 'users of accounting', 'qualitative characteristic', 'लेखांकन क्या', 'accounting kya'],
  'XI.1.terms': ['basic accounting terms', 'trade discount', 'cash discount', 'drawings', 'capital', 'liability', 'liabilities', 'debtor', 'creditor', 'asset', 'व्यापारिक बट्टा', 'आहरण', 'पूंजी', 'पूँजी'],
  'XI.1.concepts': [
    'accounting concept',
    'accounting principle',
    'gaap',
    'going concern',
    'business entity',
    'matching',
    'materiality',
    'prudence',
    'conservatism',
    'dual aspect',
    'money measurement',
    'लेखांकन अवधारणा',
  ],
  'XI.1.basis': ['accrual basis', 'cash basis', 'accrual'],
  'XI.1.standards': ['accounting standard', 'ind as'],
  'XI.1.gst': ['gst', 'cgst', 'sgst', 'igst'],
  'XI.2.vouchers': ['voucher', 'source document', 'debit note', 'credit note'],
  'XI.2.equation': ['accounting equation', 'लेखांकन समीकरण'],
  'XI.2.rules': ['debit and credit', 'rules of debit', 'golden rules', 'debit credit', 'नाम और जमा'],
  'XI.2.journal': ['journal entry', 'journal entries', 'journal', 'जर्नल', 'रोजनामचा'],
  'XI.2.cashbook': ['cash book', 'cashbook', 'petty cash', 'contra entry', 'रोकड़ बही', 'रोकड़ पुस्तक'],
  'XI.2.subsidiary': ['subsidiary book', 'purchases book', 'sales book', 'return book', 'journal proper', 'सहायक बही'],
  'XI.2.ledger': ['ledger', 'posting', 'खाता बही', 'लेजर', 'khata bahi'],
  'XI.2.brs': ['bank reconciliation', 'brs', 'pass book', 'overdraft', 'बैंक समाधान'],
  'XI.2.depreciation': ['depreciation', 'written down value', 'straight line', 'wdv', 'slm', 'मूल्यह्रास', 'ह्रास'],
  'XI.2.provisions': ['provision', 'reserve', 'प्रावधान', 'संचय'],
  'XI.2.tb': ['trial balance', 'तलपट', 'trail balance'],
  'XI.2.errors': ['rectification', 'suspense account', 'errors', 'error of principle', 'अशुद्धि', 'त्रुटि'],
  'XI.3.concepts': ['financial statement', 'capital expenditure', 'revenue expenditure', 'deferred revenue', 'वित्तीय विवरण'],
  'XI.3.trading-pl': ['final account', 'trading account', 'profit and loss', 'gross profit', 'net profit', 'अंतिम खाते', 'लाभ हानि'],
  'XI.3.balance-sheet': ['balance sheet', 'marshalling', 'आर्थिक चिट्ठा', 'तुलन पत्र'],
  'XI.3.adjustments': ['adjustments in final accounts', 'final accounts with adjustments', 'adjustment', 'outstanding', 'prepaid', 'accrued income', 'closing stock', 'समायोजन'],
  'XI.3.incomplete': ['incomplete record', 'single entry', 'statement of affairs', 'अपूर्ण'],
  'XII.1.fundamentals': ['partnership', 'partnership deed', 'साझेदारी'],
  'XII.1.appropriation': ['appropriation account', 'interest on drawings'],
  'XII.1.goodwill': ['goodwill', 'super profit', 'ख्याति'],
  'XII.1.ratio-change': ['sacrificing ratio', 'gaining ratio', 'profit sharing ratio', 'revaluation', 'लाभ विभाजन अनुपात'],
  'XII.1.admission': ['admission of a partner', 'admission', 'new partner'],
  'XII.1.retirement': ['retirement of a partner', 'retirement'],
  'XII.1.death': ['death of a partner', 'executor'],
  'XII.1.dissolution': ['dissolution', 'realisation account', 'विघटन'],
  'XII.2.issue': ['issue of shares', 'oversubscription', 'share allotment', 'securities premium'],
  'XII.2.forfeiture': ['forfeiture', 'reissue of shares', 'जब्ती'],
  'XII.3.liquidity': ['ratio analysis', 'accounting ratio', 'current ratio', 'quick ratio', 'liquid ratio', 'अनुपात विश्लेषण', 'चालू अनुपात'],
  'XII.3.solvency': ['debt equity', 'proprietary ratio', 'interest coverage', 'solvency'],
  'XII.3.activity': ['turnover ratio', 'inventory turnover', 'receivables turnover'],
  'XII.3.profitability': ['profitability', 'operating ratio', 'net profit ratio', 'return on investment'],
  'XII.4.classification': ['cash flow', 'cash equivalent', 'रोकड़ प्रवाह'],
  'XII.4.preparation': ['cash flow statement', 'indirect method'],
};

/** The accounting cycle runs across many topics, so it has its own short answer. */
export const CYCLE_ID = 'CYCLE';
const CYCLE_ALIASES = ['accounting cycle', 'accounting process', 'लेखांकन चक्र', 'accounting ka chakra'];
const CYCLE: Record<BotLang, { title: string; definition: string[]; example: { q: string; a: string }; check: BotCheck }> = {
  en: {
    title: 'The accounting cycle',
    definition: [
      'The accounting cycle is the set of steps repeated every accounting period, from a transaction to the financial statements.',
      'Transaction → source document → journal → ledger → trial balance → adjustments → financial statements → closing entries.',
    ],
    example: {
      q: 'Ravi buys goods for ₹10,000 cash. Where does this travel?',
      a: 'Cash memo → journal (Purchases A/c Dr. To Cash A/c) → posted to Purchases and Cash accounts in the ledger → their balances go to the trial balance → Purchases appears in the Trading Account.',
    },
    check: {
      question: 'Which step comes immediately after journalising?',
      options: ['Posting to the ledger', 'Preparing the balance sheet', 'Preparing the trial balance', 'Passing closing entries'],
      answer: 'Posting to the ledger',
      why: 'Entries are first recorded in the journal and then posted to ledger accounts.',
    },
  },
  hi: {
    title: 'लेखांकन चक्र',
    definition: ['लेखांकन चक्र वे चरण हैं जो हर लेखा अवधि में सौदे से लेकर वित्तीय विवरण तक दोहराए जाते हैं।', 'सौदा → स्रोत प्रलेख → जर्नल → खाता बही → तलपट → समायोजन → वित्तीय विवरण → अंतिम प्रविष्टियाँ।'],
    example: { q: 'रवि ने ₹10,000 नकद माल खरीदा। यह कहाँ-कहाँ जाएगा?', a: 'कैश मेमो → जर्नल (क्रय खाता नाम, रोकड़ खाते से) → खाता बही में क्रय और रोकड़ खातों में खतौनी → शेष तलपट में → क्रय व्यापारिक खाते में दिखेगा।' },
    check: {
      question: 'जर्नल में लिखने के तुरंत बाद कौन-सा चरण आता है?',
      options: ['खाता बही में खतौनी', 'तुलन पत्र बनाना', 'तलपट बनाना', 'अंतिम प्रविष्टियाँ करना'],
      answer: 'खाता बही में खतौनी',
      why: 'पहले जर्नल में लिखते हैं, फिर खाता बही के खातों में खतौनी करते हैं।',
    },
  },
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
const STOP = new Set(
  'the a an and or of to in on at for is are was were be it this that what which who when where how why do does can i me my you please explain tell define definition meaning about give example kya hai hain ka ki ke ko se mein me par aur batao samjhao matlab क्या है हैं का की के को से में पर और बताओ समझाओ समझाइए मतलब कैसे क्यों होता'.split(
    ' ',
  ),
);
const stem = (w: string) => (/^[a-z]+$/.test(w) && w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
const keywords = (s: string) =>
  norm(s)
    .split(' ')
    .filter(w => w.length > 1 && !STOP.has(w) && !/^\d+$/.test(w))
    .map(stem);
const hasPhrase = (q: string, phrase: string) => {
  const p = norm(phrase);
  // English phrases match whole words (a plural "s" allowed); Devanagari words carry suffixes, so a plain substring is used
  return /^[a-z0-9 ]+$/.test(p) ? new RegExp(`(^| )${p}s?( |$)`).test(q) : q.includes(p);
};

let index: Map<string, Set<string>> | null = null;
function corpus(): Map<string, Set<string>> {
  index ??= new Map(
    CLAUSES.map(c => {
      const g = STUDY[c.id],
        hi = STUDY_HI[c.id];
      return [c.id, new Set(keywords([c.title, TITLE_HI[c.id] ?? '', g?.summary ?? '', ...(g?.mustKnow ?? []), hi?.summary ?? '', ...(hi?.mustKnow ?? [])].join(' ')))];
    }),
  );
  return index;
}

/** Best topic for a question and how sure we are (0–1). An outright topic name is strong; shared words alone are weaker. */
export function classify(question: string): { clause: string | null; confidence: number } {
  const q = norm(question);
  if (CYCLE_ALIASES.some(a => hasPhrase(q, a))) return { clause: CYCLE_ID, confidence: 0.95 };
  const words = keywords(question);
  let named: { clause: string; len: number } | null = null;
  for (const [clause, list] of Object.entries(ALIASES)) for (const a of list) if (hasPhrase(q, a) && (!named || a.length > named.len)) named = { clause, len: a.length };
  if (named) {
    // words the topic never uses lower the confidence: "capital gains tax on crypto" is not a question about capital
    const vocab = corpus().get(named.clause)!;
    const known = words.length ? words.filter(w => vocab.has(w) || ALIASES[named.clause]!.some(a => keywords(a).includes(w))).length / words.length : 1;
    return { clause: named.clause, confidence: Math.round(95 * known) / 100 };
  }
  if (!words.length) return { clause: null, confidence: 0 };
  let best: { clause: string; score: number } | null = null;
  for (const [clause, vocab] of corpus()) {
    const score = words.filter(w => vocab.has(w)).length / words.length;
    if (!best || score > best.score) best = { clause, score };
  }
  // without a topic name, never claim more than 0.65, and a single shared word is not evidence
  const hits = best ? words.filter(w => corpus().get(best.clause)!.has(w)).length : 0;
  return { clause: best && hits ? best.clause : null, confidence: hits >= 2 ? Math.round(best!.score * 65) / 100 : 0 };
}

/** The learner's own sum (several figures plus "calculate / journalise / prepare"): the tutor must not work it out. */
export const asksOwnSum = (question: string): boolean =>
  (question.match(/\d[\d,]*/g)?.length ?? 0) >= 2 && /\b(calculate|find|compute|prepare|journalise|journalize|pass|solve|nikalo|nikaliye|banao)\b|निकाल|ज्ञात|बनाइए|बनाओ|हल कर/i.test(question);

function checkQuestion(clause: string, lang: BotLang, seed: number): BotCheck {
  // Bloom order: definition and example came first, so test understanding and application
  const all = (BLOOM_BANK[clause] ?? []).map((item, i) => ({ item, i }));
  const pool = all.filter(x => x.item[0] === 'U' || x.item[0] === 'A');
  const { item, i } = (pool.length ? pool : all)[seed % (pool.length || all.length)]!;
  const hi = lang === 'hi' ? bloomHindi(clause, i) : undefined;
  const [, question, correct, wrong, why]: BloomItem | readonly [unknown, string, string, readonly string[], string] = item;
  const texts = hi ? { question: hi[0], answer: hi[1], wrong: hi[2], why: hi[3] } : { question, answer: correct, wrong, why };
  const options = [...texts.wrong];
  options.splice(seed % 4, 0, texts.answer);
  return { question: texts.question, options, answer: texts.answer, why: texts.why };
}

export function askTutor(question: string, lang: BotLang, seed = 0): BotReply {
  const text = question.slice(0, QUESTION_MAX).trim();
  if (!text) return { kind: 'UNSURE', reason: 'EMPTY', confidence: 0, clause: null };
  const { clause, confidence } = classify(text);
  if (asksOwnSum(text)) return { kind: 'UNSURE', reason: 'OWN_FIGURES', confidence, clause };
  if (!clause || confidence < CONFIDENCE_MIN) return { kind: 'UNSURE', reason: 'LOW_CONFIDENCE', confidence, clause };
  if (clause === CYCLE_ID) {
    const c = CYCLE[lang];
    return { kind: 'ANSWER', confidence, clause, title: c.title, definition: c.definition, example: c.example, check: c.check };
  }
  const g = lang === 'hi' ? STUDY_HI[clause]! : STUDY[clause]!;
  // lead with the summary, then the notes that share most words with the question
  const words = keywords(text);
  const lines = g.mustKnow
    .map(line => ({ line, n: keywords(line).filter(w => words.includes(w)).length }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 3)
    .map(x => x.line);
  const title = (lang === 'hi' && TITLE_HI[clause]) || clauseById(clause)!.title;
  return { kind: 'ANSWER', confidence, clause, title, definition: [g.summary, ...lines], example: g.example ?? null, check: checkQuestion(clause, lang, seed) };
}

/** A pre-filled email to the developer. Nothing is sent by the app: the learner sees the text and presses send. */
export function reportLink(to: string, r: { question: string; reason: string; confidence: number; clause: string | null; lang: BotLang; at: Date; page: string }): string {
  const body = [
    'The tutor could not answer a question.',
    '',
    `Question: ${r.question.slice(0, QUESTION_MAX)}`,
    `Reason: ${r.reason}`,
    `Confidence: ${r.confidence} (needs ${CONFIDENCE_MIN})`,
    `Closest topic: ${r.clause ?? 'none'}`,
    `Language: ${r.lang}`,
    `Time: ${r.at.toISOString()}`,
    `Page: ${r.page}`,
  ].join('\r\n');
  const address = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(to) ? to : '';
  return `mailto:${address}?subject=${encodeURIComponent('Accounting Universe tutor: unanswered question')}&body=${encodeURIComponent(body)}`;
}
