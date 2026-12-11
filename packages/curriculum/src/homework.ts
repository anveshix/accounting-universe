/**
 * अपना सवाल (Bring your own question): a student's OWN homework, checked.
 *
 *   1. Transactions → journal: the student enters the transactions of a question from their textbook or homework, as
 *      structured fields (kind, amount, cash/bank/credit, party, GST …), and the journal entry they wrote for each. The
 *      correct entry is built here from the fields (never guessed from free text) and compared account by account. Every
 *      wrong line gets a short reason in English and Hindi, and the entry gets CBSE-style step marks (½ debit + ½ credit).
 *   2. Ledger and trial balance: the correct entries are posted with the engine's Ledger; the student's trial balance is
 *      compared row by row (½ mark per correct balance).
 *   3. Final accounts: the engine's `finalAccounts` (Trading, P&L, Balance Sheet) with closing stock and the common
 *      Class XI adjustments; the student's gross profit, net profit and balance sheet total are checked (1 mark each).
 *   4. "Why doesn't it tally?" (मिलान क्यों नहीं): from a trial balance alone, the likely causes of a difference —
 *      wrong addition, a balance on the wrong side, a missing item, swapped digits (transposition) or a slid figure.
 *
 * Honest limits: a transaction that is not in TXN_KINDS can be entered as OTHER; it is posted as the student wrote it and
 * shown as "not checked", never marked wrong. Money is exact (`bigint` paise); every figure comes from the engine.
 * Hindi wording is a DRAFT (see i18n/glossary-hi.ts).
 */
import {
  ChartOfAccounts,
  FinalAccountsError,
  Ledger,
  Money,
  finalAccounts,
  invoice,
  type AccountType,
  type Adjustment,
  type FinalAccounts,
  type Side,
  type TbKind,
  type TbLine,
} from '../../engine/src';

/** A sentence in both languages. The page shows English with Hindi in brackets (or the other way round). */
export interface Bi {
  readonly en: string;
  readonly hi: string;
}
const bi = (en: string, hi: string): Bi => ({ en, hi });
const fmt = (m: Money) => m.format();

// ─────────────────────────── amounts ───────────────────────────

/** An amount the way students type it: "₹ 12,500", "12500.50", "1,00,000". Null when it is not a positive-or-zero amount. */
export function parseAmount(text: string | undefined): Money | null {
  if (text === undefined) return null;
  const t = text
    .replace(/[₹,\s]/g, '')
    .replace(/^Rs\.?/i, '')
    .replace(/\/-$/, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Money.parse(t);
}
/** A whole percentage 0–100 ("18", "18%"). Null otherwise. */
export function parsePercent(text: string | undefined): bigint | null {
  if (text === undefined) return null;
  const t = text.replace(/[%\s]/g, '');
  if (!/^\d{1,3}$/.test(t)) return null;
  const n = BigInt(t);
  return n <= 100n ? n : null;
}

// ─────────────────────────── account heads ───────────────────────────

export interface Head {
  readonly id: string;
  readonly en: string;
  readonly hi: string;
  readonly kind: TbKind;
}
export const EXPENSE_HEADS: readonly Head[] = [
  { id: 'rent', en: 'Rent', hi: 'किराया', kind: 'INDIRECT_EXPENSE' },
  { id: 'salary', en: 'Salary', hi: 'वेतन', kind: 'INDIRECT_EXPENSE' },
  { id: 'wages', en: 'Wages', hi: 'मज़दूरी', kind: 'DIRECT_EXPENSE' },
  { id: 'carriage-inwards', en: 'Carriage Inwards', hi: 'आवक गाड़ी-भाड़ा', kind: 'DIRECT_EXPENSE' },
  { id: 'carriage-outwards', en: 'Carriage Outwards', hi: 'जावक गाड़ी-भाड़ा', kind: 'INDIRECT_EXPENSE' },
  { id: 'electricity', en: 'Electricity', hi: 'बिजली', kind: 'INDIRECT_EXPENSE' },
  { id: 'advertisement', en: 'Advertisement', hi: 'विज्ञापन', kind: 'INDIRECT_EXPENSE' },
  { id: 'insurance', en: 'Insurance', hi: 'बीमा', kind: 'INDIRECT_EXPENSE' },
  { id: 'stationery', en: 'Stationery', hi: 'लेखन सामग्री', kind: 'INDIRECT_EXPENSE' },
  { id: 'telephone', en: 'Telephone Charges', hi: 'टेलीफ़ोन व्यय', kind: 'INDIRECT_EXPENSE' },
  { id: 'repairs', en: 'Repairs', hi: 'मरम्मत', kind: 'INDIRECT_EXPENSE' },
  { id: 'postage', en: 'Postage', hi: 'डाक व्यय', kind: 'INDIRECT_EXPENSE' },
  { id: 'general', en: 'General Expenses', hi: 'सामान्य व्यय', kind: 'INDIRECT_EXPENSE' },
  { id: 'interest-paid', en: 'Interest on Loan', hi: 'ऋण पर ब्याज', kind: 'INDIRECT_EXPENSE' },
  { id: 'bank-charges', en: 'Bank Charges', hi: 'बैंक प्रभार', kind: 'INDIRECT_EXPENSE' },
];
export const INCOME_HEADS: readonly Head[] = [
  { id: 'commission-received', en: 'Commission Received', hi: 'प्राप्त कमीशन', kind: 'INDIRECT_INCOME' },
  { id: 'interest-received', en: 'Interest Received', hi: 'प्राप्त ब्याज', kind: 'INDIRECT_INCOME' },
  { id: 'rent-received', en: 'Rent Received', hi: 'प्राप्त किराया', kind: 'INDIRECT_INCOME' },
];
export const ASSET_HEADS: readonly Head[] = [
  { id: 'furniture', en: 'Furniture', hi: 'फ़र्नीचर', kind: 'FIXED_ASSET' },
  { id: 'machinery', en: 'Machinery', hi: 'मशीनरी', kind: 'FIXED_ASSET' },
  { id: 'building', en: 'Building', hi: 'भवन', kind: 'FIXED_ASSET' },
  { id: 'computer', en: 'Computer', hi: 'कम्प्यूटर', kind: 'FIXED_ASSET' },
  { id: 'vehicle', en: 'Motor Vehicle', hi: 'मोटर वाहन', kind: 'FIXED_ASSET' },
  { id: 'land', en: 'Land', hi: 'भूमि', kind: 'FIXED_ASSET' },
];
export const GOODS_OUT_HEADS: readonly { id: 'fire' | 'charity' | 'samples'; en: string; hi: string }[] = [
  { id: 'fire', en: 'Lost by fire (not insured)', hi: 'आग से नष्ट (बीमा नहीं)' },
  { id: 'charity', en: 'Given as charity', hi: 'दान में दिया' },
  { id: 'samples', en: 'Distributed as free samples', hi: 'निःशुल्क नमूने बाँटे' },
];

/** Where the money (or asset) went in or came out: cash, bank, or the party (on credit). */
export type PayMode = 'CASH' | 'BANK' | 'CREDIT';
export type TxnKind =
  | 'CAPITAL'
  | 'PURCHASE'
  | 'SALE'
  | 'PURCHASE_RETURN'
  | 'SALES_RETURN'
  | 'EXPENSE'
  | 'INCOME'
  | 'ASSET_BUY'
  | 'PAY_CREDITOR'
  | 'RECEIVE_DEBTOR'
  | 'DRAWINGS'
  | 'GOODS_DRAWN'
  | 'GOODS_OUT'
  | 'BANK_DEPOSIT'
  | 'BANK_WITHDRAW'
  | 'LOAN'
  | 'BAD_DEBT'
  | 'DEPRECIATION'
  | 'OTHER';

export interface TxnKindInfo {
  readonly id: TxnKind;
  readonly en: string;
  readonly hi: string;
  /** Allowed modes (empty = the kind has none). */
  readonly modes: readonly PayMode[];
  /** 'credit' = a party name is asked when the mode is CREDIT; 'always' = always asked; 'lender' = optional lender. */
  readonly party?: 'credit' | 'always' | 'lender';
  readonly heads?: 'EXPENSE' | 'INCOME' | 'ASSET' | 'CAPITAL_INTO' | 'GOODS_OUT';
  readonly discount?: boolean;
  readonly recovered?: boolean;
  readonly gst?: boolean;
  /** What the amount field means for this kind. */
  readonly amountEn: string;
  readonly amountHi: string;
}
const AMT = ['Amount (₹)', 'राशि (₹)'] as const;
export const TXN_KINDS: readonly TxnKindInfo[] = [
  { id: 'CAPITAL', en: 'Started business / brought in capital', hi: 'व्यापार आरंभ / पूँजी लाई', modes: [], heads: 'CAPITAL_INTO', amountEn: AMT[0], amountHi: AMT[1] },
  {
    id: 'PURCHASE',
    en: 'Bought goods (for resale)',
    hi: 'माल ख़रीदा (बेचने हेतु)',
    modes: ['CASH', 'BANK', 'CREDIT'],
    party: 'credit',
    gst: true,
    amountEn: 'List price of the goods (₹)',
    amountHi: 'माल का सूची मूल्य (₹)',
  },
  { id: 'SALE', en: 'Sold goods', hi: 'माल बेचा', modes: ['CASH', 'BANK', 'CREDIT'], party: 'credit', gst: true, amountEn: 'List price of the goods (₹)', amountHi: 'माल का सूची मूल्य (₹)' },
  { id: 'PURCHASE_RETURN', en: 'Returned goods to a supplier', hi: 'आपूर्तिकर्ता को माल लौटाया', modes: ['CREDIT', 'CASH'], party: 'credit', amountEn: AMT[0], amountHi: AMT[1] },
  { id: 'SALES_RETURN', en: 'A customer returned goods', hi: 'ग्राहक ने माल लौटाया', modes: ['CREDIT', 'CASH'], party: 'credit', amountEn: AMT[0], amountHi: AMT[1] },
  { id: 'EXPENSE', en: 'Paid an expense', hi: 'व्यय का भुगतान किया', modes: ['CASH', 'BANK'], heads: 'EXPENSE', amountEn: AMT[0], amountHi: AMT[1] },
  { id: 'INCOME', en: 'Received an income', hi: 'आय प्राप्त हुई', modes: ['CASH', 'BANK'], heads: 'INCOME', amountEn: AMT[0], amountHi: AMT[1] },
  {
    id: 'ASSET_BUY',
    en: 'Bought an asset for use (furniture, machinery …)',
    hi: 'उपयोग हेतु संपत्ति ख़रीदी (फ़र्नीचर, मशीनरी …)',
    modes: ['CASH', 'BANK', 'CREDIT'],
    party: 'credit',
    heads: 'ASSET',
    amountEn: AMT[0],
    amountHi: AMT[1],
  },
  {
    id: 'PAY_CREDITOR',
    en: 'Paid a supplier (creditor)',
    hi: 'लेनदार को भुगतान किया',
    modes: ['CASH', 'BANK'],
    party: 'always',
    discount: true,
    amountEn: 'Amount actually paid (₹)',
    amountHi: 'वास्तव में चुकाई राशि (₹)',
  },
  {
    id: 'RECEIVE_DEBTOR',
    en: 'Received from a customer (debtor)',
    hi: 'देनदार से राशि प्राप्त हुई',
    modes: ['CASH', 'BANK'],
    party: 'always',
    discount: true,
    amountEn: 'Amount actually received (₹)',
    amountHi: 'वास्तव में प्राप्त राशि (₹)',
  },
  { id: 'DRAWINGS', en: 'Owner withdrew money for personal use', hi: 'स्वामी ने निजी उपयोग हेतु धन निकाला', modes: ['CASH', 'BANK'], amountEn: AMT[0], amountHi: AMT[1] },
  { id: 'GOODS_DRAWN', en: 'Owner took goods for personal use', hi: 'स्वामी ने निजी उपयोग हेतु माल लिया', modes: [], amountEn: 'Cost of the goods (₹)', amountHi: 'माल की लागत (₹)' },
  {
    id: 'GOODS_OUT',
    en: 'Goods lost by fire, given as charity or as free samples',
    hi: 'आग से माल नष्ट, दान या निःशुल्क नमूने',
    modes: [],
    heads: 'GOODS_OUT',
    amountEn: 'Cost of the goods (₹)',
    amountHi: 'माल की लागत (₹)',
  },
  { id: 'BANK_DEPOSIT', en: 'Deposited cash into the bank', hi: 'बैंक में नकद जमा किया', modes: [], amountEn: AMT[0], amountHi: AMT[1] },
  { id: 'BANK_WITHDRAW', en: 'Withdrew cash from the bank for office use', hi: 'कार्यालय हेतु बैंक से नकद निकाला', modes: [], amountEn: AMT[0], amountHi: AMT[1] },
  { id: 'LOAN', en: 'Took a loan', hi: 'ऋण लिया', modes: ['CASH', 'BANK'], party: 'lender', amountEn: AMT[0], amountHi: AMT[1] },
  {
    id: 'BAD_DEBT',
    en: 'A customer became insolvent (bad debt)',
    hi: 'ग्राहक दिवालिया हुआ (डूबत ऋण)',
    modes: [],
    party: 'always',
    recovered: true,
    amountEn: 'Amount the customer owed (₹)',
    amountHi: 'ग्राहक पर बकाया राशि (₹)',
  },
  { id: 'DEPRECIATION', en: 'Charged depreciation on an asset', hi: 'संपत्ति पर मूल्यह्रास लगाया', modes: [], heads: 'ASSET', amountEn: 'Depreciation (₹)', amountHi: 'मूल्यह्रास (₹)' },
  { id: 'OTHER', en: 'Something else (not checked yet)', hi: 'कुछ और (अभी जाँच नहीं होती)', modes: [], amountEn: AMT[0], amountHi: AMT[1] },
];
export const txnKind = (id: TxnKind): TxnKindInfo => TXN_KINDS.find(k => k.id === id)!;

/** One line of a journal entry as the student wrote it (account name as typed). */
export interface StudentLine {
  readonly account: string;
  readonly side: Side;
  readonly amount: string;
}
/** One transaction of the student's question, with the entry they wrote for it. Fields are kept as typed (strings). */
export interface Txn {
  readonly kind: TxnKind;
  readonly date?: string;
  readonly amount: string;
  readonly mode?: PayMode;
  readonly party?: string;
  readonly head?: string;
  readonly discount?: string;
  readonly recovered?: string;
  readonly tradePercent?: string;
  readonly gstPercent?: string;
  readonly interState?: boolean;
  readonly answer: readonly StudentLine[];
}

// ─────────────────────────── accounts and names ───────────────────────────

/** How an account is shown in the final accounts: a fixed kind, or decided by the sign of its balance. */
type AcctKind = TbKind | 'PARTY' | 'BANK';
export interface Acct {
  readonly key: string;
  readonly en: string;
  readonly hi: string;
  readonly type: AccountType | 'PERSONAL';
  readonly kind: AcctKind;
}
const CORE: Record<string, Omit<Acct, 'key'>> = {
  cash: { en: 'Cash', hi: 'रोकड़', type: 'ASSET', kind: 'CURRENT_ASSET' },
  bank: { en: 'Bank', hi: 'बैंक', type: 'ASSET', kind: 'BANK' },
  capital: { en: 'Capital', hi: 'पूँजी', type: 'CAPITAL', kind: 'CAPITAL' },
  drawings: { en: 'Drawings', hi: 'आहरण', type: 'DRAWINGS', kind: 'DRAWINGS' },
  purchases: { en: 'Purchases', hi: 'क्रय', type: 'EXPENSE', kind: 'PURCHASES' },
  sales: { en: 'Sales', hi: 'विक्रय', type: 'REVENUE', kind: 'SALES' },
  'purchase returns': { en: 'Purchase Returns', hi: 'क्रय वापसी', type: 'REVENUE', kind: 'PURCHASE_RETURNS' },
  'sales returns': { en: 'Sales Returns', hi: 'विक्रय वापसी', type: 'EXPENSE', kind: 'SALES_RETURNS' },
  'discount allowed': { en: 'Discount Allowed', hi: 'दिया गया बट्टा', type: 'EXPENSE', kind: 'INDIRECT_EXPENSE' },
  'discount received': { en: 'Discount Received', hi: 'प्राप्त बट्टा', type: 'REVENUE', kind: 'INDIRECT_INCOME' },
  'bad debts': { en: 'Bad Debts', hi: 'डूबत ऋण', type: 'EXPENSE', kind: 'BAD_DEBTS' },
  depreciation: { en: 'Depreciation', hi: 'मूल्यह्रास', type: 'EXPENSE', kind: 'INDIRECT_EXPENSE' },
  loan: { en: 'Loan', hi: 'ऋण', type: 'LIABILITY', kind: 'LONG_TERM_LIABILITY' },
  'loss by fire': { en: 'Loss by Fire', hi: 'आग से हानि', type: 'EXPENSE', kind: 'INDIRECT_EXPENSE' },
  charity: { en: 'Charity', hi: 'दान', type: 'EXPENSE', kind: 'INDIRECT_EXPENSE' },
  'input cgst': { en: 'Input CGST', hi: 'इनपुट CGST', type: 'ASSET', kind: 'CURRENT_ASSET' },
  'input sgst': { en: 'Input SGST', hi: 'इनपुट SGST', type: 'ASSET', kind: 'CURRENT_ASSET' },
  'input igst': { en: 'Input IGST', hi: 'इनपुट IGST', type: 'ASSET', kind: 'CURRENT_ASSET' },
  'output cgst': { en: 'Output CGST', hi: 'आउटपुट CGST', type: 'LIABILITY', kind: 'CURRENT_LIABILITY' },
  'output sgst': { en: 'Output SGST', hi: 'आउटपुट SGST', type: 'LIABILITY', kind: 'CURRENT_LIABILITY' },
  'output igst': { en: 'Output IGST', hi: 'आउटपुट IGST', type: 'LIABILITY', kind: 'CURRENT_LIABILITY' },
  creditors: { en: 'Creditors', hi: 'लेनदार', type: 'PERSONAL', kind: 'PARTY' },
  debtors: { en: 'Debtors', hi: 'देनदार', type: 'PERSONAL', kind: 'PARTY' },
};
for (const h of [...EXPENSE_HEADS, ...INCOME_HEADS, ...ASSET_HEADS]) {
  CORE[h.en.toLowerCase()] = { en: h.en, hi: h.hi, type: h.kind === 'FIXED_ASSET' ? 'ASSET' : h.kind === 'INDIRECT_INCOME' ? 'REVENUE' : 'EXPENSE', kind: h.kind };
}

/** Other ways students write the same account. Keys and values are already normalised (lower case, no "A/c"). */
const ALIAS: Record<string, string> = {
  purchase: 'purchases',
  'goods purchased': 'purchases',
  sale: 'sales',
  'goods sold': 'sales',
  'return inwards': 'sales returns',
  'returns inwards': 'sales returns',
  'return inward': 'sales returns',
  'returns inward': 'sales returns',
  'sales return': 'sales returns',
  'sale return': 'sales returns',
  'sale returns': 'sales returns',
  'return outwards': 'purchase returns',
  'returns outwards': 'purchase returns',
  'return outward': 'purchase returns',
  'returns outward': 'purchase returns',
  'purchase return': 'purchase returns',
  'purchases return': 'purchase returns',
  'purchases returns': 'purchase returns',
  salaries: 'salary',
  'salary paid': 'salary',
  'rent paid': 'rent',
  'wages paid': 'wages',
  drawing: 'drawings',
  debtor: 'debtors',
  'sundry debtors': 'debtors',
  creditor: 'creditors',
  'sundry creditors': 'creditors',
  'bad debt': 'bad debts',
  'discount allowed': 'discount allowed',
  'discount received': 'discount received',
  carriage: 'carriage inwards',
  'carriage inward': 'carriage inwards',
  'carriage outward': 'carriage outwards',
  telephone: 'telephone charges',
  'telephone expenses': 'telephone charges',
  'telephone bill': 'telephone charges',
  'postage expenses': 'postage',
  'general expense': 'general expenses',
  stationary: 'stationery',
  'advertisement expenses': 'advertisement',
  advertising: 'advertisement',
  'insurance premium': 'insurance',
  'electricity charges': 'electricity',
  'electricity bill': 'electricity',
  repair: 'repairs',
  'motor car': 'motor vehicle',
  car: 'motor vehicle',
  vehicle: 'motor vehicle',
  vehicles: 'motor vehicle',
  buildings: 'building',
  computers: 'computer',
  machine: 'machinery',
  machines: 'machinery',
  furnitures: 'furniture',
  'goods lost by fire': 'loss by fire',
  'loss of goods by fire': 'loss by fire',
  donation: 'charity',
  'interest paid': 'interest on loan',
  commission: 'commission received',
  'commission earned': 'commission received',
  'interest earned': 'interest received',
  cgst: 'input cgst',
  sgst: 'input sgst',
  igst: 'input igst',
  // Hindi names
  रोकड़: 'cash',
  नकद: 'cash',
  नकदी: 'cash',
  बैंक: 'bank',
  पूँजी: 'capital',
  पूंजी: 'capital',
  आहरण: 'drawings',
  क्रय: 'purchases',
  विक्रय: 'sales',
  'क्रय वापसी': 'purchase returns',
  'विक्रय वापसी': 'sales returns',
  'दिया गया बट्टा': 'discount allowed',
  'प्राप्त बट्टा': 'discount received',
  'डूबत ऋण': 'bad debts',
  मूल्यह्रास: 'depreciation',
  किराया: 'rent',
  वेतन: 'salary',
  मज़दूरी: 'wages',
  मजदूरी: 'wages',
  फ़र्नीचर: 'furniture',
  फर्नीचर: 'furniture',
  मशीनरी: 'machinery',
  भवन: 'building',
  लेनदार: 'creditors',
  देनदार: 'debtors',
  दान: 'charity',
  विज्ञापन: 'advertisement',
};

/**
 * One key per account, however it was typed: "Ram's A/c", "Mr. Ram", "To Ram" and "ram" are the same account;
 * "Return Inwards" is "Sales Returns". Empty input gives "".
 */
export function accountKey(text: string): string {
  let s = text.toLowerCase().normalize('NFC');
  s = s.replace(/\([^)]*\)/g, ' ');
  s = s.replace(/a\s*\/\s*c\.?/g, ' ').replace(/\baccount\b|\bac\b|खाता/g, ' ');
  s = s.replace(/['’`]s\b/g, '').replace(/['’`".,:;!]/g, ' ');
  s = s.replace(/^\s*(to|by)\s+/, ' ');
  s = s.replace(/\b(mr|mrs|ms|m\/s|shri|sri|smt|dr)\b\.?/g, ' ');
  s = s
    .replace(/\s+(cr|नाम|जमा)$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return '';
  const alias = ALIAS[s];
  if (alias) return alias;
  if (/\bloan\b|^ऋण$/.test(s) && !/interest|ब्याज/.test(s)) return 'loan';
  return s;
}

/** The account a correct entry uses. Unknown keys are parties (personal accounts), named as the student typed them. */
function acct(key: string, display?: string): Acct {
  const c = CORE[key];
  if (c) return { key, ...c, ...(display && key === 'loan' ? { en: display } : {}) };
  const name = display?.trim() || key;
  return { key, en: name, hi: name, type: 'PERSONAL', kind: 'PARTY' };
}
const partyAcct = (party: string | undefined, fallback: 'creditors' | 'debtors'): Acct => {
  const p = (party ?? '').trim();
  const k = accountKey(p);
  return k ? acct(k, p) : acct(fallback);
};

// ─────────────────────────── the correct entry ───────────────────────────

export interface CLine {
  readonly acct: Acct;
  readonly side: Side;
  readonly amount: Money;
}
export interface CorrectEntry {
  readonly lines: readonly CLine[];
  /** The entry could not be built (a required field is missing or impossible); `lines` is then empty. */
  readonly problem?: Bi;
  /** OTHER: the student's own entry, posted but not checked. */
  readonly unchecked?: boolean;
  /** GST invoice figures, when GST applies (shown beside the entry). */
  readonly gst?: { taxable: Money; cgst: Money; sgst: Money; igst: Money; total: Money; tradeDiscount: Money };
}

const L = (a: Acct, side: Side, amount: Money): CLine => ({ acct: a, side, amount });
const fail = (en: string, hi: string): CorrectEntry => ({ lines: [], problem: bi(en, hi) });
const headOf = (list: readonly Head[], id: string | undefined) => list.find(h => h.id === id);
const moneyAcct = (mode: PayMode | undefined) => (mode === 'BANK' ? acct('bank') : acct('cash'));

/** The correct journal entry for one transaction, built from its fields by the rules of debit and credit. */
export function correctEntry(t: Txn): CorrectEntry {
  const info = txnKind(t.kind);
  if (t.kind === 'OTHER') return ownEntry(t);
  const amount = parseAmount(t.amount);
  if (!amount || amount.isZero()) return fail('Enter the amount of this transaction.', 'इस लेन-देन की राशि लिखें।');
  if (info.modes.length && (!t.mode || !info.modes.includes(t.mode))) return fail('Choose how it was paid: cash, bank (cheque) or credit.', 'भुगतान का तरीका चुनें: नकद, बैंक (चेक) या उधार।');
  const money = moneyAcct(t.mode);
  switch (t.kind) {
    case 'CAPITAL': {
      const into = t.head ?? 'cash';
      const asset = into === 'cash' ? acct('cash') : into === 'bank' ? acct('bank') : headOf(ASSET_HEADS, into) ? acct(headOf(ASSET_HEADS, into)!.en.toLowerCase()) : null;
      if (!asset) return fail('Choose what the owner brought in.', 'चुनें कि स्वामी क्या लाया।');
      return { lines: [L(asset, 'DR', amount), L(acct('capital'), 'CR', amount)] };
    }
    case 'PURCHASE':
    case 'SALE': {
      const buying = t.kind === 'PURCHASE';
      const party = t.mode === 'CREDIT' ? partyAcct(t.party, buying ? 'creditors' : 'debtors') : money;
      const td = (t.tradePercent ?? '').trim() ? parsePercent(t.tradePercent) : 0n;
      if (td === null || td >= 100n) return fail('Trade discount must be a whole percentage below 100, such as 10.', 'व्यापारिक बट्टा 100 से कम पूरा प्रतिशत हो, जैसे 10।');
      const gstText = (t.gstPercent ?? '').trim();
      const gst = gstText ? parsePercent(gstText) : 0n;
      if (gst === null || gst > 40n) return fail('GST must be a whole percentage such as 5, 12, 18 or 28.', 'GST पूरा प्रतिशत हो, जैसे 5, 12, 18 या 28।');
      const inv = invoice({ listPrice: amount, tradeDiscountPercent: td, gstPercent: gst, interState: !!t.interState });
      const gstInfo = gst > 0n ? { gst: { taxable: inv.taxable, cgst: inv.cgst, sgst: inv.sgst, igst: inv.igst, total: inv.total, tradeDiscount: inv.tradeDiscount } } : {};
      const pre = buying ? 'input' : 'output';
      const taxLines = (side: Side) => [L(acct(`${pre} cgst`), side, inv.cgst), L(acct(`${pre} sgst`), side, inv.sgst), L(acct(`${pre} igst`), side, inv.igst)].filter(l => !l.amount.isZero());
      return buying
        ? { lines: [L(acct('purchases'), 'DR', inv.taxable), ...taxLines('DR'), L(party, 'CR', inv.total)], ...gstInfo }
        : { lines: [L(party, 'DR', inv.total), L(acct('sales'), 'CR', inv.taxable), ...taxLines('CR')], ...gstInfo };
    }
    case 'PURCHASE_RETURN': {
      const party = t.mode === 'CASH' ? acct('cash') : partyAcct(t.party, 'creditors');
      return { lines: [L(party, 'DR', amount), L(acct('purchase returns'), 'CR', amount)] };
    }
    case 'SALES_RETURN': {
      const party = t.mode === 'CASH' ? acct('cash') : partyAcct(t.party, 'debtors');
      return { lines: [L(acct('sales returns'), 'DR', amount), L(party, 'CR', amount)] };
    }
    case 'EXPENSE': {
      const h = headOf(EXPENSE_HEADS, t.head);
      if (!h) return fail('Choose which expense was paid.', 'चुनें कि कौन-सा व्यय चुकाया।');
      return { lines: [L(acct(h.en.toLowerCase()), 'DR', amount), L(money, 'CR', amount)] };
    }
    case 'INCOME': {
      const h = headOf(INCOME_HEADS, t.head);
      if (!h) return fail('Choose which income was received.', 'चुनें कि कौन-सी आय मिली।');
      return { lines: [L(money, 'DR', amount), L(acct(h.en.toLowerCase()), 'CR', amount)] };
    }
    case 'ASSET_BUY': {
      const h = headOf(ASSET_HEADS, t.head);
      if (!h) return fail('Choose which asset was bought.', 'चुनें कि कौन-सी संपत्ति ख़रीदी।');
      const from = t.mode === 'CREDIT' ? partyAcct(t.party, 'creditors') : money;
      return { lines: [L(acct(h.en.toLowerCase()), 'DR', amount), L(from, 'CR', amount)] };
    }
    case 'PAY_CREDITOR':
    case 'RECEIVE_DEBTOR': {
      const paying = t.kind === 'PAY_CREDITOR';
      const disc = (t.discount ?? '').trim() ? parseAmount(t.discount) : Money.ZERO;
      if (!disc) return fail('The discount must be an amount, such as 100 (leave it empty if there is none).', 'बट्टा एक राशि हो, जैसे 100 (न हो तो ख़ाली छोड़ें)।');
      const party = partyAcct(t.party, paying ? 'creditors' : 'debtors');
      const settled = amount.add(disc);
      const dl = disc.isZero() ? [] : [L(acct(paying ? 'discount received' : 'discount allowed'), paying ? 'CR' : 'DR', disc)];
      return paying ? { lines: [L(party, 'DR', settled), L(money, 'CR', amount), ...dl] } : { lines: [L(money, 'DR', amount), ...dl, L(party, 'CR', settled)] };
    }
    case 'DRAWINGS':
      return { lines: [L(acct('drawings'), 'DR', amount), L(money, 'CR', amount)] };
    case 'GOODS_DRAWN':
      return { lines: [L(acct('drawings'), 'DR', amount), L(acct('purchases'), 'CR', amount)] };
    case 'GOODS_OUT': {
      const k = t.head === 'fire' ? 'loss by fire' : t.head === 'charity' ? 'charity' : t.head === 'samples' ? 'advertisement' : null;
      if (!k) return fail('Choose what happened to the goods.', 'चुनें कि माल का क्या हुआ।');
      return { lines: [L(acct(k), 'DR', amount), L(acct('purchases'), 'CR', amount)] };
    }
    case 'BANK_DEPOSIT':
      return { lines: [L(acct('bank'), 'DR', amount), L(acct('cash'), 'CR', amount)] };
    case 'BANK_WITHDRAW':
      return { lines: [L(acct('cash'), 'DR', amount), L(acct('bank'), 'CR', amount)] };
    case 'LOAN': {
      const lender = (t.party ?? '').trim();
      return { lines: [L(money, 'DR', amount), L(acct('loan', lender ? `Loan from ${lender}` : 'Loan'), 'CR', amount)] };
    }
    case 'BAD_DEBT': {
      const rec = (t.recovered ?? '').trim() ? parseAmount(t.recovered) : Money.ZERO;
      if (!rec) return fail('The amount recovered must be an amount (leave it empty if nothing was recovered).', 'वसूल राशि एक राशि हो (कुछ न मिला हो तो ख़ाली छोड़ें)।');
      if (rec.cmp(amount) >= 0) return fail('The amount recovered must be less than what the customer owed.', 'वसूल राशि बकाया से कम होनी चाहिए।');
      const party = partyAcct(t.party, 'debtors');
      return { lines: [...(rec.isZero() ? [] : [L(acct('cash'), 'DR', rec)]), L(acct('bad debts'), 'DR', amount.sub(rec)), L(party, 'CR', amount)] };
    }
    case 'DEPRECIATION': {
      const h = headOf(ASSET_HEADS, t.head);
      if (!h) return fail('Choose the asset that is depreciated.', 'वह संपत्ति चुनें जिस पर मूल्यह्रास है।');
      return { lines: [L(acct('depreciation'), 'DR', amount), L(acct(h.en.toLowerCase()), 'CR', amount)] };
    }
  }
}

/** OTHER: we cannot work it out, so the student's own entry is posted as written (if it balances) and never marked. */
function ownEntry(t: Txn): CorrectEntry {
  const parsed = parseLines(t.answer);
  if (parsed.bad.length) return fail('Fix the amounts in your entry first.', 'पहले अपनी प्रविष्टि की राशियाँ ठीक करें।');
  if (!parsed.lines.length)
    return fail('Write your entry for this transaction; it is posted as you wrote it but not checked.', 'इस लेन-देन की अपनी प्रविष्टि लिखें; यह जैसी लिखी वैसी खतौनी होगी, पर जाँची नहीं जाएगी।');
  const dr = Money.sum(parsed.lines.filter(l => l.side === 'DR').map(l => l.amount));
  const cr = Money.sum(parsed.lines.filter(l => l.side === 'CR').map(l => l.amount));
  if (!dr.equals(cr))
    return fail(`Your entry does not balance (debit ${fmt(dr)}, credit ${fmt(cr)}), so it cannot be posted.`, `आपकी प्रविष्टि संतुलित नहीं है (नाम ${fmt(dr)}, जमा ${fmt(cr)}), इसलिए खतौनी नहीं हो सकती।`);
  const net = netByKey(parsed.lines);
  const lines: CLine[] = [];
  for (const [key, v] of net) if (v.net !== 0n) lines.push(L(acct(key, v.name), v.net > 0n ? 'DR' : 'CR', Money.fromPaise(v.net > 0n ? v.net : -v.net)));
  return { lines, unchecked: true };
}

// ─────────────────────────── checking one entry ───────────────────────────

interface PLine {
  readonly key: string;
  readonly name: string;
  readonly side: Side;
  readonly amount: Money;
}
function parseLines(answer: readonly StudentLine[]): { lines: PLine[]; bad: number[] } {
  const lines: PLine[] = [],
    bad: number[] = [];
  answer.forEach((l, i) => {
    if (!l.account.trim() && !l.amount.trim()) return;
    const amt = parseAmount(l.amount);
    const key = accountKey(l.account);
    if (!amt || amt.isZero() || !key) bad.push(i);
    else lines.push({ key, name: l.account.trim(), side: l.side, amount: amt });
  });
  return { lines, bad };
}
function netByKey(lines: readonly PLine[]): Map<string, { net: bigint; name: string }> {
  const m = new Map<string, { net: bigint; name: string }>();
  for (const l of lines) {
    const e = m.get(l.key) ?? { net: 0n, name: l.name };
    e.net += l.side === 'DR' ? l.amount.paise : -l.amount.paise;
    m.set(l.key, e);
  }
  return m;
}

export type LineStatus = 'OK' | 'WRONG_AMOUNT' | 'WRONG_SIDE' | 'MISSING' | 'WRONG_ACCOUNT' | 'EXTRA';
export interface LineVerdict {
  readonly status: LineStatus;
  /** The account the correct entry uses (absent for EXTRA). */
  readonly expected?: CLine;
  /** What the student wrote for it (absent for MISSING). */
  readonly given?: { name: string; side: Side; amount: Money };
  readonly why: Bi;
}
export type EntryStatus = 'CORRECT' | 'PARTLY' | 'WRONG' | 'NOT_ANSWERED' | 'NOT_CHECKED' | 'CANNOT_CHECK';
export interface EntryCheck {
  readonly status: EntryStatus;
  /** Marks in halves: 0, 1 or 2 out of 2 (½ debit side + ½ credit side). Zero out of zero when not checked. */
  readonly halves: number;
  readonly outOfHalves: number;
  readonly lines: readonly LineVerdict[];
  readonly correct: CorrectEntry;
  /** Notes about the student's entry as a whole (unbalanced, unreadable amount). */
  readonly notes: readonly Bi[];
}

const SIDE_EN = { DR: 'debited', CR: 'credited' } as const;
const SIDE_HI = { DR: 'नाम (डेबिट)', CR: 'जमा (क्रेडिट)' } as const;

/** Why an account is debited or credited here, by its kind (the modern rules) or, for a person, the golden rule. */
export function sideReason(a: Acct, side: Side): Bi {
  const dr = side === 'DR';
  switch (a.type) {
    case 'ASSET':
      return dr ? bi('an asset comes in (asset increases → debit)', 'परिसंपत्ति आई (परिसंपत्ति बढ़ी → नाम)') : bi('an asset goes out (asset decreases → credit)', 'परिसंपत्ति गई (परिसंपत्ति घटी → जमा)');
    case 'LIABILITY':
      return dr ? bi('a liability is reduced (liability decreases → debit)', 'देयता घटी → नाम') : bi('a liability increases (liability increases → credit)', 'देयता बढ़ी → जमा');
    case 'CAPITAL':
      return dr ? bi('capital decreases → debit', 'पूँजी घटी → नाम') : bi('the owner’s capital increases → credit', 'स्वामी की पूँजी बढ़ी → जमा');
    case 'DRAWINGS':
      return dr ? bi('drawings increase → debit', 'आहरण बढ़ा → नाम') : bi('drawings decrease → credit', 'आहरण घटा → जमा');
    case 'EXPENSE':
      return dr
        ? bi('an expense or loss increases → debit', 'व्यय या हानि बढ़ी → नाम')
        : a.key === 'purchases'
          ? bi('goods taken out of the business reduce Purchases → credit', 'व्यापार से निकला माल क्रय घटाता है → जमा')
          : bi('the expense is reduced → credit', 'व्यय घटा → जमा');
    case 'REVENUE':
      return dr ? bi('the income is reduced → debit', 'आय घटी → नाम') : bi('an income or gain increases → credit', 'आय या लाभ बढ़ा → जमा');
    case 'PERSONAL':
      return dr
        ? bi('debit the receiver: this person receives value or owes us more', 'पाने वाले को नाम: इस व्यक्ति को मूल्य मिला')
        : bi('credit the giver: this person gives value or we owe them more', 'देने वाले को जमा: इस व्यक्ति ने मूल्य दिया');
  }
}

const isFixedAsset = (k: string) => ASSET_HEADS.some(h => h.en.toLowerCase() === k);
const isParty = (a: Acct) => a.type === 'PERSONAL';

/** The specific reason when a student used `given` where `expected` belongs. Null when there is no special case. */
function confusion(expected: Acct, givenKey: string, givenName: string): Bi | null {
  const e = expected.key,
    g = givenKey;
  if (e === 'bank' && g === 'cash') return bi('Paid or received by cheque or through the bank: use Bank A/c, not Cash A/c.', 'चेक या बैंक से लेन-देन: रोकड़ खाता नहीं, बैंक खाता लिखें।');
  if (e === 'cash' && g === 'bank') return bi('This was in cash: use Cash A/c, not Bank A/c.', 'यह नकद में हुआ: बैंक नहीं, रोकड़ खाता लिखें।');
  if (g === 'goods' || g === 'stock')
    return bi(
      'There is no Goods (or Stock) A/c in day-to-day entries: goods bought are Purchases, goods sold are Sales, goods taken out reduce Purchases.',
      'रोज़ की प्रविष्टियों में माल (या स्टॉक) खाता नहीं होता: ख़रीदा माल = क्रय, बेचा माल = विक्रय, निकाला माल क्रय घटाता है।',
    );
  if (isParty(expected) && (g === 'creditors' || g === 'debtors') && e !== g)
    return bi(
      `The question names the party: use ${expected.en}'s own account, not ${g === 'creditors' ? 'Creditors' : 'Debtors'} A/c.`,
      `प्रश्न में पक्ष का नाम है: ${expected.hi} का खाता लिखें, ${g === 'creditors' ? 'लेनदार' : 'देनदार'} खाता नहीं।`,
    );
  if (isFixedAsset(e) && g === 'purchases')
    return bi(
      `${expected.en} is bought for use in the business, not for resale: debit ${expected.en} A/c, not Purchases A/c.`,
      `${expected.hi} व्यापार में उपयोग के लिए है, बेचने के लिए नहीं: क्रय नहीं, ${expected.hi} खाता नाम करें।`,
    );
  if (e === 'purchases' && isFixedAsset(g)) return bi('Goods bought for resale are Purchases, not an asset account.', 'बेचने के लिए ख़रीदा माल क्रय है, संपत्ति खाता नहीं।');
  if (e === 'drawings' && g === 'capital')
    return bi('What the owner takes out for personal use is Drawings, not a debit to Capital A/c.', 'स्वामी द्वारा निजी उपयोग हेतु निकाला धन आहरण है, पूँजी खाते में नाम नहीं।');
  if (e === 'sales returns' && g === 'sales')
    return bi('Goods returned by a customer go to Sales Returns (Return Inwards) A/c, not Sales A/c.', 'ग्राहक द्वारा लौटाया माल विक्रय वापसी खाते में जाता है, विक्रय खाते में नहीं।');
  if (e === 'purchase returns' && g === 'purchases')
    return bi('Goods returned to a supplier go to Purchase Returns (Return Outwards) A/c, not Purchases A/c.', 'आपूर्तिकर्ता को लौटाया माल क्रय वापसी खाते में जाता है, क्रय खाते में नहीं।');
  if ((e === 'discount received' && g === 'discount allowed') || (e === 'discount allowed' && g === 'discount received'))
    return bi(
      'Discount we get when we pay is Discount Received (a gain, credit); discount we give when a customer pays is Discount Allowed (a loss, debit).',
      'भुगतान करते समय हमें मिला बट्टा = प्राप्त बट्टा (लाभ, जमा); ग्राहक को दिया बट्टा = दिया गया बट्टा (हानि, नाम)।',
    );
  if (/igst/.test(e) && /cgst|sgst/.test(g)) return bi('The parties are in different states, so the tax is IGST, not CGST + SGST.', 'पक्ष अलग-अलग राज्यों में हैं, इसलिए कर IGST है, CGST + SGST नहीं।');
  if (/cgst|sgst/.test(e) && /igst/.test(g)) return bi('Both parties are in the same state, so the tax is CGST + SGST, not IGST.', 'दोनों पक्ष एक ही राज्य में हैं, इसलिए कर CGST + SGST है, IGST नहीं।');
  if (/^input/.test(e) && /^output/.test(g)) return bi('GST paid on purchases is Input tax (we can claim it), not Output tax.', 'क्रय पर चुकाया GST इनपुट कर है, आउटपुट नहीं।');
  if (/^output/.test(e) && /^input/.test(g)) return bi('GST charged on sales is Output tax (we owe it), not Input tax.', 'विक्रय पर लिया GST आउटपुट कर है, इनपुट नहीं।');
  if (e === 'advertisement' && g !== 'advertisement')
    return bi('Goods given away as free samples are an advertisement expense: debit Advertisement A/c.', 'निःशुल्क नमूने विज्ञापन व्यय हैं: विज्ञापन खाता नाम करें।');
  if (e === 'bad debts' && isParty(acct(g, givenName))) return bi('The amount that cannot be recovered is a loss: debit Bad Debts A/c.', 'जो राशि नहीं मिलेगी वह हानि है: डूबत ऋण खाता नाम करें।');
  return null;
}

/** Specific reason for a wrong amount on an account whose name and side are right. */
function amountHint(t: Txn, c: CorrectEntry, e: CLine, given: Money): Bi | null {
  const listPrice = parseAmount(t.amount);
  if (c.gst && (e.acct.key === 'purchases' || e.acct.key === 'sales') && given.equals(c.gst.total))
    return bi(
      `${e.acct.en} A/c takes the value before GST (${fmt(c.gst.taxable)}); the tax goes to the GST accounts.`,
      `${e.acct.hi} खाते में GST से पहले का मूल्य (${fmt(c.gst.taxable)}) जाता है; कर GST खातों में।`,
    );
  if ((t.tradePercent ?? '').trim() && listPrice && given.equals(listPrice))
    return bi('Trade discount is never recorded: use the price after trade discount.', 'व्यापारिक बट्टा कभी दर्ज नहीं होता: बट्टे के बाद का मूल्य लिखें।');
  if ((t.kind === 'PAY_CREDITOR' || t.kind === 'RECEIVE_DEBTOR') && isParty(e.acct) && listPrice && given.equals(listPrice))
    return bi(`${e.acct.en}'s account is cleared by the amount paid AND the discount together: ${fmt(e.amount)}.`, `${e.acct.hi} का खाता चुकाई राशि और बट्टे, दोनों से साफ़ होता है: ${fmt(e.amount)}।`);
  if (t.kind === 'BAD_DEBT' && e.acct.key === 'bad debts' && listPrice && given.equals(listPrice))
    return bi('Only the part that could not be recovered is a bad debt; the amount recovered is debited to Cash.', 'केवल न वसूला गया भाग डूबत ऋण है; वसूल राशि रोकड़ खाते में नाम होती है।');
  return null;
}

/** Compare the student's entry with the correct one, account by account. Line order never matters. */
export function checkEntry(t: Txn): EntryCheck {
  const correct = correctEntry(t);
  const parsed = parseLines(t.answer);
  const notes: Bi[] = parsed.bad.map(i =>
    bi(`Line ${i + 1} of your entry needs both an account name and an amount (such as 5000).`, `आपकी प्रविष्टि की पंक्ति ${i + 1} में खाते का नाम और राशि (जैसे 5000) दोनों चाहिए।`),
  );
  if (correct.problem) return { status: 'CANNOT_CHECK', halves: 0, outOfHalves: 0, lines: [], correct, notes: [correct.problem, ...notes] };
  if (correct.unchecked) return { status: 'NOT_CHECKED', halves: 0, outOfHalves: 0, lines: [], correct, notes };
  if (!parsed.lines.length) return { status: 'NOT_ANSWERED', halves: 0, outOfHalves: 2, lines: [], correct, notes };

  const dr = Money.sum(parsed.lines.filter(l => l.side === 'DR').map(l => l.amount));
  const cr = Money.sum(parsed.lines.filter(l => l.side === 'CR').map(l => l.amount));
  if (!dr.equals(cr))
    notes.push(
      bi(
        `Your debit total ${fmt(dr)} is not equal to your credit total ${fmt(cr)} (difference ${fmt(dr.sub(cr).abs())}). Every entry must balance.`,
        `आपका नाम योग ${fmt(dr)} जमा योग ${fmt(cr)} के बराबर नहीं (अंतर ${fmt(dr.sub(cr).abs())})। हर प्रविष्टि संतुलित होनी चाहिए।`,
      ),
    );

  const given = netByKey(parsed.lines);
  const verdicts: LineVerdict[] = [];
  const missing: CLine[] = [];
  for (const e of correct.lines) {
    const g = given.get(e.acct.key);
    const want = e.side === 'DR' ? e.amount.paise : -e.amount.paise;
    if (!g || g.net === 0n) {
      missing.push(e);
      continue;
    }
    given.delete(e.acct.key);
    const gSide: Side = g.net > 0n ? 'DR' : 'CR';
    const gAmt = Money.fromPaise(g.net > 0n ? g.net : -g.net);
    const giv = { name: g.name, side: gSide, amount: gAmt };
    const r = sideReason(e.acct, e.side);
    if (g.net === want) verdicts.push({ status: 'OK', expected: e, given: giv, why: bi(`${e.acct.en} is ${SIDE_EN[e.side]}: ${r.en}.`, `${e.acct.hi} ${SIDE_HI[e.side]}: ${r.hi}।`) });
    else if (gSide !== e.side)
      verdicts.push({
        status: 'WRONG_SIDE',
        expected: e,
        given: giv,
        why: bi(`${e.acct.en} should be ${SIDE_EN[e.side]}, not ${SIDE_EN[gSide]}: ${r.en}.`, `${e.acct.hi} ${SIDE_HI[e.side]} होगा, ${SIDE_HI[gSide]} नहीं: ${r.hi}।`),
      });
    else {
      const special = amountHint(t, correct, e, gAmt);
      verdicts.push({
        status: 'WRONG_AMOUNT',
        expected: e,
        given: giv,
        why: special ?? bi(`${e.acct.en}: the amount should be ${fmt(e.amount)}, not ${fmt(gAmt)}.`, `${e.acct.hi}: राशि ${fmt(e.amount)} होनी चाहिए, ${fmt(gAmt)} नहीं।`),
      });
    }
  }
  // accounts the student used that the correct entry does not have: pair each with a missing account on the same side
  const extras = [...given.entries()]
    .filter(([, v]) => v.net !== 0n)
    .map(([key, v]) => ({ key, name: v.name, side: (v.net > 0n ? 'DR' : 'CR') as Side, amount: Money.fromPaise(v.net > 0n ? v.net : -v.net) }));
  for (const e of missing) {
    const sameSide = extras.filter(x => x.side === e.side);
    const x = sameSide.find(y => y.amount.equals(e.amount)) ?? sameSide[0];
    const r = sideReason(e.acct, e.side);
    if (x) {
      extras.splice(extras.indexOf(x), 1);
      const special = confusion(e.acct, x.key, x.name);
      verdicts.push({
        status: 'WRONG_ACCOUNT',
        expected: e,
        given: { name: x.name, side: x.side, amount: x.amount },
        why: special ?? bi(`Use ${e.acct.en} A/c here, not ${x.name}: ${r.en}.`, `यहाँ ${x.name} नहीं, ${e.acct.hi} खाता आएगा: ${r.hi}।`),
      });
    } else
      verdicts.push({
        status: 'MISSING',
        expected: e,
        why: bi(`${e.acct.en} A/c is missing. It should be ${SIDE_EN[e.side]} with ${fmt(e.amount)}: ${r.en}.`, `${e.acct.hi} खाता छूट गया। इसे ${fmt(e.amount)} से ${SIDE_HI[e.side]} करना है: ${r.hi}।`),
      });
  }
  for (const x of extras) {
    const special = x.key === 'goods' || x.key === 'stock' ? confusion(acct('purchases'), x.key, x.name) : null;
    verdicts.push({ status: 'EXTRA', given: x, why: special ?? bi(`${x.name} does not belong in this entry.`, `${x.name} इस प्रविष्टि में नहीं आता।`) });
  }
  const sideOk = (s: Side) => verdicts.every(v => v.status === 'OK' || (v.expected?.side !== s && v.given?.side !== s));
  const halves = (sideOk('DR') ? 1 : 0) + (sideOk('CR') ? 1 : 0);
  const order: LineStatus[] = ['WRONG_ACCOUNT', 'WRONG_SIDE', 'WRONG_AMOUNT', 'MISSING', 'EXTRA', 'OK'];
  verdicts.sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  return { status: halves === 2 ? 'CORRECT' : halves === 1 ? 'PARTLY' : 'WRONG', halves, outOfHalves: 2, lines: verdicts, correct, notes };
}

// ─────────────────────────── ledger and trial balance ───────────────────────────

export interface LedgerRow {
  readonly txn: number;
  readonly date: string;
  readonly particulars: string;
  readonly amount: Money;
}
export interface LedgerAccount {
  readonly acct: Acct;
  readonly debit: readonly LedgerRow[];
  readonly credit: readonly LedgerRow[];
  /** Closing balance: side of the BALANCE (DR = debit balance, shown as "By Balance c/d" on the credit side). */
  readonly balanceSide: Side | null;
  readonly balance: Money;
  readonly total: Money;
}
export interface TbRow {
  readonly acct: Acct;
  readonly debit: Money;
  readonly credit: Money;
}
export interface Books {
  /** Per transaction: the correct entry and the student's check. */
  readonly entries: readonly EntryCheck[];
  readonly ledger: readonly LedgerAccount[];
  readonly tb: readonly TbRow[];
  readonly totalDebit: Money;
  readonly totalCredit: Money;
  /** Transactions left out of the books because their entry could not be built. */
  readonly skipped: readonly number[];
  /** Transactions posted as the student wrote them (OTHER). */
  readonly unchecked: readonly number[];
  /** Warnings about the question itself (cash going below zero …). */
  readonly warnings: readonly Bi[];
}

/** Check every entry, post the correct ones with the engine's Ledger, and derive ledger accounts and the trial balance. */
export function buildBooks(txns: readonly Txn[]): Books {
  const entries = txns.map(checkEntry);
  const chart = new ChartOfAccounts();
  const accts = new Map<string, Acct>();
  const skipped: number[] = [],
    unchecked: number[] = [],
    warnings: Bi[] = [];
  const posted: { i: number; lines: readonly CLine[] }[] = [];
  entries.forEach((c, i) => {
    if (c.correct.problem || !c.correct.lines.length) {
      skipped.push(i);
      return;
    }
    if (c.correct.unchecked) unchecked.push(i);
    posted.push({ i, lines: c.correct.lines });
    for (const l of c.correct.lines) {
      if (accts.has(l.acct.key)) continue;
      accts.set(l.acct.key, l.acct);
      const type: AccountType = l.acct.type === 'PERSONAL' ? (l.side === 'DR' ? 'ASSET' : 'LIABILITY') : l.acct.type;
      chart.add({ id: l.acct.key, name: l.acct.en, type });
    }
  });
  const ledger = new Ledger(chart);
  for (const p of posted) ledger.post({ date: '2026-04-01', narration: `Transaction ${p.i + 1}`, lines: p.lines.map(l => ({ accountId: l.acct.key, side: l.side, amount: l.amount })) });

  // cash can never go below zero: a sign that the question was typed wrongly
  let cash = 0n;
  for (const p of posted) {
    for (const l of p.lines) if (l.acct.key === 'cash') cash += l.side === 'DR' ? l.amount.paise : -l.amount.paise;
    if (cash < 0n) {
      warnings.push(
        bi(
          `Cash falls below zero after transaction ${p.i + 1}. Cash in hand can never be negative: check the amounts and the cash/bank choices in your question.`,
          `लेन-देन ${p.i + 1} के बाद रोकड़ शून्य से कम हो जाती है। रोकड़ कभी ऋणात्मक नहीं हो सकती: अपने प्रश्न की राशियाँ और नकद/बैंक का चुनाव जाँचें।`,
        ),
      );
      break;
    }
  }

  const dateOf = (i: number) => (txns[i]?.date ?? '').trim();
  const ledgerAccounts: LedgerAccount[] = [];
  for (const a of accts.values()) {
    const debit: LedgerRow[] = [],
      credit: LedgerRow[] = [];
    for (const p of posted) {
      const mine = p.lines.filter(l => l.acct.key === a.key);
      for (const l of mine) {
        const same = p.lines.filter(x => x.side === l.side);
        const opp = p.lines.filter(x => x.side !== l.side);
        const rows =
          opp.length === 1 ? [{ name: opp[0]!.acct.en, amount: l.amount }] : same.length === 1 ? opp.map(o => ({ name: o.acct.en, amount: o.amount })) : [{ name: 'Sundries', amount: l.amount }];
        for (const r of rows) (l.side === 'DR' ? debit : credit).push({ txn: p.i + 1, date: dateOf(p.i), particulars: `${l.side === 'DR' ? 'To' : 'By'} ${r.name}`, amount: r.amount });
      }
    }
    const d = Money.sum(debit.map(r => r.amount)),
      c = Money.sum(credit.map(r => r.amount));
    const cmp = d.cmp(c);
    ledgerAccounts.push({ acct: a, debit, credit, balanceSide: cmp > 0 ? 'DR' : cmp < 0 ? 'CR' : null, balance: d.sub(c).abs(), total: cmp >= 0 ? d : c });
  }
  const t = ledger.trialBalance();
  const tb = t.rows.map(r => ({ acct: accts.get(r.account.id)!, debit: r.debit, credit: r.credit }));
  return { entries, ledger: ledgerAccounts, tb, totalDebit: t.totalDebit, totalCredit: t.totalCredit, skipped, unchecked, warnings };
}

/** One row of the student's trial balance, as typed. */
export interface StudentTbRow {
  readonly account: string;
  readonly debit: string;
  readonly credit: string;
}
export interface TbRowVerdict {
  readonly status: LineStatus;
  readonly expected?: TbRow;
  readonly given?: { name: string; side: Side; amount: Money };
  readonly why: Bi;
}
export interface TbCheck {
  readonly rows: readonly TbRowVerdict[];
  readonly halves: number;
  readonly outOfHalves: number;
  readonly studentDebit: Money;
  readonly studentCredit: Money;
  readonly notes: readonly Bi[];
  /** When the student's own totals do not agree: the likely causes (from their rows alone). */
  readonly tally: TallyReport | null;
}

const tbSide = (r: TbRow): Side => (r.debit.isZero() ? 'CR' : 'DR');
const tbAmt = (r: TbRow) => (r.debit.isZero() ? r.credit : r.debit);

/** Compare the student's trial balance with the correct one, balance by balance (½ mark each). */
export function checkTrialBalance(correct: readonly TbRow[], rows: readonly StudentTbRow[]): TbCheck {
  const notes: Bi[] = [];
  const parsed: { key: string; name: string; side: Side; amount: Money }[] = [];
  rows.forEach((r, i) => {
    if (!r.account.trim() && !r.debit.trim() && !r.credit.trim()) return;
    const d = r.debit.trim() ? parseAmount(r.debit) : Money.ZERO,
      c = r.credit.trim() ? parseAmount(r.credit) : Money.ZERO;
    const key = accountKey(r.account);
    if (!key || !d || !c || (d.isZero() && c.isZero()) || (!d.isZero() && !c.isZero())) {
      notes.push(bi(`Row ${i + 1}: write the account and ONE amount, in either the debit or the credit column.`, `पंक्ति ${i + 1}: खाता और एक ही राशि लिखें, नाम या जमा स्तंभ में।`));
      return;
    }
    parsed.push({ key, name: r.account.trim(), side: d.isZero() ? 'CR' : 'DR', amount: d.isZero() ? c : d });
  });
  const given = new Map<string, { name: string; net: bigint }>();
  for (const p of parsed) {
    const e = given.get(p.key) ?? { name: p.name, net: 0n };
    e.net += p.side === 'DR' ? p.amount.paise : -p.amount.paise;
    given.set(p.key, e);
  }
  const out: TbRowVerdict[] = [];
  const missing: TbRow[] = [];
  for (const r of correct) {
    const g = given.get(r.acct.key);
    const side = tbSide(r),
      amt = tbAmt(r);
    if (!g) {
      missing.push(r);
      continue;
    }
    given.delete(r.acct.key);
    const gSide: Side = g.net >= 0n ? 'DR' : 'CR';
    const gAmt = Money.fromPaise(g.net >= 0n ? g.net : -g.net);
    const giv = { name: g.name, side: gSide, amount: gAmt };
    const bal = side === 'DR' ? bi('debit', 'नाम') : bi('credit', 'जमा');
    if (gSide === side && gAmt.equals(amt)) out.push({ status: 'OK', expected: r, given: giv, why: bi(`${r.acct.en}: ${fmt(amt)} ${bal.en} balance.`, `${r.acct.hi}: ${fmt(amt)} ${bal.hi} शेष।`) });
    else if (gSide !== side)
      out.push({
        status: 'WRONG_SIDE',
        expected: r,
        given: giv,
        why: bi(`${r.acct.en} has a ${bal.en} balance, so it goes in the ${bal.en} column.`, `${r.acct.hi} का शेष ${bal.hi} है, इसलिए यह ${bal.hi} स्तंभ में आएगा।`),
      });
    else
      out.push({
        status: 'WRONG_AMOUNT',
        expected: r,
        given: giv,
        why: bi(`${r.acct.en}: the balance is ${fmt(amt)}, not ${fmt(gAmt)}. Check its ledger account below.`, `${r.acct.hi}: शेष ${fmt(amt)} है, ${fmt(gAmt)} नहीं। नीचे उसका खाता देखें।`),
      });
  }
  const extras = [...given.entries()]
    .filter(([, v]) => v.net !== 0n)
    .map(([key, v]) => ({ key, name: v.name, side: (v.net > 0n ? 'DR' : 'CR') as Side, amount: Money.fromPaise(v.net > 0n ? v.net : -v.net) }));
  for (const r of missing) {
    const x = extras.find(y => y.side === tbSide(r) && y.amount.equals(tbAmt(r)));
    if (x) {
      extras.splice(extras.indexOf(x), 1);
      out.push({ status: 'WRONG_ACCOUNT', expected: r, given: x, why: bi(`This balance belongs to ${r.acct.en} A/c, not ${x.name}.`, `यह शेष ${r.acct.hi} खाते का है, ${x.name} का नहीं।`) });
    } else
      out.push({
        status: 'MISSING',
        expected: r,
        why: bi(
          `${r.acct.en} (${fmt(tbAmt(r))} ${tbSide(r) === 'DR' ? 'debit' : 'credit'}) is missing from your trial balance.`,
          `${r.acct.hi} (${fmt(tbAmt(r))} ${tbSide(r) === 'DR' ? 'नाम' : 'जमा'}) आपके तलपट में नहीं है।`,
        ),
      });
  }
  for (const x of extras)
    out.push({
      status: 'EXTRA',
      given: x,
      why: bi(`${x.name} has no balance in these books (its account is closed, or it is not used).`, `इन पुस्तकों में ${x.name} का कोई शेष नहीं (खाता बंद है या उपयोग नहीं हुआ)।`),
    });
  const order: LineStatus[] = ['WRONG_ACCOUNT', 'WRONG_SIDE', 'WRONG_AMOUNT', 'MISSING', 'EXTRA', 'OK'];
  out.sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  const sd = Money.sum(parsed.filter(p => p.side === 'DR').map(p => p.amount)),
    sc = Money.sum(parsed.filter(p => p.side === 'CR').map(p => p.amount));
  const tally = parsed.length && !sd.equals(sc) ? findTallyErrors(parsed.map(p => ({ name: p.name, side: p.side, amount: p.amount }))) : null;
  return { rows: out, halves: out.filter(v => v.status === 'OK').length, outOfHalves: correct.length, studentDebit: sd, studentCredit: sc, notes, tally };
}

// ─────────────────────────── why doesn't it tally? ───────────────────────────

/** Debit side kinds; every other kind normally carries a credit balance. */
const DR_KINDS: ReadonlySet<TbKind> = new Set([
  'OPENING_STOCK',
  'PURCHASES',
  'SALES_RETURNS',
  'DIRECT_EXPENSE',
  'INDIRECT_EXPENSE',
  'BAD_DEBTS',
  'DEBTORS',
  'DRAWINGS',
  'FIXED_ASSET',
  'CURRENT_ASSET',
]);
export const normalSideOfKind = (k: TbKind): Side => (DR_KINDS.has(k) ? 'DR' : 'CR');

export const TB_KINDS: readonly { id: TbKind; en: string; hi: string }[] = [
  { id: 'OPENING_STOCK', en: 'Opening stock', hi: 'प्रारंभिक स्टॉक' },
  { id: 'PURCHASES', en: 'Purchases', hi: 'क्रय' },
  { id: 'PURCHASE_RETURNS', en: 'Purchase returns', hi: 'क्रय वापसी' },
  { id: 'SALES', en: 'Sales', hi: 'विक्रय' },
  { id: 'SALES_RETURNS', en: 'Sales returns', hi: 'विक्रय वापसी' },
  { id: 'DIRECT_EXPENSE', en: 'Direct expense (Trading A/c)', hi: 'प्रत्यक्ष व्यय (व्यापार खाता)' },
  { id: 'DIRECT_INCOME', en: 'Direct income (Trading A/c)', hi: 'प्रत्यक्ष आय (व्यापार खाता)' },
  { id: 'INDIRECT_EXPENSE', en: 'Indirect expense or loss (P&L A/c)', hi: 'अप्रत्यक्ष व्यय या हानि (लाभ-हानि खाता)' },
  { id: 'INDIRECT_INCOME', en: 'Indirect income or gain (P&L A/c)', hi: 'अप्रत्यक्ष आय या लाभ (लाभ-हानि खाता)' },
  { id: 'BAD_DEBTS', en: 'Bad debts', hi: 'डूबत ऋण' },
  { id: 'DEBTORS', en: 'Debtors', hi: 'देनदार' },
  { id: 'PROVISION_DOUBTFUL', en: 'Provision for doubtful debts', hi: 'संदिग्ध ऋणों के लिए प्रावधान' },
  { id: 'PROVISION_DISCOUNT', en: 'Provision for discount on debtors', hi: 'देनदारों पर बट्टे के लिए प्रावधान' },
  { id: 'CAPITAL', en: 'Capital', hi: 'पूँजी' },
  { id: 'DRAWINGS', en: 'Drawings', hi: 'आहरण' },
  { id: 'FIXED_ASSET', en: 'Fixed asset', hi: 'स्थायी परिसंपत्ति' },
  { id: 'CURRENT_ASSET', en: 'Current asset', hi: 'चालू परिसंपत्ति' },
  { id: 'CURRENT_LIABILITY', en: 'Current liability', hi: 'चालू देयता' },
  { id: 'LONG_TERM_LIABILITY', en: 'Long-term liability', hi: 'दीर्घकालीन देयता' },
];

/** Ordered: the first rule that matches decides. Words that can be either side (rent, commission, interest, bank) are settled by the side. */
const NAME_RULES: readonly [RegExp, TbKind][] = [
  [/(sales?|विक्रय)\s*returns?|returns?\s*inwards?|विक्रय वापसी/, 'SALES_RETURNS'],
  [/purchases?\s*returns?|returns?\s*outwards?|क्रय वापसी/, 'PURCHASE_RETURNS'],
  [/opening stock|^stock\b|प्रारंभिक स्टॉक|^स्टॉक/, 'OPENING_STOCK'],
  [/provision for (doubtful|bad)|reserve for (doubtful|bad)|संदिग्ध/, 'PROVISION_DOUBTFUL'],
  [/provision for discount|reserve for discount/, 'PROVISION_DISCOUNT'],
  [/bad debts?|डूबत/, 'BAD_DEBTS'],
  [/interest on (capital|loan)|ब्याज/, 'INDIRECT_EXPENSE'],
  [/purchases?\b|^क्रय/, 'PURCHASES'],
  [/^sales?\b|^विक्रय/, 'SALES'],
  [/debtors?|देनदार|bills? receivable|प्राप्य विपत्र/, 'DEBTORS'],
  [/creditors?|लेनदार|bills? payable|देय विपत्र|outstanding|अदत्त|overdraft|अधिविकर्ष|in advance|unearned|अग्रिम प्राप्त/, 'CURRENT_LIABILITY'],
  [/loan|mortgage|ऋण/, 'LONG_TERM_LIABILITY'],
  [/drawings?|आहरण/, 'DRAWINGS'],
  [/capital|पूँजी|पूंजी/, 'CAPITAL'],
  [/wages|carriage(?!\s*out)|freight(?!\s*out)|fuel|power|factory|octroi|import duty|customs|manufactur|royalt|मज़दूरी|मजदूरी|आवक/, 'DIRECT_EXPENSE'],
  [/received|recd|rec\b|earned|dividend|apprentice|प्राप्त|आय\b/, 'INDIRECT_INCOME'],
  [/land|building|machine|plant|furniture|fixture|computer|motor|vehicle|\bcar\b|equipment|goodwill|patent|tools|premises|investment|फ़र्नीचर|फर्नीचर|मशीन|भवन|कम्प्यूटर|वाहन|भूमि|ख्याति|निवेश/, 'FIXED_ASSET'],
  [/cash|prepaid|accrued|रोकड़|नकद|पूर्वदत्त|उपार्जित/, 'CURRENT_ASSET'],
  [
    /salar|insurance|advert|electric|telephone|repair|stationer|printing|postage|expense|exp\b|charges|discount allowed|depreciation|carriage out|trade|general|office|travel|audit|legal|maintenance|loss|charity|donation|वेतन|बीमा|विज्ञापन|व्यय|मूल्यह्रास|हानि|दान/,
    'INDIRECT_EXPENSE',
  ],
];
/** Words whose side depends on the transaction (rent paid / received …): classified by the side they are on. */
const EITHER = /^(rent|commission|interest|discount|किराया|कमीशन|ब्याज|बट्टा)$/;

export interface Classified {
  readonly kind: TbKind;
  /** false = guessed from the side alone (unknown name): the student should confirm it. */
  readonly sure: boolean;
}
/** What a trial-balance item is, from its name and side. Unknown names are guessed from the side and marked unsure. */
export function classifyTbItem(name: string, side: Side): Classified {
  const n = accountKey(name) || name.toLowerCase().trim();
  if (n === 'bank' || n === 'बैंक') return { kind: side === 'DR' ? 'CURRENT_ASSET' : 'CURRENT_LIABILITY', sure: true };
  if (EITHER.test(n)) return { kind: side === 'DR' ? 'INDIRECT_EXPENSE' : 'INDIRECT_INCOME', sure: true };
  if (/^discount allowed$/.test(n)) return { kind: 'INDIRECT_EXPENSE', sure: true };
  if (/^discount received$/.test(n)) return { kind: 'INDIRECT_INCOME', sure: true };
  const core = CORE[n];
  if (core && core.kind !== 'PARTY' && core.kind !== 'BANK') return { kind: core.kind, sure: true };
  for (const [re, kind] of NAME_RULES) if (re.test(n)) return { kind, sure: true };
  return { kind: side === 'DR' ? 'INDIRECT_EXPENSE' : 'INDIRECT_INCOME', sure: false };
}

export type FindingKind = 'TOTALLING' | 'WRONG_SIDE' | 'HALF_DIFFERENCE' | 'TRANSPOSITION' | 'SLIDE' | 'OMISSION' | 'NINE' | 'AGREES';
export interface Finding {
  readonly kind: FindingKind;
  /** Index of the row the finding is about (into the rows given). */
  readonly row?: number;
  /** 'fixes' = correcting this alone makes the totals agree. */
  readonly strength: 'fixes' | 'possible';
  readonly text: Bi;
}
export interface TallyReport {
  readonly totalDebit: Money;
  readonly totalCredit: Money;
  /** Debit total − credit total (positive: the debit side is bigger). */
  readonly difference: Money;
  readonly findings: readonly Finding[];
}
export interface TallyRow {
  readonly name: string;
  readonly side: Side;
  readonly amount: Money;
}

/** All amounts reachable from `a` by swapping two neighbouring digits, or by a slid figure (one zero too many or too few). */
function misreadings(a: Money): { kind: 'TRANSPOSITION' | 'SLIDE'; value: Money }[] {
  const out: { kind: 'TRANSPOSITION' | 'SLIDE'; value: Money }[] = [];
  const s = a.paise.toString();
  for (let i = 0; i + 1 < s.length; i++) {
    if (s[i] === s[i + 1]) continue;
    const t = s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2);
    if (t[0] === '0') continue;
    out.push({ kind: 'TRANSPOSITION', value: Money.fromPaise(BigInt(t)) });
  }
  out.push({ kind: 'SLIDE', value: Money.fromPaise(a.paise * 10n) });
  if (a.paise % 1000n === 0n) out.push({ kind: 'SLIDE', value: Money.fromPaise(a.paise / 10n) });
  return out;
}

/**
 * Why a trial balance does not agree, from the trial balance alone. Every finding is a lead to check, worded as such;
 * "fixes" means correcting that one item would make the totals agree exactly. `typed` are the totals the student wrote.
 */
export function findTallyErrors(rows: readonly TallyRow[], typed?: { debit?: Money | null; credit?: Money | null }): TallyReport {
  const td = Money.sum(rows.filter(r => r.side === 'DR').map(r => r.amount));
  const tc = Money.sum(rows.filter(r => r.side === 'CR').map(r => r.amount));
  const findings: Finding[] = [];
  const colName = { DR: bi('debit', 'नाम'), CR: bi('credit', 'जमा') };
  for (const [side, real] of [
    ['DR', td],
    ['CR', tc],
  ] as const) {
    const w = side === 'DR' ? typed?.debit : typed?.credit;
    if (w && !w.equals(real))
      findings.push({
        kind: 'TOTALLING',
        strength: 'possible',
        text: bi(
          `Your ${colName[side].en} column adds up to ${fmt(real)}, not ${fmt(w)} as written. Add it again.`,
          `आपका ${colName[side].hi} स्तंभ ${fmt(real)} होता है, लिखा हुआ ${fmt(w)} नहीं। फिर से जोड़ें।`,
        ),
      });
  }
  const diff = td.sub(tc);
  if (diff.isZero()) {
    findings.push({
      kind: 'AGREES',
      strength: 'fixes',
      text: bi(
        `The rows add up to ${fmt(td)} on both sides, so the trial balance agrees. It can still hide errors of omission, commission, principle or compensating errors, which do not change the totals.`,
        `दोनों पक्षों का योग ${fmt(td)} है, तलपट मिलता है। फिर भी भूल-चूक, लेखन, सिद्धांत या क्षतिपूरक त्रुटियाँ छिपी हो सकती हैं, क्योंकि वे योग नहीं बदलतीं।`,
      ),
    });
    return { totalDebit: td, totalCredit: tc, difference: diff, findings };
  }
  const D = diff.abs();
  const big: Side = diff.isPositive() ? 'DR' : 'CR';
  const small: Side = big === 'DR' ? 'CR' : 'DR';
  const flagged = new Set<number>();

  // 1. a balance on the side its kind never has
  rows.forEach((r, i) => {
    const c = classifyTbItem(r.name, r.side);
    if (!c.sure) return;
    const want = normalSideOfKind(c.kind);
    if (want === r.side || /^bank$|बैंक/.test(accountKey(r.name))) return;
    flagged.add(i);
    const fixes = r.side === big && r.amount.add(r.amount).equals(D);
    findings.push({
      kind: 'WRONG_SIDE',
      row: i,
      strength: fixes ? 'fixes' : 'possible',
      text: bi(
        `${r.name} normally has a ${colName[want].en} balance, but it is in your ${colName[r.side].en} column.${fixes ? ' Moving it makes the totals agree.' : ''}`,
        `${r.name} का शेष सामान्यतः ${colName[want].hi} होता है, पर यह आपके ${colName[r.side].hi} स्तंभ में है।${fixes ? ' इसे बदलने से योग मिल जाते हैं।' : ''}`,
      ),
    });
  });
  // 2. an item of half the difference on the bigger side: it may belong on the other side
  if (D.paise % 2n === 0n) {
    const half = Money.fromPaise(D.paise / 2n);
    rows.forEach((r, i) => {
      if (flagged.has(i) || r.side !== big || !r.amount.equals(half)) return;
      flagged.add(i);
      findings.push({
        kind: 'HALF_DIFFERENCE',
        row: i,
        strength: 'possible',
        text: bi(
          `${r.name} (${fmt(r.amount)}) is exactly half the difference. If it belongs in the ${colName[small].en} column, the totals agree: check its side.`,
          `${r.name} (${fmt(r.amount)}) अंतर का ठीक आधा है। यदि यह ${colName[small].hi} स्तंभ का है तो योग मिल जाएँगे: इसका पक्ष जाँचें।`,
        ),
      });
    });
  }
  // 3. swapped digits or a slid figure in one amount
  rows.forEach((r, i) => {
    for (const m of misreadings(r.amount)) {
      // correcting r from its written amount to m.value changes its side's total by (m.value − amount)
      const change = m.value.sub(r.amount);
      const fixes = r.side === small ? change.equals(D) : change.neg().equals(D);
      if (!fixes) continue;
      flagged.add(i);
      findings.push({
        kind: m.kind,
        row: i,
        strength: 'fixes',
        text:
          m.kind === 'TRANSPOSITION'
            ? bi(
                `${r.name}: ${fmt(r.amount)} may be ${fmt(m.value)} with two digits swapped. With ${fmt(m.value)} the totals agree.`,
                `${r.name}: ${fmt(r.amount)} शायद ${fmt(m.value)} है, दो अंक उलट गए। ${fmt(m.value)} लेने पर योग मिल जाते हैं।`,
              )
            : bi(
                `${r.name}: ${fmt(r.amount)} may be ${fmt(m.value)} (one zero too many or too few). With ${fmt(m.value)} the totals agree.`,
                `${r.name}: ${fmt(r.amount)} शायद ${fmt(m.value)} है (एक शून्य कम या ज़्यादा)। ${fmt(m.value)} लेने पर योग मिल जाते हैं।`,
              ),
      });
    }
  });
  // 4. an item of the whole difference: written twice on the bigger side, or left out of the smaller one
  rows.forEach((r, i) => {
    if (flagged.has(i) || r.side !== big || !r.amount.equals(D)) return;
    findings.push({
      kind: 'OMISSION',
      row: i,
      strength: 'possible',
      text: bi(
        `${r.name} (${fmt(r.amount)}) equals the difference. Check that it is not counted twice and that it belongs in the trial balance.`,
        `${r.name} (${fmt(r.amount)}) अंतर के बराबर है। जाँचें कि यह दो बार तो नहीं जुड़ा और तलपट में इसका स्थान है।`,
      ),
    });
  });
  findings.push({
    kind: 'OMISSION',
    strength: 'possible',
    text: bi(
      `The ${colName[small].en} side is short by ${fmt(D)}. Look for a balance of ${fmt(D)} left out of the ${colName[small].en} column, or a ledger account whose balance was carried down wrongly.`,
      `${colName[small].hi} पक्ष ${fmt(D)} कम है। ${colName[small].hi} स्तंभ में छूटा ${fmt(D)} का शेष खोजें, या ऐसा खाता जिसका शेष ग़लत आगे ले जाया गया।`,
    ),
  });
  if (D.paise % 900n === 0n && !findings.some(f => f.kind === 'TRANSPOSITION' || f.kind === 'SLIDE'))
    findings.push({
      kind: 'NINE',
      strength: 'possible',
      text: bi(
        `The difference ${fmt(D)} divides exactly by 9. That often means two digits were swapped (54 written as 45) or a zero was lost, perhaps inside a ledger account.`,
        `अंतर ${fmt(D)} 9 से पूरा कटता है। अक्सर इसका अर्थ है कि दो अंक उलट गए (54 को 45 लिखा) या शून्य छूट गया, शायद किसी खाते के भीतर।`,
      ),
    });
  const rank = (f: Finding) => (f.kind === 'TOTALLING' ? 0 : f.strength === 'fixes' ? 1 : f.row !== undefined ? 2 : 3);
  findings.sort((a, b) => rank(a) - rank(b));
  return { totalDebit: td, totalCredit: tc, difference: diff, findings };
}

// ─────────────────────────── final accounts ───────────────────────────

export type AdjKind = 'OUTSTANDING' | 'PREPAID' | 'ACCRUED_INCOME' | 'ADVANCE_INCOME' | 'DEPRECIATION' | 'BAD_DEBTS' | 'PROVISION_DOUBTFUL';
export const ADJ_KINDS: readonly { id: AdjKind; en: string; hi: string; needs: 'expense' | 'income' | 'asset' | 'none'; percent?: boolean }[] = [
  { id: 'OUTSTANDING', en: 'Outstanding expense', hi: 'अदत्त व्यय', needs: 'expense' },
  { id: 'PREPAID', en: 'Prepaid expense', hi: 'पूर्वदत्त व्यय', needs: 'expense' },
  { id: 'ACCRUED_INCOME', en: 'Accrued income', hi: 'उपार्जित आय', needs: 'income' },
  { id: 'ADVANCE_INCOME', en: 'Income received in advance', hi: 'अग्रिम प्राप्त आय', needs: 'income' },
  { id: 'DEPRECIATION', en: 'Depreciation', hi: 'मूल्यह्रास', needs: 'asset' },
  { id: 'BAD_DEBTS', en: 'Further bad debts', hi: 'अतिरिक्त डूबत ऋण', needs: 'none' },
  { id: 'PROVISION_DOUBTFUL', en: 'Provision for doubtful debts (% of debtors)', hi: 'संदिग्ध ऋण प्रावधान (देनदारों का %)', needs: 'none', percent: true },
];
export interface AdjInput {
  readonly kind: AdjKind;
  /** The trial-balance item it refers to (its name as in the trial balance). */
  readonly account?: string;
  readonly amount: string;
}
/** A trial balance line ready for final accounts: name, kind and one amount. */
export interface FaLine {
  readonly name: string;
  readonly kind: TbKind;
  readonly side: Side;
  readonly amount: Money;
}
export interface FaAnswer {
  readonly gp?: string;
  readonly gpIsLoss?: boolean;
  readonly np?: string;
  readonly npIsLoss?: boolean;
  readonly bsTotal?: string;
}
export interface FaPart {
  readonly part: 'GP' | 'NP' | 'BS';
  readonly status: 'OK' | 'WRONG' | 'NOT_ANSWERED';
  readonly marks: number;
  readonly correct: Money;
  readonly given?: Money;
  readonly why: Bi;
}
export interface FaCheck {
  readonly accounts: FinalAccounts | null;
  readonly problem?: Bi;
  readonly parts: readonly FaPart[];
  readonly marks: number;
  readonly outOf: number;
}

/** The final-accounts lines for the trial balance of `buildBooks`: each account's kind, persons and bank by their balance. */
export function faLinesFromBooks(b: Books): FaLine[] {
  return b.tb.map(r => {
    const side = tbSide(r),
      amount = tbAmt(r);
    const k = r.acct.kind;
    const kind: TbKind = k === 'PARTY' ? (side === 'DR' ? 'DEBTORS' : 'CURRENT_LIABILITY') : k === 'BANK' ? (side === 'DR' ? 'CURRENT_ASSET' : 'CURRENT_LIABILITY') : k;
    const name = k === 'BANK' && side === 'CR' ? 'Bank Overdraft' : r.acct.en;
    return { name, kind, side, amount };
  });
}

/**
 * Trading A/c, P&L A/c and Balance Sheet by the engine, and the student's gross profit, net profit and balance-sheet total
 * checked against them (1 mark each). A wrong figure gets a lead when its difference equals one item or adjustment.
 */
export function checkFinalAccounts(lines: readonly FaLine[], closingStock: string, adjs: readonly AdjInput[], ans: FaAnswer): FaCheck {
  const fail = (en: string, hi: string): FaCheck => ({ accounts: null, problem: bi(en, hi), parts: [], marks: 0, outOf: 3 });
  const tb: TbLine[] = lines.map(l => ({ name: l.name, kind: l.kind, ...(l.side === 'DR' ? { debit: l.amount } : { credit: l.amount }) }));
  const names = new Set(lines.map(l => l.name));
  if (names.size !== lines.length) return fail('Two trial-balance items have the same name: give each item its own name.', 'तलपट की दो मदों का नाम एक है: हर मद का अलग नाम दें।');
  const cs = closingStock.trim() ? parseAmount(closingStock) : Money.ZERO;
  if (!cs) return fail('Closing stock must be an amount (leave it empty if there is none).', 'अंतिम स्टॉक एक राशि हो (न हो तो ख़ाली छोड़ें)।');
  const adjustments: Adjustment[] = [{ type: 'CLOSING_STOCK', amount: cs }];
  const adjAmounts: { label: Bi; amount: Money }[] = [{ label: bi('closing stock', 'अंतिम स्टॉक'), amount: cs }];
  for (const [i, a] of adjs.entries()) {
    const info = ADJ_KINDS.find(k => k.id === a.kind)!;
    if (info.percent) {
      const p = parsePercent(a.amount);
      if (p === null) return fail(`Adjustment ${i + 1}: write the percentage as a whole number, such as 5.`, `समायोजन ${i + 1}: प्रतिशत पूरी संख्या में लिखें, जैसे 5।`);
      adjustments.push({ type: 'PROVISION_DOUBTFUL', ratePercent: p });
      continue;
    }
    const m = parseAmount(a.amount);
    if (!m || m.isZero()) return fail(`Adjustment ${i + 1}: enter its amount.`, `समायोजन ${i + 1}: इसकी राशि लिखें।`);
    adjAmounts.push({ label: bi(`${info.en.toLowerCase()}${a.account ? ` (${a.account})` : ''}`, `${info.hi}${a.account ? ` (${a.account})` : ''}`), amount: m });
    if (info.needs !== 'none' && !(a.account && names.has(a.account)))
      return fail(`Adjustment ${i + 1}: choose the trial-balance item it refers to.`, `समायोजन ${i + 1}: वह तलपट मद चुनें जिससे यह जुड़ा है।`);
    const acc = a.account ?? '';
    switch (a.kind) {
      case 'OUTSTANDING':
        adjustments.push({ type: 'OUTSTANDING', account: acc, amount: m });
        break;
      case 'PREPAID':
        adjustments.push({ type: 'PREPAID', account: acc, amount: m });
        break;
      case 'ACCRUED_INCOME':
        adjustments.push({ type: 'ACCRUED_INCOME', account: acc, amount: m });
        break;
      case 'ADVANCE_INCOME':
        adjustments.push({ type: 'ADVANCE_INCOME', account: acc, amount: m });
        break;
      case 'DEPRECIATION':
        adjustments.push({ type: 'DEPRECIATION', asset: acc, amount: m });
        break;
      case 'BAD_DEBTS':
        adjustments.push({ type: 'BAD_DEBTS', amount: m });
        break;
      case 'PROVISION_DOUBTFUL':
        break;
    }
  }
  let fa: FinalAccounts;
  try {
    fa = finalAccounts(tb, adjustments);
  } catch (e) {
    if (e instanceof FinalAccountsError) return fail(e.message, `अंतिम खाते नहीं बन सके: ${e.message}`);
    throw e;
  }
  const items: { label: Bi; amount: Money }[] = [...lines.map(l => ({ label: bi(l.name, l.name), amount: l.amount })), ...adjAmounts];
  const lead = (d: Money): Bi | null => {
    const x = items.find(it => it.amount.equals(d)) ?? items.find(it => it.amount.add(it.amount).equals(d));
    if (!x) return null;
    const twice = !x.amount.equals(d);
    return bi(
      `The difference (${fmt(d)}) is ${twice ? 'twice ' : ''}the amount of ${x.label.en}: check whether you ${twice ? 'put it on the wrong side' : 'left it out or used it twice'}.`,
      `अंतर (${fmt(d)}) ${x.label.hi} की राशि ${twice ? 'का दुगना ' : 'के बराबर '}है: जाँचें कि ${twice ? 'वह ग़लत पक्ष में तो नहीं' : 'वह छूटा या दो बार तो नहीं जुड़ा'}।`,
    );
  };
  const parts: FaPart[] = [];
  const signed = (text: string | undefined, loss: boolean | undefined): Money | null | undefined => {
    if (!(text ?? '').trim()) return undefined;
    const m = parseAmount(text);
    return m ? (loss ? m.neg() : m) : null;
  };
  const one = (part: FaPart['part'], correct: Money, given: Money | null | undefined, name: Bi, extra?: (d: Money) => Bi | null) => {
    if (given === undefined) return parts.push({ part, status: 'NOT_ANSWERED', marks: 0, correct, why: bi(`You did not enter your ${name.en}.`, `आपने अपना ${name.hi} नहीं लिखा।`) });
    if (given === null) return parts.push({ part, status: 'WRONG', marks: 0, correct, why: bi(`Your ${name.en} is not an amount.`, `आपका ${name.hi} राशि नहीं है।`) });
    if (given.equals(correct)) return parts.push({ part, status: 'OK', marks: 1, correct, given, why: bi(`${name.en} is right.`, `${name.hi} सही है।`) });
    const d = given.sub(correct).abs();
    const hint = extra?.(d) ?? lead(d);
    const word = (m: Money) => (m.isNegative() ? bi(`a loss of ${fmt(m.abs())}`, `${fmt(m.abs())} की हानि`) : bi(fmt(m), fmt(m)));
    return parts.push({
      part,
      status: 'WRONG',
      marks: 0,
      correct,
      given,
      why: bi(
        `Your ${name.en} is ${word(given).en}; it should be ${word(correct).en}. ${hint?.en ?? ''}`.trim(),
        `आपका ${name.hi} ${word(given).hi} है; यह ${word(correct).hi} होना चाहिए। ${hint?.hi ?? ''}`.trim(),
      ),
    });
  };
  const gpGiven = signed(ans.gp, ans.gpIsLoss);
  one('GP', fa.trading.grossProfit, gpGiven, bi('gross profit', 'सकल लाभ'));
  const gpWrong = gpGiven !== undefined && gpGiven !== null && !gpGiven.equals(fa.trading.grossProfit);
  const npGiven = signed(ans.np, ans.npIsLoss);
  one('NP', fa.profitLoss.netProfit, npGiven, bi('net profit', 'शुद्ध लाभ'), d =>
    gpWrong && gpGiven && npGiven && npGiven.sub(fa.profitLoss.netProfit).equals(gpGiven.sub(fa.trading.grossProfit))
      ? bi('The difference comes from your gross profit: fix the Trading A/c first.', 'यह अंतर आपके सकल लाभ से आया है: पहले व्यापार खाता ठीक करें।')
      : d.equals(Money.ZERO)
        ? null
        : null,
  );
  const bsGiven = (ans.bsTotal ?? '').trim() ? parseAmount(ans.bsTotal) : undefined;
  const np = fa.profitLoss.netProfit;
  one('BS', fa.balanceSheet.totalAssets, bsGiven, bi('balance sheet total', 'तुलन पत्र का योग'), d =>
    d.equals(np.abs())
      ? bi('The difference equals the net profit: add the net profit to capital (or deduct a net loss) exactly once.', 'अंतर शुद्ध लाभ के बराबर है: शुद्ध लाभ को पूँजी में एक ही बार जोड़ें (हानि हो तो घटाएँ)।')
      : null,
  );
  return { accounts: fa, parts, marks: parts.reduce((s, p) => s + p.marks, 0), outOf: 3 };
}

// ─────────────────────────── worked example ───────────────────────────

/** A ready question (Mohan's first month) with a sample answer that has two typical mistakes, for "Try an example". */
export function exampleQuestion(): Txn[] {
  const a = (account: string, side: Side, amount: string): StudentLine => ({ account, side, amount });
  return [
    { kind: 'CAPITAL', date: 'Apr 1', amount: '100000', head: 'cash', answer: [a('Cash', 'DR', '100000'), a('Capital', 'CR', '100000')] },
    { kind: 'BANK_DEPOSIT', date: 'Apr 2', amount: '40000', answer: [a('Bank', 'DR', '40000'), a('Cash', 'CR', '40000')] },
    { kind: 'PURCHASE', date: 'Apr 4', amount: '30000', mode: 'CREDIT', party: 'Ravi', answer: [a('Purchases', 'DR', '30000'), a('Ravi', 'CR', '30000')] },
    { kind: 'SALE', date: 'Apr 8', amount: '24000', mode: 'CREDIT', party: 'Seema', answer: [a('Seema', 'DR', '24000'), a('Sales', 'CR', '24000')] },
    { kind: 'ASSET_BUY', date: 'Apr 10', amount: '10000', mode: 'BANK', head: 'furniture', answer: [a('Purchases', 'DR', '10000'), a('Bank', 'CR', '10000')] },
    { kind: 'PURCHASE_RETURN', date: 'Apr 12', amount: '2000', mode: 'CREDIT', party: 'Ravi', answer: [a('Ravi', 'DR', '2000'), a('Purchase Returns', 'CR', '2000')] },
    { kind: 'EXPENSE', date: 'Apr 15', amount: '3000', mode: 'CASH', head: 'rent', answer: [a('Rent', 'DR', '3000'), a('Cash', 'CR', '3000')] },
    { kind: 'PAY_CREDITOR', date: 'Apr 20', amount: '27500', mode: 'BANK', party: 'Ravi', discount: '500', answer: [a('Ravi', 'DR', '27500'), a('Bank', 'CR', '27500')] },
    {
      kind: 'RECEIVE_DEBTOR',
      date: 'Apr 24',
      amount: '23600',
      mode: 'CASH',
      party: 'Seema',
      discount: '400',
      answer: [a('Cash', 'DR', '23600'), a('Discount Allowed', 'DR', '400'), a('Seema', 'CR', '24000')],
    },
    { kind: 'DRAWINGS', date: 'Apr 28', amount: '2000', mode: 'CASH', answer: [a('Drawings', 'DR', '2000'), a('Cash', 'CR', '2000')] },
    { kind: 'SALE', date: 'Apr 30', amount: '15000', mode: 'CASH', answer: [a('Cash', 'DR', '15000'), a('Sales', 'CR', '15000')] },
  ];
}

/** The plain-English line that describes a transaction (for the ledger and the summary). */
export function describeTxn(t: Txn): Bi {
  const k = txnKind(t.kind);
  const amt = parseAmount(t.amount);
  const party = (t.party ?? '').trim();
  const head = [...EXPENSE_HEADS, ...INCOME_HEADS, ...ASSET_HEADS, ...GOODS_OUT_HEADS].find(h => h.id === t.head);
  const mode =
    t.mode === 'CASH'
      ? bi('in cash', 'नकद')
      : t.mode === 'BANK'
        ? bi('by cheque', 'चेक से')
        : t.mode === 'CREDIT'
          ? bi(party ? `on credit (${party})` : 'on credit', party ? `उधार (${party})` : 'उधार')
          : null;
  const bits = [k.en, head?.en, mode?.en, amt ? fmt(amt) : null].filter(Boolean).join(', ');
  const bitsHi = [k.hi, head?.hi, mode?.hi, amt ? fmt(amt) : null].filter(Boolean).join(', ');
  return bi(bits, bitsHi);
}

/** Account names offered while typing (the student can still type any name; a party's own name is fine). */
export const ACCOUNT_SUGGESTIONS: readonly string[] = [...new Set(Object.values(CORE).map(c => c.en))];
