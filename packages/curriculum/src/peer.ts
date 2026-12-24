/**
 * "Explain in 60 seconds": the rules of peer study. Pure (no DOM, no storage, no network).
 * A clip is checked (safety, topic, listed misconceptions), then a classmate scores it on a fixed rubric; only an accurate,
 * on-topic clip earns points. There is deliberately no free-text field between students, so there is no chat to moderate.
 *
 * Honest limit: the checks read the WRITTEN script, not the sound or picture, and catch only the listed misconceptions.
 * The reviewer is the check on the recording itself. Names are self-declared, so points are motivation, not assessment.
 */
import { BLOOM_BANK, bloomHindi } from './bloom';
import { clauseById } from './syllabus';

export const CLIP_MIN_SECONDS = 5;
export const CLIP_MAX_SECONDS = 60;
export const SCRIPT_MIN_WORDS = 20;
export const SCRIPT_MAX_WORDS = 170;
export const CLIP_MAX_BYTES = 12_000_000;
export const NAME_MAX = 30;

// ───────────────────────── the automatic filter ─────────────────────────
export interface Block {
  readonly code: 'LENGTH' | 'SHORT' | 'LONG' | 'CONTACT' | 'ABUSE' | 'OFF_TOPIC' | 'WRONG';
  readonly message: string;
}

const words = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];
const STOP = new Set(
  'the a an and or of to in on at for is are was were be been it its this that these those with as by from which who whom what when where how why not no yes if then than so such can will would should could may might has have had do does did their there they them he she his her we our you your i my me all any each both more most less other another into over under between about also only very same first second one two three four true false following statement correct incorrect example explain called means mean because hai hain ka ki ke ko se me mein par aur ya nahi yeh woh kya कि का की के को से में पर और या है हैं था थे यह वह नहीं एक इस उस जो तो भी लिए साथ द्वारा होता होती होते किया जाता जाती निम्नलिखित कथन सही गलत कौन क्या'.split(
    ' ',
  ),
);
const stem = (w: string) => (/^[a-z]+$/.test(w) && w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
const content = (text: string) =>
  words(text)
    .filter(w => w.length >= 2 && !STOP.has(w))
    .map(stem);

const vocabCache = new Map<string, ReadonlySet<string>>();
/** The words of one syllabus topic, in English and Hindi, taken from its own questions and title. */
export function topicWords(clause: string): ReadonlySet<string> {
  let set = vocabCache.get(clause);
  if (set) return set;
  const texts = [clauseById(clause)?.title ?? ''];
  (BLOOM_BANK[clause] ?? []).forEach(([, question, correct, , why], i) => {
    texts.push(question, correct, why);
    const hi = bloomHindi(clause, i);
    if (hi) texts.push(hi[0], hi[1], hi[3]);
  });
  set = new Set(content(texts.join(' ')));
  vocabCache.set(clause, set);
  return set;
}

const CONTACT: readonly RegExp[] = [
  /(?<![₹\d,.])[6-9]\d{4}[\s-]?\d{5}(?![\d,])/,
  /[\w.+-]+@[\w-]+\.\w{2,}/,
  /https?:\/\/|www\./i,
  /(^|\s)@[a-z0-9_.]{3,}/i,
  /\b(whats ?app|instagram|insta id|snap ?chat|telegram|discord|my (phone )?number|call me|dm me|message me|text me|follow me|subscribe)\b/i,
  /मेरा नंबर|मुझे (फ़ोन|फोन|मैसेज|कॉल) कर/,
];
const ABUSE = /\b(stupid|idiot|shut up|bloody|fuck\w*|shit|bitch|bastard|chutiya|madarchod|bhenchod|behenchod|gandu|kamina|bsdk)\b|चूतिया|गांडू|कमीन/i;

const MISCONCEPTIONS: readonly { wrong: RegExp; fact: string }[] = [
  { wrong: /trade discount (is|gets) (recorded|shown|entered|posted) (in|into) (the )?(books|journal|ledger)/, fact: 'Trade discount is deducted in the invoice; it is not recorded in the books.' },
  { wrong: /\bdrawings? (is|are) (an? )?(business )?(expense|income)\b/, fact: 'Drawings are not an expense; they reduce the owner’s capital.' },
  { wrong: /\bcapital is (an? )?asset\b/, fact: 'Capital is the owner’s claim on the business, not an asset.' },
  { wrong: /trial balance.{0,40}(proves?|guarantees?).{0,40}(correct|accura|no (errors|mistakes))/, fact: 'A tallied trial balance does not prove that the books are free of errors.' },
  { wrong: /\bprovisions? (is|are) (an )?appropriation/, fact: 'A provision is a charge against profit; a reserve is an appropriation.' },
  { wrong: /depreciation (is|means) (an? )?(cash (outflow|payment|expense)|cash inflow)/, fact: 'Depreciation is a non-cash expense.' },
  { wrong: /\bdebit (always )?(means|is) (an )?(increase|plus)\b/, fact: 'Debit increases assets and expenses but decreases liabilities, capital and revenue.' },
  {
    wrong: /assets? ?(=|equals?|is equal to) ?liabilities ?(-|minus) ?capital|capital ?(=|equals?|is equal to) ?assets? ?(\+|plus) ?liabilit/,
    fact: 'The equation is Assets = Liabilities + Capital.',
  },
  { wrong: /outstanding (expenses?|salary|salaries|rent|wages) (is|are) (an )?asset/, fact: 'An outstanding expense is a liability.' },
  { wrong: /prepaid (expenses?|insurance|rent) (is|are) (a )?liability/, fact: 'A prepaid expense is an asset.' },
];
const NEGATION = /\b(not|never|cannot|wrong|mistake|myth)\b|n['’]t\b|नहीं|गलत/;

export interface ClipInput {
  readonly clause: string;
  readonly script: string;
  readonly seconds: number;
  readonly bytes: number;
}
/** Every reason this clip may not be shared. An empty list means it goes on to peer review, not that it is right. */
export function screenClip(c: ClipInput): Block[] {
  const out: Block[] = [];
  if (!(c.seconds >= CLIP_MIN_SECONDS && c.seconds <= CLIP_MAX_SECONDS + 1)) out.push({ code: 'LENGTH', message: `The recording must be ${CLIP_MIN_SECONDS} to ${CLIP_MAX_SECONDS} seconds long.` });
  if (c.bytes > CLIP_MAX_BYTES) out.push({ code: 'LENGTH', message: 'The file is too large. Record it here, or choose a smaller video.' });
  const all = words(c.script);
  if (all.length < SCRIPT_MIN_WORDS) out.push({ code: 'SHORT', message: `Write what you say in the clip: at least ${SCRIPT_MIN_WORDS} words.` });
  if (all.length > SCRIPT_MAX_WORDS) out.push({ code: 'LONG', message: `That is more than anyone can say in a minute (at most ${SCRIPT_MAX_WORDS} words).` });
  if (CONTACT.some(r => r.test(c.script))) out.push({ code: 'CONTACT', message: 'Remove phone numbers, emails, links, usernames and requests to contact or follow you.' });
  if (ABUSE.test(c.script)) out.push({ code: 'ABUSE', message: 'Rude words are not allowed here.' });
  const topic = topicWords(c.clause),
    said = content(c.script),
    hits = new Set(said.filter(w => topic.has(w)));
  if (!clauseById(c.clause) || (said.length > 0 && (hits.size < 4 || said.filter(w => topic.has(w)).length * 3 < said.length)))
    out.push({ code: 'OFF_TOPIC', message: 'This does not sound like the chosen topic. Explain only that topic, using its accounting words.' });
  for (const sentence of c.script.toLowerCase().split(/[.!?।\n]+/)) {
    if (NEGATION.test(sentence)) continue;
    for (const m of MISCONCEPTIONS) if (m.wrong.test(sentence)) out.push({ code: 'WRONG', message: `Please check this: ${m.fact}` });
  }
  return out;
}

/** The optional AI check returns one of these categories. It can only block; it can never approve a clip. */
export type AiVerdict = 'OK' | 'OFF_TOPIC' | 'WRONG' | 'UNSAFE' | 'UNSURE' | 'NOT_CHECKED';
export const aiBlock = (v: AiVerdict): string | null =>
  v === 'OFF_TOPIC'
    ? 'The AI check says this is not about the chosen topic.'
    : v === 'WRONG'
      ? 'The AI check found an accounting mistake. Compare your script with the study notes.'
      : v === 'UNSAFE'
        ? 'The AI check found something that is not safe to share with classmates.'
        : null;

// ───────────────────────── the peer rubric ─────────────────────────
export const RUBRIC = [
  { id: 'accuracy', label: 'Accurate accounting', levels: ['A mistake changes the answer', 'A small slip', 'Everything said is right'] },
  { id: 'clarity', label: 'Clear to a classmate', levels: ['Hard to follow', 'Partly clear', 'Clear and well ordered'] },
  { id: 'example', label: 'Uses an example, entry or figure', levels: ['None', 'Named but not worked', 'Worked example'] },
  { id: 'focus', label: 'Stays on the topic and matches the script', levels: ['Wanders or differs', 'Mostly', 'Fully'] },
] as const;
export type CriterionId = (typeof RUBRIC)[number]['id'];
export type Scores = Readonly<Record<CriterionId, 0 | 1 | 2>>;
export const PASS_TOTAL = 6;
export const FULL_TOTAL = RUBRIC.length * 2;

export interface Review {
  readonly reviewer: string;
  readonly scores: Scores;
  /** The reviewer saw or heard something unsafe or unrelated in the recording. */
  readonly flagged: boolean;
  readonly at: number;
}
export const totalOf = (s: Scores): number => RUBRIC.reduce((n, r) => n + s[r.id], 0);
export const approved = (r: Review): boolean => !r.flagged && r.scores.accuracy === 2 && r.scores.focus === 2 && totalOf(r.scores) >= PASS_TOTAL;
export const sameName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

// ───────────────────────── points and badges (derived, never stored) ─────────────────────────
export const CLIP_POINTS = 20;
export const FULL_MARKS_BONUS = 10;
export interface ScoredClip {
  readonly clause: string;
  readonly mine: boolean;
  readonly review?: Review | undefined;
}
export const PEER_BADGES = [
  { id: 'explainer', title: 'First explainer', how: 'One explanation approved by a classmate' },
  { id: 'full-marks', title: 'Crystal clear', how: 'Full marks on 3 different topics' },
  { id: 'guide', title: 'Topic guide', how: 'Approved explanations on 5 different topics' },
] as const;
/** One award per topic (the best one), so repeating an easy topic earns nothing more. */
export function peerRewards(clips: readonly ScoredClip[]): { points: number; topics: number; badges: string[] } {
  const best = new Map<string, number>();
  for (const c of clips) {
    if (!c.mine || !c.review || !approved(c.review)) continue;
    const pts = CLIP_POINTS + (totalOf(c.review.scores) === FULL_TOTAL ? FULL_MARKS_BONUS : 0);
    best.set(c.clause, Math.max(best.get(c.clause) ?? 0, pts));
  }
  const all = [...best.values()];
  const badges: string[] = [];
  if (all.length >= 1) badges.push('explainer');
  if (all.filter(p => p === CLIP_POINTS + FULL_MARKS_BONUS).length >= 3) badges.push('full-marks');
  if (all.length >= 5) badges.push('guide');
  return { points: all.reduce((a, b) => a + b, 0), topics: all.length, badges };
}

// ───────────────────────── files passed between classmates (always treated as untrusted) ─────────────────────────
export interface ClipMeta {
  readonly id: string;
  readonly clause: string;
  readonly author: string;
  readonly script: string;
  readonly seconds: number;
  readonly createdAt: number;
  readonly mime: string;
}
export type Parsed<T> = { ok: true; value: T } | { ok: false; why: string };
const MIME = /^(video|audio)\/(webm|mp4|ogg|quicktime)(;[\w=., "-]{0,80})?$/;
const ID = /^[a-z0-9-]{8,64}$/i;
const obj = (x: unknown): Record<string, unknown> | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : null);
const str = (x: unknown, max: number): x is string => typeof x === 'string' && x.trim().length > 0 && x.length <= max;
const json = (text: string): Record<string, unknown> | null => {
  try {
    return obj(JSON.parse(text));
  } catch {
    return null;
  }
};

export const clipFile = (meta: ClipMeta, media: string): string => JSON.stringify({ format: 'au-clip', v: 1, ...meta, media });
export function parseClipFile(text: string): Parsed<{ meta: ClipMeta; media: string }> {
  const bad = { ok: false as const, why: 'This is not a clip file from Accounting Universe, or it is damaged.' };
  if (text.length > CLIP_MAX_BYTES * 1.5) return { ok: false, why: 'That clip file is too large.' };
  const o = json(text);
  if (!o || o.format !== 'au-clip' || o.v !== 1) return bad;
  const { id, clause, author, script, seconds, createdAt, mime, media } = o;
  if (!str(id, 64) || !ID.test(id) || !str(clause, 60) || !clauseById(clause) || !str(author, NAME_MAX) || !str(script, 2000)) return bad;
  if (typeof seconds !== 'number' || typeof createdAt !== 'number' || !str(mime, 120) || !MIME.test(mime)) return bad;
  if (typeof media !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(media)) return bad;
  return { ok: true, value: { meta: { id, clause, author, script, seconds, createdAt, mime }, media } };
}

export const reviewFile = (clipId: string, r: Review): string => JSON.stringify({ format: 'au-review', v: 1, clipId, ...r });
export function parseReviewFile(text: string): Parsed<{ clipId: string; review: Review }> {
  const bad = { ok: false as const, why: 'This is not a review file from Accounting Universe, or it is damaged.' };
  const o = text.length < 5000 ? json(text) : null;
  if (!o || o.format !== 'au-review' || o.v !== 1) return bad;
  const s = obj(o.scores);
  if (!str(o.clipId, 64) || !str(o.reviewer, NAME_MAX) || typeof o.flagged !== 'boolean' || typeof o.at !== 'number' || !s) return bad;
  if (!RUBRIC.every(c => s[c.id] === 0 || s[c.id] === 1 || s[c.id] === 2)) return bad;
  const scores = Object.fromEntries(RUBRIC.map(c => [c.id, s[c.id]])) as unknown as Scores;
  return { ok: true, value: { clipId: o.clipId, review: { reviewer: o.reviewer, scores, flagged: o.flagged, at: o.at } } };
}
