import { describe, expect, it } from 'vitest';
import { Ledger, Money, starterChartClassXI, depreciationSchedule, Fraction, allocate } from '../../engine/src';

/**
 * Hand-verified worked exercises under `exercises/`. Each exercise ships an explainer, a problem and a
 * solution (readme.md); this test recomputes every solution with the engine and asserts the documented
 * figures, so the exercises can never drift from the code they teach.
 */
describe('exercise 01.01 — journal entry and ledger', () => {
  it('capital introduced in cash: Dr Cash / Cr Capital, trial balance agrees', () => {
    const ledger = new Ledger(starterChartClassXI());
    ledger.post({
      date: '2026-04-01',
      narration: 'Capital introduced in cash',
      lines: [
        { accountId: 'cash', side: 'DR', amount: Money.rupees(50000) },
        { accountId: 'capital', side: 'CR', amount: Money.rupees(50000) },
      ],
    });
    const tb = ledger.trialBalance();
    expect(tb.balanced).toBe(true);
    expect(tb.totalDebit.equals(Money.rupees(50000))).toBe(true);
    expect(tb.totalCredit.equals(Money.rupees(50000))).toBe(true);
    expect(ledger.balance('cash').equals(Money.rupees(50000))).toBe(true); // asset → debit
    expect(ledger.balance('capital').equals(Money.rupees(50000))).toBe(true); // capital → credit
  });
});

describe('exercise 01.02 — trial balance and reversal', () => {
  it('a wrongly-posted sale is corrected by reversal, and the books still balance', () => {
    const ledger = new Ledger(starterChartClassXI());
    // The mistake: Dr Sales / Cr Cash (both sides swapped).
    const wrong = ledger.post({
      date: '2026-04-02',
      narration: 'Cash sale (posted the wrong way round)',
      lines: [
        { accountId: 'sales', side: 'DR', amount: Money.rupees(2000) },
        { accountId: 'cash', side: 'CR', amount: Money.rupees(2000) },
      ],
    });
    ledger.reverse(wrong.id, { date: '2026-04-02', reason: 'wrong side' }); // Dr Cash / Cr Sales
    ledger.post({
      // the correct entry: Dr Cash / Cr Sales
      date: '2026-04-02',
      narration: 'Cash sale',
      lines: [
        { accountId: 'cash', side: 'DR', amount: Money.rupees(2000) },
        { accountId: 'sales', side: 'CR', amount: Money.rupees(2000) },
      ],
    });
    const tb = ledger.trialBalance();
    expect(tb.balanced).toBe(true);
    expect(ledger.balance('cash').equals(Money.rupees(2000))).toBe(true); // net debit
    expect(ledger.balance('sales').equals(Money.rupees(2000))).toBe(true); // revenue → credit
  });
});

describe('exercise 02.01 — SLM and WDV depreciation', () => {
  const cost = Money.rupees(100000),
    rate = Fraction.of(10, 100);

  it('SLM charges a fixed ₹10,000 each year', () => {
    const slm = depreciationSchedule({ cost, method: 'SLM', years: 3, rate });
    expect(slm.map(r => r.depreciation)).toEqual([Money.rupees(10000), Money.rupees(10000), Money.rupees(10000)]);
    expect(slm[2]!.closing.equals(Money.rupees(70000))).toBe(true);
  });

  it('WDV charges 10% on the opening book value: 10,000 / 9,000 / 8,100', () => {
    const wdv = depreciationSchedule({ cost, method: 'WDV', years: 3, rate });
    expect(wdv.map(r => r.depreciation)).toEqual([Money.rupees(10000), Money.rupees(9000), Money.rupees(8100)]);
    expect(wdv[0]!.closing.equals(Money.rupees(90000))).toBe(true);
    expect(wdv[2]!.closing.equals(Money.parse('72900'))).toBe(true);
  });
});

describe('exercise 03.01 — profit-sharing ratio', () => {
  it('₹60,000 split 3:2:1 gives 30,000 / 20,000 / 10,000, summing exactly to the profit', () => {
    const shares = allocate(Money.rupees(60000), Fraction.fromRatio([3n, 2n, 1n]));
    expect(shares.map(m => m.toString())).toEqual(['30000.00', '20000.00', '10000.00']);
    expect(Money.sum(shares).equals(Money.rupees(60000))).toBe(true);
  });
});
