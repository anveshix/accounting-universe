import { describe, expect, it } from 'vitest';
import { ARC_IDS, ARC_MAX_SEED, BUSINESS_SEED_BASE, arcAttemptSeed, buildArc, checkArcAnswer, clauseById, type Arc } from '../src';

const answers = (a: Arc) => a.steps.map(s => s.answer);

describe('Class XII arcs: story 1 worked by hand', () => {
  it('admission: avg (84,000 + 97,000 + 1,10,000) ÷ 3 = 97,000; super profit 97,000 − 40,000 = 57,000; goodwill × 2 = 1,14,000; premium ¼ = 28,500; revaluation 35,000 − 2,000 − 4,000 = 29,000; Chetan 3,49,500 ÷ 3 = 1,16,500', () => {
    expect(answers(buildArc('admission', 1))).toEqual(['114000.00', '28500.00', '29000.00', '116500.00']);
  });
  it('shares: 1,00,000 × ₹3 = 3,00,000; Ravi 1,000 × 4/5 = 800 allotted, 800 × 5 − 200 × 3 = 3,400; arrears 800 × 4 = 3,200; forfeited 800 × (3 + 3) = 4,800', () => {
    expect(answers(buildArc('shares', 1))).toEqual(['300000.00', '3400.00', '3200.00', '4800.00']);
  });
  it('ratios: CA 2,45,000 + 1,20,000 + 80,000 + 5,000 = 4,50,000 ÷ 2,00,000 = 2.25; quick 2,00,000 ÷ 2,00,000 = 1; D/E 3,00,000 ÷ 6,00,000 = 0.5; GP 6,00,000 ÷ 15,00,000 = 40%', () => {
    expect(answers(buildArc('ratios', 1))).toEqual(['2.25', '1.00', '0.50', '40.00']);
  });
});

// ── independent oracle: read the case facts (the text the student sees) and work the answers with integer arithmetic
const rupees = (s: string) => [...s.matchAll(/₹([\d,]+)\.(\d\d)/g)].map(m => BigInt(m[1]!.replace(/,/g, '')) * 100n + BigInt(m[2]!));
const ints = (s: string) => [...s.matchAll(/(?<![₹\d,])(\d[\d,]*)(?![\d,]*\.\d)/g)].map(m => BigInt(m[1]!.replace(/,/g, '')));
const fact = (a: Arc, label: string) => a.facts.find(x => x.label.startsWith(label))!.value;
const two = (n: bigint, d: bigint) => {
  expect((n * 100n) % d).toBe(0n); // the stories are built so every ratio is exact to 2 decimals
  const h = (n * 100n) / d;
  return `${h / 100n}.${String(h % 100n).padStart(2, '0')}`;
};
const money = (p: bigint) => `${p / 100n}.${String(p % 100n).padStart(2, '0')}`;

describe('Class XII arcs: 300 stories each, re-derived from the facts the student reads', () => {
  it('admission', () => {
    for (let s = 1; s <= 300; s++) {
      const a = buildArc('admission', s);
      const [num, den] = fact(a, 'Chetan’s share').split('/').map(BigInt) as [bigint, bigint];
      const p = rupees(fact(a, 'Profits'));
      expect((p[0]! + p[1]! + p[2]!) % 3n).toBe(0n);
      const avg = (p[0]! + p[1]! + p[2]!) / 3n;
      const [ce] = rupees(fact(a, 'Capital employed'));
      const gw = (avg - ce! / 10n) * 2n;
      const prem = (gw * num) / den;
      const reval = rupees(fact(a, 'Building'))[0]! - rupees(fact(a, 'Stock'))[0]! - rupees(fact(a, 'Provision'))[0]!;
      const [cA, cB] = rupees(fact(a, 'Capitals'));
      const total = cA! + cB! + prem + reval + rupees(fact(a, 'General Reserve'))[0]!;
      expect((total * num) % (den - num)).toBe(0n);
      expect(answers(a)).toEqual([money(gw), money(prem), money(reval), money((total * num) / (den - num))]);
      expect(gw > 0n && reval > 0n).toBe(true);
    }
  });
  it('shares', () => {
    for (let s = 1; s <= 300; s++) {
      const a = buildArc('shares', s);
      const [offered] = ints(fact(a, 'Shares offered'));
      const [applied] = ints(fact(a, 'Applications'));
      const [ravi] = ints(fact(a, 'Ravi'));
      expect((ravi! * offered!) % applied!).toBe(0n);
      const allotted = (ravi! * offered!) / applied!;
      const payable = allotted * 5n - (ravi! - allotted) * 3n;
      expect(payable > 0n).toBe(true);
      expect(answers(a)).toEqual([applied! * 3n, payable, allotted * 4n, allotted * 6n].map(x => money(x * 100n)));
    }
  });
  it('ratios', () => {
    for (let s = 1; s <= 300; s++) {
      const a = buildArc('ratios', s);
      const v = (l: string) => rupees(fact(a, l))[0]!;
      const inv = v('Inventories'),
        rec = v('Trade receivables'),
        cash = v('Cash'),
        pre = v('Prepaid'),
        cl = v('Current liabilities');
      expect(inv > 0n && cash > 0n).toBe(true);
      const sf = v('Equity share capital') + v('Reserves');
      expect(answers(a)).toEqual([two(inv + rec + cash + pre, cl), two(rec + cash, cl), two(v('Long-term'), sf), two(v('Gross profit') * 100n, v('Revenue'))]);
    }
  });
});

describe('Class XII arcs: rules', () => {
  it('every step names a real Class XII syllabus clause of its own unit', () => {
    for (const id of ARC_IDS) {
      const a = buildArc(id, 3);
      for (const st of a.steps) {
        expect(clauseById(st.clause), st.clause).toBeDefined();
        expect(st.clause.startsWith(a.unit + '.')).toBe(true);
      }
    }
  });
  it('answers are accepted in the usual written forms', () => {
    expect(checkArcAnswer({ kind: 'RATIO', answer: '2.25' }, '2.25 : 1')).toBe(true);
    expect(checkArcAnswer({ kind: 'RATIO', answer: '2.25' }, '2.25:1')).toBe(true);
    expect(checkArcAnswer({ kind: 'RATIO', answer: '1.00' }, '1')).toBe(true);
    expect(checkArcAnswer({ kind: 'RATIO', answer: '40.00' }, '40%')).toBe(true);
    expect(checkArcAnswer({ kind: 'RATIO', answer: '0.50' }, '.5')).toBe(true);
    expect(checkArcAnswer({ kind: 'RATIO', answer: '2.25' }, '2.5')).toBe(false);
    expect(checkArcAnswer({ kind: 'MONEY', answer: '116500.00' }, '₹1,16,500')).toBe(true);
    expect(checkArcAnswer({ kind: 'MONEY', answer: '116500.00' }, '116000')).toBe(false);
  });
  it('seeds: deterministic, 1..9,999,999, attempt seeds unique and in their own range (5 000 000 000 +)', () => {
    expect(answers(buildArc('ratios', 42))).toEqual(answers(buildArc('ratios', 42)));
    expect(() => buildArc('ratios', 0)).toThrow();
    expect(() => buildArc('ratios', ARC_MAX_SEED + 1)).toThrow();
    const seeds = ARC_IDS.flatMap(id => [1, ARC_MAX_SEED].flatMap(s => [1, 2, 3, 4].map(k => arcAttemptSeed(id, s, k))));
    expect(new Set(seeds).size).toBe(seeds.length);
    expect(Math.max(...seeds) < BUSINESS_SEED_BASE + 2_000_000_000 && Math.min(...seeds) > BUSINESS_SEED_BASE + 1000).toBe(true);
  });
  it('Hindi (draft): every title, intro, fact, task, hint and working line is Devanagari with no English words', () => {
    for (const id of ARC_IDS)
      for (const s of [1, 2, 7, 99]) {
        const a = buildArc(id, s);
        for (const x of [a.hi.title, a.hi.intro, ...a.hi.facts.flatMap(f => [f.label, f.value]), ...a.steps.flatMap(st => [st.hi.title, st.hi.task, st.hi.hint, ...st.hi.working])]) {
          expect(x, x).not.toMatch(/[A-Za-z]{3,}/);
        }
        for (const x of [a.hi.title, a.hi.intro, ...a.steps.flatMap(st => [st.hi.title, st.hi.task, st.hi.hint])]) expect(x, x).toMatch(/[ऀ-ॿ]/);
      }
  });
});
