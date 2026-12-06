/**
 * Export the books as plain text a real accounting tool can read.
 *
 * Why this exists: the two formats below are the lingua franca of double-entry practice — `ledger`/`hledger` and
 * `beancount` — and a teacher, a CA-practice student or a parent can open the file in tools we will never build.
 * The formats are public specifications; this is our own writer (no third-party code), and it never loses a posting:
 * every line carries the exact amount on its own side, so the file is unbalanced if and only if the books are.
 *
 * Rules of the conversion:
 *  - one posting per journal line, debit positive, credit negative (both formats accept that sign convention);
 *  - amounts are plain decimals in `INR` — no ₹ symbol, no Indian grouping, because the parsers would choke on them;
 *  - account names are sanitised into the `Root:Leaf` form both formats require (our chart names contain spaces);
 *  - the `Root` follows the account type, so `Drawings` lands in `Equity:Drawings` exactly as it does in the books.
 */
import { Money, type Account, type AccountType, type ChartOfAccounts, type PostedEntry } from '../../engine/src';

const ROOT: Record<AccountType, string> = {
  ASSET: 'Assets',
  LIABILITY: 'Liabilities',
  CAPITAL: 'Equity',
  REVENUE: 'Income',
  EXPENSE: 'Expenses',
  DRAWINGS: 'Equity',
};

/** `Bills Receivable` → `BillsReceivable`; names that sanitise to nothing become `Account`. */
export function ledgerLeaf(name: string): string {
  const words = name
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const joined = words.map(w => (w[0] ?? '').toUpperCase() + w.slice(1)).join('');
  return /^[A-Za-z]/.test(joined) ? joined : `Account${joined}`;
}

/** The account path both formats expect: `Assets:Cash`, `Equity:Equity…`-free, no spaces. */
export const ledgerAccount = (a: Account): string => `${ROOT[a.type]}:${ledgerLeaf(a.name)}`;

/** `₹-1,00,000.00` style is for humans only; files get `-100000.00`. */
export function ledgerAmount(m: Money): string {
  const paise = m.paise;
  const abs = paise < 0n ? -paise : paise;
  return `${paise < 0n ? '-' : ''}${abs / 100n}.${String(abs % 100n).padStart(2, '0')}`;
}

const sign = (amount: Money, side: 'DR' | 'CR') => (side === 'DR' ? amount : amount.neg());
const comment = (lines: readonly string[], mark: string) => lines.map(l => `${mark} ${l}`.trimEnd()).join('\n');
const title = (e: PostedEntry) => e.narration.trim() || `${e.id} (no narration)`;

/** Ledger-cli / hledger journal text. */
export function toLedger(entries: readonly PostedEntry[], chart: ChartOfAccounts, comments: readonly string[] = []): string {
  const blocks = entries.map(e => {
    const postings = e.lines.map(l => `    ${ledgerAccount(chart.get(l.accountId)).padEnd(30)} ${ledgerAmount(sign(l.amount, l.side)).padStart(14)} INR`);
    return [`${e.date} * ${title(e)}`, ...postings].join('\n');
  });
  return [comment(comments, ';'), ...blocks].filter(Boolean).join('\n\n') + '\n';
}

/** Beancount journal text (payee left empty, narration quoted, amounts as in Ledger). */
export function toBeancount(entries: readonly PostedEntry[], chart: ChartOfAccounts, comments: readonly string[] = []): string {
  const blocks = entries.map(e => {
    const narration = title(e).replace(/"/g, "'");
    const postings = e.lines.map(l => `  ${ledgerAccount(chart.get(l.accountId)).padEnd(30)} ${ledgerAmount(sign(l.amount, l.side)).padStart(14)} INR`);
    return [`${e.date} * "" "${narration}"`, ...postings].join('\n');
  });
  return [comment(comments, ';;'), ...blocks].filter(Boolean).join('\n\n') + '\n';
}

/** Sum of every posting in an entry, as text: `0.00` proves the file cannot hide an unbalanced entry. */
export const entryTotal = (e: PostedEntry): string => ledgerAmount(e.lines.reduce((sum, l) => sum.add(sign(l.amount, l.side)), Money.ZERO));
