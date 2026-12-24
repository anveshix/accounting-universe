/**
 * The clock for a practice paper — pure, so the plan and the countdown can be proved by tests.
 *
 * CBSE gives 3 hours of writing time (plus 15 minutes of reading time before it, which this clock does not count).
 * The plan keeps the last REVIEW_MINUTES for checking and shares the rest between Part A and Part B by marks,
 * so a 60 + 20 mark Class XII paper gets 127 + 43 minutes, and 10 minutes to check.
 */
import type { Paper } from './paper';

export const REVIEW_MINUTES = 10;
export interface SectionTime {
  readonly part: 'A' | 'B';
  readonly marks: number;
  readonly minutes: number;
}
export interface TimePlan {
  readonly sections: readonly SectionTime[];
  readonly review: number;
  readonly total: number;
}

/** Minutes for each part, by marks (whole minutes; the last part takes what rounding leaves). */
export function timePlan(p: Pick<Paper, 'minutes' | 'questions'>): TimePlan {
  const parts = (['A', 'B'] as const).map(part => ({ part, marks: p.questions.filter(q => q.part === part).reduce((s, q) => s + q.marks, 0) })).filter(x => x.marks > 0);
  const total = parts.reduce((s, x) => s + x.marks, 0);
  const writing = Math.max(0, p.minutes - REVIEW_MINUTES);
  let used = 0;
  const sections = parts.map((x, i) => {
    const minutes = i === parts.length - 1 ? writing - used : Math.floor((writing * x.marks) / total);
    used += minutes;
    return { ...x, minutes };
  });
  return { sections, review: p.minutes - writing, total: p.minutes };
}

/** What the clock has stored: when it started, how long it has been paused in total, and since when it is paused now. */
export interface ClockState {
  readonly startedAt: number;
  readonly pausedMs: number;
  readonly pausedAt: number | null;
}

/** Milliseconds of writing time used so far (a pause does not count). */
export function elapsedMs(c: ClockState, now: number): number {
  const end = c.pausedAt ?? now;
  return Math.max(0, end - c.startedAt - c.pausedMs);
}
/** Milliseconds left, never below zero. */
export const remainingMs = (c: ClockState, totalMinutes: number, now: number): number => Math.max(0, totalMinutes * 60_000 - elapsedMs(c, now));

/** "2:59:07" — hours, minutes, seconds; rounds a part second up, so the clock reads 0:00:00 only when time is really up. */
export function clockText(ms: number): string {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  const hh = Math.floor(s / 3600),
    mm = Math.floor((s % 3600) / 60),
    ss = s % 60;
  return `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

/** Where the student should be by now: the part whose share of time is running, or REVIEW in the last minutes. */
export function onTrack(plan: TimePlan, elapsedMinutes: number): 'A' | 'B' | 'REVIEW' {
  let t = 0;
  for (const s of plan.sections) {
    t += s.minutes;
    if (elapsedMinutes < t) return s.part;
  }
  return 'REVIEW';
}
