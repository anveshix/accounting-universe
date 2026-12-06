import { describe, expect, it } from 'vitest';
import { ESCAPE_MAX_SEED, buildEscapeRoom, escapeAttemptSeed } from '../src';

describe('Escape Room: room 7 worked by hand', () => {
  // Transactions (₹): 1 cash/capital 4,00,000 · 2 bank/cash 85,000 · 3 furniture/bank 20,000 · 4 purchases/creditors 50,000
  // 5 cash/sales 40,000 · 6 rent/cash 3,500 · 7 debtors/sales 35,000 · 8 bank/debtors 30,000 · 9 creditors/bank 20,000 · 10 drawings/cash 1,500
  const r = buildEscapeRoom(7);
  const code = (i: number) => r.locks[i]!.code.toString();
  it('lock 1: Cash debited in 1 and 5 → 4,00,000 + 40,000 = 4,40,000', () => expect(code(0)).toBe('440000.00'));
  it('lock 2: Bank Dr 85,000 + 30,000 − Cr 20,000 + 20,000 = 75,000', () => expect(code(1)).toBe('75000.00'));
  it('lock 3: debit balances 3,50,000 cash + 75,000 bank + 20,000 furniture + 50,000 purchases + 3,500 rent + 5,000 debtors + 1,500 drawings = 5,05,000', () => expect(code(2)).toBe('505000.00'));
  it('lock 4: the credit sale (35,000) never reached the debtor → Suspense 35,000', () => {
    expect(r.error.kind).toBe('omitted-debtor');
    expect(code(3)).toBe('35000.00');
  });
  it('lock 5: closing stock 5,000; net profit = 75,000 sales + 5,000 − 50,000 purchases − 3,500 rent = 26,500', () => {
    expect(r.closingStock.toString()).toBe('5000.00');
    expect(code(4)).toBe('26500.00');
  });
});

describe('Escape Room: every room, re-derived independently from its transactions (plain integer arithmetic)', () => {
  it('300 rooms: all five codes agree; every error type occurs; profit is positive', () => {
    const kinds = new Set<string>();
    for (let s = 1; s <= 300; s++) {
      const r = buildEscapeRoom(s);
      const T = r.kit.txns.map(t => ({ no: t.no, dr: t.dr.id, cr: t.cr.id, p: t.amount.paise }));
      const bal = (id: string) => T.reduce((x, t) => x + (t.dr === id ? t.p : 0n) - (t.cr === id ? t.p : 0n), 0n);
      const ids = [...new Set(T.flatMap(t => [t.dr, t.cr]))];
      const [c1, c2, c3, c4, c5] = r.locks.map(l => l.code.paise);
      expect(c1).toBe(T.filter(t => t.dr === 'cash').reduce((x, t) => x + t.p, 0n));
      expect(c2).toBe(bal('bank'));
      expect(c3).toBe(ids.reduce((x, id) => x + (bal(id) > 0n ? bal(id) : 0n), 0n));
      const amountOf = (dr: string) => T.find(t => t.dr === dr)!.p;
      const expected4 = { 'omitted-debtor': amountOf('debtors'), 'rent-wrong-side': 2n * amountOf('rent'), 'furniture-zero-dropped': amountOf('furniture') - amountOf('furniture') / 10n }[
        r.error.kind
      ];
      expect(c4).toBe(expected4);
      expect(c5).toBe(-bal('sales') + r.closingStock.paise - bal('purchases') - bal('rent'));
      expect(c5! > 0n).toBe(true);
      expect(r.closingStock.paise <= bal('purchases')).toBe(true);
      kinds.add(r.error.kind);
    }
    expect(kinds.size).toBe(3);
  });
  it('rooms are deterministic, numbered 1..99,999,999, and lock attempt seeds stay ordinary practice seeds', () => {
    expect(buildEscapeRoom(42).locks.map(l => l.code.toString())).toEqual(buildEscapeRoom(42).locks.map(l => l.code.toString()));
    expect(() => buildEscapeRoom(0)).toThrow();
    expect(() => buildEscapeRoom(ESCAPE_MAX_SEED + 1)).toThrow();
    expect(escapeAttemptSeed(ESCAPE_MAX_SEED, 5)).toBeLessThan(1_000_000_000);
  });
  it('each lock names a real syllabus topic and gives a hint and the working', () => {
    const r = buildEscapeRoom(11);
    expect(r.locks.map(l => l.clause)).toEqual(['XI.2.rules', 'XI.2.ledger', 'XI.2.tb', 'XI.2.errors', 'XI.3.trading-pl']);
    for (const l of r.locks) {
      expect(l.hint.length).toBeGreaterThan(20);
      expect(l.working.length).toBeGreaterThan(0);
    }
  });
});

describe('Escape Room: Hindi (draft) wording', () => {
  const DEV = /[ऀ-ॿ]/;
  const LATIN = /[A-Za-z]{3,}/;
  it('every lock, hint, working line, error and transaction has Devanagari text with no English words left', () => {
    for (const seed of [1, 7, 11, 42, 99, 123]) {
      const r = buildEscapeRoom(seed);
      const texts = [r.error.hi, ...r.kit.txns.flatMap(t => [t.hi, t.whyHi]), ...r.locks.flatMap(l => [l.hi.title, l.hi.task, l.hi.hint, ...l.hi.working])];
      for (const x of texts) {
        expect(x, x).toMatch(DEV);
        expect(x, x).not.toMatch(LATIN);
      }
    }
  });
  it('Hindi and English give the same amounts', () => {
    const r = buildEscapeRoom(7);
    for (const l of r.locks) expect(l.hi.task.match(/₹[\d,]+\.\d\d/g) ?? []).toEqual(l.task.match(/₹[\d,]+\.\d\d/g) ?? []);
  });
});
