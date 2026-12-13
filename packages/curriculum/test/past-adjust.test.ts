import { describe, expect, it } from 'vitest';
import { Money } from '../../engine/src';
import { PA_TEMPLATES, PaInputError, checkPa, paHints, paIncomplete, paQuestion, parsePaAmount, parsePaRatio, paCell, solvePa, type PaAnswer, type PaCase, type PaSolution } from '../src';

const R = (n: number) => Money.rupees(n);
const none = { iocRate: 0n, iodRate: 0n, salary: {}, commission: {} };
const three = [
  { id: 'A', name: 'Asha' },
  { id: 'B', name: 'Bina' },
  { id: 'C', name: 'Chetan' },
];

/**
 * Hand-worked (independent oracle):
 * capitals 3,00,000 / 2,00,000 / 1,00,000; drawings 40,000 / 20,000 / 20,000; profit 3,00,000 shared 3:2:1.
 * Omitted: IoC 10% → 30,000 / 20,000 / 10,000; IoD 6% for 6 months (3%) → 1,200 / 600 / 600; salary C 2,000 × 12 = 24,000.
 * Net to take back from profit: 60,000 + 24,000 − 2,400 = 81,600 in 3:2:1 → 40,800 / 27,200 / 13,600 Dr.
 * Net: A 30,000 − 1,200 − 40,800 = 12,000 Dr; B 20,000 − 600 − 27,200 = 7,800 Dr; C 10,000 + 24,000 − 600 − 13,600 = 19,800 Cr.
 */
const omitted: PaCase = {
  partners: three,
  capitals: { A: R(300000), B: R(200000), C: R(100000) },
  drawings: { A: R(40000), B: R(20000), C: R(20000) },
  fixed: true,
  profit: R(300000),
  done: { ...none, ratio: [3n, 2n, 1n] },
  should: { ...none, iocRate: 10n, iodRate: 6n, salary: { C: R(24000) }, ratio: [3n, 2n, 1n] },
};

const rupees = (rec: Readonly<Record<string, Money>>) => Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, Number(v.paise / 100n)]));
const row = (s: PaSolution, k: string) => rupees(s.rows.find(r => r.kind === k)!.amount);

/** The answer a full-marks student writes, from the solution. */
function perfect(c: PaCase, s: PaSolution): PaAnswer {
  const ids = c.partners.map(p => p.id);
  const sideOf = (m: Money) => (m.isNegative() ? 'DR' : 'CR') as 'DR' | 'CR';
  const rows: Record<string, unknown> = {};
  for (const r of s.rows) {
    const amounts = Object.fromEntries(ids.map(i => [i, r.amount[i]!.abs().format()]));
    if (r.kind === 'PROFIT') rows[r.kind] = { sides: Object.fromEntries(ids.map(i => [i, r.amount[i]!.isZero() ? '' : sideOf(r.amount[i]!)])), amounts };
    else rows[r.kind] = { side: sideOf(ids.map(i => r.amount[i]!).find(m => !m.isZero()) ?? Money.ZERO), amounts };
  }
  return {
    rows: rows as PaAnswer['rows'],
    net: Object.fromEntries(ids.map(i => [i, { side: sideOf(s.net[i]!), amount: s.net[i]!.abs().format() }])),
    account: s.account === 'Current' ? 'CURRENT' : 'CAPITAL',
  };
}

describe('solvePa — hand-worked oracles', () => {
  it('omitted interest on capital, interest on drawings and salary (fixed capitals)', () => {
    const s = solvePa(omitted);
    expect(s.rows.map(r => r.kind)).toEqual(['IOC', 'SALARY', 'IOD', 'PROFIT']);
    expect(row(s, 'IOC')).toEqual({ A: 30000, B: 20000, C: 10000 });
    expect(row(s, 'SALARY')).toEqual({ A: 0, B: 0, C: 24000 });
    expect(row(s, 'IOD')).toEqual({ A: -1200, B: -600, C: -600 });
    expect(row(s, 'PROFIT')).toEqual({ A: -40800, B: -27200, C: -13600 });
    expect(rupees(s.net)).toEqual({ A: -12000, B: -7800, C: 19800 });
    expect(s.account).toBe('Current');
    expect(s.debit.map(l => [l.id, Number(l.amount.paise / 100n)])).toEqual([
      ['A', 12000],
      ['B', 7800],
    ]);
    expect(s.credit.map(l => [l.id, Number(l.amount.paise / 100n)])).toEqual([['C', 19800]]);
  });

  it('profit shared equally instead of 3:2, interest on capital omitted (fluctuating capitals)', () => {
    // done: 90,000 shared equally = 45,000 each. should: IoC 20,000 / 10,000, residual 60,000 in 3:2 = 36,000 / 24,000.
    // totals 56,000 / 34,000 vs 45,000 / 45,000 → A Cr 11,000, B Dr 11,000.
    const c: PaCase = {
      partners: three.slice(0, 2),
      capitals: { A: R(200000), B: R(100000) },
      drawings: {},
      fixed: false,
      profit: R(90000),
      done: { ...none, ratio: [1n, 1n] },
      should: { ...none, iocRate: 10n, ratio: [3n, 2n] },
    };
    const s = solvePa(c);
    expect(row(s, 'IOC')).toEqual({ A: 20000, B: 10000 });
    expect(row(s, 'PROFIT')).toEqual({ A: -9000, B: -21000 });
    expect(rupees(s.net)).toEqual({ A: 11000, B: -11000 });
    expect(s.account).toBe('Capital');
  });

  it('no deed: interest and salary credited are reversed, profit shared equally', () => {
    // capitals 1,00,000 / 2,00,000; IoC 6% credited = 6,000 / 12,000; salary A 12,000; profit 60,000.
    // done residual 60,000 − 30,000 = 30,000 → 15,000 each; totals 33,000 / 27,000. should: 30,000 each.
    // net A −3,000 Dr, B +3,000 Cr.
    const c: PaCase = {
      partners: three.slice(0, 2),
      capitals: { A: R(100000), B: R(200000) },
      drawings: {},
      fixed: true,
      profit: R(60000),
      done: { ...none, iocRate: 6n, salary: { A: R(12000) }, ratio: [1n, 1n] },
      should: { ...none, ratio: [1n, 1n] },
    };
    const s = solvePa(c);
    expect(row(s, 'IOC')).toEqual({ A: -6000, B: -12000 });
    expect(row(s, 'SALARY')).toEqual({ A: -12000, B: 0 });
    expect(row(s, 'PROFIT')).toEqual({ A: 15000, B: 15000 });
    expect(rupees(s.net)).toEqual({ A: -3000, B: 3000 });
  });

  it('interest on capital at 12% instead of 10%: only the 2% difference is adjusted', () => {
    // capitals 1,50,000 / 1,50,000 / 1,00,000 → 2% = 3,000 / 3,000 / 2,000 Dr; 8,000 goes back to profit in 2:2:1 = 3,200 / 3,200 / 1,600 Cr.
    const c: PaCase = {
      partners: three,
      capitals: { A: R(150000), B: R(150000), C: R(100000) },
      drawings: {},
      fixed: false,
      profit: R(200000),
      done: { ...none, iocRate: 12n, ratio: [2n, 2n, 1n] },
      should: { ...none, iocRate: 10n, ratio: [2n, 2n, 1n] },
    };
    const s = solvePa(c);
    expect(row(s, 'IOC')).toEqual({ A: -3000, B: -3000, C: -2000 });
    expect(row(s, 'PROFIT')).toEqual({ A: 3200, B: 3200, C: 1600 });
    expect(rupees(s.net)).toEqual({ A: 200, B: 200, C: -400 });
  });

  it('short profit: the engine scales the items down and the table still adds up', () => {
    const c: PaCase = { ...omitted, profit: R(50000) };
    const s = solvePa(c);
    expect(s.scaledDown).toBe(true);
    const sum = Money.sum(c.partners.map(p => s.net[p.id]!));
    expect(sum.isZero()).toBe(true);
  });

  it('refuses inputs a student can fix, in English and Hindi', () => {
    expect(() => solvePa({ ...omitted, done: { ...omitted.done, ratio: [3n, 2n] } })).toThrow(PaInputError);
    expect(() => solvePa({ ...omitted, profit: R(0) })).toThrow(/loss/);
    expect(() => solvePa({ ...omitted, partners: [three[0]!, { id: 'B', name: 'asha' }, three[2]!] })).toThrow(/different name/);
    try {
      solvePa({ ...omitted, should: { ...omitted.should, ratio: [3n, 0n, 1n] } });
    } catch (e) {
      expect((e as PaInputError).hi).toMatch(/[ऀ-ॿ]/);
    }
  });
});

describe('paQuestion — board questions', () => {
  it('is deterministic in the seed', () => {
    expect(paQuestion(42).text).toBe(paQuestion(42).text);
    // naming the template the seed drew gives the same question
    expect(paQuestion(42, paQuestion(42).template).text).toBe(paQuestion(42).text);
  });

  it('every template gives clean, balanced answers over many seeds', () => {
    for (const t of PA_TEMPLATES) {
      for (let seed = 1; seed <= 40; seed++) {
        const q = paQuestion(seed, t.id);
        const ids = q.case.partners.map(p => p.id);
        const s = q.solution;
        expect(s.scaledDown).toBe(false);
        expect(Money.sum(ids.map(i => s.net[i]!)).isZero()).toBe(true);
        for (const r of s.rows) for (const i of ids) expect(r.amount[i]!.paise % 100n).toBe(0n);
        expect(s.debit.length).toBeGreaterThan(0);
        expect(s.credit.length).toBeGreaterThan(0);
        expect(q.text).not.toMatch(/undefined|NaN/);
        expect(q.textHi).toMatch(/[ऀ-ॿ]/);
        expect(paHints(q)).toHaveLength(3);
      }
    }
  });
});

describe('checkPa — marking', () => {
  const q = { case: omitted, solution: solvePa(omitted) };

  it('a perfect answer gets full marks', () => {
    const m = checkPa(q, perfect(omitted, q.solution));
    expect(m.marks).toBe(m.outOf);
    expect(m.outOf).toBe(6); // IOC, SALARY, IOD, PROFIT, NET, ENTRY
    expect(paIncomplete(q, perfect(omitted, q.solution))).toEqual([]);
  });

  it('an empty answer is refused with sentences to act on', () => {
    const empty: PaAnswer = { rows: {}, net: {}, account: '' };
    const why = paIncomplete(q, empty);
    expect(why.length).toBeGreaterThan(2);
    expect(why.every(w => w.en.length > 10 && /[ऀ-ॿ]/.test(w.hi))).toBe(true);
  });

  it('a reversed side is named as reversed', () => {
    const a = perfect(omitted, q.solution);
    const bad = { ...a, rows: { ...a.rows, IOC: { ...a.rows.IOC!, side: 'DR' as const } } };
    const p = checkPa(q, bad).parts.find(x => x.id === 'IOC')!;
    expect(p.ok).toBe(false);
    expect(p.why).toMatch(/side is reversed/);
  });

  it('interest on drawings for 12 months is caught', () => {
    const a = perfect(omitted, q.solution);
    const bad = { ...a, rows: { ...a.rows, IOD: { side: 'DR' as const, amounts: { A: '2,400', B: '1,200', C: '1,200' } } } };
    const p = checkPa(q, bad).parts.find(x => x.id === 'IOD')!;
    expect(p.ok).toBe(false);
    expect(p.why).toMatch(/full year/);
    expect(p.whyHi).toMatch(/6\/12/);
  });

  it('one month of salary is caught', () => {
    const a = perfect(omitted, q.solution);
    const bad = { ...a, rows: { ...a.rows, SALARY: { side: 'CR' as const, amounts: { A: '', B: '', C: '2000' } } } };
    expect(checkPa(q, bad).parts.find(x => x.id === 'SALARY')!.why).toMatch(/one month/);
  });

  it('the capital account with fixed capitals loses the entry mark', () => {
    const a = { ...perfect(omitted, q.solution), account: 'CAPITAL' as const };
    const p = checkPa(q, a).parts.find(x => x.id === 'ENTRY')!;
    expect(p.ok).toBe(false);
    expect(p.why).toMatch(/Current Accounts/);
  });

  it('net effects that do not add to zero are explained', () => {
    const a = perfect(omitted, q.solution);
    const bad = { ...a, net: { ...a.net, C: { side: 'CR' as const, amount: '20,000' } } };
    const m = checkPa(q, bad);
    expect(m.netNotZero).toBe(true);
    expect(m.parts.find(x => x.id === 'NET')!.why).toMatch(/add up to zero/);
  });
});

describe('parsing and printing', () => {
  it('reads amounts and ratios the way students type them', () => {
    expect(parsePaAmount('₹12,500')!.equals(R(12500))).toBe(true);
    expect(parsePaAmount('')!.isZero()).toBe(true);
    expect(parsePaAmount('12a')).toBeNull();
    expect(parsePaRatio('3:2:1')).toEqual([3n, 2n, 1n]);
    expect(parsePaRatio('3:')).toBeNull();
    expect(paCell(R(-4000))).toBe('Dr ₹4,000');
    expect(paCell(R(0))).toBe('—');
  });
});
