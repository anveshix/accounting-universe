/**
 * Weak-topic practice (कमज़ोर टॉपिक अभ्यास): find a student's weak topics from the answers they have already given, then
 * build a 30- or 50-question practice set that targets them.
 *
 *   • `topicStats`        — one row per syllabus topic: recency-weighted accuracy, accuracy per CBSE band (RU / AP / AEC),
 *                           the weakest band, the student's most common mistakes and a status (weak / shaky / strong / untested).
 *   • `weakTopics`        — the weak and shaky rows, weakest first.
 *   • `quickCheckSet`     — cold start: one objective question per topic, so a new student gets a first diagnosis.
 *   • `buildPracticeSet`  — the 30 / 50 question set: questions are shared out across the weak topics by how weak each one
 *                           is, and inside a topic across the bands (fundamentals first: RU 40 %, AP 30 %, AEC 30 %, with
 *                           extra weight on the band the student is weakest in). It mixes three kinds of question:
 *                             retry   — an objective question the student got wrong before, asked again;
 *                             similar — the same numerical skill they missed, with new numbers (answers recomputed by the
 *                                       engine through the existing generators — never typed in, never guessed);
 *                             fresh   — authored Bloom questions of that topic and band they have not seen yet.
 *   • `summariseSet`      — the score of a finished set by topic and by band.
 *
 * Pure and deterministic: the same attempts and seed always give the same set. No AI call; nothing outside the syllabus,
 * because every question comes from the existing syllabus-tagged generators and the Bloom bank.
 */
import { CLAUSES, UNITS, type ClassLevel } from './syllabus';
import { SKILLS } from './skills';
import { makeQuestion, type Question, type Typology } from './questions';
import { Rng } from './rng';
import type { Attempt, Profile } from './progress';

export const PRACTICE_SIZES = [30, 50] as const;
export type PracticeSize = (typeof PRACTICE_SIZES)[number];
export const BANDS: readonly Typology[] = ['RU', 'AP', 'AEC'];
/** CBSE 2026-27 typology weights, used as the starting mix inside every topic (fundamentals = RU). */
export const BAND_SHARE: Readonly<Record<Typology, number>> = { RU: 0.4, AP: 0.3, AEC: 0.3 };

export type TopicStatus = 'weak' | 'shaky' | 'strong' | 'untested';
export interface BandStat {
  readonly attempts: number;
  /** Recency-weighted share of marks, 0..1; null when the band was never attempted. */
  readonly accuracy: number | null;
}
export interface TopicStat {
  readonly clause: string;
  readonly attempts: number;
  /** Attempts on objective (all-choice) questions. */
  readonly objective: number;
  /** Plain share of marks over every attempt, 0..1; null when untested. */
  readonly raw: number | null;
  /** Recency-weighted accuracy pulled towards 50 % when there is little evidence, 0..1; null when untested. */
  readonly mastery: number | null;
  readonly bands: Readonly<Record<Typology, BandStat>>;
  /** The band clearly below the topic's own mastery, if any. */
  readonly weakestBand: Typology | null;
  readonly status: TopicStatus;
  /** 0 (fine) .. 1 (very weak); 0 for untested topics. */
  readonly weakness: number;
  /** Up to three typical mistakes the student made in this topic, most frequent first. */
  readonly mistakes: readonly string[];
}

/** Below this mastery a topic is weak; below SHAKY it is shaky. The 60 % line of `summariseClauses` sits between them. */
export const WEAK_BELOW = 0.55,
  SHAKY_BELOW = 0.75;
const DECAY = 0.8, // weight of each older answer relative to the next newer one
  PRIOR_N = 1.5, // pseudo-answers at 50 %: one wrong answer is a signal, not a verdict
  PRIOR_P = 0.5,
  HINT_COST = 0.25; // a hint-assisted full mark counts as 75 %

const BAND_OF_SKILL = new Map(SKILLS.map(s => [s.skill, s.typology]));
const isBloomSkill = (skill: string) => skill.startsWith('bl-');

/** Topics of one class, honouring the Option I / Option II split of Class XII. */
export function topicsFor(cls: ClassLevel, route: Profile['route'] = 'OPTION_I_ANALYSIS'): string[] {
  return CLAUSES.filter(c => {
    if (!c.id.startsWith(cls + '.')) return false;
    const unit = UNITS.find(u => u.id === c.unit);
    return !unit || unit.route === 'COMMON' || unit.route === route;
  })
    .map(c => c.id)
    .filter(id => SKILLS.some(s => s.clause === id));
}

const score = (a: Attempt) => {
  const s = a.outOf > 0 ? a.marks / a.outOf : 0;
  return a.hintsUsed > 0 ? s * (1 - HINT_COST) : s;
};

/** Recency-weighted accuracy of a list of attempts (newest weighs most); returns [weighted sum, weight]. */
function weighted(as: readonly Attempt[]): [number, number] {
  const newestFirst = [...as].sort((x, y) => y.t - x.t);
  let sum = 0,
    w = 0,
    k = 1;
  for (const a of newestFirst) {
    sum += k * score(a);
    w += k;
    k *= DECAY;
  }
  return [sum, w];
}

const objectiveCache = new Map<string, boolean>();
/** Is this skill an objective (all-choice) question? Checked once per skill on a sample question. */
export function isObjectiveSkill(skill: string): boolean {
  let v = objectiveCache.get(skill);
  if (v === undefined) {
    v = isBloomSkill(skill) || makeQuestion(skill, 1).parts.every(p => p.kind === 'CHOICE');
    objectiveCache.set(skill, v);
  }
  return v;
}

export function topicStats(attempts: readonly Attempt[], cls: ClassLevel, route: Profile['route'] = 'OPTION_I_ANALYSIS'): TopicStat[] {
  return topicsFor(cls, route).map(clause => {
    const own = attempts.filter(a => a.clause === clause && a.outOf > 0 && BAND_OF_SKILL.has(a.skill));
    const bands = Object.fromEntries(
      BANDS.map(b => {
        const xs = own.filter(a => BAND_OF_SKILL.get(a.skill) === b);
        const [s, w] = weighted(xs);
        return [b, { attempts: xs.length, accuracy: xs.length ? s / w : null }];
      }),
    ) as Record<Typology, BandStat>;
    const tally = new Map<string, number>();
    for (const a of own) for (const m of a.mistakes) tally.set(m, (tally.get(m) ?? 0) + 1);
    const mistakes = [...tally.entries()]
      .sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
      .slice(0, 3)
      .map(x => x[0]);
    if (!own.length) return { clause, attempts: 0, objective: 0, raw: null, mastery: null, bands, weakestBand: null, status: 'untested', weakness: 0, mistakes };
    const [s, w] = weighted(own);
    const mastery = (s + PRIOR_N * PRIOR_P) / (w + PRIOR_N);
    const raw = own.reduce((t, a) => t + a.marks, 0) / own.reduce((t, a) => t + a.outOf, 0);
    const tested = BANDS.filter(b => bands[b].accuracy !== null).sort((x, y) => bands[x].accuracy! - bands[y].accuracy! || BANDS.indexOf(x) - BANDS.indexOf(y));
    const lowest = tested[0];
    const weakestBand = lowest !== undefined && tested.length > 1 && bands[lowest].accuracy! < mastery - 0.05 ? lowest : lowest !== undefined && bands[lowest].accuracy! < WEAK_BELOW ? lowest : null;
    // a topic where no mark was ever lost is never flagged, however little evidence there is
    const lost = own.some(a => score(a) < 1);
    const status: TopicStatus = !lost ? 'strong' : mastery < WEAK_BELOW ? 'weak' : mastery < SHAKY_BELOW ? 'shaky' : 'strong';
    return { clause, attempts: own.length, objective: own.filter(a => isObjectiveSkill(a.skill)).length, raw, mastery, bands, weakestBand, status, weakness: 1 - mastery, mistakes };
  });
}

/** Weak and shaky topics, weakest first (ties: more evidence first, then syllabus order). */
export function weakTopics(stats: readonly TopicStat[]): TopicStat[] {
  const order = new Map(CLAUSES.map((c, i) => [c.id, i]));
  return stats.filter(s => s.status === 'weak' || s.status === 'shaky').sort((a, b) => b.weakness - a.weakness || b.attempts - a.attempts || order.get(a.clause)! - order.get(b.clause)!);
}

// ───────────────────────────── building a set ─────────────────────────────

export type PracticeWhy = 'retry' | 'similar' | 'fresh';
export interface PracticeItem {
  readonly skill: string;
  readonly seed: number;
  readonly clause: string;
  readonly band: Typology;
  readonly bloom?: Question['bloom'];
  readonly why: PracticeWhy;
  readonly objective: boolean;
  /** The question has a Hindi version. */
  readonly hindi: boolean;
}
export interface PracticeSet {
  readonly size: number;
  readonly seed: number;
  /** The topics the set covers, with how many questions each got. */
  readonly topics: readonly { readonly clause: string; readonly count: number; readonly status: TopicStatus; readonly mastery: number | null }[];
  readonly items: readonly PracticeItem[];
  readonly mix: Readonly<Record<Typology, number>>;
}
export type BuildResult = { readonly ok: true; readonly set: PracticeSet } | { readonly ok: false; readonly reason: string; readonly reasonHi: string };

/** Split `total` into whole numbers proportional to `weights` (largest-remainder rule, ties to the earlier index). */
export function apportion(total: number, weights: readonly number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (total <= 0 || sum <= 0) return weights.map(() => 0);
  const exact = weights.map(w => (total * w) / sum);
  const out = exact.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const byRemainder = exact.map((e, i) => ({ i, r: e - Math.floor(e) })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (let k = 0; left > 0; k = (k + 1) % byRemainder.length, left--) out[byRemainder[k]!.i]!++;
  return out;
}

function shuffled<T>(r: Rng, xs: readonly T[]): T[] {
  const o = [...xs];
  for (let i = o.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [o[i], o[j]] = [o[j]!, o[i]!];
  }
  return o;
}

/** a0, b0, a1, b1, … then whatever is left of the longer list. */
const alternate = <T>(a: readonly T[], b: readonly T[]): T[] => {
  const out: T[] = [];
  for (let k = 0; k < Math.max(a.length, b.length); k++) {
    if (k < a.length) out.push(a[k]!);
    if (k < b.length) out.push(b[k]!);
  }
  return out;
};

interface Candidate {
  readonly skill: string;
  readonly seed: number;
  readonly stem: string;
  readonly why: PracticeWhy;
  readonly q: Question;
}

/** Every distinct authored question one Bloom generator can produce, with a seed that produces it. */
const bloomCache = new Map<string, readonly { seed: number; q: Question }[]>();
function bloomItemsOf(skill: string): readonly { seed: number; q: Question }[] {
  const hit = bloomCache.get(skill);
  if (hit) return hit;
  const seen = new Map<string, { seed: number; q: Question }>();
  // the generator maps a seed to one of its items; 600 seeds reach every item of a bank of a few dozen many times over
  for (let seed = 1; seed <= 600; seed++) {
    const q = makeQuestion(skill, seed);
    if (!seen.has(q.stem)) seen.set(q.stem, { seed, q });
  }
  const out = [...seen.values()];
  bloomCache.set(skill, out);
  return out;
}

/**
 * Candidates for one topic and band, best first:
 *   ① numerical skills the student missed, with new numbers, taking turns with objective questions they answered wrongly;
 *   ② unseen authored questions (Hindi first) taking turns with other numerical skills (new numbers);
 *   ③ objective questions already answered correctly (only if the topic runs out of everything else).
 */
function candidates(clause: string, band: Typology, history: readonly Attempt[], r: Rng): Candidate[] {
  const skills = SKILLS.filter(s => s.clause === clause && s.typology === band).map(s => s.skill);
  const own = history.filter(a => a.clause === clause);
  const lastResult = new Map<string, boolean>(); // stem → was the latest answer to it fully right?
  for (const a of [...own].sort((x, y) => x.t - y.t)) {
    if (!isObjectiveSkill(a.skill) || !BAND_OF_SKILL.has(a.skill)) continue;
    lastResult.set(makeQuestion(a.skill, a.seed).stem, a.marks === a.outOf);
  }
  const retry: Candidate[] = [],
    fresh: Candidate[] = [],
    known: Candidate[] = [];
  for (const skill of skills.filter(isBloomSkill)) {
    for (const { seed, q } of bloomItemsOf(skill)) {
      const was = lastResult.get(q.stem);
      if (was === false) retry.push({ skill, seed, stem: q.stem, why: 'retry', q });
      else if (was === undefined) fresh.push({ skill, seed, stem: q.stem, why: 'fresh', q });
      else known.push({ skill, seed, stem: q.stem, why: 'fresh', q });
    }
  }
  // numerical (and other non-Bloom) skills: new numbers every time, so they never run out; seeds already used are skipped
  const usedSeeds = new Set(own.map(a => `${a.skill}#${a.seed}`));
  const missRate = (skill: string) => {
    const xs = own.filter(a => a.skill === skill);
    return xs.length ? 1 - xs.reduce((t, a) => t + score(a), 0) / xs.length : 0;
  };
  const generated = skills.filter(s => !isBloomSkill(s));
  const missed = generated.filter(s => missRate(s) > 0.25).sort((a, b) => missRate(b) - missRate(a) || a.localeCompare(b));
  const others = generated.filter(s => !missed.includes(s));
  const variants = (pool: readonly string[], n: number, why: PracticeWhy): Candidate[] => {
    const out: Candidate[] = [];
    for (let k = 0; pool.length && out.length < n && k < n * 8; k++) {
      const skill = pool[k % pool.length]!;
      const seed = r.int(1, 999_999);
      if (usedSeeds.has(`${skill}#${seed}`)) continue;
      usedSeeds.add(`${skill}#${seed}`);
      const q = makeQuestion(skill, seed);
      out.push({ skill, seed, stem: q.stem, why, q });
    }
    return out;
  };
  const byHindi = shuffled(r, fresh).sort((a, b) => Number(!!b.q.hi) - Number(!!a.q.hi));
  // unseen authored questions and new-number numericals take turns, so an Apply rung is never only one kind
  const other = variants(others, 12, 'fresh');
  const all = [...alternate(variants(missed, 12, 'similar'), shuffled(r, retry)), ...alternate(byHindi, other), ...shuffled(r, known)];
  // two seeds of a generator with few number choices can give the same question: keep the first of each
  const stems = new Set<string>();
  return all.filter(c => !stems.has(c.stem) && !!stems.add(c.stem));
}

const MAX_TOPICS: Readonly<Record<PracticeSize, number>> = { 30: 6, 50: 10 };
const MIN_TOPICS: Readonly<Record<PracticeSize, number>> = { 30: 3, 50: 5 };
const MIN_PER_TOPIC = 3;

const NO_DATA = {
  reason: 'Answer a few objective questions first (the quick check takes about 10 minutes), then your weak topics can be found.',
  reasonHi: 'पहले कुछ वस्तुनिष्ठ प्रश्नों के उत्तर दीजिए (त्वरित जाँच में लगभग 10 मिनट लगते हैं), फिर आपके कमज़ोर टॉपिक पहचाने जा सकेंगे।',
};

export function buildPracticeSet(o: { attempts: readonly Attempt[]; cls: ClassLevel; route?: Profile['route']; size: PracticeSize; seed: number; focus?: readonly string[] }): BuildResult {
  const stats = topicStats(o.attempts, o.cls, o.route);
  const tested = stats.filter(s => s.status !== 'untested');
  if (!tested.length) return { ok: false, ...NO_DATA };
  const r = new Rng(o.seed);
  // 1. which topics: the chosen focus, else weak and shaky ones, topped up with the least-mastered tested topics
  let picked: TopicStat[];
  if (o.focus?.length) picked = o.focus.map(c => stats.find(s => s.clause === c)).filter((s): s is TopicStat => !!s);
  else {
    picked = weakTopics(stats).slice(0, MAX_TOPICS[o.size]);
    const rest = tested.filter(s => !picked.includes(s)).sort((a, b) => a.mastery! - b.mastery! || a.clause.localeCompare(b.clause));
    while (picked.length < Math.min(MIN_TOPICS[o.size], tested.length)) picked.push(rest.shift()!);
  }
  if (!picked.length) return { ok: false, ...NO_DATA };

  // 2. candidates per topic and band, then share the questions out (weaker topic → more questions, at least 3 each)
  const pools = new Map(picked.map(t => [t.clause, Object.fromEntries(BANDS.map(b => [b, candidates(t.clause, b, o.attempts, r)])) as Record<Typology, Candidate[]>]));
  const supply = (c: string) => BANDS.reduce((n, b) => n + pools.get(c)![b].length, 0);
  const want = apportion(
    Math.max(0, o.size - MIN_PER_TOPIC * picked.length),
    picked.map(t => 0.25 + t.weakness),
  ).map(n => n + MIN_PER_TOPIC);
  // a topic cannot take more than it can supply; pass the overflow to topics that can, then to other tested topics
  const counts = picked.map((t, i) => Math.min(want[i]!, supply(t.clause)));
  let overflow = o.size - counts.reduce((a, b) => a + b, 0);
  const spare = tested.filter(s => !picked.includes(s)).sort((a, b) => a.mastery! - b.mastery! || a.clause.localeCompare(b.clause));
  while (overflow > 0) {
    const i = picked.findIndex((t, k) => counts[k]! < supply(t.clause));
    if (i >= 0) {
      counts[i]!++;
      overflow--;
      continue;
    }
    const next = spare.shift() ?? stats.find(s => !picked.includes(s));
    if (!next) break;
    picked.push(next);
    pools.set(next.clause, Object.fromEntries(BANDS.map(b => [b, candidates(next.clause, b, o.attempts, r)])) as Record<Typology, Candidate[]>);
    counts.push(0);
  }

  // 3. bands: the whole set keeps the CBSE mix exactly (RU 40 / AP 30 / AEC 30 → 12/9/9 of 30, 20/15/15 of 50); inside a topic
  //    the band the student is weakest in gets extra weight. Greedy fill: each slot goes to the (topic, band) pair furthest
  //    below its proportional target, within the band quotas; a band that runs dry hands its quota to the others.
  const chosen: { item: PracticeItem; t: number }[] = [];
  const stems = new Set<string>();
  const quota = Object.fromEntries(
    BANDS.map((b, i) => [
      b,
      apportion(
        o.size,
        BANDS.map(x => BAND_SHARE[x]),
      )[i]!,
    ]),
  ) as Record<Typology, number>;
  const w = picked.map(t => BANDS.map(b => BAND_SHARE[b] * (t.weakestBand === b ? 1.5 : 1)));
  const target = picked.map((_, ti) => w[ti]!.map(x => (counts[ti]! * x) / w[ti]!.reduce((p, q) => p + q, 0)));
  const got = picked.map(() => BANDS.map(() => 0));
  const left = [...counts];
  const draw = (ti: number, b: Typology): boolean => {
    const pool = pools.get(picked[ti]!.clause)![b];
    while (pool.length) {
      const c = pool.shift()!;
      if (stems.has(c.stem)) continue;
      stems.add(c.stem);
      chosen.push({
        t: ti,
        item: { skill: c.skill, seed: c.seed, clause: picked[ti]!.clause, band: b, why: c.why, objective: isObjectiveSkill(c.skill), hindi: !!c.q.hi, ...(c.q.bloom ? { bloom: c.q.bloom } : {}) },
      });
      return true;
    }
    return false;
  };
  const dry = new Set<string>();
  for (let relax = false; left.some(n => n > 0);) {
    let best: { ti: number; bi: number; gap: number } | null = null;
    picked.forEach((t, ti) => {
      if (left[ti]! <= 0) return;
      BANDS.forEach((b, bi) => {
        if (dry.has(`${ti}|${b}`) || (!relax && quota[b] <= 0)) return;
        const gap = target[ti]![bi]! - got[ti]![bi]!;
        if (!best || gap > best.gap + 1e-9) best = { ti, bi, gap };
      });
    });
    if (!best) {
      if (relax) break; // nothing left anywhere
      relax = true;
      continue;
    }
    const { ti, bi } = best as { ti: number; bi: number };
    const b = BANDS[bi]!;
    if (draw(ti, b)) {
      got[ti]![bi]!++;
      left[ti]!--;
      quota[b]--;
    } else dry.add(`${ti}|${b}`);
  }

  // 4. order: a ladder RU → AP → AEC; inside each rung the topics take turns, and a retry comes last in its topic's turn
  //    so that the student meets a sibling question before the one they missed (spacing)
  const rank: Record<PracticeWhy, number> = { similar: 0, fresh: 1, retry: 2 };
  const items: PracticeItem[] = [];
  for (const b of BANDS) {
    const rung = chosen.filter(c => c.item.band === b);
    const byTopic = picked.map((_, ti) => rung.filter(c => c.t === ti).sort((x, y) => rank[x.item.why] - rank[y.item.why]));
    for (let k = 0; byTopic.some(xs => xs.length > k); k++) for (const xs of byTopic) if (xs[k]) items.push(xs[k]!.item);
  }
  const mix = Object.fromEntries(BANDS.map(b => [b, items.filter(i => i.band === b).length])) as Record<Typology, number>;
  const topics = picked.map(t => ({ clause: t.clause, count: items.filter(i => i.clause === t.clause).length, status: t.status, mastery: t.mastery })).filter(t => t.count > 0);
  return { ok: true, set: { size: items.length, seed: o.seed, topics, items, mix } };
}

/** Cold start: one objective question per topic of the class (alternating RU and AP), so a first diagnosis is possible. */
export function quickCheckSet(cls: ClassLevel, route: Profile['route'] = 'OPTION_I_ANALYSIS', seed = 1): PracticeItem[] {
  const r = new Rng(seed);
  return topicsFor(cls, route).flatMap((clause, i) => {
    const order: Typology[] = i % 2 ? ['AP', 'RU', 'AEC'] : ['RU', 'AP', 'AEC'];
    for (const band of order) {
      const skill = SKILLS.find(s => s.clause === clause && s.typology === band && isBloomSkill(s.skill))?.skill;
      if (!skill) continue;
      const items = bloomItemsOf(skill);
      const { seed: s, q } = items[r.int(0, items.length - 1)]!;
      return [{ skill, seed: s, clause, band, why: 'fresh' as const, objective: true, hindi: !!q.hi, ...(q.bloom ? { bloom: q.bloom } : {}) }];
    }
    return [];
  });
}

// ───────────────────────────── after the set ─────────────────────────────

export interface SetResult {
  readonly marks: number;
  readonly outOf: number;
}
export interface SetSummary {
  readonly answered: number;
  readonly marks: number;
  readonly outOf: number;
  readonly byTopic: readonly { readonly clause: string; readonly marks: number; readonly outOf: number }[];
  readonly byBand: Readonly<Record<Typology, { readonly marks: number; readonly outOf: number }>>;
  /** Topics scored under 60 % in this set: practise them again. */
  readonly again: readonly string[];
}
export function summariseSet(items: readonly PracticeItem[], results: readonly (SetResult | undefined)[]): SetSummary {
  const done = items.map((it, i) => ({ it, r: results[i] })).filter((x): x is { it: PracticeItem; r: SetResult } => !!x.r);
  const sum = (xs: typeof done) => ({ marks: xs.reduce((t, x) => t + x.r.marks, 0), outOf: xs.reduce((t, x) => t + x.r.outOf, 0) });
  const clauses = [...new Set(items.map(i => i.clause))];
  const byTopic = clauses.map(clause => ({ clause, ...sum(done.filter(x => x.it.clause === clause)) }));
  const byBand = Object.fromEntries(BANDS.map(b => [b, sum(done.filter(x => x.it.band === b))])) as SetSummary['byBand'];
  return { answered: done.length, ...sum(done), byTopic, byBand, again: byTopic.filter(t => t.outOf > 0 && t.marks / t.outOf < 0.6).map(t => t.clause) };
}
