import { describe, expect, it } from 'vitest';
import { BUSINESS_ACCOUNTS, BUSINESS_MONTHS, BUSINESS_SEED_BASE, VOUCHER_SEED_BASE, businessAttemptSeed, businessMonthTxns, businessTxns, businessYearEnd, checkBusinessEntry } from '../src';

const all = Array.from({ length: 32 }, (_, n) => [0, 1, 2, 3, 4].map(k => (n >> k) & 1));

describe('Run Your Own Business: worked by hand', () => {
  it('careful shop [0,0,0,0,0]: sales 12,000 + 6,000; stock 200 × ₹40 = 8,000; GP 6,000; NP 6,000 − rent 2,000 = 4,000', () => {
    const y = businessYearEnd([0, 0, 0, 0, 0]);
    expect(y.closingStock.toString()).toBe('8000.00');
    expect(y.accounts.trading.grossProfit.toString()).toBe('6000.00');
    expect(y.accounts.profitLoss.netProfit.toString()).toBe('4000.00');
    // cash 50,000 − 25,000 − 20,000 + 12,000 − 2,000 − 1,000 = 14,000; bank 25,000 − 5,000 + 6,000 = 26,000
    expect(y.accounts.balanceSheet.totalAssets.toString()).toBe('53000.00'); // 14,000 + 26,000 + 5,000 + 8,000
    const asset = (l: string) => y.accounts.balanceSheet.assets.find(r => r.label === l)?.amount.toString();
    expect([asset('Cash'), asset('Bank'), asset('Debtors') ?? '0.00']).toEqual(['14000.00', '26000.00', '0.00']); // the school paid all of it
  });
  it('bold shop [1,1,1,1,1]: sales 16,500 + 5,500 + 5,500 = 27,500; stock 500 × 40 = 20,000; GP 7,500; NP 7,500 − 2,000 − 3,000 = 2,500', () => {
    const y = businessYearEnd([1, 1, 1, 1, 1]);
    expect(y.closingStock.toString()).toBe('20000.00');
    expect(y.accounts.profitLoss.netProfit.toString()).toBe('2500.00');
    // the school paid half of 5,500: 2,750 is still a debtor
    expect(y.accounts.balanceSheet.assets.find(r => r.label === 'Debtors')?.amount.toString()).toBe('2750.00');
  });
  it('sold out [0,0,1,1,0]: closing stock nil; NP 2,500', () => {
    const y = businessYearEnd([0, 0, 1, 1, 0]);
    expect(y.closingStock.isZero()).toBe(true);
    expect(y.accounts.profitLoss.netProfit.toString()).toBe('2500.00');
  });
});

describe('Run Your Own Business: all 32 businesses re-derived with integer arithmetic', () => {
  it('profit = sales + closing stock − purchases − rent − salary; balance sheet = capital + profit − drawings; cash and bank never negative', () => {
    const profits = new Set<string>();
    for (const d of all) {
      const T = businessTxns(d).map(t => ({ dr: t.dr, cr: t.cr, p: t.amount.paise }));
      const bal = (id: string) => T.reduce((x, t) => x + (t.dr === id ? t.p : 0n) - (t.cr === id ? t.p : 0n), 0n);
      let cash = 0n,
        bank = 0n;
      for (const t of T) {
        cash += (t.dr === 'cash' ? t.p : 0n) - (t.cr === 'cash' ? t.p : 0n);
        bank += (t.dr === 'bank' ? t.p : 0n) - (t.cr === 'bank' ? t.p : 0n);
        expect(cash >= 0n && bank >= 0n).toBe(true);
      }
      const bought = d[1] ? 1000 : 500,
        sold = (d[2] ? 400 : 300) + (d[3] ? 100 : 0);
      const stock = BigInt((bought - sold) * 40 * 100);
      const y = businessYearEnd(d);
      expect(y.closingStock.paise).toBe(stock);
      const np = -bal('sales') + stock - bal('purchases') - bal('rent') - bal('salary');
      expect(y.accounts.profitLoss.netProfit.paise).toBe(np);
      expect(np > 0n).toBe(true);
      expect(y.accounts.balanceSheet.totalAssets.paise).toBe(-bal('capital') + np - bal('drawings') - bal('creditors'));
      profits.add(String(np));
    }
    // price and helper change the profit; buying more does not (unsold notebooks are carried at cost as closing stock)
    // ₹60 × 300 and ₹55 × 400 both earn a margin of 6,000, so three different profits: 4,000, 3,000 and 2,500
    expect([...profits].sort()).toEqual(['250000', '300000', '400000']);
  });
});

describe('Run Your Own Business: rules', () => {
  it('a month needs its decision; five months of decisions only', () => {
    expect(() => businessMonthTxns(2, [0])).toThrow();
    expect(() => businessYearEnd([0, 0])).toThrow();
    expect(businessMonthTxns(2, [0, 1]).length).toBe(2);
    expect(businessMonthTxns(5, [0, 0, 0, 0, 0]).length).toBe(1); // nothing owed to the supplier
  });
  it('every month names a real syllabus clause and has two choices', () => {
    for (const m of BUSINESS_MONTHS) {
      expect(m.clause).toMatch(/^XI\.2\.(rules|journal|ledger)$/);
      expect(m.choices.length).toBe(2);
    }
  });
  it('entry check: right, swapped, half right, same account', () => {
    const t = businessMonthTxns(1, [0])[0]!; // cash Dr / capital Cr
    expect(checkBusinessEntry(t, 'cash', 'capital')).toBeNull();
    expect(checkBusinessEntry(t, 'capital', 'cash')).toMatch(/wrong sides/);
    expect(checkBusinessEntry(t, 'cash', 'sales')).toMatch(/Cash is right to debit/);
    expect(checkBusinessEntry(t, 'cash', 'cash')).toMatch(/same account/);
    expect(checkBusinessEntry(t, '', 'cash')).toMatch(/Choose both/);
  });
  it('attempt seeds sit above every other reserved range and differ per month and per business', () => {
    const seeds = new Set(all.flatMap(d => [1, 2, 3, 4, 5].map(m => businessAttemptSeed(m, d))));
    expect(seeds.size).toBe(160);
    expect(Math.min(...seeds)).toBeGreaterThan(VOUCHER_SEED_BASE + 1_000_000);
    expect(Math.min(...seeds)).toBeGreaterThanOrEqual(BUSINESS_SEED_BASE);
  });
});

describe('Run Your Own Business: notebooks', () => {
  it('units moved by the transactions match the units bought and sold', () => {
    for (const d of all) {
      const units = businessTxns(d).reduce((n, t) => n + t.units, 0);
      const bought = d[1] ? 1000 : 500,
        sold = (d[2] ? 400 : 300) + (d[3] ? 100 : 0);
      expect(units).toBe(bought - sold);
    }
  });
});

describe('Run Your Own Business: Hindi (draft) wording', () => {
  const DEV = /[ऀ-ॿ]/;
  const LATIN = /[A-Za-z]{3,}/;
  const clean = (x: string) => {
    expect(x, x).toMatch(DEV);
    expect(x, x).not.toMatch(LATIN);
  };
  it('every month, choice, transaction, account and refusal is Devanagari with no English words left', () => {
    for (const m of BUSINESS_MONTHS) [m.hi.month, m.hi.title, m.hi.story, m.hi.question, ...m.hi.choices.flatMap(c => [c.label.replace(/^₹[\d,]+$/, 'राशि'), c.detail])].forEach(clean);
    for (const a of BUSINESS_ACCOUNTS) clean(a.hi);
    for (const d of all) for (const t of businessTxns(d)) [t.hi, t.whyHi].forEach(clean);
    const t = businessMonthTxns(1, [0])[0]!;
    for (const [dr, cr] of [
      ['', 'cash'],
      ['cash', 'cash'],
      ['capital', 'cash'],
      ['cash', 'sales'],
      ['bank', 'capital'],
      ['rent', 'sales'],
    ])
      clean(checkBusinessEntry(t, dr!, cr!, 'hi')!);
  });
  it('Hindi and English transactions carry the same amounts', () => {
    const amt = (x: string) => (x.match(/₹[\d,]+/g) ?? []).sort();
    for (const d of all) for (const t of businessTxns(d)) expect(amt(t.hi), t.text).toEqual(amt(t.text));
  });
});
