/**
 * Practice accounting software (#/erp): a small, offline, voucher-based package in the style students meet at work —
 * a company, ledgers placed under GROUPS (codification and hierarchy of heads), vouchers of six types, and reports
 * (day book, ledger, trial balance, trading and P&L, balance sheet) that the ENGINE produces.
 *   Class XI: source documents and vouchers, ledger, trial balance, final accounts (XI.2, XI.3).
 *   Class XII Option II: using a computerised accounting system (XII.C.using).
 * It is generic (no third-party product's names, screens or keys). GST accounting is not included yet.
 * Pure: a book is plain data; every check returns null or a sentence a Class XI student can act on.
 */
import { ChartOfAccounts, Ledger, Money, finalAccounts, type AccountType, type FinalAccounts, type Side, type TbKind, type TbLine } from '../../engine/src';
import { Rng } from './rng';

type Lang = 'en' | 'hi';

// ─────────────────────────── groups ───────────────────────────
export type GroupId =
  'capital' | 'drawings' | 'loans' | 'creditors' | 'fixed' | 'stock' | 'debtors' | 'cash' | 'bank' | 'currentAssets' | 'sales' | 'purchase' | 'directExp' | 'indirectExp' | 'indirectInc';
export interface ErpGroup {
  readonly id: GroupId;
  readonly name: string;
  readonly hi: string;
  readonly nature: AccountType;
  readonly tb: TbKind;
  /** where its balances appear */
  readonly report: 'BALANCE_SHEET' | 'TRADING' | 'PROFIT_LOSS';
  readonly example: string;
  readonly exampleHi: string;
}
export const ERP_GROUPS: readonly ErpGroup[] = [
  { id: 'capital', name: 'Capital Account', hi: 'पूँजी खाता', nature: 'CAPITAL', tb: 'CAPITAL', report: 'BALANCE_SHEET', example: 'Owner’s capital', exampleHi: 'स्वामी की पूँजी' },
  {
    id: 'drawings',
    name: 'Drawings',
    hi: 'आहरण',
    nature: 'DRAWINGS',
    tb: 'DRAWINGS',
    report: 'BALANCE_SHEET',
    example: 'Cash or goods taken by the owner',
    exampleHi: 'स्वामी द्वारा लिया गया नकद या माल',
  },
  { id: 'loans', name: 'Loans (Liability)', hi: 'ऋण (दायित्व)', nature: 'LIABILITY', tb: 'LONG_TERM_LIABILITY', report: 'BALANCE_SHEET', example: 'Bank loan', exampleHi: 'बैंक ऋण' },
  {
    id: 'creditors',
    name: 'Sundry Creditors',
    hi: 'विविध लेनदार',
    nature: 'LIABILITY',
    tb: 'CURRENT_LIABILITY',
    report: 'BALANCE_SHEET',
    example: 'Suppliers we owe',
    exampleHi: 'आपूर्तिकर्ता जिन्हें हमें देना है',
  },
  { id: 'fixed', name: 'Fixed Assets', hi: 'स्थायी संपत्तियाँ', nature: 'ASSET', tb: 'FIXED_ASSET', report: 'BALANCE_SHEET', example: 'Furniture, machinery', exampleHi: 'फ़र्नीचर, मशीनरी' },
  { id: 'stock', name: 'Stock-in-Hand', hi: 'हस्तस्थ स्टॉक', nature: 'ASSET', tb: 'OPENING_STOCK', report: 'TRADING', example: 'Opening stock of goods', exampleHi: 'माल का आरंभिक स्टॉक' },
  { id: 'debtors', name: 'Sundry Debtors', hi: 'विविध देनदार', nature: 'ASSET', tb: 'DEBTORS', report: 'BALANCE_SHEET', example: 'Customers who owe us', exampleHi: 'ग्राहक जिनसे हमें लेना है' },
  { id: 'cash', name: 'Cash-in-Hand', hi: 'हस्तस्थ रोकड़', nature: 'ASSET', tb: 'CURRENT_ASSET', report: 'BALANCE_SHEET', example: 'Cash', exampleHi: 'नकद' },
  { id: 'bank', name: 'Bank Accounts', hi: 'बैंक खाते', nature: 'ASSET', tb: 'CURRENT_ASSET', report: 'BALANCE_SHEET', example: 'Current account in a bank', exampleHi: 'बैंक में चालू खाता' },
  { id: 'currentAssets', name: 'Other Current Assets', hi: 'अन्य चालू संपत्तियाँ', nature: 'ASSET', tb: 'CURRENT_ASSET', report: 'BALANCE_SHEET', example: 'Prepaid insurance', exampleHi: 'पूर्वदत्त बीमा' },
  { id: 'sales', name: 'Sales Accounts', hi: 'विक्रय खाते', nature: 'REVENUE', tb: 'SALES', report: 'TRADING', example: 'Sales', exampleHi: 'विक्रय' },
  { id: 'purchase', name: 'Purchase Accounts', hi: 'क्रय खाते', nature: 'EXPENSE', tb: 'PURCHASES', report: 'TRADING', example: 'Purchases', exampleHi: 'क्रय' },
  { id: 'directExp', name: 'Direct Expenses', hi: 'प्रत्यक्ष व्यय', nature: 'EXPENSE', tb: 'DIRECT_EXPENSE', report: 'TRADING', example: 'Carriage inwards, wages', exampleHi: 'आवक भाड़ा, मज़दूरी' },
  {
    id: 'indirectExp',
    name: 'Indirect Expenses',
    hi: 'अप्रत्यक्ष व्यय',
    nature: 'EXPENSE',
    tb: 'INDIRECT_EXPENSE',
    report: 'PROFIT_LOSS',
    example: 'Rent, salary, depreciation',
    exampleHi: 'किराया, वेतन, मूल्यह्रास',
  },
  { id: 'indirectInc', name: 'Indirect Incomes', hi: 'अप्रत्यक्ष आय', nature: 'REVENUE', tb: 'INDIRECT_INCOME', report: 'PROFIT_LOSS', example: 'Commission received', exampleHi: 'प्राप्त कमीशन' },
];
export const groupById = (id: string) => ERP_GROUPS.find(g => g.id === id);
const isCashBank = (g: GroupId | undefined) => g === 'cash' || g === 'bank';

// ─────────────────────────── voucher types ───────────────────────────
export type VoucherType = 'CONTRA' | 'PAYMENT' | 'RECEIPT' | 'JOURNAL' | 'SALES' | 'PURCHASE';
export const VOUCHER_TYPES: readonly { id: VoucherType; key: string; name: string; hi: string; use: string; useHi: string }[] = [
  { id: 'CONTRA', key: 'C', name: 'Contra', hi: 'कॉन्ट्रा', use: 'Cash ↔ bank only: deposit, withdrawal for office use', useHi: 'केवल नकद ↔ बैंक: जमा, कार्यालय हेतु निकासी' },
  { id: 'PAYMENT', key: 'P', name: 'Payment', hi: 'भुगतान', use: 'Money goes OUT in cash or by bank', useHi: 'नकद या बैंक से पैसा बाहर जाता है' },
  { id: 'RECEIPT', key: 'R', name: 'Receipt', hi: 'प्राप्ति', use: 'Money comes IN in cash or into the bank', useHi: 'नकद या बैंक में पैसा आता है' },
  { id: 'JOURNAL', key: 'J', name: 'Journal', hi: 'जर्नल', use: 'No cash or bank: depreciation, adjustments, transfers', useHi: 'नकद या बैंक नहीं: मूल्यह्रास, समायोजन, हस्तांतरण' },
  { id: 'SALES', key: 'S', name: 'Sales', hi: 'विक्रय', use: 'Goods sold, for cash or on credit', useHi: 'माल बेचा, नकद या उधार' },
  { id: 'PURCHASE', key: 'U', name: 'Purchase', hi: 'क्रय', use: 'Goods bought, for cash or on credit', useHi: 'माल खरीदा, नकद या उधार' },
];

// ─────────────────────────── the book ───────────────────────────
export interface ErpLedger {
  readonly name: string;
  readonly group: GroupId;
  /** opening balance in paise (string, so it survives JSON); "0" for none */
  readonly opening: string;
  readonly openingSide: Side;
}
export interface ErpLine {
  readonly ledger: string;
  readonly side: Side;
  /** paise as a string */
  readonly amount: string;
}
export interface ErpVoucher {
  readonly no: number;
  readonly type: VoucherType;
  readonly date: string;
  readonly narration: string;
  readonly lines: readonly ErpLine[];
}
export interface ErpBook {
  readonly company: string;
  /** first day of the financial year, e.g. 2026-04-01 */
  readonly fyStart: string;
  readonly ledgers: readonly ErpLedger[];
  readonly vouchers: readonly ErpVoucher[];
  /** closing stock valued at the year end, paise as a string */
  readonly closingStock: string;
}
export const paise = (s: string) => BigInt(s);
const money = (p: string | bigint) => Money.fromPaise(typeof p === 'bigint' ? p : BigInt(p));
const fyEnd = (fyStart: string) => `${Number(fyStart.slice(0, 4)) + 1}${fyStart.slice(4, 5)}03-31`;
export const fyEndOf = fyEnd;
const findLedger = (b: ErpBook, name: string) => b.ledgers.find(l => l.name.toLowerCase() === name.trim().toLowerCase());

const T = {
  en: {
    company: 'Give the company a name (2 to 40 characters).',
    fy: 'The financial year must start on 1 April of a year between 2000 and 2099.',
    ledgerName: 'Give the ledger a name (1 to 40 characters).',
    ledgerDup: (n: string) => `A ledger called “${n}” already exists. Use it, or choose another name.`,
    group: 'Choose the group this ledger belongs under.',
    opening: 'The opening balance must be a positive amount in rupees, or empty.',
    openingWhere: 'Only balance sheet ledgers (and opening stock) carry an opening balance. Income and expense ledgers start at zero.',
    lines: 'A voucher needs at least one debit line and one credit line.',
    amount: 'Every line needs an amount greater than zero.',
    unknown: (n: string) => `There is no ledger called “${n}”. Create it first under the right group.`,
    twice: (n: string) => `“${n}” is on both the debit and the credit side. A ledger can be on one side only.`,
    balance: (d: string, c: string) => `The voucher does not balance: debit ${d}, credit ${c}. Make the two sides equal.`,
    date: (a: string, b: string) => `The date must be inside the financial year (${a} to ${b}).`,
    contra: 'A contra voucher uses only cash and bank ledgers. For anything else choose another voucher type.',
    paymentCr: 'In a payment voucher the credit side is cash or bank: the money goes out from there.',
    paymentDr: 'In a payment voucher the debit side is the person or expense paid, not cash or bank. Moving money between cash and bank is a contra voucher.',
    receiptDr: 'In a receipt voucher the debit side is cash or bank: the money comes in there.',
    receiptCr: 'In a receipt voucher the credit side is the person or income the money came from, not cash or bank. Moving money between cash and bank is a contra voucher.',
    journal: 'A journal voucher has no cash or bank ledger. If money moved, use payment, receipt or contra.',
    sales: 'A sales voucher credits a ledger under Sales Accounts and debits the buyer (a debtor) or cash/bank.',
    purchase: 'A purchase voucher debits a ledger under Purchase Accounts and credits the seller (a creditor) or cash/bank.',
    stock: 'Enter the closing stock as a positive amount in rupees (0 if there is none).',
  },
  hi: {
    company: 'कंपनी का नाम लिखिए (2 से 40 अक्षर)।',
    fy: 'वित्तीय वर्ष 2000 से 2099 के बीच किसी वर्ष की 1 अप्रैल से शुरू होना चाहिए।',
    ledgerName: 'खाते का नाम लिखिए (1 से 40 अक्षर)।',
    ledgerDup: (n: string) => `“${n}” नाम का खाता पहले से है। उसी का उपयोग कीजिए या दूसरा नाम चुनिए।`,
    group: 'वह समूह चुनिए जिसके अंतर्गत यह खाता आता है।',
    opening: 'आरंभिक शेष रुपयों में धनात्मक राशि हो, या खाली छोड़ें।',
    openingWhere: 'केवल तुलन पत्र के खातों (और आरंभिक स्टॉक) का आरंभिक शेष होता है। आय और व्यय के खाते शून्य से शुरू होते हैं।',
    lines: 'प्रमाणक में कम से कम एक नाम पंक्ति और एक जमा पंक्ति चाहिए।',
    amount: 'हर पंक्ति में शून्य से अधिक राशि चाहिए।',
    unknown: (n: string) => `“${n}” नाम का कोई खाता नहीं है। पहले उसे सही समूह के अंतर्गत बनाइए।`,
    twice: (n: string) => `“${n}” नाम और जमा दोनों ओर है। एक खाता केवल एक ओर हो सकता है।`,
    balance: (d: string, c: string) => `प्रमाणक संतुलित नहीं है: नाम ${d}, जमा ${c}। दोनों पक्ष बराबर कीजिए।`,
    date: (a: string, b: string) => `तिथि वित्तीय वर्ष (${a} से ${b}) के भीतर होनी चाहिए।`,
    contra: 'कॉन्ट्रा प्रमाणक में केवल नकद और बैंक खाते होते हैं। बाकी के लिए दूसरा प्रमाणक चुनिए।',
    paymentCr: 'भुगतान प्रमाणक में जमा पक्ष नकद या बैंक होता है: पैसा वहीं से जाता है।',
    paymentDr: 'भुगतान प्रमाणक में नाम पक्ष वह व्यक्ति या व्यय है जिसे भुगतान हुआ, नकद या बैंक नहीं। नकद और बैंक के बीच लेनदेन कॉन्ट्रा प्रमाणक है।',
    receiptDr: 'प्राप्ति प्रमाणक में नाम पक्ष नकद या बैंक होता है: पैसा वहीं आता है।',
    receiptCr: 'प्राप्ति प्रमाणक में जमा पक्ष वह व्यक्ति या आय है जिससे पैसा आया, नकद या बैंक नहीं। नकद और बैंक के बीच लेनदेन कॉन्ट्रा प्रमाणक है।',
    journal: 'जर्नल प्रमाणक में नकद या बैंक का खाता नहीं होता। पैसा आया-गया हो तो भुगतान, प्राप्ति या कॉन्ट्रा चुनिए।',
    sales: 'विक्रय प्रमाणक में विक्रय खाते समूह का खाता जमा और खरीदार (देनदार) या नकद/बैंक नाम होता है।',
    purchase: 'क्रय प्रमाणक में क्रय खाते समूह का खाता नाम और विक्रेता (लेनदार) या नकद/बैंक जमा होता है।',
    stock: 'अंतिम स्टॉक रुपयों में धनात्मक राशि लिखिए (न हो तो 0)।',
  },
};

/** Rupees typed by a student → paise, or null. Accepts "1,500", "₹ 1500.50". */
export function rupeesToPaise(s: string): bigint | null {
  const t = s.replace(/[₹,\s]/g, '');
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(t)) return null;
  const [r, p = ''] = t.split('.');
  return BigInt(r!) * 100n + BigInt((p + '00').slice(0, 2));
}

export function companyProblem(name: string, fyStart: string, lang: Lang = 'en'): string | null {
  const m = T[lang];
  if (name.trim().length < 2 || name.trim().length > 40) return m.company;
  if (!/^20\d\d-04-01$/.test(fyStart)) return m.fy;
  return null;
}

export function ledgerProblem(b: ErpBook, l: { name: string; group: string; opening: string }, lang: Lang = 'en'): string | null {
  const m = T[lang];
  const name = l.name.trim();
  if (name.length < 1 || name.length > 40) return m.ledgerName;
  if (findLedger(b, name)) return m.ledgerDup(name);
  const g = groupById(l.group);
  if (!g) return m.group;
  if (l.opening.trim() !== '') {
    const p = rupeesToPaise(l.opening);
    if (p === null) return m.opening;
    if (p > 0n && g.report !== 'BALANCE_SHEET' && g.id !== 'stock') return m.openingWhere;
  }
  return null;
}
/** The ledger as stored: debit-natured groups open on the debit side. */
export function makeLedger(l: { name: string; group: GroupId; opening: string }): ErpLedger {
  const g = groupById(l.group)!;
  const p = l.opening.trim() === '' ? 0n : (rupeesToPaise(l.opening) ?? 0n);
  const debitNature = g.nature === 'ASSET' || g.nature === 'EXPENSE' || g.nature === 'DRAWINGS';
  return { name: l.name.trim(), group: l.group, opening: String(p), openingSide: debitNature ? 'DR' : 'CR' };
}

export function voucherProblem(b: ErpBook, v: Omit<ErpVoucher, 'no'>, lang: Lang = 'en'): string | null {
  const m = T[lang];
  const end = fyEnd(b.fyStart);
  if (!(v.date >= b.fyStart && v.date <= end)) return m.date(b.fyStart, end);
  const dr = v.lines.filter(l => l.side === 'DR'),
    cr = v.lines.filter(l => l.side === 'CR');
  if (!dr.length || !cr.length) return m.lines;
  for (const l of v.lines) if (!/^\d+$/.test(l.amount) || paise(l.amount) <= 0n) return m.amount;
  for (const l of v.lines) if (!findLedger(b, l.ledger)) return m.unknown(l.ledger.trim());
  const nm = (l: ErpLine) => findLedger(b, l.ledger)!.name;
  for (const d of dr) if (cr.some(c => nm(c) === nm(d))) return m.twice(nm(d));
  const sum = (xs: ErpLine[]) => xs.reduce((s, l) => s + paise(l.amount), 0n);
  if (sum(dr) !== sum(cr)) return m.balance(money(sum(dr)).format(), money(sum(cr)).format());
  const g = (l: ErpLine) => findLedger(b, l.ledger)!.group;
  const cb = (l: ErpLine) => isCashBank(g(l));
  switch (v.type) {
    case 'CONTRA':
      return v.lines.every(cb) ? null : m.contra;
    case 'PAYMENT':
      if (!cr.every(cb)) return m.paymentCr;
      return dr.some(l => !cb(l)) ? null : m.paymentDr;
    case 'RECEIPT':
      if (!dr.every(cb)) return m.receiptDr;
      return cr.some(l => !cb(l)) ? null : m.receiptCr;
    case 'JOURNAL':
      return v.lines.some(cb) ? m.journal : null;
    case 'SALES':
      return cr.some(l => g(l) === 'sales') && dr.every(l => g(l) === 'debtors' || cb(l)) ? null : m.sales;
    case 'PURCHASE':
      return dr.some(l => g(l) === 'purchase') && cr.every(l => g(l) === 'creditors' || cb(l)) ? null : m.purchase;
  }
}
export const stockProblem = (s: string, lang: Lang = 'en') => (rupeesToPaise(s) === null ? T[lang].stock : null);

// ─────────────────────────── reports (the engine computes) ───────────────────────────
export interface LedgerBalance {
  readonly name: string;
  readonly group: GroupId;
  readonly debit: Money;
  readonly credit: Money;
}
export interface ErpReports {
  readonly balances: readonly LedgerBalance[];
  readonly totalDebit: Money;
  readonly totalCredit: Money;
  /** debit − credit of the opening balances (non-zero means the openings were entered wrongly) */
  readonly openingDifference: Money;
  /** null when the trial balance does not tally */
  readonly final: FinalAccounts | null;
}
const OPENING = 'Difference in opening balances';
export function erpReports(b: ErpBook): ErpReports {
  const chart = new ChartOfAccounts();
  b.ledgers.forEach((l, k) => chart.add({ id: `L${k}`, name: l.name, type: groupById(l.group)!.nature }));
  chart.add({ id: 'OPEN', name: OPENING, type: 'CAPITAL' });
  const id = (name: string) => `L${b.ledgers.findIndex(l => l.name.toLowerCase() === name.trim().toLowerCase())}`;
  const led = new Ledger(chart);
  const openLines = b.ledgers.flatMap((l, k) => (paise(l.opening) > 0n ? [{ accountId: `L${k}`, side: l.openingSide, amount: money(l.opening) }] : []));
  const od = openLines.reduce((s, l) => (l.side === 'DR' ? s + l.amount.paise : s - l.amount.paise), 0n);
  if (openLines.length) {
    const lines = [...openLines];
    if (od !== 0n) lines.push({ accountId: 'OPEN', side: od > 0n ? 'CR' : 'DR', amount: money(od > 0n ? od : -od) });
    if (lines.some(l => l.side === 'DR') && lines.some(l => l.side === 'CR')) led.post({ date: b.fyStart, narration: 'Opening balances', lines });
  }
  for (const v of b.vouchers) led.post({ date: v.date, narration: v.narration || v.type, lines: v.lines.map(l => ({ accountId: id(l.ledger), side: l.side, amount: money(l.amount) })) });
  const tb = led.trialBalance();
  const balances = b.ledgers.map((l, k) => {
    const row = tb.rows.find(r => r.account.id === `L${k}`);
    return { name: l.name, group: l.group, debit: row?.debit ?? Money.ZERO, credit: row?.credit ?? Money.ZERO };
  });
  const tbLines: TbLine[] = balances.filter(r => !r.debit.isZero() || !r.credit.isZero()).map(r => ({ name: r.name, kind: groupById(r.group)!.tb, debit: r.debit, credit: r.credit }));
  let final: FinalAccounts | null = null;
  if (od === 0n && tbLines.length) {
    try {
      const cs = paise(b.closingStock);
      final = finalAccounts(tbLines, cs > 0n ? [{ type: 'CLOSING_STOCK', amount: money(cs) }] : []);
    } catch {
      final = null;
    }
  }
  const sum = (k: 'debit' | 'credit') => Money.sum(balances.map(r => r[k]));
  return { balances, totalDebit: sum('debit'), totalCredit: sum('credit'), openingDifference: money(od), final };
}

/** Entries of one ledger with a running balance (positive = debit balance). */
export function erpLedgerAccount(b: ErpBook, name: string): { date: string; particulars: string; no: number; debit: Money; credit: Money; balance: Money }[] {
  const l = findLedger(b, name);
  if (!l) return [];
  let bal = l.openingSide === 'DR' ? paise(l.opening) : -paise(l.opening);
  const rows =
    paise(l.opening) > 0n
      ? [
          {
            date: b.fyStart,
            particulars: 'Opening balance',
            no: 0,
            debit: l.openingSide === 'DR' ? money(l.opening) : Money.ZERO,
            credit: l.openingSide === 'CR' ? money(l.opening) : Money.ZERO,
            balance: money(bal),
          },
        ]
      : [];
  for (const v of b.vouchers)
    for (const x of v.lines)
      if (x.ledger.toLowerCase() === l.name.toLowerCase()) {
        const other = v.lines.filter(o => o.side !== x.side).map(o => o.ledger);
        bal += x.side === 'DR' ? paise(x.amount) : -paise(x.amount);
        rows.push({
          date: v.date,
          particulars: `${x.side === 'DR' ? 'To' : 'By'} ${other.length === 1 ? other[0] : 'Sundries'}`,
          no: v.no,
          debit: x.side === 'DR' ? money(x.amount) : Money.ZERO,
          credit: x.side === 'CR' ? money(x.amount) : Money.ZERO,
          balance: money(bal),
        });
      }
  return rows;
}

// ─────────────────────────── guided practice ───────────────────────────
export type ErpTask =
  | { readonly kind: 'LEDGER'; readonly no: number; readonly name: string; readonly group: GroupId; readonly text: string; readonly hi: string }
  | {
      readonly kind: 'VOUCHER';
      readonly no: number;
      readonly type: VoucherType;
      readonly date: string;
      readonly lines: readonly ErpLine[];
      readonly text: string;
      readonly hi: string;
      readonly why: string;
      readonly whyHi: string;
    }
  | { readonly kind: 'STOCK'; readonly no: number; readonly amount: string; readonly text: string; readonly hi: string };
export interface ErpPractice {
  readonly seed: number;
  readonly start: ErpBook;
  readonly tasks: readonly ErpTask[];
}
export const ERP_MAX_SEED = 99_999;

/** A small trading business's first year, from the seed. Amounts are whole hundreds of rupees so they are easy to type. */
export function erpPractice(seed: number): ErpPractice {
  const r = new Rng(seed * 41 + 13);
  const R = (lo: number, hi: number, step = 1000) => r.multiple(lo, hi, step);
  const owner = r.pick(['Asha', 'Rohan', 'Meera', 'Imran', 'Kavya']);
  const ownerHi: Record<string, string> = { Asha: 'आशा', Rohan: 'रोहन', Meera: 'मीरा', Imran: 'इमरान', Kavya: 'काव्या' };
  const capital = R(150_000, 300_000, 10_000),
    deposit = R(60_000, 100_000, 10_000),
    furniture = R(20_000, 40_000, 5_000),
    buy = R(50_000, 90_000, 5_000),
    credit = R(30_000, 50_000, 5_000),
    cashSale = R(20_000, 40_000, 5_000),
    rent = R(4_000, 9_000, 500),
    fromRita = Math.min(credit, R(15_000, 30_000, 5_000)),
    toMohan = Math.min(buy, R(20_000, 40_000, 5_000)),
    drawings = R(2_000, 6_000, 500),
    dep = furniture / 10,
    closing = R(10_000, 30_000, 1_000);
  const y = 2026;
  const d = (m: number, day: number) => `${m <= 3 ? y + 1 : y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const p = (n: number) => String(BigInt(n) * 100n);
  const L = (ledger: string, side: Side, n: number): ErpLine => ({ ledger, side, amount: p(n) });
  const rs = (n: number) => money(BigInt(n) * 100n).format();
  const company = `${owner} General Store`;
  const start: ErpBook = {
    company,
    fyStart: `${y}-04-01`,
    ledgers: [
      { name: 'Cash', group: 'cash', opening: '0', openingSide: 'DR' },
      { name: 'Bank', group: 'bank', opening: '0', openingSide: 'DR' },
      { name: 'Capital', group: 'capital', opening: '0', openingSide: 'CR' },
      { name: 'Purchases', group: 'purchase', opening: '0', openingSide: 'DR' },
      { name: 'Sales', group: 'sales', opening: '0', openingSide: 'CR' },
    ],
    vouchers: [],
    closingStock: '0',
  };
  const tasks: ErpTask[] = [
    {
      kind: 'LEDGER',
      no: 1,
      name: 'Mohan',
      group: 'creditors',
      text: 'Create a ledger for Mohan, the wholesaler who will supply goods on credit.',
      hi: 'मोहन के लिए खाता बनाइए, वह थोक विक्रेता जो उधार माल देगा।',
    },
    { kind: 'LEDGER', no: 2, name: 'Rita', group: 'debtors', text: 'Create a ledger for Rita, a customer who will buy on credit.', hi: 'रीता के लिए खाता बनाइए, वह ग्राहक जो उधार खरीदेगी।' },
    { kind: 'LEDGER', no: 3, name: 'Furniture', group: 'fixed', text: 'Create a ledger for Furniture (it will be used for years).', hi: 'फ़र्नीचर का खाता बनाइए (इसका उपयोग वर्षों तक होगा)।' },
    { kind: 'LEDGER', no: 4, name: 'Rent', group: 'indirectExp', text: 'Create a ledger for Rent of the shop.', hi: 'दुकान के किराए का खाता बनाइए।' },
    {
      kind: 'LEDGER',
      no: 5,
      name: 'Drawings',
      group: 'drawings',
      text: `Create a ledger for Drawings (cash ${owner} takes for personal use).`,
      hi: `आहरण का खाता बनाइए (${ownerHi[owner]} द्वारा निजी उपयोग के लिए लिया गया नकद)।`,
    },
    { kind: 'LEDGER', no: 6, name: 'Depreciation', group: 'indirectExp', text: 'Create a ledger for Depreciation.', hi: 'मूल्यह्रास का खाता बनाइए।' },
    {
      kind: 'VOUCHER',
      no: 7,
      type: 'RECEIPT',
      date: d(4, 1),
      lines: [L('Cash', 'DR', capital), L('Capital', 'CR', capital)],
      text: `1 April: ${owner} starts the business with cash ${rs(capital)}.`,
      hi: `1 अप्रैल: ${ownerHi[owner]} ने ${rs(capital)} नकद से व्यापार शुरू किया।`,
      why: 'Cash comes in, so it is a receipt voucher: Cash Dr, Capital Cr.',
      whyHi: 'नकद आता है, इसलिए प्राप्ति प्रमाणक: नकद नाम, पूँजी जमा।',
    },
    {
      kind: 'VOUCHER',
      no: 8,
      type: 'CONTRA',
      date: d(4, 2),
      lines: [L('Bank', 'DR', deposit), L('Cash', 'CR', deposit)],
      text: `2 April: deposited ${rs(deposit)} cash into the bank.`,
      hi: `2 अप्रैल: ${rs(deposit)} नकद बैंक में जमा किए।`,
      why: 'Money moves from cash to bank only: a contra voucher. Bank Dr, Cash Cr.',
      whyHi: 'पैसा केवल नकद से बैंक में गया: कॉन्ट्रा प्रमाणक। बैंक नाम, नकद जमा।',
    },
    {
      kind: 'VOUCHER',
      no: 9,
      type: 'PAYMENT',
      date: d(4, 5),
      lines: [L('Furniture', 'DR', furniture), L('Bank', 'CR', furniture)],
      text: `5 April: bought furniture for the shop, paid ${rs(furniture)} by cheque.`,
      hi: `5 अप्रैल: दुकान के लिए फ़र्नीचर खरीदा, ${rs(furniture)} चेक से दिए।`,
      why: 'Money goes out of the bank: a payment voucher. Furniture Dr, Bank Cr.',
      whyHi: 'पैसा बैंक से बाहर गया: भुगतान प्रमाणक। फ़र्नीचर नाम, बैंक जमा।',
    },
    {
      kind: 'VOUCHER',
      no: 10,
      type: 'PURCHASE',
      date: d(4, 10),
      lines: [L('Purchases', 'DR', buy), L('Mohan', 'CR', buy)],
      text: `10 April: bought goods on credit from Mohan, ${rs(buy)}.`,
      hi: `10 अप्रैल: मोहन से ${rs(buy)} का माल उधार खरीदा।`,
      why: 'Goods bought: a purchase voucher. Purchases Dr, Mohan Cr (we owe him).',
      whyHi: 'माल खरीदा: क्रय प्रमाणक। क्रय नाम, मोहन जमा (हमें उसे देना है)।',
    },
    {
      kind: 'VOUCHER',
      no: 11,
      type: 'SALES',
      date: d(5, 3),
      lines: [L('Rita', 'DR', credit), L('Sales', 'CR', credit)],
      text: `3 May: sold goods on credit to Rita, ${rs(credit)}.`,
      hi: `3 मई: रीता को ${rs(credit)} का माल उधार बेचा।`,
      why: 'Goods sold: a sales voucher. Rita Dr (she owes us), Sales Cr.',
      whyHi: 'माल बेचा: विक्रय प्रमाणक। रीता नाम (उससे लेना है), विक्रय जमा।',
    },
    {
      kind: 'VOUCHER',
      no: 12,
      type: 'SALES',
      date: d(5, 20),
      lines: [L('Cash', 'DR', cashSale), L('Sales', 'CR', cashSale)],
      text: `20 May: sold goods for cash, ${rs(cashSale)}.`,
      hi: `20 मई: ${rs(cashSale)} का माल नकद बेचा।`,
      why: 'Goods sold, so a sales voucher even though cash came in: Cash Dr, Sales Cr.',
      whyHi: 'माल बेचा, इसलिए नकद आने पर भी विक्रय प्रमाणक: नकद नाम, विक्रय जमा।',
    },
    {
      kind: 'VOUCHER',
      no: 13,
      type: 'PAYMENT',
      date: d(6, 1),
      lines: [L('Rent', 'DR', rent), L('Bank', 'CR', rent)],
      text: `1 June: paid shop rent ${rs(rent)} by cheque.`,
      hi: `1 जून: दुकान का किराया ${rs(rent)} चेक से दिया।`,
      why: 'Money goes out of the bank: payment voucher. Rent Dr, Bank Cr.',
      whyHi: 'पैसा बैंक से गया: भुगतान प्रमाणक। किराया नाम, बैंक जमा।',
    },
    {
      kind: 'VOUCHER',
      no: 14,
      type: 'RECEIPT',
      date: d(6, 15),
      lines: [L('Bank', 'DR', fromRita), L('Rita', 'CR', fromRita)],
      text: `15 June: received a cheque of ${rs(fromRita)} from Rita and deposited it in the bank.`,
      hi: `15 जून: रीता से ${rs(fromRita)} का चेक मिला और बैंक में जमा किया।`,
      why: 'Money comes into the bank: receipt voucher. Bank Dr, Rita Cr.',
      whyHi: 'पैसा बैंक में आया: प्राप्ति प्रमाणक। बैंक नाम, रीता जमा।',
    },
    {
      kind: 'VOUCHER',
      no: 15,
      type: 'PAYMENT',
      date: d(7, 1),
      lines: [L('Mohan', 'DR', toMohan), L('Cash', 'CR', toMohan)],
      text: `1 July: paid Mohan ${rs(toMohan)} in cash.`,
      hi: `1 जुलाई: मोहन को ${rs(toMohan)} नकद दिए।`,
      why: 'Cash goes out: payment voucher. Mohan Dr, Cash Cr.',
      whyHi: 'नकद बाहर गया: भुगतान प्रमाणक। मोहन नाम, नकद जमा।',
    },
    {
      kind: 'VOUCHER',
      no: 16,
      type: 'PAYMENT',
      date: d(8, 1),
      lines: [L('Drawings', 'DR', drawings), L('Cash', 'CR', drawings)],
      text: `1 August: ${owner} took ${rs(drawings)} cash for personal use.`,
      hi: `1 अगस्त: ${ownerHi[owner]} ने निजी उपयोग के लिए ${rs(drawings)} नकद लिए।`,
      why: 'Cash goes out: payment voucher. Drawings Dr, Cash Cr.',
      whyHi: 'नकद बाहर गया: भुगतान प्रमाणक। आहरण नाम, नकद जमा।',
    },
    {
      kind: 'VOUCHER',
      no: 17,
      type: 'JOURNAL',
      date: d(3, 31),
      lines: [L('Depreciation', 'DR', dep), L('Furniture', 'CR', dep)],
      text: `31 March: charge depreciation on furniture at 10% of its cost (${rs(dep)}).`,
      hi: `31 मार्च: फ़र्नीचर पर लागत का 10% मूल्यह्रास लगाइए (${rs(dep)})।`,
      why: 'No cash or bank moves: journal voucher. Depreciation Dr, Furniture Cr.',
      whyHi: 'नकद या बैंक नहीं हिलता: जर्नल प्रमाणक। मूल्यह्रास नाम, फ़र्नीचर जमा।',
    },
    {
      kind: 'STOCK',
      no: 18,
      amount: p(closing),
      text: `31 March: goods counted in the shop are worth ${rs(closing)}. Enter the closing stock.`,
      hi: `31 मार्च: दुकान में गिना गया माल ${rs(closing)} का है। अंतिम स्टॉक दर्ज कीजिए।`,
    },
  ];
  return { seed, start, tasks };
}

const sameLines = (a: readonly ErpLine[], b: readonly ErpLine[]) => {
  const k = (l: ErpLine) => `${l.ledger.trim().toLowerCase()}|${l.side}|${paise(l.amount)}`;
  const A = a.map(k).sort(),
    B = b.map(k).sort();
  return A.length === B.length && A.every((x, i) => x === B[i]);
};
/** null when the student's work matches the task; otherwise what to fix (never the full answer). */
export function checkErpTask(task: ErpTask, work: { ledger?: { name: string; group: string }; voucher?: Omit<ErpVoucher, 'no'>; stock?: string }, lang: Lang = 'en'): string | null {
  const hi = lang === 'hi';
  if (task.kind === 'LEDGER') {
    const l = work.ledger;
    if (!l || l.name.trim().toLowerCase() !== task.name.toLowerCase()) return hi ? `इस कार्य में “${task.name}” नाम का खाता बनाना है।` : `This task asks for a ledger called “${task.name}”.`;
    if (l.group !== task.group) {
      const g = groupById(l.group);
      return hi
        ? `“${task.name}” “${g?.hi ?? l.group}” समूह में नहीं आता। सोचिए: यह संपत्ति है, दायित्व, आय या व्यय?`
        : `“${task.name}” does not belong under ${g?.name ?? l.group}. Think: is it an asset, a liability, an income or an expense?`;
    }
    return null;
  }
  if (task.kind === 'STOCK')
    return work.stock !== undefined && rupeesToPaise(work.stock) === paise(task.amount)
      ? null
      : hi
        ? 'अंतिम स्टॉक की राशि कार्य में दी गई राशि से मेल नहीं खाती।'
        : 'The closing stock does not match the amount in the task.';
  const v = work.voucher;
  if (!v) return hi ? 'पहले प्रमाणक भरिए।' : 'Fill in the voucher first.';
  const t = VOUCHER_TYPES.find(x => x.id === task.type)!;
  if (v.type !== task.type)
    return hi
      ? `प्रमाणक का प्रकार सही नहीं है। सोचिए: क्या पैसा आया, गया, केवल नकद और बैंक के बीच हिला, या माल खरीदा/बेचा गया?`
      : `The voucher type is not right. Ask: did money come in, go out, only move between cash and bank, or were goods bought or sold?`;
  if (v.date !== task.date) return hi ? `तिथि कार्य में दी गई तिथि (${task.date}) होनी चाहिए।` : `Use the date in the task (${task.date}).`;
  if (!sameLines(v.lines, task.lines)) {
    const want = (side: Side) =>
      task.lines
        .filter(l => l.side === side)
        .map(l => l.ledger.toLowerCase())
        .sort()
        .join();
    const got = (side: Side) =>
      v.lines
        .filter(l => l.side === side)
        .map(l => l.ledger.trim().toLowerCase())
        .sort()
        .join();
    if (want('DR') === got('CR') && want('CR') === got('DR'))
      return hi ? 'नाम और जमा उलटे हैं। जो प्राप्त करता है वह नाम; जो देता है वह जमा।' : 'Debit and credit are the wrong way round. The receiver is debited; the giver is credited.';
    if (want('DR') !== got('DR') || want('CR') !== got('CR'))
      return hi
        ? `${t.hi} प्रमाणक ठीक है, पर खाते सही नहीं हैं। कौन-सा खाता प्रभावित होता है, फिर से पढ़िए।`
        : `The ${t.name.toLowerCase()} voucher is right, but the ledgers are not. Read again which accounts are affected.`;
    return hi ? 'खाते सही हैं, राशि जाँचिए।' : 'The ledgers are right; check the amount.';
  }
  return null;
}

/** Attempt seeds for practice tasks: their own range above the story arcs (5 000 000 000 – 5 600 000 000). */
export const ERP_SEED_BASE = 6_000_000_000;
export const erpAttemptSeed = (seed: number, task: number) => ERP_SEED_BASE + seed * 100 + task;
