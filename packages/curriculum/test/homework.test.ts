import { describe, expect, it } from 'vitest';
import { Money, type Side } from '../../engine/src';
import {
  TXN_KINDS,
  accountKey,
  buildBooks,
  checkEntry,
  checkFinalAccounts,
  checkTrialBalance,
  classifyTbItem,
  correctEntry,
  exampleQuestion,
  faLinesFromBooks,
  findTallyErrors,
  parseAmount,
  type FaLine,
  type StudentLine,
  type Txn,
} from '../src';

const R = (n: number) => Money.rupees(n);
const a = (account: string, side: Side, amount: string): StudentLine => ({ account, side, amount });
/** The correct entry as "Account DR 1000" strings, order-free. */
const lines = (t: Txn) =>
  correctEntry(t)
    .lines.map(l => `${l.acct.en} ${l.side} ${l.amount.format()}`)
    .sort();

describe('accountKey: one key however the student writes the account', () => {
  it.each([
    ["Ram's A/c", 'ram'],
    ['To Ram A/c', 'ram'],
    ['Mr. Ram', 'ram'],
    ['Cash A/c Dr.', 'cash'],
    ['Cash Account', 'cash'],
    ['Return Inwards A/c', 'sales returns'],
    ['Returns Outward', 'purchase returns'],
    ['Salaries', 'salary'],
    ['Stationary', 'stationery'],
    ['रोकड़ खाता', 'cash'],
    ['Loan from SBI A/c', 'loan'],
    ['Interest on Loan', 'interest on loan'],
    ['', ''],
  ])('%s → %s', (text, key) => expect(accountKey(text)).toBe(key));
});

describe('parseAmount', () => {
  it('reads the ways students write amounts', () => {
    expect(parseAmount('₹ 1,00,000')?.equals(R(100000))).toBe(true);
    expect(parseAmount('Rs. 2,500/-')?.equals(R(2500))).toBe(true);
    expect(parseAmount('12500.50')?.paise).toBe(1250050n);
    expect(parseAmount('12.505')).toBeNull();
    expect(parseAmount('-5')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
  });
});

describe('correctEntry: hand-worked entries', () => {
  it('credit purchase with 10% trade discount and 18% IGST (Kiran, another state)', () => {
    // 10,000 − 10% = 9,000 taxable; IGST 18% = 1,620; Kiran 10,620
    expect(lines({ kind: 'PURCHASE', amount: '10000', mode: 'CREDIT', party: 'Kiran', tradePercent: '10', gstPercent: '18', interState: true, answer: [] })).toEqual(
      ['Input IGST DR ₹1,620.00', 'Kiran CR ₹10,620.00', 'Purchases DR ₹9,000.00'].sort(),
    );
  });
  it('cash sale with 12% GST inside the state: CGST and SGST 6% each', () => {
    expect(lines({ kind: 'SALE', amount: '20000', mode: 'CASH', gstPercent: '12', answer: [] })).toEqual(
      ['Cash DR ₹22,400.00', 'Output CGST CR ₹1,200.00', 'Output SGST CR ₹1,200.00', 'Sales CR ₹20,000.00'].sort(),
    );
  });
  it('bad debt with a part recovered', () => {
    expect(lines({ kind: 'BAD_DEBT', amount: '5000', recovered: '3000', party: 'Seema', answer: [] })).toEqual(['Bad Debts DR ₹2,000.00', 'Cash DR ₹3,000.00', 'Seema CR ₹5,000.00'].sort());
  });
  it('payment to a creditor with discount: the party is cleared by both', () => {
    expect(lines({ kind: 'PAY_CREDITOR', amount: '27500', mode: 'BANK', party: 'Ravi', discount: '500', answer: [] })).toEqual(
      ['Bank CR ₹27,500.00', 'Discount Received CR ₹500.00', 'Ravi DR ₹28,000.00'].sort(),
    );
  });
  it('goods out of the business reduce Purchases', () => {
    expect(lines({ kind: 'GOODS_DRAWN', amount: '1500', answer: [] })).toEqual(['Drawings DR ₹1,500.00', 'Purchases CR ₹1,500.00'].sort());
    expect(lines({ kind: 'GOODS_OUT', head: 'samples', amount: '800', answer: [] })).toEqual(['Advertisement DR ₹800.00', 'Purchases CR ₹800.00'].sort());
    expect(lines({ kind: 'GOODS_OUT', head: 'fire', amount: '800', answer: [] })).toEqual(['Loss by Fire DR ₹800.00', 'Purchases CR ₹800.00'].sort());
  });
  it('credit purchase with no party named goes to Creditors', () => {
    expect(lines({ kind: 'PURCHASE', amount: '6000', mode: 'CREDIT', answer: [] })).toEqual(['Creditors CR ₹6,000.00', 'Purchases DR ₹6,000.00'].sort());
  });
  it('every kind builds a balanced entry from sensible fields', () => {
    for (const k of TXN_KINDS) {
      if (k.id === 'OTHER') continue;
      const head =
        k.heads === 'EXPENSE'
          ? 'rent'
          : k.heads === 'INCOME'
            ? 'commission-received'
            : k.heads === 'ASSET'
              ? 'furniture'
              : k.heads === 'GOODS_OUT'
                ? 'charity'
                : k.heads === 'CAPITAL_INTO'
                  ? 'cash'
                  : undefined;
      const c = correctEntry({ kind: k.id, amount: '1000', ...(k.modes[0] ? { mode: k.modes[0] } : {}), ...(head ? { head } : {}), party: 'Anil', answer: [] });
      expect(c.problem, k.id).toBeUndefined();
      const dr = Money.sum(c.lines.filter(l => l.side === 'DR').map(l => l.amount));
      const cr = Money.sum(c.lines.filter(l => l.side === 'CR').map(l => l.amount));
      expect(dr.equals(cr), k.id).toBe(true);
    }
  });
  it('refuses missing or impossible fields instead of guessing', () => {
    expect(correctEntry({ kind: 'EXPENSE', amount: '', mode: 'CASH', head: 'rent', answer: [] }).problem).toBeDefined();
    expect(correctEntry({ kind: 'EXPENSE', amount: '500', head: 'rent', answer: [] }).problem).toBeDefined();
    expect(correctEntry({ kind: 'BAD_DEBT', amount: '500', recovered: '600', party: 'X', answer: [] }).problem).toBeDefined();
    expect(correctEntry({ kind: 'SALE', amount: '500', mode: 'CASH', gstPercent: '18.5', answer: [] }).problem).toBeDefined();
  });
});

describe('checkEntry: pointing at the exact wrong line', () => {
  it('a correct entry in any order and with any spelling gets 1 mark (2 halves)', () => {
    const c = checkEntry({ kind: 'EXPENSE', amount: '3000', mode: 'CASH', head: 'rent', answer: [a('To Cash A/c', 'CR', '3,000'), a('Rent A/c Dr.', 'DR', '3000')] });
    expect(c.status).toBe('CORRECT');
    expect(c.halves).toBe(2);
    expect(c.lines.every(l => l.status === 'OK')).toBe(true);
  });
  it('both sides reversed: 0 marks, each line says why', () => {
    const c = checkEntry({ kind: 'EXPENSE', amount: '3000', mode: 'CASH', head: 'rent', answer: [a('Cash', 'DR', '3000'), a('Rent', 'CR', '3000')] });
    expect(c.halves).toBe(0);
    expect(c.lines.map(l => l.status)).toEqual(['WRONG_SIDE', 'WRONG_SIDE']);
    expect(c.lines.find(l => l.expected?.acct.key === 'rent')?.why.en).toMatch(/expense/);
  });
  it('cash written for a cheque payment: credit side wrong, debit side right (½ mark)', () => {
    const c = checkEntry({ kind: 'EXPENSE', amount: '3000', mode: 'BANK', head: 'rent', answer: [a('Rent', 'DR', '3000'), a('Cash', 'CR', '3000')] });
    expect(c.halves).toBe(1);
    expect(c.lines[0]?.status).toBe('WRONG_ACCOUNT');
    expect(c.lines[0]?.why.en).toMatch(/cheque/);
  });
  it('GST purchase recorded at the invoice total: the amount hint names the taxable value', () => {
    const c = checkEntry({
      kind: 'PURCHASE',
      amount: '10000',
      mode: 'CREDIT',
      party: 'Kiran',
      tradePercent: '10',
      gstPercent: '18',
      interState: true,
      answer: [a('Purchases', 'DR', '10620'), a('Kiran', 'CR', '10620')],
    });
    const p = c.lines.find(l => l.expected?.acct.key === 'purchases');
    expect(p?.status).toBe('WRONG_AMOUNT');
    expect(p?.why.en).toMatch(/9,000/);
    expect(c.lines.find(l => l.expected?.acct.key === 'input igst')?.status).toBe('MISSING');
    expect(c.halves).toBe(1); // credit side (Kiran 10,620) is right
  });
  it('CGST + SGST used for an inter-state sale is named as such', () => {
    const c = checkEntry({
      kind: 'SALE',
      amount: '10000',
      mode: 'CREDIT',
      party: 'Gopal',
      gstPercent: '18',
      interState: true,
      answer: [a('Gopal', 'DR', '11800'), a('Sales', 'CR', '10000'), a('Output CGST', 'CR', '1800')],
    });
    const igst = c.lines.find(l => l.expected?.acct.key === 'output igst');
    expect(igst?.status).toBe('WRONG_ACCOUNT');
    expect(igst?.why.en).toMatch(/IGST/);
  });
  it('a Goods A/c is called out', () => {
    const c = checkEntry({ kind: 'PURCHASE', amount: '5000', mode: 'CASH', answer: [a('Goods', 'DR', '5000'), a('Cash', 'CR', '5000')] });
    expect(c.lines[0]?.status).toBe('WRONG_ACCOUNT');
    expect(c.lines[0]?.why.en).toMatch(/no Goods/);
  });
  it('an unbalanced entry is noted', () => {
    const c = checkEntry({ kind: 'DRAWINGS', amount: '2000', mode: 'CASH', answer: [a('Drawings', 'DR', '2000'), a('Cash', 'CR', '200')] });
    expect(c.notes.some(n => /not equal/.test(n.en))).toBe(true);
    expect(c.halves).toBe(1);
  });
  it('OTHER is posted as written and never marked', () => {
    const t: Txn = { kind: 'OTHER', amount: '900', answer: [a('Suspense', 'DR', '900'), a('Cash', 'CR', '900')] };
    expect(checkEntry(t).status).toBe('NOT_CHECKED');
    expect(checkEntry(t).outOfHalves).toBe(0);
    expect(buildBooks([t]).unchecked).toEqual([0]);
  });
  it('no answer yet is NOT_ANSWERED, not wrong', () => {
    expect(checkEntry({ kind: 'DRAWINGS', amount: '2000', mode: 'CASH', answer: [a('', 'DR', '')] }).status).toBe('NOT_ANSWERED');
  });
});

describe('worked example (hand-checked): Mohan’s first month', () => {
  const q = exampleQuestion();
  const b = buildBooks(q);

  it('marks the two planted mistakes and nothing else', () => {
    const marks = b.entries.map(e => e.halves);
    expect(marks).toEqual([2, 2, 2, 2, 1, 2, 2, 0, 2, 2, 2]);
    expect(b.entries[4]?.lines[0]?.why.en).toMatch(/not for resale/); // Furniture written as Purchases
    expect(b.entries[7]?.lines.map(l => l.status)).toEqual(['WRONG_AMOUNT', 'MISSING', 'OK']); // Ravi 27,500; Discount Received missing
    expect(b.entries[7]?.lines[0]?.why.en).toMatch(/28,000/);
  });

  it('trial balance equals the hand-worked one (₹1,41,500 each side)', () => {
    const tb = Object.fromEntries(b.tb.map(r => [r.acct.en, r.debit.isZero() ? -Number(r.credit.paise / 100n) : Number(r.debit.paise / 100n)]));
    expect(tb).toEqual({
      Cash: 93600,
      Bank: 2500,
      Capital: -100000,
      Purchases: 30000,
      Sales: -39000,
      Furniture: 10000,
      'Purchase Returns': -2000,
      Rent: 3000,
      'Discount Received': -500,
      'Discount Allowed': 400,
      Drawings: 2000,
    });
    expect(b.totalDebit.equals(R(141500))).toBe(true);
    expect(b.totalCredit.equals(R(141500))).toBe(true);
  });

  it('ledger: Cash A/c and Ravi’s A/c as written by hand', () => {
    const cash = b.ledger.find(l => l.acct.key === 'cash')!;
    expect(cash.debit.map(r => `${r.particulars} ${r.amount.format()}`)).toEqual(['To Capital ₹1,00,000.00', 'To Seema ₹23,600.00', 'To Sales ₹15,000.00']);
    expect(cash.credit.map(r => `${r.particulars} ${r.amount.format()}`)).toEqual(['By Bank ₹40,000.00', 'By Rent ₹3,000.00', 'By Drawings ₹2,000.00']);
    expect(cash.balanceSide).toBe('DR');
    expect(cash.balance.equals(R(93600))).toBe(true);
    expect(cash.total.equals(R(138600))).toBe(true);
    const ravi = b.ledger.find(l => l.acct.key === 'ravi')!;
    expect(ravi.debit.map(r => r.particulars)).toEqual(['To Purchase Returns', 'To Bank', 'To Discount Received']);
    expect(ravi.balanceSide).toBeNull();
  });

  it('final accounts with closing stock ₹8,000: GP 19,000; NP 16,100; BS 1,14,100', () => {
    const f = checkFinalAccounts(faLinesFromBooks(b), '8000', [], { gp: '19000', np: '16100', bsTotal: '1,14,100' });
    expect(f.problem).toBeUndefined();
    expect(f.marks).toBe(3);
    expect(f.accounts?.trading.grossProfit.equals(R(19000))).toBe(true);
    expect(f.accounts?.profitLoss.netProfit.equals(R(16100))).toBe(true);
    expect(f.accounts?.balanceSheet.totalAssets.equals(R(114100))).toBe(true);
  });

  it('student trial balance: Drawings on the credit side and Discount Allowed left out', () => {
    const rows = b.tb
      .filter(r => r.acct.key !== 'discount allowed')
      .map(r => {
        const side = r.acct.key === 'drawings' ? 'CR' : r.debit.isZero() ? 'CR' : 'DR';
        const amt = (r.debit.isZero() ? r.credit : r.debit).paise / 100n;
        return { account: r.acct.en, debit: side === 'DR' ? String(amt) : '', credit: side === 'CR' ? String(amt) : '' };
      });
    const c = checkTrialBalance(b.tb, rows);
    expect(c.halves).toBe(9);
    expect(c.outOfHalves).toBe(11);
    expect(c.rows.find(r => r.expected?.acct.key === 'drawings')?.status).toBe('WRONG_SIDE');
    expect(c.rows.find(r => r.expected?.acct.key === 'discount allowed')?.status).toBe('MISSING');
    // their totals: Dr 1,39,100, Cr 1,43,500 → the tally helper runs
    expect(c.studentDebit.equals(R(139100))).toBe(true);
    expect(c.studentCredit.equals(R(143500))).toBe(true);
    expect(c.tally?.findings.some(f => f.kind === 'WRONG_SIDE' && /Drawings/.test(f.text.en))).toBe(true);
  });
});

describe('cash can never be negative', () => {
  it('warns when cash goes below zero', () => {
    expect(buildBooks([{ kind: 'DRAWINGS', amount: '500', mode: 'CASH', answer: [] }]).warnings.length).toBe(1);
  });
});

describe('why doesn’t it tally? (मिलान क्यों नहीं)', () => {
  const row = (name: string, side: Side, n: number) => ({ name, side, amount: R(n) });
  it('a balance on the wrong side that is exactly half the difference: moving it fixes it', () => {
    // correct: Cash 30,000 + Purchases 20,000 + Drawings 5,000 = 55,000 = Capital 40,000 + Sales 15,000
    const r = findTallyErrors([row('Capital', 'CR', 40000), row('Cash', 'DR', 30000), row('Purchases', 'DR', 20000), row('Sales', 'CR', 15000), row('Drawings', 'CR', 5000)]);
    expect(r.difference.equals(R(-10000))).toBe(true);
    expect(r.findings[0]?.kind).toBe('WRONG_SIDE');
    expect(r.findings[0]?.strength).toBe('fixes');
    expect(r.findings[0]?.row).toBe(4);
  });
  it('swapped digits: Rent 5,400 written as 4,500 (difference 900)', () => {
    const r = findTallyErrors([row('Cash', 'DR', 10000), row('Rent', 'DR', 4500), row('Purchases', 'DR', 20000), row('Capital', 'CR', 35400)]);
    const t = r.findings.find(f => f.kind === 'TRANSPOSITION' && f.row === 1);
    expect(t?.strength).toBe('fixes');
    expect(t?.text.en).toMatch(/5,400/);
  });
  it('a slid figure: Wages 600 written as 6,000', () => {
    const r = findTallyErrors([row('Cash', 'DR', 9400), row('Wages', 'DR', 6000), row('Capital', 'CR', 10000)]);
    expect(r.findings.some(f => f.kind === 'SLIDE' && f.row === 1 && f.strength === 'fixes')).toBe(true);
  });
  it('a wrong total is reported first', () => {
    const r = findTallyErrors([row('Cash', 'DR', 60000), row('Capital', 'CR', 60000)], { debit: R(60100), credit: R(60000) });
    expect(r.difference.isZero()).toBe(true);
    expect(r.findings[0]?.kind).toBe('TOTALLING');
    expect(r.findings.some(f => f.kind === 'AGREES')).toBe(true);
  });
  it('rent, commission and interest are read by their side; unknown names are marked unsure', () => {
    expect(classifyTbItem('Rent', 'DR')).toEqual({ kind: 'INDIRECT_EXPENSE', sure: true });
    expect(classifyTbItem('Rent', 'CR')).toEqual({ kind: 'INDIRECT_INCOME', sure: true });
    expect(classifyTbItem('Return Inwards', 'DR').kind).toBe('SALES_RETURNS');
    expect(classifyTbItem('Wages', 'DR').kind).toBe('DIRECT_EXPENSE');
    expect(classifyTbItem('Bills Payable', 'CR').kind).toBe('CURRENT_LIABILITY');
    expect(classifyTbItem('Sundry Debtors', 'DR').kind).toBe('DEBTORS');
    expect(classifyTbItem('Bank', 'CR').kind).toBe('CURRENT_LIABILITY');
    expect(classifyTbItem('Zorbit', 'DR').sure).toBe(false);
  });
});

describe('final accounts from a trial balance (hand-worked)', () => {
  const L = (name: string, kind: FaLine['kind'], side: Side, n: number): FaLine => ({ name, kind, side, amount: R(n) });
  // Dr 1,20,000 = Cr 1,20,000
  const tb: FaLine[] = [
    L('Capital', 'CAPITAL', 'CR', 50000),
    L('Drawings', 'DRAWINGS', 'DR', 5000),
    L('Purchases', 'PURCHASES', 'DR', 40000),
    L('Sales', 'SALES', 'CR', 60000),
    L('Wages', 'DIRECT_EXPENSE', 'DR', 4000),
    L('Rent', 'INDIRECT_EXPENSE', 'DR', 6000),
    L('Furniture', 'FIXED_ASSET', 'DR', 20000),
    L('Debtors', 'DEBTORS', 'DR', 15000),
    L('Creditors', 'CURRENT_LIABILITY', 'CR', 10000),
    L('Cash', 'CURRENT_ASSET', 'DR', 30000),
  ];
  const adj = [
    { kind: 'OUTSTANDING' as const, account: 'Rent', amount: '1000' },
    { kind: 'DEPRECIATION' as const, account: 'Furniture', amount: '2000' },
  ];
  it('GP 28,000; NP 19,000; BS 75,000 — forgetting outstanding rent is pointed out', () => {
    const f = checkFinalAccounts(tb, '12000', adj, { gp: '28000', np: '20000', bsTotal: '75000' });
    expect(f.accounts?.trading.grossProfit.equals(R(28000))).toBe(true);
    expect(f.accounts?.profitLoss.netProfit.equals(R(19000))).toBe(true);
    expect(f.accounts?.balanceSheet.totalAssets.equals(R(75000))).toBe(true);
    expect(f.marks).toBe(2);
    const np = f.parts.find(p => p.part === 'NP');
    expect(np?.status).toBe('WRONG');
    expect(np?.why.en).toMatch(/outstanding expense/);
  });
  it('a wrong gross profit that carries into net profit says so', () => {
    const f = checkFinalAccounts(tb, '12000', adj, { gp: '16000', np: '7000' });
    expect(f.parts.find(p => p.part === 'NP')?.why.en).toMatch(/gross profit/);
    expect(f.parts.find(p => p.part === 'GP')?.why.en).toMatch(/closing stock/); // 28,000 − 16,000 = closing stock
  });
  it('a net loss is entered as a loss', () => {
    const loss = [...tb.filter(l => l.name !== 'Sales'), L('Sales', 'SALES', 'CR', 30000), L('Suspense', 'CAPITAL', 'CR', 30000)];
    const f = checkFinalAccounts(loss, '0', [], { gp: '14000', gpIsLoss: true });
    expect(f.accounts?.trading.grossProfit.equals(R(-14000))).toBe(true);
    expect(f.parts.find(p => p.part === 'GP')?.status).toBe('OK');
  });
  it('an adjustment on an item that is not in the trial balance is refused', () => {
    expect(checkFinalAccounts(tb, '0', [{ kind: 'PREPAID', account: 'Insurance', amount: '500' }], {}).problem).toBeDefined();
  });
});
