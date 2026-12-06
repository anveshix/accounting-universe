import { describe, expect, it } from 'vitest';
import { countdownWeeks, daysLeft, errorPatterns, examDateProblem, scoreProblem, weekStart, weeklyPaperSeed, WEEKLY_PAPER_BASE, type Attempt } from '../src';

const DAY = 86_400_000;
const NOW = Date.parse('2026-12-06T12:00:00Z');
const at = (daysAgo: number, clause: string, marks: number, outOf: number, extra: Partial<Attempt> = {}): Attempt => ({
  t: NOW - daysAgo * DAY,
  skill: clause + '-s',
  clause,
  seed: 1,
  mode: 'PRACTICE',
  marks,
  outOf,
  hintsUsed: 0,
  mistakes: [],
  correctParts: marks,
  parts: outOf,
  ...extra,
});

describe('exam countdown: dates (calendar facts checked by hand)', () => {
  it('weeks start on Monday', () => {
    expect(weekStart('2026-12-06')).toBe('2026-11-30'); // Sunday 6 Dec 2026 → Monday 30 Nov
    expect(weekStart('2026-12-07')).toBe('2026-12-07'); // a Monday is its own start
    expect(weekStart('2027-01-01')).toBe('2026-12-28'); // Friday 1 Jan 2027
    expect(weekStart('2024-02-29')).toBe('2024-02-26'); // leap day, Thursday
  });
  it('the weekly paper is the same all week and changes on Monday', () => {
    expect(weeklyPaperSeed('2026-11-30')).toBe(weeklyPaperSeed('2026-12-06'));
    expect(weeklyPaperSeed('2026-12-07')).toBe(weeklyPaperSeed('2026-12-06') + 1);
    expect(weeklyPaperSeed('2027-12-31')).toBeLessThan(1_000_000_000);
    expect(weeklyPaperSeed('2026-12-06')).toBeGreaterThan(WEEKLY_PAPER_BASE);
  });
  it('days left are counted by calendar days', () => {
    expect(daysLeft('2026-12-06', '2026-12-07')).toBe(1);
    expect(daysLeft('2026-12-06', '2027-02-15')).toBe(71); // 25 (Dec) + 31 (Jan) + 15
    expect(daysLeft('2027-02-27', '2027-03-01')).toBe(2); // 2027 is not a leap year
  });
  it('a bad exam date is refused with a sentence', () => {
    expect(examDateProblem('2026-12-06', '2027-02-15')).toBeNull();
    expect(examDateProblem('2026-12-06', '')).toMatch(/Choose the date/);
    expect(examDateProblem('2026-12-06', '2027-02-30')).toMatch(/Choose the date/);
    expect(examDateProblem('2026-12-06', '2026-12-06')).toMatch(/after today/);
    expect(examDateProblem('2026-12-06', '2025-03-01')).toMatch(/after today/);
    expect(examDateProblem('2026-12-06', '2028-03-01')).toMatch(/more than a year/);
    expect(examDateProblem('2026-12-06', '2026-12-01', 'hi')).toMatch(/आज के बाद/);
  });
  it('lists the weeks up to the exam, this week first', () => {
    const w = countdownWeeks('2026-12-06', '2026-12-21'); // Sunday → Monday two weeks later
    expect(w.map(x => x.start)).toEqual(['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21']);
    expect(w.map(x => x.current)).toEqual([true, false, false, false]);
    expect(w[1]!.seed).toBe(weeklyPaperSeed('2026-12-10'));
    expect(countdownWeeks('2026-12-06', '2027-12-01')).toHaveLength(26);
  });
  it('self-marked scores must be whole marks within the paper', () => {
    expect(scoreProblem('62', 80)).toBeNull();
    expect(scoreProblem(' 0 ', 80)).toBeNull();
    expect(scoreProblem('81', 80)).toMatch(/out of 80/);
    expect(scoreProblem('6.5', 80)).toMatch(/whole number/);
    expect(scoreProblem('', 80)).toMatch(/whole number/);
    expect(scoreProblem('90', 80, 'hi')).toMatch(/80 अंकों/);
  });
});

describe('exam countdown: error patterns', () => {
  const attempts = [
    // partnership: last 28 days 3/10 = 30 %; the 28 days before 8/10 = 80 % → down
    at(2, 'XII.1.appropriation', 1, 5, { mistakes: ['Interest on capital left out'] }),
    at(10, 'XII.1.capital', 2, 5, { mistakes: ['Interest on capital left out'], hintsUsed: 1 }),
    at(40, 'XII.1.capital', 8, 10),
    // companies: 9/10 = 90 %, nothing before → new
    at(3, 'XII.2.issue', 4, 4),
    at(5, 'XII.2.forfeiture', 5, 6, { mistakes: ['Forfeited amount credited to capital reserve'] }),
    // outside both windows, or another class: ignored
    at(70, 'XII.2.issue', 0, 10),
    at(1, 'XI.1.intro', 0, 5),
  ];
  const r = errorPatterns({ attempts, now: NOW, cls: 'XII', route: 'OPTION_I_ANALYSIS' });

  it('counts only this class in the last 28 days', () => {
    expect(r.attempts).toBe(4);
    expect(r.fullyRight).toBe(25); // 1 of 4
    expect(r.hinted).toBe(25);
  });
  it('unit accuracy and its change, weakest first, untouched units last', () => {
    expect(r.units.map(u => u.unit)).toEqual(['XII.1', 'XII.2', 'XII.3', 'XII.4']);
    expect(r.units[0]).toMatchObject({ accuracy: 30, previous: 80, change: 'down', attempts: 2 });
    expect(r.units[1]).toMatchObject({ accuracy: 90, previous: null, change: 'new' });
    expect(r.units[2]).toMatchObject({ accuracy: null, change: 'none', attempts: 0 });
  });
  it('recurring mistakes and this week’s focus', () => {
    expect(r.mistakes[0]).toMatchObject({ mistake: 'Interest on capital left out', count: 1 });
    expect(r.mistakes.reduce((s, m) => s + m.count, 0)).toBe(3);
    expect(r.focus).toEqual(['XII.1', 'XII.3']); // weak partnership, then the first unit not started
  });
  it('the computerised route reports its own units', () => {
    const c = errorPatterns({ attempts, now: NOW, cls: 'XII', route: 'OPTION_II_COMPUTERISED' });
    expect(c.units.map(u => u.unit).sort()).toEqual(['XII.1', 'XII.2', 'XII.C']);
  });
  it('an empty device gives an empty report, not NaN', () => {
    const e = errorPatterns({ attempts: [], now: NOW, cls: 'XI', route: 'OPTION_I_ANALYSIS' });
    expect(e.attempts).toBe(0);
    expect(e.fullyRight).toBeNull();
    expect(e.hinted).toBeNull();
    expect(e.units.every(u => u.accuracy === null)).toBe(true);
    expect(e.focus).toHaveLength(2);
  });
});
