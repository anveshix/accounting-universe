import { describe, expect, it } from 'vitest';
import { cardCheck, cleanNick, makeCard, nickProblem, parseCard, rankBoard, selfLeague, weekIndex, type DayXp } from '../src';

const day = (d: string, xp: number): DayXp => ({ day: d, xp });

describe('self league: this week against last week (Monday weeks)', () => {
  // today is Thursday 3 Dec 2026: this week = Mon 30 Nov … ; last week = Mon 23 Nov … Sun 29 Nov
  const days = [day('2026-11-22', 99), day('2026-11-23', 20), day('2026-11-25', 30), day('2026-11-28', 40), day('2026-11-29', 10), day('2026-11-30', 25), day('2026-12-02', 35), day('2026-12-03', 5)];
  const s = selfLeague(days, '2026-12-03');
  it('adds XP week by week', () => {
    expect(s.lastWeek).toEqual({ start: '2026-11-23', xp: 100, active: 4 }); // 20+30+40+10; Sunday 22 Nov belongs to the week before
    expect(s.thisWeek).toEqual({ start: '2026-11-30', xp: 65, active: 3 });
  });
  it('compares the pace fairly (Monday to Thursday of last week)', () => {
    expect(s.lastWeekSoFar).toBe(50); // 20 (Mon) + 30 (Wed)
    expect(s.need).toBe(36);
    expect(s.status).toBe('BEHIND');
  });
  it('status: ahead, level, first week', () => {
    expect(selfLeague([day('2026-11-23', 10), day('2026-11-30', 11)], '2026-11-30').status).toBe('AHEAD');
    expect(selfLeague([day('2026-11-23', 10), day('2026-11-30', 10)], '2026-11-30')).toMatchObject({ status: 'LEVEL', need: 1 });
    expect(selfLeague([day('2026-11-30', 10)], '2026-12-06')).toMatchObject({ status: 'FIRST', need: 0 });
  });
});

describe('league cards', () => {
  it('check letters (worked by hand)', () => {
    expect(cardCheck('AB')).toBe('5H'); // 1×65 + 2×66 = 197 = 5×36 + 17 → "5", "H"
    expect(cardCheck('')).toBe('00');
  });
  it('a card round-trips; typing slips, other weeks and bad shapes are refused with a sentence', () => {
    const w = weekIndex('2026-12-06');
    const code = makeCard({ week: w, nick: 'OWL42', xp: 120, last: 95 });
    expect(code).toMatch(/^L1-\d+-OWL42-120-95-[0-9A-Z]{2}$/);
    expect(parseCard(' ' + code.toLowerCase() + ' ', w)).toEqual({ ok: true, card: { week: w, nick: 'OWL42', xp: 120, last: 95 } });
    const slip = code.replace('-120-', '-129-');
    expect(parseCard(slip, w)).toMatchObject({ ok: false, problem: expect.stringMatching(/typing mistake/) });
    expect(parseCard(code, w + 1)).toMatchObject({ ok: false, problem: expect.stringMatching(/another week/) });
    expect(parseCard('hello', w)).toMatchObject({ ok: false, problem: expect.stringMatching(/not a league card/) });
    expect(parseCard('hello', w, 'hi')).toMatchObject({ ok: false, problem: expect.stringMatching(/लीग कार्ड नहीं/) });
  });
  it('the example in the refusal is itself a valid card', () => {
    const ex = /looks like (\S+)\.$/.exec((parseCard('x', 1) as { problem: string }).problem)![1]!;
    expect(parseCard(ex, Number(ex.split('-')[1]))).toMatchObject({ ok: true });
  });
  it('nicknames: 2–12 letters or digits, cleaned', () => {
    expect(cleanNick('owl 42!')).toBe('OWL42');
    expect(nickProblem('OWL42')).toBeNull();
    expect(nickProblem('A')).toMatch(/real name/);
    expect(nickProblem('')).toMatch(/2 to 12/);
  });
});

describe('class board: ranked by improvement, not by raw XP', () => {
  const w = 2970;
  const rows = rankBoard([
    { week: w, nick: 'OWL', xp: 300, last: 290 }, // +10
    { week: w, nick: 'FOX', xp: 80, last: 20 }, // +60
    { week: w, nick: 'CAT', xp: 50, last: 0 }, // +50
    { week: w, nick: 'OWL', xp: 340, last: 290 }, // a newer OWL card replaces the old one: +50, more XP than CAT
    { week: w, nick: 'BEE', xp: 50, last: 0 }, // same as CAT: shares its rank
  ]);
  it('one row per nickname, biggest gain first, ties share a rank', () => {
    expect(rows.map(r => [r.rank, r.nick, r.gain])).toEqual([
      [1, 'FOX', 60],
      [2, 'OWL', 50],
      [3, 'BEE', 50],
      [3, 'CAT', 50],
    ]);
  });
  it('an empty board is empty', () => expect(rankBoard([])).toEqual([]));
});
