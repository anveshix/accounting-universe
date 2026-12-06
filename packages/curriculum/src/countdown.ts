/**
 * Exam countdown: days to the student's first board paper, one board-pattern practice paper per week (the same paper for
 * everyone in that week, so a class can sit it together), and an error-pattern report from the attempts on this device.
 *
 * The exam date is ENTERED BY THE STUDENT (from the official CBSE date sheet); the app never invents one. Paper scores are
 * self-marked against the marking scheme and kept apart from attempts, so they never change mastery levels.
 * Pure: everything is derived from the date, the attempts and the logged scores.
 */
import { bossUnits } from './bonus';
import { clauseById, unitById, type ClassLevel } from './syllabus';
import { mistakeTally, type Attempt, type MistakeTally, type Profile } from './progress';

const DAY = 86_400_000;
const dayNum = (k: string) => Math.floor(Date.parse(k + 'T00:00:00Z') / DAY);
const dayStr = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
const isDay = (k: string) => /^\d{4}-\d{2}-\d{2}$/.test(k) && !Number.isNaN(Date.parse(k + 'T00:00:00Z')) && dayStr(dayNum(k)) === k;

/** Monday-based week number since 1970 (1 January 1970 was a Thursday). */
export const weekIndex = (day: string) => Math.floor((dayNum(day) + 3) / 7);
export const weekStart = (day: string) => dayStr(weekIndex(day) * 7 - 3);
/** The week's paper seed: the same for everyone in that week; an ordinary paper seed (1..999 999 999). */
export const WEEKLY_PAPER_BASE = 700_000_000;
export const weeklyPaperSeed = (day: string) => WEEKLY_PAPER_BASE + weekIndex(day);

/** null when the date is a real calendar date after today (and within about a year); otherwise the sentence to show. */
export function examDateProblem(today: string, exam: string, lang: 'en' | 'hi' = 'en'): string | null {
  const hi = lang === 'hi';
  if (!isDay(exam)) return hi ? 'अपने पहले बोर्ड पेपर की तारीख चुनिए।' : 'Choose the date of your first board exam paper.';
  if (dayNum(exam) <= dayNum(today)) return hi ? 'परीक्षा की तारीख आज के बाद की होनी चाहिए।' : 'The exam date must be after today.';
  if (dayNum(exam) - dayNum(today) > 400) return hi ? 'यह तारीख एक साल से ज़्यादा दूर है। आधिकारिक डेट शीट में वर्ष जाँचिए।' : 'That date is more than a year away. Check the year on the official date sheet.';
  return null;
}
export const daysLeft = (today: string, exam: string) => dayNum(exam) - dayNum(today);

export interface CountdownWeek {
  readonly start: string;
  readonly seed: number;
  readonly current: boolean;
}
/** Weeks from this one up to the exam week (at most 26), each with its paper seed. */
export function countdownWeeks(today: string, exam: string): CountdownWeek[] {
  const out: CountdownWeek[] = [];
  for (let w = weekIndex(today); w <= weekIndex(exam) && out.length < 26; w++) {
    const start = dayStr(w * 7 - 3);
    out.push({ start, seed: WEEKLY_PAPER_BASE + w, current: w === weekIndex(today) });
  }
  return out;
}

export interface PaperScore {
  readonly seed: number;
  readonly marks: number;
  readonly outOf: number;
}
/** null when the self-marked score is usable; otherwise the sentence to show. */
export function scoreProblem(marks: string, outOf: number, lang: 'en' | 'hi' = 'en'): string | null {
  const hi = lang === 'hi';
  if (!/^\d{1,3}$/.test(marks.trim())) return hi ? `अपने अंक लिखिए: 0 से ${outOf} तक की पूर्ण संख्या।` : `Enter the marks you scored: a whole number from 0 to ${outOf}.`;
  if (Number(marks) > outOf) return hi ? `पेपर ${outOf} अंकों का है, इसलिए ${outOf} से ज़्यादा अंक नहीं हो सकते।` : `The paper is out of ${outOf}, so you cannot score more than ${outOf}.`;
  return null;
}

export interface UnitTrend {
  readonly unit: string;
  readonly title: string;
  readonly attempts: number;
  /** % of marks scored in the last window (null: nothing attempted). */
  readonly accuracy: number | null;
  /** the same for the window before it */
  readonly previous: number | null;
  readonly change: 'up' | 'down' | 'same' | 'new' | 'none';
}
export interface ErrorPatterns {
  readonly windowDays: number;
  readonly attempts: number;
  /** % of attempts fully right */
  readonly fullyRight: number | null;
  /** % of attempts in which a hint was used */
  readonly hinted: number | null;
  /** weakest first; units never attempted come last */
  readonly units: readonly UnitTrend[];
  readonly mistakes: readonly MistakeTally[];
  /** up to two units to practise this week: the weakest attempted ones, else ones not started */
  readonly focus: readonly string[];
}
const pct = (n: number, d: number) => (d > 0 ? Math.round((n * 100) / d) : null);

export function errorPatterns(i: { attempts: readonly Attempt[]; now: number; cls: ClassLevel; route: Profile['route']; windowDays?: number }): ErrorPatterns {
  const win = i.windowDays ?? 28;
  const from = i.now - win * DAY,
    before = from - win * DAY;
  const unitOf = (a: Attempt) => clauseById(a.clause)?.unit;
  const units = bossUnits(i.cls, i.route).map(u => u.id);
  const recent = i.attempts.filter(a => a.t > from && a.t <= i.now && units.includes(unitOf(a) ?? '')),
    older = i.attempts.filter(a => a.t > before && a.t <= from && units.includes(unitOf(a) ?? ''));
  const acc = (xs: readonly Attempt[]) =>
    pct(
      xs.reduce((s, a) => s + a.marks, 0),
      xs.reduce((s, a) => s + a.outOf, 0),
    );
  const rows: UnitTrend[] = units.map(u => {
    const now = recent.filter(a => unitOf(a) === u),
      prev = older.filter(a => unitOf(a) === u);
    const accuracy = acc(now),
      previous = acc(prev);
    const change = accuracy === null ? 'none' : previous === null ? 'new' : accuracy > previous + 4 ? 'up' : accuracy < previous - 4 ? 'down' : 'same';
    return { unit: u, title: unitById(u)?.title ?? u, attempts: now.length, accuracy, previous, change };
  });
  rows.sort((a, b) => (a.accuracy === null ? 1 : 0) - (b.accuracy === null ? 1 : 0) || (a.accuracy ?? 0) - (b.accuracy ?? 0));
  const weak = rows.filter(r => r.accuracy !== null && r.accuracy < 75).map(r => r.unit);
  const unstarted = rows.filter(r => r.accuracy === null).map(r => r.unit);
  return {
    windowDays: win,
    attempts: recent.length,
    fullyRight: pct(recent.filter(a => a.marks === a.outOf).length, recent.length),
    hinted: pct(recent.filter(a => a.hintsUsed > 0).length, recent.length),
    units: rows,
    mistakes: mistakeTally(recent).slice(0, 5),
    focus: [...weak, ...unstarted].slice(0, 2),
  };
}
