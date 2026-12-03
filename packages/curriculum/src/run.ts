/**
 * Daily Ledger Run: one short, complete study session a day (5–8 minutes).
 *   ① warm-up: the skill most overdue for revision (SM-2), else the recommended next skill
 *   ② speed round: RUN_SPEED_COUNT debit/credit cards (combo meter applies)
 *   ③ boss: Class XI → an Error Detective case; Class XII → one Board-mode question on a second skill
 *   ④ reward + stop cue + tomorrow's focus
 * Pure and deterministic: the plan depends only on the attempt history, the local day and the round number, so the same
 * day gives the same run (fair to share in class) and "one more round" gives fresh questions.
 */
import { clauseById, type ClassLevel } from './syllabus';
import { dueReviews } from './review';
import { nextSkill, type Attempt, type Profile } from './progress';
import { SKILLS } from './questions';
import { generateTrainerItems, type TrainerItem } from './trainer';
import { questClause } from './quests';

export const RUN_SPEED_COUNT = 5;
/** Paid once per day for the first completed run (a seen event `daily-run` / `example`, see rewards.ts). */
export const RUN_XP = 15;
export const RUN_LAB = 'daily-run';

export interface RunPlan {
  readonly day: string;
  readonly round: number;
  readonly seed: number;
  readonly warmup: { readonly skill: string; readonly seed: number; readonly why: 'due' | 'next' };
  readonly speed: readonly TrainerItem[];
  readonly boss: { readonly kind: 'detective'; readonly seed: number } | { readonly kind: 'question'; readonly skill: string; readonly seed: number };
  /** Topic to look forward to tomorrow (the quest topic once today's answers are in). */
  readonly tomorrow: { readonly clause: string; readonly title: string };
}

/** Day number since 1970 for a local day key (YYYY-MM-DD). */
const dayNum = (k: string) => Math.floor(Date.parse(k + 'T00:00:00Z') / 86400000);

export function planRun(i: { attempts: readonly Attempt[]; now: number; day: string; cls: ClassLevel; route: Profile['route']; round?: number }): RunPlan {
  const round = i.round ?? 0,
    seed = dayNum(i.day) * 10 + round; // deterministic per (day, round)
  const inClass = (clause: string) => clause.startsWith(i.cls + '.') && !(i.cls === 'XII' && i.route === 'OPTION_II_COMPUTERISED' && /^XII\.[34]\./.test(clause));
  const due = dueReviews(i.attempts, i.now).find(c => inClass(c.clause) && SKILLS.some(s => s.skill === c.skill));
  const warmSkill = due?.skill ?? nextSkill(i.attempts, i.cls, i.route);
  const warmup = { skill: warmSkill, seed: seed + 1, why: due ? ('due' as const) : ('next' as const) };
  const speed = generateTrainerItems(RUN_SPEED_COUNT, seed + 2);
  let boss: RunPlan['boss'];
  if (i.cls === 'XI') boss = { kind: 'detective', seed: seed + 3 };
  else {
    const pool = SKILLS.filter(s => inClass(s.clause) && s.skill !== warmSkill && s.typology !== 'RU');
    boss = { kind: 'question', skill: pool[seed % pool.length]!.skill, seed: seed + 3 };
  }
  const t = questClause(i.attempts.filter(a => inClass(a.clause)));
  const clause = i.cls === 'XII' && t.why === 'start' ? (SKILLS.find(s => inClass(s.clause))?.clause ?? t.clause) : t.clause;
  return { day: i.day, round, seed, warmup, speed, boss, tomorrow: { clause, title: clauseById(clause)?.title ?? clause } };
}
