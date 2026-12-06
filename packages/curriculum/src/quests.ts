/**
 * Daily quests: three small goals per day, chosen from the student's OWN history so they push at weak spots, not favourites.
 * Pure and deterministic: a day's quests depend only on attempts made BEFORE that day (they never change mid-day), and progress
 * only on that day's attempts. Nothing extra is stored. Each completed quest pays QUEST_XP once (added in rewards.ts).
 */
import type { Attempt } from './progress';
import { clauseById } from './syllabus';

export const QUEST_XP = 10;
export const QUEST_WEAK_TARGET = 2,
  QUEST_COUNT_TARGET = 5,
  QUEST_CLEAN_TARGET = 3;
const FIRST_CLAUSE = 'XI.2.rules';

export type QuestId = 'weak' | 'count' | 'clean';
export interface Quest {
  readonly id: QuestId;
  readonly title: string;
  readonly target: number;
  readonly progress: number;
  readonly done: boolean;
  readonly doneAt: number | null;
  readonly href: string;
  readonly clause?: string;
  /** For the weak-spot quest: why this topic was picked (the UI words it per language). */
  readonly why?: 'weak' | 'stale' | 'start';
}

const full = (a: Attempt) => a.outOf > 0 && a.marks === a.outOf;
/** The clause to work on today: lowest recent accuracy among clauses answered 2+ times (below 60 %), else the one practised longest ago, else Rules of Dr/Cr. */
export function questClause(prior: readonly Attempt[]): { clause: string; why: 'weak' | 'stale' | 'start' } {
  const by = new Map<string, Attempt[]>();
  for (const a of [...prior].sort((x, y) => x.t - y.t)) by.set(a.clause, [...(by.get(a.clause) ?? []), a]);
  let weak: { clause: string; acc: number } | null = null;
  for (const [clause, list] of by) {
    if (list.length < 2 || !clauseById(clause)) continue;
    const recent = list.slice(-10),
      out = recent.reduce((s, a) => s + a.outOf, 0);
    const acc = out === 0 ? 0 : recent.reduce((s, a) => s + a.marks, 0) / out;
    if (acc < 0.6 && (!weak || acc < weak.acc || (acc === weak.acc && clause < weak.clause))) weak = { clause, acc };
  }
  if (weak) return { clause: weak.clause, why: 'weak' };
  let stale: { clause: string; t: number } | null = null;
  for (const [clause, list] of by) {
    const t = list[list.length - 1]!.t;
    if (clauseById(clause) && (!stale || t < stale.t)) stale = { clause, t };
  }
  return stale ? { clause: stale.clause, why: 'stale' } : { clause: FIRST_CLAUSE, why: 'start' };
}

/** Today's quests. `prior` = attempts before the day started; `today` = attempts made today. */
export function questsFor(prior: readonly Attempt[], today: readonly Attempt[]): Quest[] {
  const pick = questClause(prior),
    title = clauseById(pick.clause)?.title ?? pick.clause;
  const defs: { id: QuestId; title: string; target: number; href: string; clause?: string; why?: NonNullable<Quest['why']>; counts: (a: Attempt) => boolean }[] = [
    {
      id: 'weak',
      clause: pick.clause,
      why: pick.why,
      href: `#/rescue/${pick.clause}`,
      target: QUEST_WEAK_TARGET,
      counts: a => a.clause === pick.clause && full(a),
      title:
        pick.why === 'weak'
          ? `Fix a weak spot: get ${QUEST_WEAK_TARGET} questions on “${title}” fully right`
          : pick.why === 'stale'
            ? `Revisit “${title}”: get ${QUEST_WEAK_TARGET} questions fully right`
            : `Start with “${title}”: get ${QUEST_WEAK_TARGET} questions fully right`,
    },
    { id: 'count', href: '#/practice', target: QUEST_COUNT_TARGET, counts: () => true, title: `Answer ${QUEST_COUNT_TARGET} questions (any topic)` },
    { id: 'clean', href: '#/trainer', target: QUEST_CLEAN_TARGET, counts: a => full(a) && a.hintsUsed === 0, title: `${QUEST_CLEAN_TARGET} answers fully right with no hints` },
  ];
  const sorted = [...today].sort((a, b) => a.t - b.t);
  return defs.map(d => {
    let n = 0,
      doneAt: number | null = null;
    for (const a of sorted)
      if (d.counts(a)) {
        n++;
        if (n === d.target) doneAt = a.t;
      }
    const { counts: _c, ...rest } = d;
    return { ...rest, progress: Math.min(n, d.target), done: doneAt !== null, doneAt };
  });
}
