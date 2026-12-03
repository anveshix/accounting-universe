/**
 * Run Your Own Business: a six-month story of the student's own stationery shop. Each month brings one business DECISION
 * (two options) and the transactions that follow from it; the student journalises every transaction (names the account
 * debited and the account credited). In month six the student counts the closing stock and the engine prepares the
 * Trading and Profit & Loss account and the Balance Sheet from THEIR ledger, so different decisions give different
 * profits. Every month adds a kind of transaction: capital and bank, purchases (cash / credit), sales (cash / credit),
 * expenses and drawings, settling debtors and creditors.
 *
 * Pure and deterministic: the whole business is a function of the five decisions (0 or 1 each), so the page only has to
 * store those (on the device).
 */
import { Ledger, Money, finalAccounts, starterChartClassXI, type FinalAccounts, type TbKind, type TbLine } from '../../engine/src';

export interface BizChoice {
  readonly label: string;
  readonly detail: string;
}
export interface BizMonth {
  readonly no: number;
  readonly month: string;
  readonly title: string;
  readonly clause: string;
  readonly story: string;
  readonly question: string;
  readonly choices: readonly [BizChoice, BizChoice];
}
export interface BizTxn {
  /** Month number (1..5) and position in the month (1..). */
  readonly month: number;
  readonly no: number;
  readonly date: string;
  readonly text: string;
  readonly dr: string;
  readonly cr: string;
  readonly amount: Money;
  readonly why: string;
  /** Notebooks that come in (+) or go out (−) with this transaction. */
  readonly units: number;
}
export interface BizYearEnd {
  readonly unitsBought: number;
  readonly unitsSold: number;
  readonly closingStock: Money;
  readonly accounts: FinalAccounts;
  readonly trialBalance: readonly TbLine[];
}

/** Notebooks cost ₹40 each. */
export const NOTEBOOK_COST = 40;
/** Attempt seeds for the story: 4 000 000 000 + month × 100 + decisions code (never an ordinary practice seed). */
export const BUSINESS_SEED_BASE = 4_000_000_000;
export const BUSINESS_DECISIONS = 5;

/** Accounts the student can pick from, in a sensible order (all exist in the engine's Class XI chart). */
export const BUSINESS_ACCOUNTS: readonly { id: string; name: string }[] = [
  ['cash', 'Cash'],
  ['bank', 'Bank'],
  ['capital', 'Capital'],
  ['drawings', 'Drawings'],
  ['furniture', 'Furniture'],
  ['purchases', 'Purchases'],
  ['sales', 'Sales'],
  ['debtors', 'Debtors'],
  ['creditors', 'Creditors'],
  ['rent', 'Rent'],
  ['salary', 'Salary'],
].map(([id, name]) => ({ id: id!, name: name! }));
const nameOf = (id: string) => BUSINESS_ACCOUNTS.find(a => a.id === id)!.name;

const KIND: Record<string, TbKind> = {
  cash: 'CURRENT_ASSET',
  bank: 'CURRENT_ASSET',
  debtors: 'DEBTORS',
  furniture: 'FIXED_ASSET',
  capital: 'CAPITAL',
  drawings: 'DRAWINGS',
  creditors: 'CURRENT_LIABILITY',
  purchases: 'PURCHASES',
  sales: 'SALES',
  rent: 'INDIRECT_EXPENSE',
  salary: 'INDIRECT_EXPENSE',
};

export const BUSINESS_MONTHS: readonly BizMonth[] = [
  {
    no: 1,
    month: 'April',
    title: 'Opening day',
    clause: 'XI.2.rules',
    story: 'You are opening a small stationery shop near your school. First you need money to start with, a bank account and a shelf.',
    question: 'How much of your savings do you put into the business?',
    choices: [
      { label: '₹50,000', detail: 'A careful start.' },
      { label: '₹1,00,000', detail: 'More money in the business.' },
    ],
  },
  {
    no: 2,
    month: 'May',
    title: 'Buying stock',
    clause: 'XI.2.journal',
    story: 'Notebooks cost ₹40 each from Gupta Traders, the wholesaler.',
    question: 'How many notebooks do you buy?',
    choices: [
      { label: '500 notebooks, paid in cash', detail: '₹20,000 cash.' },
      { label: '1,000 notebooks', detail: '₹20,000 in cash and ₹20,000 on credit from Gupta Traders.' },
    ],
  },
  {
    no: 3,
    month: 'June',
    title: 'First sales',
    clause: 'XI.2.journal',
    story: 'School reopens. Students buy for cash; the school office buys 100 notebooks on credit.',
    question: 'What price do you charge?',
    choices: [
      { label: '₹60 a notebook', detail: 'You sell 300: 200 for cash, 100 to the school on credit.' },
      { label: '₹55 a notebook', detail: 'You sell 400: 300 for cash, 100 to the school on credit.' },
    ],
  },
  {
    no: 4,
    month: 'July',
    title: 'Running costs',
    clause: 'XI.2.rules',
    story: 'You pay the shop rent of ₹2,000 in cash and take ₹1,000 cash home for yourself.',
    question: 'Do you hire a helper for the month (salary ₹3,000 in cash)?',
    choices: [
      { label: 'No helper', detail: 'You run the shop alone.' },
      { label: 'Hire a helper', detail: 'Salary ₹3,000; the helper sells 100 more notebooks for cash at your price.' },
    ],
  },
  {
    no: 5,
    month: 'August',
    title: 'Settling up',
    clause: 'XI.2.ledger',
    story: 'Anything you owe Gupta Traders is paid by cheque. The school office pays you by cheque.',
    question: 'How much does the school pay you now?',
    choices: [
      { label: 'All of it', detail: 'The school clears its account.' },
      { label: 'Half of it', detail: 'The other half stays as a debtor.' },
    ],
  },
];

const inr = (n: number) => n.toLocaleString('en-IN');
const valid = (d: readonly number[]) => d.length <= BUSINESS_DECISIONS && d.every(x => x === 0 || x === 1);

/** The transactions of month `month` (1..5) given the decisions taken so far (decisions[month-1] must exist). */
export function businessMonthTxns(month: number, decisions: readonly number[]): BizTxn[] {
  if (!valid(decisions) || month < 1 || month > BUSINESS_DECISIONS || decisions.length < month) throw new Error('Decide this month first.');
  const [d1, d2, d3, d4, d5] = decisions;
  const capital = d1 === 1 ? 100_000 : 50_000;
  const price = d3 === 1 ? 55 : 60,
    cashUnits = d3 === 1 ? 300 : 200;
  const debtor = 100 * price;
  const m = (dd: number) => `2026-${String(3 + month).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  type Row = Omit<BizTxn, 'month' | 'no' | 'amount' | 'units'> & { rupees: number; units?: number };
  let rows: Row[];
  if (month === 1)
    rows = [
      {
        date: m(1),
        text: `You started the business with ₹${inr(capital)} in cash.`,
        dr: 'cash',
        cr: 'capital',
        rupees: capital,
        why: 'Cash (an asset) comes in; your claim on the business (capital) rises.',
      },
      {
        date: m(2),
        text: `You deposited ₹${inr(capital / 2)} of that cash in a bank account.`,
        dr: 'bank',
        cr: 'cash',
        rupees: capital / 2,
        why: 'Bank rises, cash falls: one asset becomes another.',
      },
      { date: m(5), text: 'You bought a shelf for ₹5,000 and paid by cheque.', dr: 'furniture', cr: 'bank', rupees: 5000, why: 'Furniture is a fixed asset; the cheque reduces Bank.' },
    ];
  else if (month === 2)
    rows = [
      {
        date: m(3),
        text: 'You bought 500 notebooks at ₹40 each from Gupta Traders and paid ₹20,000 in cash.',
        dr: 'purchases',
        cr: 'cash',
        rupees: 20_000,
        units: 500,
        why: 'Goods bought to sell are Purchases (debit); cash goes out (credit).',
      },
      ...(d2 === 1
        ? [
            {
              date: m(3),
              text: 'You bought another 500 notebooks at ₹40 each from Gupta Traders on credit (₹20,000).',
              dr: 'purchases',
              cr: 'creditors',
              rupees: 20_000,
              units: 500,
              why: 'Purchases is debited; Gupta Traders becomes a creditor (a liability).',
            },
          ]
        : []),
    ];
  else if (month === 3)
    rows = [
      {
        date: m(15),
        text: `You sold ${cashUnits} notebooks at ₹${price} each for cash (₹${inr(cashUnits * price)}).`,
        dr: 'cash',
        cr: 'sales',
        rupees: cashUnits * price,
        units: -cashUnits,
        why: 'Cash comes in; Sales (income) is credited.',
      },
      {
        date: m(20),
        text: `You sold 100 notebooks at ₹${price} each to the school office on credit (₹${inr(debtor)}).`,
        dr: 'debtors',
        cr: 'sales',
        rupees: debtor,
        units: -100,
        why: 'The school owes you: it is a debtor (an asset). Sales is credited.',
      },
    ];
  else if (month === 4)
    rows = [
      { date: m(1), text: 'You paid the shop rent of ₹2,000 in cash.', dr: 'rent', cr: 'cash', rupees: 2000, why: 'Rent is an expense (debit); cash goes out (credit).' },
      { date: m(10), text: 'You took ₹1,000 cash from the shop for personal use.', dr: 'drawings', cr: 'cash', rupees: 1000, why: 'Money taken for yourself is Drawings, not a business expense.' },
      ...(d4 === 1
        ? [
            { date: m(31), text: 'You paid your helper a salary of ₹3,000 in cash.', dr: 'salary', cr: 'cash', rupees: 3000, why: 'Salary is an expense (debit); cash goes out (credit).' },
            {
              date: m(31),
              text: `Your helper sold 100 more notebooks at ₹${price} each for cash (₹${inr(100 * price)}).`,
              dr: 'cash',
              cr: 'sales',
              rupees: 100 * price,
              units: -100,
              why: 'Cash comes in; Sales (income) is credited.',
            },
          ]
        : []),
    ];
  else
    rows = [
      ...(d2 === 1
        ? [
            {
              date: m(5),
              text: 'You paid Gupta Traders the ₹20,000 you owed, by cheque.',
              dr: 'creditors',
              cr: 'bank',
              rupees: 20_000,
              why: 'The liability falls (debit Creditors); Bank falls (credit).',
            },
          ]
        : []),
      {
        date: m(10),
        text: `The school office paid you ₹${inr(d5 === 1 ? debtor / 2 : debtor)} by cheque, deposited in the bank.`,
        dr: 'bank',
        cr: 'debtors',
        rupees: d5 === 1 ? debtor / 2 : debtor,
        why: 'Bank rises (debit); the debtor owes you less (credit Debtors).',
      },
    ];
  return rows.map(({ rupees, units, ...r }, k) => ({ ...r, month, no: k + 1, amount: Money.rupees(rupees), units: units ?? 0 }));
}

/** Every transaction of the months decided so far, in order. */
export const businessTxns = (decisions: readonly number[]): BizTxn[] => decisions.flatMap((_, k) => businessMonthTxns(k + 1, decisions));

/** Notebooks bought and sold for a complete set of decisions. */
export function businessUnits(decisions: readonly number[]): { bought: number; sold: number } {
  const [, d2, d3, d4] = decisions;
  return { bought: d2 === 1 ? 1000 : 500, sold: (d3 === 1 ? 400 : 300) + (d4 === 1 ? 100 : 0) };
}

/** Month six: closing stock and the final accounts, prepared by the engine from the student's own ledger. */
export function businessYearEnd(decisions: readonly number[]): BizYearEnd {
  if (!valid(decisions) || decisions.length !== BUSINESS_DECISIONS) throw new Error('Finish all five months first.');
  const ledger = new Ledger(starterChartClassXI());
  for (const t of businessTxns(decisions))
    ledger.post({
      date: t.date,
      narration: t.text,
      lines: [
        { accountId: t.dr, side: 'DR', amount: t.amount },
        { accountId: t.cr, side: 'CR', amount: t.amount },
      ],
    });
  for (const id of ['cash', 'bank']) if (ledger.balance(id).isNegative()) throw new Error(`Business invalid: ${id} would go negative.`);
  const tb = ledger.trialBalance();
  const lines: TbLine[] = tb.rows.map(r =>
    r.debit.isZero() ? { name: nameOf(r.account.id), kind: KIND[r.account.id]!, credit: r.credit } : { name: nameOf(r.account.id), kind: KIND[r.account.id]!, debit: r.debit },
  );
  const u = businessUnits(decisions);
  const closingStock = Money.rupees((u.bought - u.sold) * NOTEBOOK_COST);
  const accounts = finalAccounts(lines, [{ type: 'CLOSING_STOCK', amount: closingStock }]);
  if (!accounts.balanceSheet.balanced) throw new Error('Business invalid: the balance sheet does not agree.');
  return { unitsBought: u.bought, unitsSold: u.sold, closingStock, accounts, trialBalance: lines };
}

/** Attempt seed for a month of a business (outside every other seed range). */
export const businessAttemptSeed = (month: number, decisions: readonly number[]) => BUSINESS_SEED_BASE + month * 100 + decisions.reduce((s, d, k) => s + d * 2 ** k, 0);

/** Check one journal entry; returns null when right, otherwise a sentence the student can act on. */
export function checkBusinessEntry(t: BizTxn, dr: string, cr: string): string | null {
  if (!dr || !cr) return 'Choose both the account debited and the account credited.';
  if (dr === cr) return 'The same account cannot be both debited and credited in this entry.';
  if (dr === t.dr && cr === t.cr) return null;
  if (dr === t.cr && cr === t.dr) return 'You have the right two accounts on the wrong sides. Which one receives the benefit?';
  if (dr === t.dr) return `${nameOf(dr)} is right to debit. Think again about the account credited.`;
  if (cr === t.cr) return `${nameOf(cr)} is right to credit. Think again about the account debited.`;
  return 'Not this time. Ask: what comes in (debit) and what goes out or who gives (credit)?';
}
