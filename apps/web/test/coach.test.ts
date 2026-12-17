import { describe, expect, it } from 'vitest';
import { CoachIndex, intentOf, levelFrom, nextSteps, shape } from '../src/coach/engine';
import { buildKb } from '../src/coach/kb';
import { findPlaces, PLACES } from '../src/coach/sitemap';
import { WHO } from '../src/coach/persona';
import { resolve } from '../src/routes';
import type { TopicStat } from '@accounting-universe/curriculum';

const stat = (clause: string, mastery: number | null, status: TopicStat['status'], weakness = 0): TopicStat => ({
  clause,
  attempts: mastery === null ? 0 : 5,
  objective: 0,
  raw: mastery,
  mastery,
  bands: {} as TopicStat['bands'],
  weakestBand: null,
  status,
  weakness,
  mistakes: [],
});

describe('Coach', () => {
  const idx = new CoachIndex();
  it('knows the traditional rules by their own names (hand-written source: the Personal/Real/Nominal rules)', () => {
    const top = idx.search('personal real nominal golden rules')[0]!.entry;
    expect(top.id).toBe('rules.traditional');
    expect(top.points.join(' ')).toMatch(/Debit the receiver, Credit the giver/);
    expect(top.points.join(' ')).toMatch(/Debit what comes in, Credit what goes out/);
    expect(top.points.join(' ')).toMatch(/Debit all expenses and losses, Credit all incomes and gains/);
  });
  it('finds syllabus topics, with typos and Hinglish', () => {
    expect(idx.search('deprecation').some(h => /depreciation/i.test(h.entry.title + h.entry.summary))).toBe(true);
    expect(idx.search('saajhedari').length).toBeGreaterThan(0);
    expect(idx.search('goodwill valuation').length).toBeGreaterThan(0);
  });
  it('returns nothing for noise, and covers every study guide', () => {
    expect(idx.search('   ')).toEqual([]);
    expect(buildKb().filter(e => e.id.startsWith('study.')).length).toBeGreaterThan(30);
  });
  it('reads intent', () => {
    expect(intentOf('quiz me')).toBe('quiz');
    expect(intentOf('what should I study next?')).toBe('plan');
    expect(intentOf('my level')).toBe('level');
    expect(intentOf('what is a quiz')).toBe('ask');
    expect(intentOf('hello')).toBe('hello');
    expect(intentOf('what is goodwill')).toBe('ask');
  });
  it('level: needs evidence before it says anything above starter', () => {
    expect(levelFrom([stat('a', 0.9, 'strong'), stat('b', null, 'untested')]).level).toBe('starter');
    const mk = (m: number) => ['a', 'b', 'c', 'd'].map(c => stat(c, m, m >= 0.75 ? 'strong' : m >= 0.55 ? 'shaky' : 'weak'));
    expect(levelFrom(mk(0.4)).level).toBe('starter');
    expect(levelFrom(mk(0.65)).level).toBe('building');
    expect(levelFrom(mk(0.9)).level).toBe('confident');
  });
  it('answers are shaped to the level', () => {
    const e = idx.search('rules of debit and credit')[0]!.entry;
    const a = shape(e, 'starter'),
      c = shape(e, 'confident');
    expect(a.lines.join('\n')).toMatch(/Example:|Debit/);
    expect(c.lines.join('\n')).toMatch(/Marks are lost by/);
    expect(a.tip).not.toBe(c.tip);
  });
  it('next steps: weakest first, then untested, then a stretch', () => {
    const s = nextSteps([stat('x', 0.3, 'weak', 0.9), stat('y', 0.6, 'shaky', 0.4), stat('z', null, 'untested')], c => c);
    expect(s.map(x => x.label)).toEqual(['x', 'y', 'z']);
    expect(s[0]!.href).toBe('#/weak/x');
    expect(nextSteps([stat('x', 0.9, 'strong')], c => c)[0]!.href).toBe('#/paper');
  });

  it('every place the guide can send a student to is a real route', () => {
    for (const p of PLACES) {
      const path = p.href.replace(/^#\/?/, '').split('/').filter(Boolean);
      expect(resolve(path).id, `${p.title} -> ${p.href}`).not.toBe('notfound');
    }
  });
  it('finds pages in English, Hinglish and Hindi', () => {
    expect(findPlaces('where is the trial balance')[0]!.href).toBe('#/ledger');
    expect(findPlaces('तलपट कहाँ है')[0]!.href).toBe('#/ledger');
    expect(findPlaces('abhyas kahan hai')[0]!.href).toBe('#/practice');
    expect(findPlaces('shikshak dashboard').some(p => p.href === '#/teacher')).toBe(true);
    expect(findPlaces('xyzzy')).toEqual([]);
  });
  it('reads Hindi and find/who intents', () => {
    expect(intentOf('तलपट कहाँ है')).toBe('find');
    expect(intentOf('where is practice')).toBe('find');
    expect(intentOf('who is Luca Pacioli?')).toBe('who');
    expect(intentOf('आप कौन हैं')).toBe('who');
    expect(intentOf('what is goodwill')).toBe('ask');
  });
  it('answers in Hindi where the app has Hindi, and says so where it does not', () => {
    const rules = idx.search('traditional rules personal real nominal')[0]!.entry;
    expect(shape(rules, 'starter', 'hi').lines.join(' ')).toMatch(/पाने वाले को नाम/);
    expect(shape(rules, 'starter', 'hi').note).toBeUndefined();
    const noHi = { id: 'x', title: 'T', summary: 'S', points: [], formats: [], steps: [], mistakes: [], keywords: '', href: '#/' };
    expect(shape(noHi, 'starter', 'hi').note).toMatch(/हिंदी/);
  });
  it('Pacioli facts are stated carefully (1494 Summa, not the historical person, not a language model)', () => {
    expect(WHO.en.join(' ')).toMatch(/1494/);
    expect(WHO.en.join(' ')).toMatch(/not the historical person/);
    expect(WHO.hi.join(' ')).toMatch(/1494/);
  });
});
