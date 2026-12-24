import { describe, expect, it } from 'vitest';
import { Money } from '../../engine/src';
import {
  DESK_TEMPLATES,
  amountInWords,
  bankTask,
  checkBank,
  checkDesk,
  deskIncomplete,
  deskTask,
  parseDeskAmount,
  wordsIndian,
  wordsInternational,
  type BankResponse,
  type DeskTask,
} from '../src/desk';

/** Independent oracle: paise arithmetic with half-up rounding, written here and not taken from the engine. */
const pct = (paise: bigint, rate: bigint) => {
  const n = paise * rate;
  return n / 100n + (n % 100n >= 50n ? 1n : 0n);
};

describe('amount in words (Indian system)', () => {
  it('hand-worked amounts', () => {
    expect(amountInWords(Money.ZERO)).toBe('Rupees Zero Only');
    expect(amountInWords(Money.rupees(12500))).toBe('Rupees Twelve Thousand Five Hundred Only');
    expect(amountInWords(Money.rupees(100000))).toBe('Rupees One Lakh Only');
    expect(amountInWords(Money.rupees(205019))).toBe('Rupees Two Lakh Five Thousand Nineteen Only');
    expect(amountInWords(Money.rupees(12345678))).toBe('Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Only');
    expect(amountInWords(Money.parse('10.50'))).toBe('Rupees Ten and Fifty Paise Only');
    expect(amountInWords(Money.parse('999.05'))).toBe('Rupees Nine Hundred Ninety Nine and Five Paise Only');
    expect(wordsIndian(1_000_000_000n)).toBe('One Hundred Crore');
  });
  it('the international system differs only from one lakh up', () => {
    expect(wordsInternational(1_200_000n)).toBe('One Million Two Hundred Thousand');
    expect(wordsInternational(99_999n)).toBe(wordsIndian(99_999n));
  });
  it('reads amounts the way students type them', () => {
    expect(parseDeskAmount('₹ 12,500')!.equals(Money.rupees(12500))).toBe(true);
    expect(parseDeskAmount('Rs. 99.5')!.equals(Money.parse('99.50'))).toBe(true);
    expect(parseDeskAmount('12.345')).toBeNull();
    expect(parseDeskAmount('abc')).toBeNull();
  });
});

describe('document desk', () => {
  const all: DeskTask[] = DESK_TEMPLATES.flatMap(t => [...Array(60).keys()].map(s => deskTask(s + 1, t)));

  it('every template appears for seeds alone', () => {
    const seen = new Set([...Array(200).keys()].map(s => deskTask(s + 1).id));
    expect([...seen].sort()).toEqual([...DESK_TEMPLATES].sort());
  });

  it('every voucher balances and has no zero lines', () => {
    for (const t of all) {
      const dr = t.entry.lines.filter(l => l.side === 'DR').reduce((s, l) => s + l.amount.paise, 0n);
      const cr = t.entry.lines.filter(l => l.side === 'CR').reduce((s, l) => s + l.amount.paise, 0n);
      expect(dr, t.id).toBe(cr);
      expect(t.entry.lines.every(l => l.amount.isPositive())).toBe(true);
      expect(dr).toBe(t.doc.amount.paise);
    }
  });

  it('the voucher type follows cash and bank (rule written here, not read from the task)', () => {
    for (const t of all) {
      const cashBank = t.entry.lines.filter(l => l.account === 'Cash A/c' || l.account === 'Bank A/c');
      if (cashBank.length === 0) expect(t.voucher, t.id).toBe('TRANSFER');
      else expect(t.voucher, t.id).toBe(cashBank[0]!.side === 'DR' ? 'CREDIT' : 'DEBIT');
    }
  });

  it('bill figures agree with a hand calculation: list − trade discount + freight, then GST on that', () => {
    for (const t of all.filter(x => x.doc.bill)) {
      const list = t.doc.items.reduce((s, i) => s + i.rate.paise * BigInt(i.qty), 0n);
      const taxable = list - pct(list, BigInt(t.doc.tradeDiscountPercent)) + t.doc.bill!.freight.paise;
      const tax = pct(taxable, BigInt(t.doc.gstPercent));
      expect(t.doc.bill!.taxable.paise, t.id).toBe(taxable);
      expect(t.doc.bill!.totalTax.paise).toBe(tax);
      expect(t.doc.amount.paise).toBe(taxable + tax);
      expect([5, 18]).toContain(t.doc.gstPercent);
    }
  });

  it('IGST only when the two GSTINs have different state codes', () => {
    for (const t of all.filter(x => x.doc.bill && x.doc.from.gstin && x.doc.to.gstin)) {
      const inter = t.doc.from.gstin!.slice(0, 2) !== t.doc.to.gstin!.slice(0, 2);
      expect(t.doc.interState, t.id).toBe(inter);
      expect(t.entry.lines.some(l => l.account.includes('IGST'))).toBe(inter);
      expect(t.entry.lines.some(l => l.account.includes('CGST'))).toBe(!inter);
    }
  });

  it('hand-worked accounts for each document', () => {
    const one = (tpl: (typeof DESK_TEMPLATES)[number]) => all.find(t => t.id === tpl)!;
    const sides = (t: DeskTask) => t.entry.lines.map(l => `${l.side} ${l.account.replace(/ (Traders|Enterprises|Book Depot|Paper Mills|Office Supplies)/, '')}`);
    expect(sides(one('rent-paid'))).toEqual(['DR Rent A/c', 'CR Cash A/c']);
    expect(one('rent-paid').doc.kind).toBe('RECEIPT');
    expect(one('receipt-from-debtor').entry.lines[0]).toMatchObject({ account: 'Cash A/c', side: 'DR' });
    expect(one('cheque-to-creditor').entry.lines[1]).toMatchObject({ account: 'Bank A/c', side: 'CR' });
    expect(one('purchase-return').doc.kind).toBe('DEBIT_NOTE');
    expect(one('purchase-return').entry.lines.find(l => l.account === 'Purchases Return A/c')!.side).toBe('CR');
    expect(one('sales-return').doc.kind).toBe('CREDIT_NOTE');
    expect(one('sales-return').entry.lines.find(l => l.account === 'Sales Return A/c')!.side).toBe('DR');
    expect(one('cash-purchase').doc.kind).toBe('CASH_MEMO');
  });

  it('cheques and receipts ask for words: three different options, one right; accounts offered cover the answer', () => {
    for (const t of all) {
      if (t.doc.kind === 'CHEQUE' || t.doc.kind === 'RECEIPT') {
        expect(t.words).toBe(amountInWords(t.doc.amount));
        expect(new Set(t.wordsOptions).size).toBe(3);
        expect(t.wordsOptions).toContain(t.words);
      } else expect(t.words).toBeNull();
      for (const l of t.entry.lines) expect(t.accounts).toContain(l.account);
    }
  });

  it('same seed, same task', () => {
    expect(JSON.stringify(deskTask(42), (_, v) => (typeof v === 'bigint' ? v.toString() : v))).toBe(JSON.stringify(deskTask(42), (_, v) => (typeof v === 'bigint' ? v.toString() : v)));
  });

  it('marking: full marks in any line order with ₹ and commas; wrong parts named', () => {
    const t = all.find(x => x.id === 'cheque-to-creditor')!;
    const lines = [...t.entry.lines].reverse().map(l => ({ side: l.side, account: l.account, amount: l.amount.format() }));
    const full = checkDesk(t, { doc: 'CHEQUE', voucher: 'DEBIT', lines, words: t.words! });
    expect(full).toMatchObject({ correct: 4, parts: 4, mistakes: [] });
    const bad = checkDesk(t, { doc: 'RECEIPT', voucher: 'CREDIT', lines: lines.map(l => ({ ...l, side: l.side === 'DR' ? 'CR' : 'DR' })), words: t.wordsOptions.find(w => w !== t.words)! });
    expect(bad.correct).toBe(0);
    expect(bad.mistakes).toHaveLength(5);
    expect(bad.mistakesHi).toHaveLength(5);
  });

  it('an unfinished response is refused with the step that is missing', () => {
    const t = deskTask(7, 'credit-sale');
    expect(deskIncomplete(t, { doc: '', voucher: '', lines: [] })!.en).toMatch(/Step 1/);
    expect(deskIncomplete(t, { doc: 'TAX_INVOICE', voucher: 'TRANSFER', lines: [{ side: 'DR', account: 'Sales A/c', amount: '12,00x' }] })!.en).toMatch(/line 1/);
    expect(deskIncomplete(t, { doc: 'TAX_INVOICE', voucher: 'TRANSFER', lines: [{ side: 'DR', account: 'Sales A/c', amount: '1200' }] })).toBeNull();
  });
});

describe('bank statement desk', () => {
  const tasks = [...Array(400).keys()].map(s => bankTask(s + 1));

  it('the reconciliation starting from the cash book lands exactly on the statement balance', () => {
    for (const t of tasks) {
      expect(t.brs.end.equals(t.statementBalance), `seed ${t.seed}`).toBe(true);
      expect(t.cashBookBalance.add(t.addTotal).sub(t.lessTotal).equals(t.statementBalance)).toBe(true);
    }
  });

  it('the statement balance is never negative and the running balance is right', () => {
    for (const t of tasks) {
      let b = t.opening.paise;
      for (const r of t.statement) {
        b += r.inAmt.paise - r.outAmt.paise;
        expect(r.balance!.paise).toBe(b);
        expect(b > 0n).toBe(true);
      }
    }
  });

  it('a month always has differences on both sides and matched rows that pair by amount', () => {
    for (const t of tasks) {
      expect(t.cashBook.filter(r => r.answer !== 'MATCHED').length).toBeGreaterThanOrEqual(1);
      expect(t.statement.filter(r => r.answer !== 'MATCHED').length).toBeGreaterThanOrEqual(2);
      const key = (r: { inAmt: Money; outAmt: Money }) => `${r.inAmt.paise}/${r.outAmt.paise}`;
      expect(
        t.cashBook
          .filter(r => r.answer === 'MATCHED')
          .map(key)
          .sort(),
      ).toEqual(
        t.statement
          .filter(r => r.answer === 'MATCHED')
          .map(key)
          .sort(),
      );
    }
  });

  it('hand-worked direction of each item when starting from the cash book', () => {
    const t = tasks.find(x => x.statement.some(r => r.answer === 'BANK_CHARGES_NOT_IN_CASH_BOOK') && x.cashBook.some(r => r.answer === 'CHEQUE_ISSUED_NOT_PRESENTED'))!;
    expect(t.brs.rows.find(r => r.kind === 'BANK_CHARGES_NOT_IN_CASH_BOOK')!.effect).toBe('LESS');
    expect(t.brs.rows.find(r => r.kind === 'CHEQUE_ISSUED_NOT_PRESENTED')!.effect).toBe('ADD');
  });

  it('marking: two parts, each wrong row named', () => {
    const t = tasks[0]!;
    const rows = Object.fromEntries([...t.cashBook, ...t.statement].map(r => [r.id, r.answer]));
    const right: BankResponse = { rows, add: t.addTotal.toString(), less: t.lessTotal.toString() };
    expect(checkBank(t, right)).toMatchObject({ correct: 2, parts: 2, mistakes: [] });
    const firstOdd = t.statement.find(r => r.answer !== 'MATCHED')!;
    const wrong = checkBank(t, { ...right, rows: { ...rows, [firstOdd.id]: 'MATCHED' }, less: '1' });
    expect(wrong.correct).toBe(0);
    expect(wrong.mistakes).toHaveLength(2);
  });
});
