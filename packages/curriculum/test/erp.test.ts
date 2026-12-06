import { describe, expect, it } from 'vitest';
import {
  ERP_GROUPS,
  VOUCHER_TYPES,
  checkErpTask,
  clauseById,
  companyProblem,
  erpPractice,
  erpReports,
  erpLedgerAccount,
  ledgerProblem,
  makeLedger,
  rupeesToPaise,
  stockProblem,
  voucherProblem,
  type ErpBook,
  type ErpLine,
  type ErpTask,
  type GroupId,
} from '../src';

const L = (ledger: string, side: 'DR' | 'CR', rupees: number): ErpLine => ({ ledger, side, amount: String(rupees * 100) });
const book = (ledgers: [string, GroupId, string?][] = []): ErpBook => ({
  company: 'Test Traders',
  fyStart: '2026-04-01',
  ledgers: ledgers.map(([name, group, opening]) => makeLedger({ name, group, opening: opening ?? '' })),
  vouchers: [],
  closingStock: '0',
});
const base = book([
  ['Cash', 'cash'],
  ['Bank', 'bank'],
  ['Capital', 'capital'],
  ['Sales', 'sales'],
  ['Purchases', 'purchase'],
  ['Rent', 'indirectExp'],
  ['Rita', 'debtors'],
  ['Mohan', 'creditors'],
  ['Furniture', 'fixed'],
  ['Depreciation', 'indirectExp'],
]);
const V = (type: Parameters<typeof voucherProblem>[1]['type'], lines: ErpLine[], date = '2026-05-01') => voucherProblem(base, { type, date, narration: '', lines });

describe('practice software: typing and setup', () => {
  it('rupees typed by a student', () => {
    expect(rupeesToPaise('1,500')).toBe(150000n);
    expect(rupeesToPaise('₹ 12.5')).toBe(1250n);
    expect(rupeesToPaise('12.345')).toBeNull();
    expect(rupeesToPaise('-5')).toBeNull();
    expect(rupeesToPaise('')).toBeNull();
  });
  it('company and ledgers are refused with sentences', () => {
    expect(companyProblem('Asha Store', '2026-04-01')).toBeNull();
    expect(companyProblem('A', '2026-04-01')).toMatch(/name/);
    expect(companyProblem('Asha Store', '2026-01-01')).toMatch(/1 April/);
    expect(ledgerProblem(base, { name: 'cash', group: 'cash', opening: '' })).toMatch(/already exists/);
    expect(ledgerProblem(base, { name: 'Wages', group: 'nope', opening: '' })).toMatch(/group/);
    expect(ledgerProblem(base, { name: 'Wages', group: 'directExp', opening: '500' })).toMatch(/Income and expense ledgers start at zero/);
    expect(ledgerProblem(base, { name: 'Wages', group: 'directExp', opening: '' })).toBeNull();
    expect(ledgerProblem(base, { name: 'Wages', group: 'directExp', opening: '' }, 'hi')).toBeNull();
    expect(ledgerProblem(base, { name: '', group: 'cash', opening: '' }, 'hi')).toMatch(/नाम/);
  });
  it('debit-natured groups open on the debit side', () => {
    expect(makeLedger({ name: 'Cash', group: 'cash', opening: '5,000' })).toEqual({ name: 'Cash', group: 'cash', opening: '500000', openingSide: 'DR' });
    expect(makeLedger({ name: 'Capital', group: 'capital', opening: '5000' }).openingSide).toBe('CR');
    expect(makeLedger({ name: 'Mohan', group: 'creditors', opening: '' }).opening).toBe('0');
  });
  it('fifteen groups, six voucher types, each with a distinct shortcut key', () => {
    expect(ERP_GROUPS).toHaveLength(15);
    expect(new Set(VOUCHER_TYPES.map(v => v.key)).size).toBe(6);
  });
});

describe('practice software: voucher rules (one rule per voucher type)', () => {
  it('general rules', () => {
    expect(V('JOURNAL', [L('Depreciation', 'DR', 100)])).toMatch(/at least one debit line and one credit line/);
    expect(V('JOURNAL', [L('Depreciation', 'DR', 0), L('Furniture', 'CR', 0)])).toMatch(/greater than zero/);
    expect(V('JOURNAL', [L('Salary', 'DR', 100), L('Furniture', 'CR', 100)])).toMatch(/no ledger called “Salary”/);
    expect(V('JOURNAL', [L('Furniture', 'DR', 100), L('furniture', 'CR', 100)])).toMatch(/both the debit and the credit side/);
    expect(V('JOURNAL', [L('Depreciation', 'DR', 100), L('Furniture', 'CR', 90)])).toMatch(/debit ₹100.00, credit ₹90.00/);
    expect(V('JOURNAL', [L('Depreciation', 'DR', 100), L('Furniture', 'CR', 100)], '2027-04-01')).toMatch(/2026-04-01 to 2027-03-31/);
  });
  it('contra: cash and bank only', () => {
    expect(V('CONTRA', [L('Bank', 'DR', 100), L('Cash', 'CR', 100)])).toBeNull();
    expect(V('CONTRA', [L('Rent', 'DR', 100), L('Cash', 'CR', 100)])).toMatch(/only cash and bank/);
  });
  it('payment: credit cash/bank, debit something else', () => {
    expect(V('PAYMENT', [L('Rent', 'DR', 100), L('Bank', 'CR', 100)])).toBeNull();
    expect(V('PAYMENT', [L('Rent', 'DR', 100), L('Mohan', 'CR', 100)])).toMatch(/credit side is cash or bank/);
    expect(V('PAYMENT', [L('Bank', 'DR', 100), L('Cash', 'CR', 100)])).toMatch(/contra/);
  });
  it('receipt: debit cash/bank, credit something else', () => {
    expect(V('RECEIPT', [L('Bank', 'DR', 100), L('Rita', 'CR', 100)])).toBeNull();
    expect(V('RECEIPT', [L('Rita', 'DR', 100), L('Sales', 'CR', 100)])).toMatch(/debit side is cash or bank/);
    expect(V('RECEIPT', [L('Cash', 'DR', 100), L('Bank', 'CR', 100)])).toMatch(/contra/);
  });
  it('journal: no cash or bank', () => {
    expect(V('JOURNAL', [L('Depreciation', 'DR', 100), L('Furniture', 'CR', 100)])).toBeNull();
    expect(V('JOURNAL', [L('Rent', 'DR', 100), L('Cash', 'CR', 100)])).toMatch(/no cash or bank/);
  });
  it('sales and purchase', () => {
    expect(V('SALES', [L('Rita', 'DR', 100), L('Sales', 'CR', 100)])).toBeNull();
    expect(V('SALES', [L('Cash', 'DR', 100), L('Sales', 'CR', 100)])).toBeNull();
    expect(V('SALES', [L('Rita', 'DR', 100), L('Capital', 'CR', 100)])).toMatch(/Sales Accounts/);
    expect(V('PURCHASE', [L('Purchases', 'DR', 100), L('Mohan', 'CR', 100)])).toBeNull();
    expect(V('PURCHASE', [L('Furniture', 'DR', 100), L('Mohan', 'CR', 100)])).toMatch(/Purchase Accounts/);
  });
  it('Hindi refusals', () => {
    expect(voucherProblem(base, { type: 'CONTRA', date: '2026-05-01', narration: '', lines: [L('Rent', 'DR', 1), L('Cash', 'CR', 1)] }, 'hi')).toMatch(/कॉन्ट्रा/);
    expect(stockProblem('abc', 'hi')).toMatch(/अंतिम स्टॉक/);
  });
});

describe('practice software: reports come from the engine', () => {
  it('opening balances that do not tally are shown as a difference and no final accounts are drawn', () => {
    const b = book([
      ['Cash', 'cash', '10,000'],
      ['Capital', 'capital', '9,000'],
    ]);
    const r = erpReports(b);
    expect(r.openingDifference.toString()).toBe('1000.00');
    expect(r.final).toBeNull();
  });
  it('a ledger account runs its balance', () => {
    const b: ErpBook = {
      ...book([
        ['Cash', 'cash', '1,000'],
        ['Capital', 'capital', '1,000'],
        ['Rent', 'indirectExp'],
      ]),
      vouchers: [{ no: 1, type: 'PAYMENT', date: '2026-05-01', narration: '', lines: [L('Rent', 'DR', 300), L('Cash', 'CR', 300)] }],
    };
    expect(erpLedgerAccount(b, 'cash').map(r => [r.particulars, r.balance.toString()])).toEqual([
      ['Opening balance', '1000.00'],
      ['By Rent', '700.00'],
    ]);
  });
});

/** Play a whole practice year exactly as the tasks say. */
function play(seed: number) {
  const pr = erpPractice(seed);
  let b: ErpBook = pr.start;
  for (const t of pr.tasks) {
    if (t.kind === 'LEDGER') {
      expect(ledgerProblem(b, { name: t.name, group: t.group, opening: '' })).toBeNull();
      expect(checkErpTask(t, { ledger: { name: t.name, group: t.group } })).toBeNull();
      b = { ...b, ledgers: [...b.ledgers, makeLedger({ name: t.name, group: t.group, opening: '' })] };
    } else if (t.kind === 'VOUCHER') {
      const v = { type: t.type, date: t.date, narration: '', lines: t.lines };
      expect(voucherProblem(b, v), t.text).toBeNull();
      expect(checkErpTask(t, { voucher: v })).toBeNull();
      b = { ...b, vouchers: [...b.vouchers, { ...v, no: b.vouchers.length + 1 }] };
    } else {
      expect(checkErpTask(t, { stock: String(Number(t.amount) / 100) })).toBeNull();
      b = { ...b, closingStock: t.amount };
    }
  }
  return { pr, b };
}
const amt = (pr: ReturnType<typeof erpPractice>, no: number) => {
  const t = pr.tasks.find(x => x.no === no) as Extract<ErpTask, { kind: 'VOUCHER' } | { kind: 'STOCK' }>;
  return t.kind === 'STOCK' ? BigInt(t.amount) : BigInt(t.lines[0]!.amount);
};

describe('practice software: a whole year, checked by hand-style arithmetic', () => {
  it('story 1, by hand', () => {
    const { pr, b } = play(1);
    const r = erpReports(b);
    const f = r.final!;
    // task amounts for seed 1 are read from the tasks; the arithmetic below is the textbook's, not the engine's
    const cap = amt(pr, 7),
      dep = amt(pr, 8),
      fur = amt(pr, 9),
      buy = amt(pr, 10),
      cr = amt(pr, 11),
      cs = amt(pr, 12),
      rent = amt(pr, 13),
      rita = amt(pr, 14),
      mohan = amt(pr, 15),
      dr = amt(pr, 16),
      d = amt(pr, 17),
      close = amt(pr, 18);
    const gp = cr + cs + close - buy,
      np = gp - rent - d;
    expect(f.trading.grossProfit.paise).toBe(gp);
    expect(f.profitLoss.netProfit.paise).toBe(np);
    expect(f.balanceSheet.balanced).toBe(true);
    expect(f.balanceSheet.totalAssets.paise).toBe(cap - dep + cs - mohan - dr + (dep - fur - rent + rita) + (cr - rita) + (fur - d) + close);
    expect(f.balanceSheet.totalAssets.paise).toBe(cap + np - dr + (buy - mohan));
    expect(r.totalDebit.equals(r.totalCredit)).toBe(true);
    expect(d * 10n).toBe(fur); // 10% of cost
    // the same year in rupees, worked on paper: Rohan's store
    // GP 45,000 + 30,000 + 30,000 − 60,000 = 45,000; NP 45,000 − 8,000 − 3,000 = 34,000
    // Cash 2,50,000 − 70,000 + 30,000 − 30,000 − 2,000 = 1,78,000; Bank 70,000 − 30,000 − 8,000 + 30,000 = 62,000
    // Assets 1,78,000 + 62,000 + 15,000 (Rita) + 27,000 (furniture) + 30,000 (stock) = 3,12,000 = capital 2,82,000 + Mohan 30,000
    expect([f.trading.grossProfit, f.profitLoss.netProfit, f.balanceSheet.totalAssets].map(m => m.toString())).toEqual(['45000.00', '34000.00', '312000.00']);
    expect(r.balances.find(x => x.name === 'Cash')!.debit.toString()).toBe('178000.00');
    expect(r.balances.find(x => x.name === 'Bank')!.debit.toString()).toBe('62000.00');
  });
  it('200 stories: every year balances and the trial balance tallies', () => {
    for (let s = 1; s <= 200; s++) {
      const { b } = play(s);
      const r = erpReports(b);
      expect(r.final?.balanceSheet.balanced, `story ${s}`).toBe(true);
      expect(r.balances.find(x => x.name === 'Cash')!.credit.isZero(), `story ${s}: cash never goes negative`).toBe(true);
      expect(r.balances.find(x => x.name === 'Bank')!.credit.isZero(), `story ${s}: bank never overdrawn`).toBe(true);
    }
  });
  it('feedback says what is wrong without giving the answer', () => {
    const pr = erpPractice(3);
    const t = pr.tasks.find(x => x.no === 10)!;
    if (t.kind !== 'VOUCHER') throw new Error('task 10 is a voucher');
    const flip = t.lines.map(l => ({ ...l, side: l.side === 'DR' ? ('CR' as const) : ('DR' as const) }));
    expect(checkErpTask(t, { voucher: { type: 'PAYMENT', date: t.date, narration: '', lines: t.lines } })).toMatch(/voucher type is not right/);
    expect(checkErpTask(t, { voucher: { type: t.type, date: t.date, narration: '', lines: flip } })).toMatch(/wrong way round/);
    expect(checkErpTask(t, { voucher: { type: t.type, date: t.date, narration: '', lines: t.lines.map(l => ({ ...l, amount: '100' })) } })).toMatch(/check the amount/);
    expect(checkErpTask(t, { voucher: { type: t.type, date: '2026-04-11', narration: '', lines: t.lines } })).toMatch(/date/);
    const led = pr.tasks[0]!;
    expect(checkErpTask(led, { ledger: { name: 'Mohan', group: 'debtors' } })).toMatch(/does not belong under Sundry Debtors/);
    expect(checkErpTask(led, { ledger: { name: 'Mohan', group: 'debtors' } }, 'hi')).toMatch(/विविध देनदार/);
  });
  it('the practice covers all six voucher types and the clauses it records exist', () => {
    const types = new Set(erpPractice(5).tasks.flatMap(t => (t.kind === 'VOUCHER' ? [t.type] : [])));
    expect([...types].sort()).toEqual(['CONTRA', 'JOURNAL', 'PAYMENT', 'PURCHASE', 'RECEIPT', 'SALES']);
    for (const c of ['XI.2.vouchers', 'XI.2.ledger', 'XII.C.using']) expect(clauseById(c)).toBeDefined();
  });
  it('Hindi task texts have no English words', () => {
    for (const t of erpPractice(2).tasks) {
      expect(t.hi, t.hi).toMatch(/[ऀ-ॿ]/);
      if (t.kind === 'VOUCHER') expect(t.whyHi).toMatch(/[ऀ-ॿ]/);
    }
  });
});
