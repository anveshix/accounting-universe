/**
 * Accountant's Desk (एकाउंटेंट की मेज़): practice with the papers an accountant handles at work.
 *   1. Document desk — a source document (tax invoice, cash memo, receipt, debit note, credit note, cheque) arrives; the
 *      student names it, chooses the voucher it needs and prepares that voucher. Cheques and receipts also ask for the
 *      amount in words (Indian system: lakh, crore). Clauses XI.2.vouchers, XI.2.subsidiary (simple GST), XI.1.gst.
 *   2. Bank statement desk — a month of the cash book's bank column beside a bank statement in the format banks print.
 *      The student ticks what matches, names the reason for every item that does not, and gives the totals to add and
 *      to deduct in the bank reconciliation statement. Clause XI.2.brs.
 * Every figure comes from the engine (`invoice`, `subsidiaryBooks`, `reconcile`); nothing here is typed in by hand.
 * Pure and deterministic: a task is a function of its seed. Hindi wording is a DRAFT (see i18n/glossary-hi.ts).
 */
import { BRS_ITEMS, Money, invoice, reconcile, subsidiaryBooks, type BrsKind, type BrsResult, type Illustration, type Invoice } from '../../engine/src';
import { Rng } from './rng';

// ─────────────────────────── amount in words (Indian system) ───────────────────────────

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const upTo99 = (n: number): string => (n < 20 ? ONES[n]! : TENS[Math.floor(n / 10)]! + (n % 10 ? ' ' + ONES[n % 10]! : ''));
const upTo999 = (n: number): string => {
  const h = Math.floor(n / 100),
    r = n % 100;
  return [h ? ONES[h]! + ' Hundred' : '', r ? upTo99(r) : ''].filter(Boolean).join(' ');
};

/** A whole number in words, Indian system: 1,23,45,678 → "One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight". */
export function wordsIndian(n: bigint): string {
  if (n < 0n) throw new RangeError('wordsIndian: the number must not be negative');
  if (n === 0n) return 'Zero';
  const crore = n / 10_000_000n,
    rest = n % 10_000_000n;
  const lakh = Number(rest / 100_000n),
    thousand = Number((rest / 1000n) % 100n),
    last = Number(rest % 1000n);
  return [crore ? wordsIndian(crore) + ' Crore' : '', lakh ? upTo99(lakh) + ' Lakh' : '', thousand ? upTo99(thousand) + ' Thousand' : '', last ? upTo999(last) : ''].filter(Boolean).join(' ');
}

/** The same number in the international system (thousand, million). Used only to build a tempting wrong option. */
export function wordsInternational(n: bigint): string {
  if (n === 0n) return 'Zero';
  const groups: [bigint, string][] = [
    [1_000_000_000n, 'Billion'],
    [1_000_000n, 'Million'],
    [1000n, 'Thousand'],
  ];
  const out: string[] = [];
  let r = n;
  for (const [g, name] of groups) {
    if (r >= g) {
      out.push(upTo999(Number(r / g)) + ' ' + name);
      r %= g;
    }
  }
  if (r) out.push(upTo999(Number(r)));
  return out.join(' ');
}

/** "Rupees Twelve Thousand Five Hundred Only", "Rupees Ten and Fifty Paise Only" — the way cheques, receipts and vouchers are written. */
export function amountInWords(m: Money): string {
  if (m.isNegative()) throw new RangeError('amountInWords: the amount must not be negative');
  const rupees = m.paise / 100n,
    paise = Number(m.paise % 100n);
  return `Rupees ${wordsIndian(rupees)}${paise ? ` and ${upTo99(paise)} Paise` : ''} Only`;
}

/** Read an amount the way students type it: "₹ 12,500", "12500.5", "12 500". Null if it is not an amount. */
export function parseDeskAmount(text: string): Money | null {
  const t = text.replace(/[₹,\s]/g, '').replace(/^Rs\.?/i, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Money.parse(t);
}

// ─────────────────────────── document desk ───────────────────────────

export type DocKind = 'TAX_INVOICE' | 'CASH_MEMO' | 'RECEIPT' | 'DEBIT_NOTE' | 'CREDIT_NOTE' | 'CHEQUE';
export type VoucherKind = 'DEBIT' | 'CREDIT' | 'TRANSFER';
interface Named<T> {
  readonly id: T;
  readonly en: string;
  readonly hi: string;
  readonly clue: string;
  readonly clueHi: string;
}
export const DOC_KINDS: readonly Named<DocKind>[] = [
  {
    id: 'TAX_INVOICE',
    en: 'Tax invoice',
    hi: 'कर बीजक',
    clue: 'Issued by a GST-registered seller for a supply of goods; shows GSTINs, taxable value and the GST charged.',
    clueHi: 'GST पंजीकृत विक्रेता द्वारा माल की आपूर्ति पर जारी; इसमें GSTIN, कर योग्य मूल्य और लगाया गया GST होता है।',
  },
  {
    id: 'CASH_MEMO',
    en: 'Cash memo',
    hi: 'नकद पर्ची',
    clue: 'Given by the seller when goods are sold for cash; it says "Cash Memo" and the money is paid on the spot.',
    clueHi: 'नकद बिक्री पर विक्रेता देता है; भुगतान उसी समय होता है।',
  },
  { id: 'RECEIPT', en: 'Receipt', hi: 'रसीद', clue: 'Written by whoever RECEIVES the money, as proof that it was received.', clueHi: 'जो राशि प्राप्त करता है, वही प्राप्ति के प्रमाण के रूप में लिखता है।' },
  {
    id: 'DEBIT_NOTE',
    en: 'Debit note',
    hi: 'नाम पत्र',
    clue: 'Sent by the BUYER to the supplier when goods are returned: the supplier’s account is debited.',
    clueHi: 'माल लौटाने पर क्रेता आपूर्तिकर्ता को भेजता है: आपूर्तिकर्ता का खाता नाम (डेबिट) होता है।',
  },
  {
    id: 'CREDIT_NOTE',
    en: 'Credit note',
    hi: 'जमा पत्र',
    clue: 'Sent by the SELLER to the customer when goods come back: the customer’s account is credited.',
    clueHi: 'माल वापस आने पर विक्रेता ग्राहक को भेजता है: ग्राहक का खाता जमा (क्रेडिट) होता है।',
  },
  {
    id: 'CHEQUE',
    en: 'Cheque',
    hi: 'चेक',
    clue: 'An order to the bank to pay; the counterfoil stays with the person who writes it.',
    clueHi: 'बैंक को भुगतान का आदेश; प्रतिपर्ण (काउंटरफ़ॉइल) लिखने वाले के पास रहता है।',
  },
];
export const VOUCHER_KINDS: readonly Named<VoucherKind>[] = [
  { id: 'DEBIT', en: 'Debit voucher (cash or bank payment)', hi: 'नाम प्रमाणक (नकद/बैंक भुगतान)', clue: 'Money goes OUT of cash or bank.', clueHi: 'नकद या बैंक से धन बाहर जाता है।' },
  { id: 'CREDIT', en: 'Credit voucher (cash or bank receipt)', hi: 'जमा प्रमाणक (नकद/बैंक प्राप्ति)', clue: 'Money comes IN to cash or bank.', clueHi: 'नकद या बैंक में धन आता है।' },
  {
    id: 'TRANSFER',
    en: 'Transfer voucher (no cash or bank)',
    hi: 'हस्तांतरण प्रमाणक (नकद/बैंक नहीं)',
    clue: 'Nothing moves through cash or bank: credit purchases, credit sales and returns.',
    clueHi: 'नकद या बैंक से कुछ नहीं जाता: उधार क्रय, उधार विक्रय और वापसी।',
  },
];

/** The student's own firm, in every task. Fictional; state code 20 is Jharkhand, so a supplier from code 19 (West Bengal) is inter-state. */
export const DESK_FIRM = { name: 'Kavya Stationers', place: 'Ranchi, Jharkhand', gstin: '20AAKFK1234Q1Z5' } as const;
const PARTIES_SAME_STATE = [
  { name: 'Mehta Traders', place: 'Jamshedpur, Jharkhand', gstin: '20AAPFM4821K1Z2' },
  { name: 'Riya Enterprises', place: 'Dhanbad, Jharkhand', gstin: '20ABCFR7310L1Z8' },
  { name: 'Sahu Book Depot', place: 'Hazaribagh, Jharkhand', gstin: '20AAQFS2964M1Z1' },
];
const PARTIES_OTHER_STATE = [
  { name: 'Bose Paper Mills', place: 'Kolkata, West Bengal', gstin: '19AADFB5512N1Z6' },
  { name: 'Patna Office Supplies', place: 'Patna, Bihar', gstin: '10AAEFP8873P1Z4' },
];
const LANDLORD = { name: 'Suresh Prasad', place: 'Ranchi, Jharkhand' };
const GOODS: readonly { en: string; hi: string; lo: number; hi_: number }[] = [
  { en: 'Notebooks (pack of 6)', hi: 'कॉपियाँ (6 का पैक)', lo: 120, hi_: 300 },
  { en: 'Ball pens (box of 10)', hi: 'बॉल पेन (10 का डिब्बा)', lo: 50, hi_: 150 },
  { en: 'A4 paper (ream of 500)', hi: 'A4 कागज़ (500 का रीम)', lo: 250, hi_: 450 },
  { en: 'Geometry boxes', hi: 'ज्यामिति बॉक्स', lo: 80, hi_: 200 },
  { en: 'School bags', hi: 'स्कूल बैग', lo: 400, hi_: 900 },
  { en: 'Registers (long book)', hi: 'रजिस्टर (लंबी कॉपी)', lo: 60, hi_: 160 },
];
const MONTHS = ['April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March'];

export interface DocParty {
  readonly name: string;
  readonly place: string;
  readonly gstin?: string;
}
export interface DocItem {
  readonly en: string;
  readonly hi: string;
  readonly qty: number;
  readonly rate: Money;
  readonly amount: Money;
}
export interface DeskDoc {
  readonly kind: DocKind;
  readonly no: string;
  readonly date: string;
  /** who wrote the document and who received it */
  readonly from: DocParty;
  readonly to: DocParty;
  readonly items: readonly DocItem[];
  readonly tradeDiscountPercent: number;
  readonly gstPercent: number;
  readonly interState: boolean;
  /** the bill's figures (null for a receipt or a cheque) */
  readonly bill: Invoice | null;
  /** the amount the document is for */
  readonly amount: Money;
  /** "Received with thanks …", "Pay … or order", the reason for a return … */
  readonly memo: string;
  readonly memoHi: string;
  /** a cheque drawn on this bank (cheques only) */
  readonly bank?: string;
}
export interface DeskTask {
  readonly id: string;
  readonly seed: number;
  /** what happened, from the firm's side */
  readonly story: string;
  readonly storyHi: string;
  readonly doc: DeskDoc;
  readonly voucher: VoucherKind;
  /** the voucher the student must prepare: computed by the engine */
  readonly entry: Illustration;
  /** words for the amount (cheques and receipts only) and the three options shown, in display order */
  readonly words: string | null;
  readonly wordsOptions: readonly string[];
  /** accounts offered in the voucher (always includes every account in the entry) */
  readonly accounts: readonly string[];
  readonly why: string;
  readonly whyHi: string;
}

export const DESK_TEMPLATES = ['credit-purchase', 'credit-sale', 'cash-purchase', 'purchase-return', 'sales-return', 'receipt-from-debtor', 'rent-paid', 'cheque-to-creditor'] as const;
export type DeskTemplate = (typeof DESK_TEMPLATES)[number];

const BASE_ACCOUNTS = [
  'Purchases A/c',
  'Sales A/c',
  'Purchases Return A/c',
  'Sales Return A/c',
  'Input CGST A/c',
  'Input SGST A/c',
  'Input IGST A/c',
  'Output CGST A/c',
  'Output SGST A/c',
  'Output IGST A/c',
  'Cash A/c',
  'Bank A/c',
  'Rent A/c',
];

function pickItems(rng: Rng, count: number): DocItem[] {
  const pool = [...GOODS];
  const out: DocItem[] = [];
  for (let i = 0; i < count; i++) {
    const g = pool.splice(rng.int(0, pool.length - 1), 1)[0]!;
    const qty = rng.int(2, 20),
      rate = Money.rupees(rng.multiple(g.lo, g.hi_, 10));
    out.push({ en: g.en, hi: g.hi, qty, rate, amount: rate.mulRatio(BigInt(qty), 1n, 'HALF_UP') });
  }
  return out;
}

function wrongWords(rng: Rng, amount: Money, right: string): string[] {
  const r = amount.paise / 100n,
    p = amount.paise % 100n;
  const withPaise = (n: bigint) => Money.fromPaise(n * 100n + p);
  const s = r.toString();
  const swapped = s.length >= 2 ? BigInt(s.slice(0, -2) + s.at(-1)! + s.at(-2)!) : r + 1n;
  const candidates = [
    r >= 100_000n ? `Rupees ${wordsInternational(r)}${p ? ` and ${upTo99(Number(p))} Paise` : ''} Only` : '',
    amountInWords(withPaise(r * 10n)),
    amountInWords(withPaise(swapped)),
    amountInWords(withPaise(r + 1000n)),
    amountInWords(withPaise(r > 1000n ? r - 1000n : r + 100n)),
  ].filter(x => x && x !== right);
  const uniq = [...new Set(candidates)];
  const first = uniq.shift()!;
  return [first, uniq[rng.int(0, uniq.length - 1)]!];
}

const shuffled = <T>(rng: Rng, xs: readonly T[]): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};

/** One document task. `template` may be fixed (tests, a teacher's link); otherwise the seed chooses it. */
export function deskTask(seed: number, template?: DeskTemplate): DeskTask {
  const rng = new Rng(seed * 7919 + 17);
  const tpl = template ?? rng.pick(DESK_TEMPLATES);
  const month = MONTHS[rng.int(0, 11)]!,
    year = month === 'January' || month === 'February' || month === 'March' ? 2027 : 2026;
  const date = `${rng.int(2, 27)} ${month} ${year}`;
  const no = String(rng.int(101, 989));
  const gstPercent = rng.pick([5, 18]);
  const me: DocParty = DESK_FIRM;
  let doc: DeskDoc, entry: Illustration, voucher: VoucherKind, story: string, storyHi: string, why: string, whyHi: string;

  const book = (kind: 'PURCHASE' | 'SALE' | 'PURCHASE_RETURN' | 'SALES_RETURN', party: string, items: DocItem[], td: number, freight: Money, inter: boolean) => {
    const listPrice = Money.sum(items.map(i => i.amount));
    const sb = subsidiaryBooks([
      { kind, party, listPrice, tradeDiscountPercent: BigInt(td), ...(freight.isZero() ? {} : { freight }), gstPercent: BigInt(gstPercent), ...(inter ? { interState: true } : {}) },
    ]);
    return sb.rows[kind][0]!;
  };

  switch (tpl) {
    case 'credit-purchase': {
      const inter = rng.int(0, 2) === 0;
      const sup = inter ? rng.pick(PARTIES_OTHER_STATE) : rng.pick(PARTIES_SAME_STATE);
      const items = pickItems(rng, rng.int(2, 3)),
        td = rng.pick([0, 5, 10]),
        freight = rng.int(0, 1) ? Money.rupees(rng.multiple(200, 800, 50)) : Money.ZERO;
      const row = book('PURCHASE', sup.name, items, td, freight, inter);
      doc = {
        kind: 'TAX_INVOICE',
        no: `INV/${no}`,
        date,
        from: sup,
        to: me,
        items,
        tradeDiscountPercent: td,
        gstPercent,
        interState: inter,
        bill: row.invoice,
        amount: row.invoice.total,
        memo: 'Terms: payment within 30 days.',
        memoHi: 'शर्तें: भुगतान 30 दिन में।',
      };
      entry = row.entry;
      voucher = 'TRANSFER';
      story = `Goods arrived from ${sup.name} with this bill. Payment is due later.`;
      storyHi = `${sup.name} से यह बिल के साथ माल आया। भुगतान बाद में होगा।`;
      why = `A credit purchase: no cash or bank moves, so a transfer voucher. Purchases are recorded at the taxable value (after trade discount, with freight billed); the GST is ${inter ? 'IGST, because the supplier is in another state (GSTIN codes differ)' : 'CGST + SGST, because both GSTINs start with the same state code'} and is input tax the firm can set off.`;
      whyHi = `उधार क्रय: नकद या बैंक नहीं, इसलिए हस्तांतरण प्रमाणक। क्रय कर योग्य मूल्य पर (व्यापारिक छूट घटाकर, भाड़ा जोड़कर) लिखा जाता है; GST ${inter ? 'IGST है, क्योंकि आपूर्तिकर्ता दूसरे राज्य में है' : 'CGST + SGST है, क्योंकि दोनों GSTIN का राज्य कोड एक है'}, और यह इनपुट कर है।`;
      break;
    }
    case 'credit-sale': {
      const inter = rng.int(0, 3) === 0;
      const cus = inter ? rng.pick(PARTIES_OTHER_STATE) : rng.pick(PARTIES_SAME_STATE);
      const items = pickItems(rng, rng.int(2, 3)),
        td = rng.pick([0, 5, 10]),
        freight = rng.int(0, 2) === 0 ? Money.rupees(rng.multiple(100, 500, 50)) : Money.ZERO;
      const row = book('SALE', cus.name, items, td, freight, inter);
      doc = {
        kind: 'TAX_INVOICE',
        no: `KS/${no}`,
        date,
        from: me,
        to: cus,
        items,
        tradeDiscountPercent: td,
        gstPercent,
        interState: inter,
        bill: row.invoice,
        amount: row.invoice.total,
        memo: 'Office copy. Payment within 15 days.',
        memoHi: 'कार्यालय प्रति। भुगतान 15 दिन में।',
      };
      entry = row.entry;
      voucher = 'TRANSFER';
      story = `Your firm sold goods on credit to ${cus.name}. This is the office copy of your own bill.`;
      storyHi = `आपकी फ़र्म ने ${cus.name} को उधार माल बेचा। यह आपके अपने बिल की कार्यालय प्रति है।`;
      why = `A credit sale: no cash or bank moves, so a transfer voucher. The customer owes the full bill; Sales is credited with the taxable value and the GST charged is output tax, owed to the government.`;
      whyHi = `उधार विक्रय: नकद या बैंक नहीं, इसलिए हस्तांतरण प्रमाणक। ग्राहक पूरा बिल देगा; विक्रय खाते में कर योग्य मूल्य और लिया गया GST आउटपुट कर है।`;
      break;
    }
    case 'cash-purchase': {
      const shop = rng.pick(PARTIES_SAME_STATE);
      const items = pickItems(rng, rng.int(1, 2));
      const bill = invoice({ listPrice: Money.sum(items.map(i => i.amount)), gstPercent: BigInt(gstPercent) });
      const L = (account: string, side: 'DR' | 'CR', amount: Money) => ({ account, side, amount });
      entry = {
        narration: `Goods bought for cash from ${shop.name}`,
        lines: [L('Purchases A/c', 'DR', bill.taxable), L('Input CGST A/c', 'DR', bill.cgst), L('Input SGST A/c', 'DR', bill.sgst), L('Cash A/c', 'CR', bill.total)],
      };
      doc = {
        kind: 'CASH_MEMO',
        no: `CM-${no}`,
        date,
        from: shop,
        to: me,
        items,
        tradeDiscountPercent: 0,
        gstPercent,
        interState: false,
        bill,
        amount: bill.total,
        memo: 'Goods once sold will not be taken back. Paid in cash.',
        memoHi: 'बिका हुआ माल वापस नहीं होगा। नकद भुगतान।',
      };
      voucher = 'DEBIT';
      story = `Your firm bought goods from ${shop.name} and paid cash at the counter.`;
      storyHi = `आपकी फ़र्म ने ${shop.name} से माल ख़रीदा और काउंटर पर नकद भुगतान किया।`;
      why = 'Cash went out, so a debit voucher. A cash memo has no creditor: Cash is credited with the full amount paid, including the GST.';
      whyHi = 'नकद बाहर गया, इसलिए नाम प्रमाणक। नकद पर्ची में लेनदार नहीं होता: नकद खाता GST सहित पूरी राशि से जमा होता है।';
      break;
    }
    case 'purchase-return': {
      const inter = rng.int(0, 2) === 0;
      const sup = inter ? rng.pick(PARTIES_OTHER_STATE) : rng.pick(PARTIES_SAME_STATE);
      const items = pickItems(rng, 1).map(i => (i.qty > 6 ? { ...i, qty: 3, amount: i.rate.mulRatio(3n, 1n, 'HALF_UP') } : i)),
        td = rng.pick([0, 5, 10]);
      const row = book('PURCHASE_RETURN', sup.name, items, td, Money.ZERO, inter);
      doc = {
        kind: 'DEBIT_NOTE',
        no: `DN/${no}`,
        date,
        from: me,
        to: sup,
        items,
        tradeDiscountPercent: td,
        gstPercent,
        interState: inter,
        bill: row.invoice,
        amount: row.invoice.total,
        memo: 'Returned: damaged in transit. Your account has been debited.',
        memoHi: 'वापस: रास्ते में क्षतिग्रस्त। आपका खाता नाम किया गया।',
      };
      entry = row.entry;
      voucher = 'TRANSFER';
      story = `Some goods bought on credit from ${sup.name} were damaged, so your firm sent them back with this note.`;
      storyHi = `${sup.name} से उधार ख़रीदा कुछ माल ख़राब निकला, इसलिए फ़र्म ने इस पत्र के साथ वापस भेजा।`;
      why =
        'A return to the supplier: no cash or bank moves, so a transfer voucher. The supplier is debited with the full amount, Purchases Return is credited with the taxable value, and the input GST claimed earlier is reversed (credited).';
      whyHi = 'आपूर्तिकर्ता को वापसी: नकद या बैंक नहीं, इसलिए हस्तांतरण प्रमाणक। आपूर्तिकर्ता पूरी राशि से नाम, क्रय वापसी कर योग्य मूल्य से जमा, और पहले लिया इनपुट GST उलट (जमा) होता है।';
      break;
    }
    case 'sales-return': {
      const cus = rng.pick(PARTIES_SAME_STATE);
      const items = pickItems(rng, 1).map(i => (i.qty > 6 ? { ...i, qty: 2, amount: i.rate.mulRatio(2n, 1n, 'HALF_UP') } : i)),
        td = rng.pick([0, 5]);
      const row = book('SALES_RETURN', cus.name, items, td, Money.ZERO, false);
      doc = {
        kind: 'CREDIT_NOTE',
        no: `CN/${no}`,
        date,
        from: me,
        to: cus,
        items,
        tradeDiscountPercent: td,
        gstPercent,
        interState: false,
        bill: row.invoice,
        amount: row.invoice.total,
        memo: 'Goods received back: wrong size supplied. Your account has been credited.',
        memoHi: 'माल वापस मिला: ग़लत आकार भेजा गया था। आपका खाता जमा किया गया।',
      };
      entry = row.entry;
      voucher = 'TRANSFER';
      story = `${cus.name} returned some goods your firm had sold on credit. Your firm sent them this note.`;
      storyHi = `${cus.name} ने उधार बेचा कुछ माल लौटाया। फ़र्म ने उन्हें यह पत्र भेजा।`;
      why =
        'Goods came back from a credit customer: no cash or bank moves, so a transfer voucher. Sales Return is debited with the taxable value, the output GST is reduced (debited), and the customer is credited with the full amount.';
      whyHi = 'उधार ग्राहक से माल वापस आया: नकद या बैंक नहीं, इसलिए हस्तांतरण प्रमाणक। विक्रय वापसी कर योग्य मूल्य से नाम, आउटपुट GST घटता (नाम) है, और ग्राहक पूरी राशि से जमा होता है।';
      break;
    }
    case 'receipt-from-debtor': {
      const cus = rng.pick(PARTIES_SAME_STATE);
      const amount = Money.rupees(rng.multiple(1500, 95000, 50));
      entry = {
        narration: `Cash received from ${cus.name}`,
        lines: [
          { account: 'Cash A/c', side: 'DR', amount },
          { account: `${cus.name} A/c`, side: 'CR', amount },
        ],
      };
      doc = {
        kind: 'RECEIPT',
        no: `R-${no}`,
        date,
        from: me,
        to: cus,
        items: [],
        tradeDiscountPercent: 0,
        gstPercent: 0,
        interState: false,
        bill: null,
        amount,
        memo: `Received with thanks from ${cus.name} in cash, against our bill.`,
        memoHi: `${cus.name} से धन्यवाद सहित नकद प्राप्त, हमारे बिल के विरुद्ध।`,
      };
      voucher = 'CREDIT';
      story = `${cus.name}, a customer who owed money, paid cash. Your firm wrote this receipt for them.`;
      storyHi = `${cus.name}, जिन पर उधार था, ने नकद भुगतान किया। फ़र्म ने उन्हें यह रसीद दी।`;
      why = 'Cash came in, so a credit voucher. The firm writes the receipt because it received the money; the debtor’s account is credited, Cash is debited.';
      whyHi = 'नकद आया, इसलिए जमा प्रमाणक। राशि फ़र्म को मिली, इसलिए रसीद फ़र्म लिखती है; देनदार का खाता जमा और नकद खाता नाम।';
      break;
    }
    case 'rent-paid': {
      const amount = Money.rupees(rng.multiple(6000, 30000, 500));
      entry = {
        narration: `Rent for ${month} paid in cash`,
        lines: [
          { account: 'Rent A/c', side: 'DR', amount },
          { account: 'Cash A/c', side: 'CR', amount },
        ],
      };
      doc = {
        kind: 'RECEIPT',
        no: `${rng.int(11, 99)}`,
        date,
        from: LANDLORD,
        to: me,
        items: [],
        tradeDiscountPercent: 0,
        gstPercent: 0,
        interState: false,
        bill: null,
        amount,
        memo: `Received from ${DESK_FIRM.name} in cash, the shop rent for ${month} ${year}.`,
        memoHi: `${DESK_FIRM.name} से ${month} ${year} की दुकान का किराया नकद प्राप्त।`,
      };
      voucher = 'DEBIT';
      story = `Your firm paid the month’s shop rent in cash. The landlord, ${LANDLORD.name}, gave this receipt.`;
      storyHi = `फ़र्म ने महीने का दुकान किराया नकद दिया। मकान मालिक ${LANDLORD.name} ने यह रसीद दी।`;
      why = 'A receipt is written by whoever receives the money. Here the landlord received it, so for your firm it is proof of a PAYMENT: a debit voucher, Rent debited, Cash credited.';
      whyHi = 'रसीद वही लिखता है जिसे राशि मिली। यहाँ मकान मालिक को मिली, इसलिए फ़र्म के लिए यह भुगतान का प्रमाण है: नाम प्रमाणक, किराया नाम, नकद जमा।';
      break;
    }
    case 'cheque-to-creditor': {
      const sup = rng.pick([...PARTIES_SAME_STATE, ...PARTIES_OTHER_STATE]);
      const amount = Money.rupees(rng.multiple(5000, 480000, 50));
      entry = {
        narration: `Paid ${sup.name} by cheque`,
        lines: [
          { account: `${sup.name} A/c`, side: 'DR', amount },
          { account: 'Bank A/c', side: 'CR', amount },
        ],
      };
      doc = {
        kind: 'CHEQUE',
        no: String(rng.int(100000, 999999)),
        date,
        from: me,
        to: sup,
        items: [],
        tradeDiscountPercent: 0,
        gstPercent: 0,
        interState: false,
        bill: null,
        amount,
        memo: `Pay ${sup.name} or order. A/c payee only.`,
        memoHi: `${sup.name} या आदेशानुसार भुगतान करें। केवल प्राप्तकर्ता खाता।`,
        bank: 'State Bank of India, Main Road Branch',
      };
      voucher = 'DEBIT';
      story = `Your firm cleared what it owed ${sup.name} by writing this cheque on its current account.`;
      storyHi = `फ़र्म ने ${sup.name} का बकाया अपने चालू खाते के इस चेक से चुकाया।`;
      why = 'Money leaves the bank, so a debit voucher. The creditor is debited (the debt is gone), Bank is credited. Write the amount in words exactly, so nobody can change it.';
      whyHi = 'बैंक से धन जाता है, इसलिए नाम प्रमाणक। लेनदार नाम (कर्ज़ ख़त्म), बैंक जमा। राशि शब्दों में सही लिखें, ताकि कोई बदल न सके।';
      break;
    }
  }

  const words = doc.kind === 'CHEQUE' || doc.kind === 'RECEIPT' ? amountInWords(doc.amount) : null;
  const wordsOptions = words ? shuffled(rng, [words, ...wrongWords(rng, doc.amount, words)]) : [];
  const parties = [...PARTIES_SAME_STATE, ...PARTIES_OTHER_STATE].map(p => `${p.name} A/c`);
  const accounts = [...new Set([...BASE_ACCOUNTS, ...parties, ...entry.lines.map(l => l.account)])];
  return { id: tpl, seed, story, storyHi, doc, voucher, entry: { narration: entry.narration, lines: entry.lines.filter(l => !l.amount.isZero()) }, words, wordsOptions, accounts, why, whyHi };
}

export interface VoucherLineInput {
  readonly side: 'DR' | 'CR' | '';
  readonly account: string;
  readonly amount: string;
}
export interface DeskResponse {
  readonly doc: DocKind | '';
  readonly voucher: VoucherKind | '';
  readonly lines: readonly VoucherLineInput[];
  readonly words?: string;
}
export interface DeskMark {
  readonly correct: number;
  readonly parts: number;
  readonly mistakes: readonly string[];
  readonly mistakesHi: readonly string[];
}

/** Null when every step is answered; otherwise the step still missing, as a sentence. */
export function deskIncomplete(t: DeskTask, r: DeskResponse): { en: string; hi: string } | null {
  if (!r.doc) return { en: 'Step 1: name the document.', hi: 'चरण 1: प्रलेख का नाम चुनें।' };
  if (!r.voucher) return { en: 'Step 2: choose the voucher.', hi: 'चरण 2: प्रमाणक चुनें।' };
  if (r.lines.every(l => !l.account && !l.amount.trim())) return { en: 'Step 3: fill in the voucher lines.', hi: 'चरण 3: प्रमाणक की पंक्तियाँ भरें।' };
  for (const [i, l] of r.lines.entries()) {
    if (!l.account && !l.amount.trim()) continue;
    if (!l.side || !l.account) return { en: `Voucher line ${i + 1}: choose Dr or Cr and the account.`, hi: `प्रमाणक पंक्ति ${i + 1}: नाम/जमा और खाता चुनें।` };
    if (!parseDeskAmount(l.amount)) return { en: `Voucher line ${i + 1}: type the amount in rupees, like 12500 or 12500.50.`, hi: `प्रमाणक पंक्ति ${i + 1}: राशि रुपयों में लिखें, जैसे 12500 या 12500.50।` };
  }
  if (t.words && !r.words) return { en: 'Step 4: choose the amount in words.', hi: 'चरण 4: शब्दों में राशि चुनें।' };
  return null;
}

/** Mark a response. Parts: document, voucher, voucher lines (all must match, in any order), and the words where asked. */
export function checkDesk(t: DeskTask, r: DeskResponse): DeskMark {
  const mistakes: string[] = [],
    mistakesHi: string[] = [];
  let correct = 0;
  const docName = (k: string) => DOC_KINDS.find(d => d.id === k);
  if (r.doc === t.doc.kind) correct++;
  else {
    mistakes.push(`It is a ${docName(t.doc.kind)!.en.toLowerCase()}, not a ${docName(r.doc)?.en.toLowerCase() ?? 'blank'}: ${docName(t.doc.kind)!.clue}`);
    mistakesHi.push(`यह ${docName(t.doc.kind)!.hi} है, ${docName(r.doc)?.hi ?? 'खाली'} नहीं: ${docName(t.doc.kind)!.clueHi}`);
  }
  const vName = (k: string) => VOUCHER_KINDS.find(v => v.id === k);
  if (r.voucher === t.voucher) correct++;
  else {
    mistakes.push(`The voucher is a ${vName(t.voucher)!.en.toLowerCase()}: ${vName(t.voucher)!.clue}`);
    mistakesHi.push(`प्रमाणक ${vName(t.voucher)!.hi} है: ${vName(t.voucher)!.clueHi}`);
  }
  const key = (side: string, account: string, amount: Money) => `${side}|${account}|${amount.toString()}`;
  const want = t.entry.lines.map(l => key(l.side, l.account, l.amount));
  const given = r.lines.filter(l => l.account || l.amount.trim()).map(l => key(l.side, l.account, parseDeskAmount(l.amount) ?? Money.ZERO));
  const left = [...want];
  const extra: string[] = [];
  for (const g of given) {
    const i = left.indexOf(g);
    if (i >= 0) left.splice(i, 1);
    else extra.push(g);
  }
  if (left.length === 0 && extra.length === 0) correct++;
  else {
    const show = (k: string) => {
      const [s, a, m] = k.split('|');
      return `${s === 'DR' ? 'Dr' : 'Cr'} ${a} ${Money.parse(m!).format()}`;
    };
    if (left.length) {
      mistakes.push(`Missing or wrong in the voucher: ${left.map(show).join('; ')}.`);
      mistakesHi.push(`प्रमाणक में छूटा या ग़लत: ${left.map(show).join('; ')}।`);
    }
    if (extra.length) {
      mistakes.push(`Should not be there: ${extra.map(show).join('; ')}.`);
      mistakesHi.push(`नहीं होना चाहिए: ${extra.map(show).join('; ')}।`);
    }
  }
  if (t.words) {
    if (r.words === t.words) correct++;
    else {
      mistakes.push(`In words: "${t.words}" (Indian system: thousand, lakh, crore; end with "Only").`);
      mistakesHi.push(`शब्दों में: "${t.words}" (भारतीय पद्धति: हज़ार, लाख, करोड़; अंत में "Only")।`);
    }
  }
  return { correct, parts: t.words ? 4 : 3, mistakes, mistakesHi };
}

// ─────────────────────────── bank statement desk ───────────────────────────

export type BankAnswer = 'MATCHED' | BrsKind;
export interface BankRow {
  readonly id: string;
  readonly day: number;
  readonly text: string;
  readonly textHi: string;
  /** cheque or reference number, as printed */
  readonly ref: string;
  /** cash book: Dr = money into the bank; statement: deposit (credit). */
  readonly inAmt: Money;
  /** cash book: Cr = money out of the bank; statement: withdrawal (debit). */
  readonly outAmt: Money;
  /** running balance (statement only) */
  readonly balance?: Money;
  readonly answer: BankAnswer;
}
export interface BankTask {
  readonly seed: number;
  readonly month: string;
  readonly opening: Money;
  readonly cashBook: readonly BankRow[];
  readonly statement: readonly BankRow[];
  readonly cashBookBalance: Money;
  readonly statementBalance: Money;
  readonly brs: BrsResult;
  readonly addTotal: Money;
  readonly lessTotal: Money;
}

/** The reasons a cash-book row or a statement row can be unmatched, with Hindi (DRAFT). */
export const BANK_REASONS: readonly { id: BankAnswer; side: 'BOTH' | 'CASH_BOOK' | 'STATEMENT'; en: string; hi: string }[] = [
  { id: 'MATCHED', side: 'BOTH', en: 'Matched: in both records', hi: 'मिलान: दोनों में दर्ज' },
  { id: 'CHEQUE_ISSUED_NOT_PRESENTED', side: 'CASH_BOOK', en: BRS_ITEMS.CHEQUE_ISSUED_NOT_PRESENTED.label, hi: 'जारी चेक, भुगतान हेतु अभी प्रस्तुत नहीं' },
  { id: 'CHEQUE_DEPOSITED_NOT_COLLECTED', side: 'CASH_BOOK', en: BRS_ITEMS.CHEQUE_DEPOSITED_NOT_COLLECTED.label, hi: 'जमा किया चेक, अभी संग्रहित/जमा नहीं हुआ' },
  { id: 'BANK_CHARGES_NOT_IN_CASH_BOOK', side: 'STATEMENT', en: BRS_ITEMS.BANK_CHARGES_NOT_IN_CASH_BOOK.label, hi: 'बैंक प्रभार, रोकड़ बही में अभी नहीं' },
  { id: 'INTEREST_CREDITED_NOT_IN_CASH_BOOK', side: 'STATEMENT', en: BRS_ITEMS.INTEREST_CREDITED_NOT_IN_CASH_BOOK.label, hi: 'बैंक द्वारा जमा ब्याज, रोकड़ बही में अभी नहीं' },
  { id: 'DIRECT_DEPOSIT_BY_CUSTOMER', side: 'STATEMENT', en: BRS_ITEMS.DIRECT_DEPOSIT_BY_CUSTOMER.label, hi: 'ग्राहक द्वारा सीधे बैंक में जमा, रोकड़ बही में अभी नहीं' },
  { id: 'DIRECT_PAYMENT_BY_BANK', side: 'STATEMENT', en: BRS_ITEMS.DIRECT_PAYMENT_BY_BANK.label, hi: 'बैंक द्वारा सीधा भुगतान (स्थायी निर्देश), रोकड़ बही में अभी नहीं' },
  { id: 'CHEQUE_DISHONOURED', side: 'STATEMENT', en: BRS_ITEMS.CHEQUE_DISHONOURED.label, hi: 'जमा किया चेक अनादरित, रोकड़ बही में अभी नहीं' },
];

const CUSTOMERS = ['Riya Enterprises', 'Sahu Book Depot', 'Green Valley School', 'Anil Kumar', 'Mehta Traders'];
const SUPPLIERS = ['Bose Paper Mills', 'Patna Office Supplies', 'Mehta Traders', 'Ink World'];

/** A month of the bank column and the bank statement. Starts agreed; the differences are the classic BRS items. */
export function bankTask(seed: number): BankTask {
  const rng = new Rng(seed * 104729 + 3);
  const month = rng.pick(['April', 'July', 'September', 'October', 'December', 'March']);
  const opening = Money.rupees(rng.multiple(40000, 90000, 500));
  let chq = rng.int(310001, 310900);
  let dep = rng.int(5100, 5900);
  const cb: Omit<BankRow, 'id'>[] = [],
    sb: Omit<BankRow, 'id' | 'balance'>[] = [];
  const amt = (lo: number, hi: number) => Money.rupees(rng.multiple(lo, hi, 50));
  const Z = Money.ZERO;

  // matched: two cheques received and collected, one cheque paid, one cash deposit (deposits are matched in both)
  for (let i = 0; i < 2; i++) {
    const who = rng.pick(CUSTOMERS),
      a = amt(4000, 25000),
      d = rng.int(2, 18),
      no = String(++dep);
    cb.push({ day: d, text: `To ${who} (cheque deposited)`, textHi: `${who} से (चेक जमा)`, ref: no, inAmt: a, outAmt: Z, answer: 'MATCHED' });
    sb.push({ day: d + rng.int(1, 3), text: `CLG CHQ DEP ${no} ${who.toUpperCase()}`, textHi: `समाशोधन चेक जमा ${no}`, ref: no, inAmt: a, outAmt: Z, answer: 'MATCHED' });
  }
  {
    const who = rng.pick(SUPPLIERS),
      a = amt(3000, 18000),
      d = rng.int(3, 15),
      no = String(++chq);
    cb.push({ day: d, text: `By ${who} (cheque issued)`, textHi: `${who} को (चेक जारी)`, ref: no, inAmt: Z, outAmt: a, answer: 'MATCHED' });
    sb.push({ day: d + rng.int(2, 5), text: `CHQ PAID ${no} ${who.toUpperCase()}`, textHi: `चेक भुगतान ${no}`, ref: no, inAmt: Z, outAmt: a, answer: 'MATCHED' });
  }
  {
    const a = amt(5000, 20000),
      d = rng.int(4, 20);
    cb.push({ day: d, text: 'To Cash (cash deposited)', textHi: 'नकद से (नकद जमा)', ref: '—', inAmt: a, outAmt: Z, answer: 'MATCHED' });
    sb.push({ day: d, text: 'CASH DEPOSIT BY SELF', textHi: 'स्वयं द्वारा नकद जमा', ref: '—', inAmt: a, outAmt: Z, answer: 'MATCHED' });
  }

  // unmatched: one or two from the cash book side, two or three from the statement side
  const cbKinds = shuffled(rng, ['CHEQUE_ISSUED_NOT_PRESENTED', 'CHEQUE_DEPOSITED_NOT_COLLECTED'] as const).slice(0, rng.int(1, 2));
  const sbKinds = shuffled(rng, ['BANK_CHARGES_NOT_IN_CASH_BOOK', 'INTEREST_CREDITED_NOT_IN_CASH_BOOK', 'DIRECT_DEPOSIT_BY_CUSTOMER', 'DIRECT_PAYMENT_BY_BANK', 'CHEQUE_DISHONOURED'] as const).slice(
    0,
    rng.int(2, 3),
  );
  for (const k of cbKinds) {
    const d = rng.int(27, 30);
    if (k === 'CHEQUE_ISSUED_NOT_PRESENTED') {
      const who = rng.pick(SUPPLIERS),
        no = String(++chq);
      cb.push({ day: d, text: `By ${who} (cheque issued)`, textHi: `${who} को (चेक जारी)`, ref: no, inAmt: Z, outAmt: amt(2500, 15000), answer: k });
    } else {
      const who = rng.pick(CUSTOMERS),
        no = String(++dep);
      cb.push({ day: d, text: `To ${who} (cheque deposited)`, textHi: `${who} से (चेक जमा)`, ref: no, inAmt: amt(2500, 15000), outAmt: Z, answer: k });
    }
  }
  for (const k of sbKinds) {
    const d = rng.int(10, 30);
    switch (k) {
      case 'BANK_CHARGES_NOT_IN_CASH_BOOK':
        sb.push({ day: d, text: 'SMS/SERVICE CHGS INCL GST', textHi: 'SMS/सेवा प्रभार (GST सहित)', ref: '—', inAmt: Z, outAmt: Money.rupees(rng.multiple(100, 600, 10)), answer: k });
        break;
      case 'INTEREST_CREDITED_NOT_IN_CASH_BOOK':
        sb.push({ day: 30, text: 'INT.PD ON FD LINKED A/C', textHi: 'ब्याज जमा', ref: '—', inAmt: Money.rupees(rng.multiple(200, 1500, 10)), outAmt: Z, answer: k });
        break;
      case 'DIRECT_DEPOSIT_BY_CUSTOMER': {
        const who = rng.pick(CUSTOMERS);
        sb.push({ day: d, text: `NEFT CR ${who.toUpperCase()}`, textHi: `NEFT जमा ${who}`, ref: `N${rng.int(10000000, 99999999)}`, inAmt: amt(3000, 20000), outAmt: Z, answer: k });
        break;
      }
      case 'DIRECT_PAYMENT_BY_BANK':
        sb.push({
          day: d,
          text: 'ECS DR LIC PREMIUM (STANDING INSTR.)',
          textHi: 'ECS नाम: बीमा प्रीमियम (स्थायी निर्देश)',
          ref: `E${rng.int(100000, 999999)}`,
          inAmt: Z,
          outAmt: amt(1500, 8000),
          answer: k,
        });
        break;
      case 'CHEQUE_DISHONOURED': {
        // the deposit is in both records; only the return is new
        const who = rng.pick(CUSTOMERS),
          a = amt(2000, 9000),
          dd = rng.int(5, 18),
          no = String(++dep);
        cb.push({ day: dd, text: `To ${who} (cheque deposited)`, textHi: `${who} से (चेक जमा)`, ref: no, inAmt: a, outAmt: Z, answer: 'MATCHED' });
        sb.push({ day: dd + 1, text: `CLG CHQ DEP ${no} ${who.toUpperCase()}`, textHi: `समाशोधन चेक जमा ${no}`, ref: no, inAmt: a, outAmt: Z, answer: 'MATCHED' });
        sb.push({ day: dd + 3, text: `CHQ RETURN ${no} FUNDS INSUFFICIENT`, textHi: `चेक वापसी ${no}: अपर्याप्त धन`, ref: no, inAmt: Z, outAmt: a, answer: k });
        break;
      }
    }
  }

  const byDay = <T extends { day: number }>(xs: T[]) =>
    xs
      .map((x, i) => ({ x, i }))
      .sort((a, b) => a.x.day - b.x.day || a.i - b.i)
      .map(o => o.x);
  const cashBook: BankRow[] = byDay(cb).map((r, i) => ({ ...r, id: `cb${i + 1}` }));
  let bal = opening;
  const statement: BankRow[] = byDay(sb).map((r, i) => {
    bal = bal.add(r.inAmt).sub(r.outAmt);
    return { ...r, day: Math.min(r.day, 30), id: `sb${i + 1}`, balance: bal };
  });
  const cashBookBalance = opening.add(Money.sum(cashBook.map(r => r.inAmt))).sub(Money.sum(cashBook.map(r => r.outAmt)));
  const items = [...cashBook, ...statement].filter(r => r.answer !== 'MATCHED').map(r => ({ kind: r.answer as BrsKind, amount: r.inAmt.isZero() ? r.outAmt : r.inAmt }));
  const brs = reconcile(cashBookBalance, 'CASH_BOOK', items);
  const addTotal = Money.sum(brs.rows.filter(r => r.effect === 'ADD').map(r => r.amount)),
    lessTotal = Money.sum(brs.rows.filter(r => r.effect === 'LESS').map(r => r.amount));
  return { seed, month, opening, cashBook, statement, cashBookBalance, statementBalance: bal, brs, addTotal, lessTotal };
}

export interface BankResponse {
  /** row id → the student's answer ('' = not answered) */
  readonly rows: Readonly<Record<string, BankAnswer | ''>>;
  readonly add: string;
  readonly less: string;
}
export function bankIncomplete(t: BankTask, r: BankResponse): { en: string; hi: string } | null {
  const blank = [...t.cashBook, ...t.statement].filter(x => !r.rows[x.id]).length;
  if (blank) return { en: `${blank} row${blank === 1 ? '' : 's'} still need a tick or a reason.`, hi: `${blank} पंक्तियों में अभी मिलान या कारण चुनना बाकी है।` };
  if (!parseDeskAmount(r.add) || !parseDeskAmount(r.less)) return { en: 'Type both totals in rupees (0 if there is nothing to add or deduct).', hi: 'दोनों योग रुपयों में लिखें (कुछ न हो तो 0)।' };
  return null;
}
/** Two parts: every row classified right; the add and less totals right. */
export function checkBank(t: BankTask, r: BankResponse): DeskMark {
  const mistakes: string[] = [],
    mistakesHi: string[] = [];
  const reason = (k: string) => BANK_REASONS.find(x => x.id === k);
  let rowsRight = true;
  for (const [book, rows] of [
    ['Cash book', t.cashBook],
    ['Bank statement', t.statement],
  ] as const) {
    for (const row of rows) {
      if (r.rows[row.id] === row.answer) continue;
      rowsRight = false;
      const amount = (row.inAmt.isZero() ? row.outAmt : row.inAmt).format();
      mistakes.push(`${book}, ${row.day} ${t.month} (${amount}): ${reason(row.answer)!.en}.`);
      mistakesHi.push(`${book === 'Cash book' ? 'रोकड़ बही' : 'बैंक विवरण'}, ${row.day} ${t.month} (${amount}): ${reason(row.answer)!.hi}।`);
    }
  }
  const add = parseDeskAmount(r.add),
    less = parseDeskAmount(r.less);
  const totalsRight = !!add && !!less && add.equals(t.addTotal) && less.equals(t.lessTotal);
  if (!totalsRight) {
    mistakes.push(
      `Starting from the cash book balance ${t.cashBookBalance.format()}: add ${t.addTotal.format()} and deduct ${t.lessTotal.format()} to reach the statement balance ${t.statementBalance.format()}.`,
    );
    mistakesHi.push(`रोकड़ बही शेष ${t.cashBookBalance.format()} से: ${t.addTotal.format()} जोड़ें और ${t.lessTotal.format()} घटाएँ, तो बैंक विवरण शेष ${t.statementBalance.format()} आता है।`);
  }
  return { correct: +rowsRight + +totalsRight, parts: 2, mistakes, mistakesHi };
}
