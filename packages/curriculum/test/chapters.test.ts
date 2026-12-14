import { describe, expect, it } from 'vitest';
import {
  AR_OPTIONS,
  CHAPTERS,
  QUESTIONS_PER_CHAPTER,
  TF_OPTIONS,
  chaptersFor,
  checkTicket,
  clauseById,
  cbmMark,
  contentOf,
  leafKeys,
  optionsOf,
  summariseQuiz,
  summariseRecall,
  type ChapterContent,
  type QuizAnswer,
} from '../src';

const DEV = /[ऀ-ॿ]/;
/** Indian digit grouping: 1,000 · 10,000 · 1,00,000 · 12,50,000. Decimals allowed after it. */
const INDIAN = /^(\d{1,3}|\d{1,2}(,\d{2})*,\d{3})(\.\d+)?$/;

describe('chapter list', () => {
  it('covers every syllabus clause exactly once, except the project clauses', () => {
    const covered = CHAPTERS.flatMap(c => c.clauses);
    expect(new Set(covered).size).toBe(covered.length);
    for (const id of covered) expect(clauseById(id), id).toBeTruthy();
    expect(covered.length).toBe(52); // 54 clauses minus XI.P.project and XII.P.project
  });
  it('gives each route the right chapters', () => {
    expect(chaptersFor('XI').map(c => c.id)).toEqual(['xi01', 'xi02', 'xi03', 'xi04', 'xi05', 'xi06', 'xi07', 'xi08', 'xi09', 'xi10']);
    expect(chaptersFor('XII', 'OPTION_I_ANALYSIS').map(c => c.id)).not.toContain('xii13');
    expect(chaptersFor('XII', 'OPTION_II_COMPUTERISED').map(c => c.id)).toEqual(['xii01', 'xii02', 'xii03', 'xii04', 'xii05', 'xii06', 'xii07', 'xii08', 'xii13']);
  });
});

const ready = CHAPTERS.filter(c => contentOf(c.id));
describe.each(ready.map(c => [c.id, c] as const))('chapter %s content', (_id, chap) => {
  const k = contentOf(chap.id) as ChapterContent;
  it(`has exactly ${QUESTIONS_PER_CHAPTER} questions on this chapter’s clauses, covering each clause`, () => {
    expect(k.questions.length).toBe(QUESTIONS_PER_CHAPTER);
    for (const q of k.questions) expect(chap.clauses, q.q).toContain(q.clause);
    for (const c of chap.clauses)
      expect(
        k.questions.some(q => q.clause === c),
        c,
      ).toBe(true);
  });
  it('mixes question kinds and the CBSE typology bands', () => {
    const kinds = new Set(k.questions.map(q => q.kind));
    expect(kinds.size).toBeGreaterThanOrEqual(4);
    const n = (f: (q: (typeof k.questions)[number]) => boolean) => k.questions.filter(f).length;
    expect(n(q => q.kind === 'AR')).toBeGreaterThanOrEqual(2);
    expect(n(q => q.kind === 'TF')).toBeGreaterThanOrEqual(1);
    expect(n(q => q.kind === 'NUM' || q.kind === 'CASE')).toBeGreaterThanOrEqual(5);
    expect(n(q => q.lv === 'RU')).toBeGreaterThanOrEqual(5);
    expect(n(q => q.lv === 'AP')).toBeGreaterThanOrEqual(5);
    expect(n(q => q.lv === 'AEC')).toBeGreaterThanOrEqual(5);
  });
  it('has well-formed options: one right answer, distinct options, board order for A–R and T/F', () => {
    for (const q of k.questions) {
      expect(q.q.trim().length, q.q).toBeGreaterThan(10);
      expect(q.why.trim().length, q.q).toBeGreaterThan(10);
      expect(q.w, q.q).not.toContain(q.a);
      expect(new Set([q.a, ...q.w]).size, q.q).toBe(q.w.length + 1);
      if (q.kind === 'TF') expect([...TF_OPTIONS]).toContain(q.a);
      else if (q.kind === 'AR') expect([...AR_OPTIONS]).toContain(q.a);
      else expect(q.w.length, q.q).toBe(3);
      for (const o of [q.a, ...q.w]) expect(o.length, o).toBeLessThanOrEqual(170);
      expect(q.q.length, q.q).toBeLessThanOrEqual(520);
    }
  });
  it('writes Hindi in brackets beside English terms in most questions', () => {
    expect(k.questions.filter(q => DEV.test(q.q)).length).toBeGreaterThanOrEqual(15);
  });
  it('writes every rupee amount with Indian digit grouping', () => {
    for (const q of k.questions) for (const t of [q.q, q.a, ...q.w, q.why]) for (const m of t.matchAll(/₹\s?(\d[\d,]*\d|\d)(?:\.\d+)?/g)) expect(m[1], t).toMatch(INDIAN);
  });
  it('has a readable mind map: 4–6 branches of 2–4 short leaves, branch names in Hindi too', () => {
    expect(k.branches.length).toBeGreaterThanOrEqual(4);
    expect(k.branches.length).toBeLessThanOrEqual(6);
    for (const b of k.branches) {
      expect(b.en.length, b.en).toBeLessThanOrEqual(26);
      expect(b.hi, b.en).toMatch(DEV);
      expect(b.leaves.length, b.en).toBeGreaterThanOrEqual(2);
      expect(b.leaves.length, b.en).toBeLessThanOrEqual(4);
      for (const l of b.leaves) {
        expect(l.en.length, l.en).toBeLessThanOrEqual(30);
        if (l.hi) expect(l.hi, l.en).toMatch(DEV);
      }
    }
  });
});

describe('question bank as a whole', () => {
  it('never repeats a question across chapters', () => {
    const all = ready.flatMap(c => contentOf(c.id)!.questions.map(q => q.q));
    expect(new Set(all).size).toBe(all.length);
  });
  it('has content for every chapter', () => {
    expect(CHAPTERS.filter(c => !contentOf(c.id)).map(c => c.id)).toEqual([]);
  });
});

describe('option order', () => {
  const q = contentOf('xii01')!.questions[0]!;
  it('keeps every option and is the same for the same seed', () => {
    expect([...optionsOf(q, 7)].sort()).toEqual([q.a, ...q.w].sort());
    expect(optionsOf(q, 7)).toEqual(optionsOf(q, 7));
  });
  it('does not always put the answer first', () => {
    const firsts = new Set(Array.from({ length: 20 }, (_, s) => optionsOf(q, s + 1).indexOf(q.a)));
    expect(firsts.size).toBeGreaterThan(1);
  });
});

describe('confidence-based marking (UCL scheme)', () => {
  it('scores 1/0, 2/−2 and 3/−6', () => {
    expect([cbmMark(true, 1), cbmMark(false, 1), cbmMark(true, 2), cbmMark(false, 2), cbmMark(true, 3), cbmMark(false, 3)]).toEqual([1, 0, 2, -2, 3, -6]);
  });
  const A = (right: boolean, conf: 1 | 2 | 3): QuizAnswer => ({ right, conf });
  it('totals a hand-worked set', () => {
    // sure: R R W → 3+3−6 = 0 · think: R W → 2−2 = 0 · guess: R W → 1+0 = 1
    const s = summariseQuiz([A(true, 3), A(true, 3), A(false, 3), A(true, 2), A(false, 2), A(true, 1), A(false, 1)]);
    expect(s).toMatchObject({ answered: 7, right: 4, cbm: 1, cbmMax: 21, confidentWrong: 1, verdict: 'over-confident' });
    expect(s.calibration.map(c => [c.conf, c.n, c.right])).toEqual([
      [1, 2, 1],
      [2, 2, 1],
      [3, 3, 2],
    ]);
  });
  it('calls a student under-confident when guesses are mostly right', () => {
    expect(summariseQuiz([A(true, 1), A(true, 1), A(true, 1), A(false, 1), A(true, 3)]).verdict).toBe('under-confident');
  });
  it('calls a student well calibrated when sure answers are right and guesses are not', () => {
    expect(summariseQuiz([A(true, 3), A(true, 3), A(true, 3), A(true, 3), A(false, 1), A(true, 2), A(false, 2)]).verdict).toBe('well-calibrated');
  });
  it('waits for five answers before judging', () => {
    expect(summariseQuiz([A(false, 3)]).verdict).toBe('too-few');
    expect(summariseQuiz([]).accuracy).toBe(0);
  });
});

describe('blank-map recall', () => {
  const c = contentOf('xii01')!;
  it('lists every leaf and finds the branches to re-read', () => {
    const keys = leafKeys(c);
    expect(keys.length).toBe(c.branches.reduce((t, b) => t + b.leaves.length, 0));
    const marks = Object.fromEntries(keys.map(k => [k, 'recalled' as const]));
    expect(summariseRecall(c, marks)).toMatchObject({ total: keys.length, recalled: keys.length, done: true, weakBranches: [] });
    const some = { ...marks, '1.0': 'missed' as const, '4.1': 'missed' as const };
    expect(summariseRecall(c, some)).toMatchObject({ recalled: keys.length - 2, weakBranches: [1, 4], done: true });
    expect(summariseRecall(c, { '0.0': 'recalled' })).toMatchObject({ marked: 1, done: false });
  });
});

describe('exit ticket 3-2-1', () => {
  const full = { learnt: ['Deed terms', 'IOC is appropriation', 'IOD credited'], questions: ['Why 6%?', 'Link to admission'], muddiest: 'Past adjustments' } as const;
  it('accepts a complete ticket', () => expect(checkTicket(full)).toBeNull());
  it('says exactly what is missing, in English and Hindi', () => {
    const r = checkTicket({ learnt: ['Deed terms', '', 'ab'], questions: ['Why 6%?', ''], muddiest: '' });
    expect(r?.en).toBe('Write 2 more things you learnt, 1 more question or connection, your muddiest point (at least 3 letters each).');
    expect(r?.hi).toMatch(DEV);
  });
  it('refuses very long lines', () => expect(checkTicket({ ...full, muddiest: 'x'.repeat(201) })?.en).toMatch(/under 200/));
});
