import { describe, expect, it } from 'vitest';
import { Money } from '../../engine/src';
import { entryTotal, ledgerAccount, ledgerAmount, ledgerLeaf, toBeancount, toLedger } from '../src';
import { CYCLE_STEPS, cycleBooks } from '../src';

const books = () => {
  const { chart, ledger } = cycleBooks(CYCLE_STEPS.length);
  return { chart, entries: ledger.entries() };
};

describe('account names become paths a real tool can read', () => {
  it('follows the account type, and drops the spaces our chart uses', () => {
    const { chart } = cycleBooks(0);
    expect(ledgerAccount(chart.get('cash'))).toBe('Assets:Cash');
    expect(ledgerAccount(chart.get('capital'))).toBe('Equity:Capital');
    expect(ledgerAccount(chart.get('creditors'))).toBe('Liabilities:Creditors');
    expect(ledgerAccount(chart.get('sales'))).toBe('Income:Sales');
    expect(ledgerAccount(chart.get('purchases'))).toBe('Expenses:Purchases');
    expect(ledgerAccount(chart.get('drawings'))).toBe('Equity:Drawings');
    expect(ledgerLeaf('Bills Receivable')).toBe('BillsReceivable');
    expect(ledgerLeaf('  ¶¶  ')).toBe('Account');
    for (const a of chart.list()) expect(ledgerAccount(a)).toMatch(/^(Assets|Liabilities|Equity|Income|Expenses):[A-Za-z][A-Za-z0-9]*$/);
  });

  it('writes plain decimals — no ₹ and no Indian grouping, which the parsers cannot read', () => {
    expect(ledgerAmount(Money.rupees(100000))).toBe('100000.00');
    expect(ledgerAmount(Money.ZERO)).toBe('0.00');
    expect(ledgerAmount(Money.fromPaise(-150050n))).toBe('-1500.50');
    expect(ledgerAmount(Money.fromPaise(5n))).toBe('0.05');
  });
});

describe('the export cannot hide an unbalanced entry', () => {
  it('every exported entry sums to exactly 0.00, at every step of the cycle', () => {
    for (let i = 1; i <= CYCLE_STEPS.length; i++) {
      const { chart, ledger } = cycleBooks(i);
      for (const e of ledger.entries()) expect(entryTotal(e), `${e.id} after ${i} entries`).toBe('0.00');
      const text = toLedger(ledger.entries(), chart);
      expect(text.match(/ INR$/gm)).toHaveLength(i * 2);
    }
  });

  it('keeps one posting per journal line, debit positive and credit negative', () => {
    const { chart, ledger } = cycleBooks(1);
    const text = toLedger(ledger.entries(), chart);
    expect(text).toContain('2026-04-01 * Ravi starts the business with ₹1,00,000 cash');
    expect(text).toMatch(/Assets:Cash\s+100000\.00 INR/);
    expect(text).toMatch(/Equity:Capital\s+-100000\.00 INR/);
  });

  it('the export keeps every posting: ₹2,03,000 of debits across the week (the trial balance nets to ₹1,45,000)', () => {
    const { chart, entries } = books();
    const total = entries.reduce((sum, e) => sum.add(e.lines.filter(l => l.side === 'DR').reduce((s, l) => s.add(l.amount), Money.ZERO)), Money.ZERO);
    expect(total.format()).toBe('₹2,03,000.00');
    expect(toLedger(entries, chart).match(/^2026-/gm)).toHaveLength(CYCLE_STEPS.length);
    expect(toBeancount(entries, chart).match(/^2026-.*\* "" ".*"$/gm)).toHaveLength(CYCLE_STEPS.length);
  });

  it('quotes the narration the way Beancount asks, without breaking the line', () => {
    const { chart, ledger } = cycleBooks(2);
    const text = toBeancount(ledger.entries(), chart);
    expect(text).toContain('2026-04-02 * "" "Bought machinery for cash ₹30,000"');
    const withQuote = toBeancount([{ ...ledger.entries()[0]!, narration: 'Paid "Rent" & rates' }], chart);
    expect(withQuote).toContain('* "" "Paid \'Rent\' & rates"');
  });

  it('comments are marked for the format, so a header never becomes an entry', () => {
    const { chart, ledger } = cycleBooks(1);
    expect(toLedger(ledger.entries(), chart, ['Made by Accounting Universe']).startsWith('; Made by Accounting Universe')).toBe(true);
    expect(toBeancount(ledger.entries(), chart, ['Made by Accounting Universe']).startsWith(';; Made by Accounting Universe')).toBe(true);
    expect(toLedger([], chart)).toBe('\n');
  });

  it('the whole file is stable: same books, same bytes', () => {
    const { chart, entries } = books();
    expect(toLedger(entries, chart)).toBe(toLedger(entries, chart));
    expect(toLedger(entries, chart).split('\n').filter(Boolean)).toHaveLength(CYCLE_STEPS.length * 3);
  });
});
