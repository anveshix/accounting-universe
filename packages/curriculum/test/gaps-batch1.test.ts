import { describe, expect, it } from 'vitest';
import { Machine } from '../../engine/src';
import { CLAUSES, ERROR_KINDS, PAPER_TIMER, SKILLS, VERIFIED, buildPaper, clockText, elapsedMs, errorReport, onTrack, remainingMs, timePlan, verificationOf } from '../src';

describe('topic picker titles', () => {
  it('no practice topic is called only "Bloom · …": each names its chapter first', () => {
    expect(SKILLS.filter(s => /^Bloom\b/.test(s.title))).toEqual([]);
    const bloom = SKILLS.filter(s => s.skill.startsWith('bl-'));
    expect(bloom.length).toBeGreaterThan(100);
    for (const s of bloom) expect(s.title.startsWith(CLAUSES.find(c => c.id === s.clause)!.title + ' · Bloom: '), s.skill).toBe(true);
  });
  it('every title is unique within its topic, so a dropdown never shows two identical lines', () => {
    const seen = new Set<string>();
    for (const s of SKILLS) {
      const k = `${s.clause}|${s.title}`;
      expect(seen.has(k), k).toBe(false);
      seen.add(k);
    }
  });
});

describe('paper clock', () => {
  // hand-worked: 180 min − 10 review = 170 writing; Part A 60/80 → 127.5 → 127, Part B gets the rest, 43
  it('shares the writing time by marks and keeps 10 minutes to check (Class XII)', () => {
    const p = buildPaper({ cls: 'XII', route: 'OPTION_I_ANALYSIS', seed: 4242 });
    const plan = timePlan(p);
    expect(plan.sections).toEqual([
      { part: 'A', marks: 60, minutes: 127 },
      { part: 'B', marks: 20, minutes: 43 },
    ]);
    expect(plan.review).toBe(10);
    expect(plan.total).toBe(180);
  });
  it('a one-part paper gets all the writing time', () => {
    const plan = timePlan({
      minutes: 60,
      questions: [
        { part: 'A', marks: 10 },
        { part: 'A', marks: 5 },
      ] as never,
    });
    expect(plan.sections).toEqual([{ part: 'A', marks: 15, minutes: 50 }]);
  });
  it('reads as h:mm:ss and reaches 0:00:00 only at the end', () => {
    expect(clockText(180 * 60_000)).toBe('3:00:00');
    expect(clockText(3_600_000 + 59 * 60_000 + 7_000)).toBe('1:59:07');
    expect(clockText(1)).toBe('0:00:01');
    expect(clockText(0)).toBe('0:00:00');
    expect(clockText(-5)).toBe('0:00:00');
  });
  it('does not count paused time', () => {
    // started at 0, paused for 10 min in total, now 70 min → 60 min written, 120 left of 180
    const c = { startedAt: 0, pausedMs: 10 * 60_000, pausedAt: null };
    expect(elapsedMs(c, 70 * 60_000)).toBe(60 * 60_000);
    expect(remainingMs(c, 180, 70 * 60_000)).toBe(120 * 60_000);
    // paused now, since minute 70: the clock stands still
    const p = { ...c, pausedAt: 70 * 60_000 };
    expect(elapsedMs(p, 95 * 60_000)).toBe(60 * 60_000);
    expect(remainingMs({ startedAt: 0, pausedMs: 0, pausedAt: null }, 180, 999 * 60_000)).toBe(0);
  });
  it('says which part you should be on', () => {
    const plan = timePlan(buildPaper({ cls: 'XII', route: 'OPTION_I_ANALYSIS', seed: 7 }));
    expect(onTrack(plan, 0)).toBe('A');
    expect(onTrack(plan, 126.9)).toBe('A');
    expect(onTrack(plan, 127)).toBe('B');
    expect(onTrack(plan, 169.9)).toBe('B');
    expect(onTrack(plan, 170)).toBe('REVIEW');
  });
  it('the clock machine refuses what makes no sense, with a reason', () => {
    const m = new Machine(PAPER_TIMER);
    expect(m.why('PAUSE')).toMatch(/not started/);
    expect(m.send('START').ok).toBe(true);
    expect(m.why('START')).toMatch(/already running/);
    expect(m.send('PAUSE').ok).toBe(true);
    expect(m.send('RESUME').ok).toBe(true);
    expect(m.send('EXPIRE').ok).toBe(true);
    expect(m.is('TIME_UP')).toBe(true);
    expect(m.why('RESUME')).toMatch(/Reset/);
    expect(m.send('RESET').ok).toBe(true);
  });
});

describe('report an error', () => {
  it('builds a bilingual report that rebuilds the exact question', () => {
    const text = errorReport({
      kind: 'ANSWER',
      page: '/practice',
      question: { skill: 'dep-slm', seed: 123, topic: 'Depreciation' },
      note: '  The  answer should be ₹9,000  ',
      when: new Date('2026-12-13T10:00:00Z'),
    });
    expect(text).toBe(
      [
        'Accounting Universe — error report (त्रुटि रिपोर्ट)',
        'Problem (समस्या): The answer marked correct is wrong (सही बताया गया उत्तर गलत है)',
        'Page (पेज): #/practice',
        'Question (प्रश्न): Depreciation — code dep-slm, seed 123',
        'Details (विवरण): The answer should be ₹9,000',
        'Date (तारीख): 2026-12-13',
      ].join('\n'),
    );
  });
  it('works without a question and caps a long note', () => {
    const text = errorReport({ kind: 'BUG', page: 'study/XII', note: 'x'.repeat(900), when: new Date('2027-01-02T00:00:00Z') });
    expect(text).toContain('Page (पेज): #/study/XII');
    expect(text).not.toContain('Question');
    expect(text.split('\n').find(l => l.startsWith('Details'))!.length).toBe('Details (विवरण): '.length + 500);
  });
  it('every kind has English and Hindi', () => {
    for (const k of ERROR_KINDS) {
      expect(k.en.trim()).not.toBe('');
      expect(k.hi).toMatch(/[ऀ-ॿ]/);
    }
  });
});

describe('teacher verification', () => {
  it('is empty until a teacher fills it in (never on their behalf)', () => {
    expect(Object.keys(VERIFIED)).toEqual([]);
    expect(verificationOf('XII.2.admission')).toBeUndefined();
  });
  it('maps a topic to its unit', () => {
    expect('XII.2.admission'.split('.').slice(0, 2).join('.')).toBe('XII.2');
  });
});
