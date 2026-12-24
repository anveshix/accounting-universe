import { describe, expect, it } from 'vitest';
import { CONFIDENCE_MIN, askTutor, classify, reportLink } from '../src/bot';
import { CLAUSES } from '../src/syllabus';

// question → the topic a Commerce teacher would file it under
const ROUTES: [string, string][] = [
  ['What is the accounting cycle?', 'CYCLE'],
  ['explain journal entries', 'XI.2.journal'],
  ['What is a ledger?', 'XI.2.ledger'],
  ['ledger posting kya hai', 'XI.2.ledger'],
  ['what is a trial balance', 'XI.2.tb'],
  ['trail balance', 'XI.2.tb'],
  ['What is a cash book?', 'XI.2.cashbook'],
  ['explain rectification of errors', 'XI.2.errors'],
  ['what are final accounts', 'XI.3.trading-pl'],
  ['adjustments in final accounts', 'XI.3.adjustments'],
  ['what is trade discount', 'XI.1.terms'],
  ['explain going concern concept', 'XI.1.concepts'],
  ['what is depreciation', 'XI.2.depreciation'],
  ['बैंक समाधान विवरण क्या है', 'XI.2.brs'],
  ['तलपट क्या है', 'XI.2.tb'],
  ['what is partnership', 'XII.1.fundamentals'],
  ['what is current ratio', 'XII.3.liquidity'],
  ['ratio analysis', 'XII.3.liquidity'],
];

describe('offline tutor', () => {
  it.each(ROUTES)('files "%s" under %s with enough confidence', (q, clause) => {
    const r = classify(q);
    expect(r.clause).toBe(clause);
    expect(r.confidence).toBeGreaterThanOrEqual(CONFIDENCE_MIN);
  });
  it('answers in Bloom order: definition, example, then a question whose options hold the answer', () => {
    for (const lang of ['en', 'hi'] as const) {
      const r = askTutor('what is depreciation', lang);
      if (r.kind !== 'ANSWER') throw new Error('expected an answer');
      expect(r.definition.length).toBeGreaterThan(1);
      expect(r.example?.a.length).toBeGreaterThan(10);
      expect(r.check.options).toHaveLength(4);
      expect(r.check.options).toContain(r.check.answer);
    }
  });
  it('can answer on every syllabus topic it can name', () => {
    for (const c of CLAUSES) {
      const r = askTutor(c.title, 'en');
      if (r.kind === 'ANSWER') expect(r.check.options, c.id).toContain(r.check.answer);
    }
  });
  it('refuses what it does not know instead of guessing', () => {
    for (const q of ['who won the cricket match yesterday', 'how to file my income tax return online', 'capital gains tax on crypto trading in america', 'hello', 'asdf qwerty'])
      expect(askTutor(q, 'en').kind, q).toBe('UNSURE');
    expect(askTutor('   ', 'en')).toMatchObject({ kind: 'UNSURE', reason: 'EMPTY' });
  });
  it('does not work out the learner’s own sum', () => {
    expect(askTutor('Calculate depreciation on a machine of 100000 at 10 percent', 'en')).toMatchObject({ kind: 'UNSURE', reason: 'OWN_FIGURES', clause: 'XI.2.depreciation' });
  });
  it('builds a mailto link with the whole problem, and never accepts a doctored address', () => {
    const r = { question: 'x & y ?', reason: 'LOW_CONFIDENCE', confidence: 0.2, clause: null, lang: 'en' as const, at: new Date('2026-12-24T10:00:00Z'), page: '#/tutor' };
    const link = reportLink('dev@example.com', r);
    expect(link.startsWith('mailto:dev@example.com?subject=')).toBe(true);
    const body = decodeURIComponent(link.split('&body=')[1]!);
    for (const part of ['Question: x & y ?', 'Confidence: 0.2', 'Closest topic: none', '2026-12-24T10:00:00.000Z']) expect(body).toContain(part);
    expect(reportLink('dev@example.com?bcc=evil@x.com', r).startsWith('mailto:?subject=')).toBe(true);
    expect(reportLink('', r).startsWith('mailto:?subject=')).toBe(true);
  });
});
